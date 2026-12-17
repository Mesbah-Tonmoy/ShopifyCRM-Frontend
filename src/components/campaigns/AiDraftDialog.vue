<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[90vh] flex-col p-8" :class="turns.length ? 'sm:max-w-2xl' : 'sm:max-w-xl'">
      <DialogHeader>
        <DialogTitle>Write with AI</DialogTitle>
        <DialogDescription v-if="!turns.length">
          Describe the email, attach a screenshot of one to model it on, or both. You get a subject, preview text and body to edit.
        </DialogDescription>
        <DialogDescription v-else>
          Reply to ask for changes to the latest draft. Use a draft when it's right; this conversation stays here if you want to come back to it.
        </DialogDescription>
      </DialogHeader>

      <!-- First message: the full form. -->
      <template v-if="!turns.length">
        <form id="campaignAiForm" @submit.prevent="send">
          <FieldGroup>
            <Field>
              <FieldLabel for="campaign-ai-prompt">What should it say?</FieldLabel>
              <Textarea
                id="campaign-ai-prompt"
                v-model="prompt"
                rows="5"
                maxlength="4000"
                placeholder="e.g. Announce our new bundle discounts feature to Upsell Pro users. Friendly tone, one call to action to try it in the app."
                @paste="onPaste"
                @keydown.meta.enter.prevent="send"
                @keydown.ctrl.enter.prevent="send"
              />
            </Field>

            <Field>
              <FieldLabel for="campaign-ai-image">Screenshot of an email <span class="font-normal text-muted-foreground">optional</span></FieldLabel>
              <div v-if="imageUrl" class="flex items-start gap-3 rounded-lg border p-3">
                <img :src="imageUrl" alt="Attached screenshot" class="max-h-32 max-w-40 rounded border object-contain" />
                <div class="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                  <span class="truncate font-medium">{{ image?.name }}</span>
                  <span class="text-xs text-muted-foreground">Its structure and wording are copied; colours, columns and buttons are approximated.</span>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove screenshot" title="Remove screenshot" @click="setImage(null)">
                  <X />
                </Button>
              </div>
              <template v-else>
                <Input id="campaign-ai-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" @change="onFile" />
                <FieldDescription>PNG, JPG, WebP or GIF up to 5 MB. You can also paste an image into the box above.</FieldDescription>
              </template>
            </Field>

            <AppAlert v-if="replaces" tone="warning">
              Using a draft replaces the current subject, preview text and body. You can undo it right after.
            </AppAlert>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" size="lg" class="flex-1" :disabled="busy" @click="open = false">Cancel</Button>
          <Button type="submit" form="campaignAiForm" size="lg" class="flex-1" :disabled="!canSend">
            <Spinner v-if="busy" />
            <Sparkles v-else />
            {{ busy ? 'Writing…' : 'Write it' }}
          </Button>
        </DialogFooter>
      </template>

      <!-- After that: the conversation, and a reply box. -->
      <template v-else>
        <div ref="scroller" class="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          <ol class="flex flex-col gap-4" aria-label="Conversation">
            <li v-for="(turn, i) in turns" :key="i" :class="turn.role === 'user' ? 'ml-auto flex max-w-[85%] flex-col items-end gap-2' : ''">
              <template v-if="turn.role === 'user'">
                <img v-if="turn.imageUrl" :src="turn.imageUrl" alt="Attached screenshot" class="max-h-32 max-w-40 rounded-lg border object-contain" />
                <p v-if="turn.text" class="whitespace-pre-wrap break-words rounded-2xl bg-muted px-4 py-2.5 text-sm">{{ turn.text }}</p>
              </template>

              <article v-else class="rounded-xl border bg-card p-4" :aria-label="`Draft ${draftNumber(i)}`">
                <div class="mb-3 flex items-center gap-2">
                  <Sparkles class="size-4 text-muted-foreground" />
                  <span class="text-sm font-medium">Draft {{ draftNumber(i) }}</span>
                  <span v-if="i === turns.length - 1" class="text-xs text-muted-foreground">latest</span>
                  <span class="flex-1" />
                  <Button type="button" size="sm" :variant="i === turns.length - 1 ? 'default' : 'outline'" :disabled="busy" @click="use(turn.draft)">
                    <Check />
                    Use this draft
                  </Button>
                </div>
                <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt class="text-muted-foreground">Subject</dt>
                  <dd class="min-w-0 break-words font-medium">{{ turn.draft.subject }}</dd>
                  <template v-if="turn.draft.preheader">
                    <dt class="text-muted-foreground">Preview text</dt>
                    <dd class="min-w-0 break-words">{{ turn.draft.preheader }}</dd>
                  </template>
                </dl>
                <!-- Cleaned server-side to the editor's allow-list. -->
                <div class="rich-text mt-3 max-h-72 overflow-y-auto rounded-lg border bg-background p-4 text-sm" v-html="turn.draft.body_html" />
              </article>
            </li>

            <li v-if="busy" class="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground" aria-live="polite">
              <Spinner />
              Writing…
            </li>
          </ol>
        </div>

        <form class="flex flex-col gap-3" @submit.prevent="send">
          <AppAlert v-if="atLimit" tone="warning">This conversation is as long as it can get. Use a draft, or start over to keep going.</AppAlert>
          <template v-else>
            <Textarea
              ref="replyBox"
              v-model="prompt"
              rows="3"
              maxlength="4000"
              aria-label="Your reply"
              placeholder="Ask for changes, e.g. make it shorter, add a 20% discount code, a more formal tone…"
              :disabled="busy"
              @paste="onPaste"
              @keydown.meta.enter.prevent="send"
              @keydown.ctrl.enter.prevent="send"
            />
            <div v-if="imageUrl" class="flex items-center gap-3 rounded-lg border p-2">
              <img :src="imageUrl" alt="Attached screenshot" class="max-h-12 max-w-16 rounded border object-contain" />
              <span class="min-w-0 flex-1 truncate text-sm">{{ image?.name }}</span>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove screenshot" title="Remove screenshot" @click="setImage(null)">
                <X />
              </Button>
            </div>
          </template>
          <p v-if="replaces" class="text-xs text-muted-foreground">Using a draft replaces the current subject, preview text and body. You can undo it right after.</p>

          <div class="flex flex-wrap items-center gap-2">
            <Button type="button" variant="ghost" size="sm" :disabled="busy" @click="startOver">
              <RotateCcw />
              Start over
            </Button>
            <template v-if="!atLimit">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                :disabled="busy || !!image || imagesUsed >= MAX_IMAGES"
                :title="imagesUsed >= MAX_IMAGES ? `Up to ${MAX_IMAGES} screenshots per conversation` : undefined"
                @click="fileInput?.click()"
              >
                <Paperclip />
                Attach screenshot
              </Button>
              <input ref="fileInput" type="file" class="hidden" accept="image/png,image/jpeg,image/webp,image/gif" @change="onFile" />
            </template>
            <span class="flex-1" />
            <Button v-if="!atLimit" type="submit" :disabled="!canSend">
              <Spinner v-if="busy" />
              <Send v-else />
              {{ busy ? 'Writing…' : 'Send' }}
            </Button>
          </div>
        </form>
      </template>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Check, Paperclip, RotateCcw, Send, Sparkles, X } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import AppAlert from '@/components/common/AppAlert.vue';
