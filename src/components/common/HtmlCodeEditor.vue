<template>
  <div ref="host" class="absolute inset-0 overflow-hidden rounded-xl border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { basicSetup } from 'codemirror';
import { html } from '@codemirror/lang-html';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Annotation, Compartment, EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { tags } from '@lezer/highlight';

/** CodeMirror for HTML, in the app's colours. Import it lazily: it is large. */
const props = withDefaults(
  defineProps<{
    modelValue: string;
    readonly?: boolean;
    /** Lines to mark as changed, counted from 0. */
    marks?: number[];
    /** For screen readers. */
    label?: string;
    /** Changes text that is pasted or dropped, before it goes in. */
    pasted?: (text: string) => string;
  }>(),
  { readonly: false, marks: () => [], label: 'HTML code', pasted: undefined },
);
/** Only what is typed or inserted here; not a change that came from outside. */
const emit = defineEmits<{ 'update:modelValue': [text: string]; focus: [] }>();

const host = ref<HTMLElement | null>(null);
let view: EditorView | undefined;

// Colours that hold up on both the light and the dark background.
const colours = HighlightStyle.define([
  { tag: [tags.tagName, tags.angleBracket], color: 'light-dark(#0f766e, #5eead4)' },
  { tag: [tags.attributeName, tags.propertyName], color: 'light-dark(#7c3aed, #c4b5fd)' },
  { tag: [tags.attributeValue, tags.string, tags.number, tags.unit, tags.color], color: 'light-dark(#b45309, #fcd34d)' },
  { tag: tags.comment, color: 'var(--muted-foreground)', fontStyle: 'italic' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13px', color: 'var(--foreground)', backgroundColor: 'transparent' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--foreground)', padding: '12px 0' },
  '.cm-cursor': { borderLeftColor: 'var(--foreground)' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--muted-foreground)', border: 'none' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'color-mix(in oklab, var(--muted) 60%, transparent)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'color-mix(in oklab, var(--primary) 25%, transparent)',
  },
  '.cm-changed': { backgroundColor: 'color-mix(in oklab, var(--primary) 16%, transparent)' },
  // The search bar (Ctrl+F) and "go to line": CodeMirror's own look is for light pages only.
  '.cm-panels': { backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', fontFamily: 'inherit' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--border)' },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-panel.cm-search': { padding: '8px 32px 8px 12px' },
  '.cm-panel.cm-search input, .cm-panel.cm-search button, .cm-panel.cm-search label': { margin: '4px 8px 4px 0' },
  '.cm-panel.cm-search label': { display: 'inline-flex', alignItems: 'center', gap: '6px', verticalAlign: 'middle', fontSize: '13px' },
  '.cm-panel.cm-search input[type=checkbox]': { margin: '0', accentColor: 'var(--primary)' },
  '.cm-panel.cm-search [name=close]': { top: '8px', right: '12px', margin: '0', fontSize: '18px', lineHeight: '1', color: 'var(--muted-foreground)', cursor: 'pointer' },
  '.cm-panel.cm-search [name=close]:hover': { color: 'var(--foreground)' },
  '.cm-textfield': {
    height: '30px',
    padding: '0 12px',
    fontSize: '13px',
    color: 'var(--foreground)',
    backgroundColor: 'color-mix(in oklab, var(--input) 30%, transparent)',
    border: '1px solid var(--border)',
    borderRadius: '999px',
  },
  '.cm-textfield::placeholder': { color: 'var(--muted-foreground)' },
  '.cm-button': {
    height: '30px',
    padding: '0 12px',
    fontSize: '13px',
    fontWeight: '500',
    color: 'var(--foreground)',
    background: 'color-mix(in oklab, var(--input) 30%, transparent)',
    border: '1px solid var(--border)',
    borderRadius: '999px',
    cursor: 'pointer',
  },
  '.cm-button:hover, .cm-button:active': { background: 'var(--muted)' },
  '.cm-textfield:focus-visible, .cm-button:focus-visible, .cm-panel.cm-search [name=close]:focus-visible': {
    outline: '2px solid var(--ring)',
    outlineOffset: '1px',
  },
  '.cm-tooltip': { backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', border: '1px solid var(--border)', borderRadius: '8px' },
});

/** Its own words for the search bar, in plainer ones. */
const phrases = {
  next: 'Next',
  previous: 'Previous',
  all: 'Select all',
  'match case': 'Match case',
  regexp: 'Regex',
  'by word': 'Whole words',
  replace: 'Replace',
  'replace all': 'Replace all',
};

const fromOutside = Annotation.define<boolean>();
const editable = new Compartment();

const setMarks = StateEffect.define<number[]>();
const marked = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (lines, transaction) => {
    for (const effect of transaction.effects) {
      if (!effect.is(setMarks)) continue;
      const { doc } = transaction.state;
      return Decoration.set(effect.value.filter((line) => line < doc.lines).map((line) => Decoration.line({ class: 'cm-changed' }).range(doc.line(line + 1).from)));
    }
    return lines.map(transaction.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

onMounted(() => {
  view = new EditorView({
    parent: host.value!,
    doc: props.modelValue,
    extensions: [
      basicSetup,
      html(),
      syntaxHighlighting(colours),
      theme,
      marked,
      editable.of(EditorState.readOnly.of(props.readonly)),
      EditorView.lineWrapping,
      EditorState.phrases.of(phrases),
      EditorView.clipboardInputFilter.of((text) => props.pasted?.(text) ?? text),
      EditorView.contentAttributes.of({ 'aria-label': props.label }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !update.transactions.some((transaction) => transaction.annotation(fromOutside))) emit('update:modelValue', update.state.doc.toString());
        if (update.focusChanged && update.view.hasFocus) emit('focus');
      }),
    ],
  });
  view.dispatch({ effects: setMarks.of(props.marks) });
});
onBeforeUnmount(() => view?.destroy());

/** Only the part that differs is replaced, so the cursor and undo stay useful. */
const follow = (next: string) => {
  const now = view!.state.doc.toString();
  if (now === next) return;
  const most = Math.min(now.length, next.length);
  let start = 0;
  while (start < most && now[start] === next[start]) start++;
  let end = 0;
  while (end < most - start && now[now.length - 1 - end] === next[next.length - 1 - end]) end++;
  view!.dispatch({ changes: { from: start, to: now.length - end, insert: next.slice(start, next.length - end) }, annotations: fromOutside.of(true) });
};

watch(() => [props.modelValue, props.marks] as const, ([next, marks], [, before]) => {
  if (!view) return;
  follow(next);
  if (marks !== before) view.dispatch({ effects: setMarks.of(marks) });
}, { flush: 'post' });
watch(() => props.readonly, (value) => view?.dispatch({ effects: editable.reconfigure(EditorState.readOnly.of(value)) }));

/** Put text at the cursor, in place of what is selected. */
const insert = (value: string) => {
  if (!view) return;
  view.dispatch(view.state.replaceSelection(value), { scrollIntoView: true });
  view.focus();
};

/** Scroll to a line, counted from 0. */
const reveal = (line: number) => {
  if (!view || line >= view.state.doc.lines) return;
  view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line + 1).from, { y: 'start', yMargin: 60 }) });
};
defineExpose({ insert, reveal });
</script>
