<template>
  <div ref="host" class="min-h-0 flex-1 overflow-hidden rounded-xl border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { basicSetup, EditorView } from 'codemirror';
import { html } from '@codemirror/lang-html';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/** CodeMirror for HTML, in the app's colours. Import it lazily: it is large. */
const text = defineModel<string>({ required: true });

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
  '.cm-panels': { backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)' },
  '.cm-tooltip': { backgroundColor: 'var(--popover)', color: 'var(--popover-foreground)', border: '1px solid var(--border)', borderRadius: '8px' },
});

onMounted(() => {
  view = new EditorView({
    parent: host.value!,
    doc: text.value,
    extensions: [
      basicSetup,
      html(),
      syntaxHighlighting(colours),
      theme,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'HTML of the email' }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) text.value = update.state.doc.toString();
      }),
    ],
  });
});
onBeforeUnmount(() => view?.destroy());

/** Put text at the cursor, in place of what is selected. */
const insert = (value: string) => {
  if (!view) return;
  view.dispatch(view.state.replaceSelection(value));
  view.focus();
};

/** Change the first place where this text is. */
const replace = (before: string, after: string) => {
  const from = view?.state.doc.toString().indexOf(before) ?? -1;
  if (from < 0) return;
  view!.dispatch({ changes: { from, to: from + before.length, insert: after } });
};
defineExpose({ insert, replace });
</script>