import { campaignService, type AiDraft, type AiTurn } from '@/services/campaignService';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

/**
 * Drafts a campaign with AI (OpenAI, set up on the Integrations page), as a
 * conversation: the first message asks for an email, each reply asks for
 * changes to the latest draft. A draft goes to the editor only when "Use this
 * draft" is clicked; nothing is saved here. The conversation lasts as long as
 * the editor page, so closing the dialog and coming back picks it up again.
 */
const props = defineProps<{
  /** Apps in the audience, so the AI knows what the merchants use. */
  appIds: number[];
  /** The editor already has content that the draft would replace. */
  replaces: boolean;
}>();

const emit = defineEmits<{ apply: [draft: AiDraft] }>();

const open = defineModel<boolean>('open', { required: true });

const MAX_BYTES = 5 * 1024 * 1024;
/** Mirrors CampaignAiWriter: turns a reply may carry, screenshots per conversation. */
const MAX_HISTORY = 20;
const MAX_IMAGES = 3;

/** A turn, plus the preview URL of its screenshot. */
type Turn = (AiTurn & { role: 'assistant' }) | (AiTurn & { role: 'user'; imageUrl: string | null });

const turns = ref<Turn[]>([]);
const prompt = ref('');
const image = ref<File | null>(null);
const imageUrl = ref<string | null>(null);
const busy = ref(false);

const scroller = ref<HTMLElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const replyBox = ref<InstanceType<typeof Textarea> | null>(null);

const imagesUsed = computed(() => turns.value.filter((turn) => turn.role === 'user' && turn.image).length);
const atLimit = computed(() => turns.value.length > MAX_HISTORY);
const canSend = computed(() => !busy.value && !atLimit.value && (!!prompt.value.trim() || !!image.value));

/** 1 for the first draft, 2 for the second, ... */
const draftNumber = (index: number) => turns.value.slice(0, index + 1).filter((turn) => turn.role === 'assistant').length;

const setImage = (file: File | null) => {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value);
  if (file && file.size > MAX_BYTES) {
    toast.error('That image is too large', { description: 'Use one under 5 MB.' });
    file = null;
  }
  if (file && imagesUsed.value >= MAX_IMAGES) {
    toast.error(`Up to ${MAX_IMAGES} screenshots per conversation`, { description: 'Start over to use a new one.' });
    file = null;
  }
  image.value = file;
  imageUrl.value = file ? URL.createObjectURL(file) : null;
};

const onFile = (event: Event) => {
  const input = event.target as HTMLInputElement;
  setImage(input.files?.[0] ?? null);
  input.value = '';
};

// A screenshot pasted into the message box is attached, not inserted.
const onPaste = (event: ClipboardEvent) => {
  const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'));
  if (!file) return;
  event.preventDefault();
  setImage(file);
};

const scrollToEnd = async () => {
  await nextTick();
  scroller.value?.scrollTo({ top: scroller.value.scrollHeight });
};

const focusReply = async () => {
  await nextTick();
  (replyBox.value?.$el as HTMLTextAreaElement | undefined)?.focus();
};

watch(open, (isOpen) => {
  if (isOpen && turns.value.length) {
    scrollToEnd();
    focusReply();
  }
});

const send = async () => {
  if (!canSend.value) return;

  // What goes out is shown in the conversation and cleared from the box, so
  // the next message starts empty instead of reusing this one.
  const history: AiTurn[] = turns.value.slice();
  const turn: Turn = { role: 'user', text: prompt.value.trim(), image: image.value, imageUrl: imageUrl.value };
  turns.value.push(turn);
  prompt.value = '';
  image.value = null;
  imageUrl.value = null; // now owned by the turn
  busy.value = true;
  scrollToEnd();

  try {
    const { data } = await campaignService.aiDraft({ prompt: turn.text, image: turn.image, appIds: props.appIds, history });
    turns.value.push({ role: 'assistant', draft: data });
  } catch (error) {
    // Put the message back to edit and resend.
    turns.value.pop();
    prompt.value = turn.text;
    image.value = turn.image;
    imageUrl.value = turn.imageUrl;
    toast.error('Could not write it', { description: errorMessage(error, 'Please try again.') });
  } finally {
    busy.value = false;
  }

  await scrollToEnd();
  focusReply();
};

const use = (draft: AiDraft) => {
  emit('apply', draft);
  open.value = false;
};

const revokeTurnImages = () => {
  turns.value.forEach((turn) => {
    if (turn.role === 'user' && turn.imageUrl) URL.revokeObjectURL(turn.imageUrl);
  });
};

const startOver = () => {
  revokeTurnImages();
  turns.value = [];
  prompt.value = '';
  setImage(null);
};

onBeforeUnmount(() => {
  revokeTurnImages();
  setImage(null);
});
</script>
