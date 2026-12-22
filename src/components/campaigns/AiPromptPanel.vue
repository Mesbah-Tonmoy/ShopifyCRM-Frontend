<template>
  <Empty v-if="aiAvailable === false" class="min-h-0 flex-1 rounded-xl border border-dashed py-12">
    <EmptyHeader>
      <EmptyMedia variant="icon"><Sparkles /></EmptyMedia>
      <EmptyTitle>Connect OpenAI to use the AI prompt</EmptyTitle>
      <EmptyDescription>Add an API key and pick a model on the Integrations page. The Code tab works without it.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent v-if="authStore.hasPermission('integrations.view')">
      <Button @click="router.push({ name: 'integrations' })">Open Integrations</Button>
    </EmptyContent>
  </Empty>

  <div v-else-if="aiAvailable === undefined || (hasCampaign && !design.loaded && !design.failed)" class="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-dashed py-16">
    <Spinner class="size-5 text-muted-foreground" />
  </div>

  <AppAlert v-else-if="design.failed" tone="danger" title="Could not load the conversation">
    <Button variant="outline" size="sm" class="mt-2" @click="design.refresh()"><RotateCcw />Try again</Button>
  </AppAlert>

  <template v-else>
    <ol v-if="thread.length" ref="threadBox" class="custom-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1" aria-label="Conversation" aria-live="polite">
      <template v-for="item in thread" :key="item.key">
        <li v-if="item.kind === 'edit'" class="flex flex-col items-start gap-3">
          <p class="text-sm leading-6">{{ item.first ? 'You wrote the code. I work from it from here on.' : 'You edited the code. I work from your version from here on.' }}</p>
          <VersionChip :version="item.version" :current="design.state.version_id" :disabled="locked" @use="editor.use" />
        </li>

        <template v-else>
          <li class="ml-auto flex max-w-[85%] flex-col items-end gap-2">
            <div v-if="item.run.images.length" class="flex flex-wrap justify-end gap-2">
              <img v-for="image in item.run.images" :key="image.id" :src="image.url" :alt="image.alt ?? image.filename" :title="image.filename" class="h-20 max-w-40 rounded-lg border object-cover" />
            </div>
            <span v-if="item.run.countdown" class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm"><Timer class="size-4 text-muted-foreground" />Countdown to {{ formatDay(item.run.countdown.date) }}</span>
            <p v-if="item.run.prompt" class="rounded-2xl bg-muted px-4 py-2.5 text-sm break-words whitespace-pre-wrap">{{ item.run.prompt }}</p>
          </li>

          <li v-if="item.run.status === 'completed'" class="flex flex-col items-start gap-3">
            <p class="text-sm leading-6 break-words">{{ item.run.message }}<template v-if="item.run.id === design.filledBy"> The subject and preview text are filled in too.</template></p>
            <div v-if="item.run.id === latest?.id && suggestion" class="flex w-full flex-wrap items-center gap-2 rounded-xl border px-3 py-2">
              <span class="min-w-0 flex-1 text-sm break-words"><span class="text-muted-foreground">Suggested subject: </span>{{ suggestion.subject }}</span>
              <Button variant="outline" size="sm" @click="useSuggestion">Use it</Button>
            </div>
            <div v-if="item.version" class="flex max-w-full flex-wrap items-center gap-2">
              <VersionChip :version="item.version" :current="design.state.version_id" :disabled="locked" @use="editor.use" />
              <Button v-if="item.version.id === design.state.version_id && !editor.dirty && !locked" variant="ghost" size="sm" class="text-muted-foreground" @click="editor.see(item.version.id)">
                <CodeXml />{{ seeLabel(item.version.id) }}
              </Button>
            </div>
          </li>

          <li v-else-if="item.run.status === 'failed'">
            <AppAlert tone="danger" title="The design could not be generated">
              <p>{{ sentence(item.run.error ?? '') }} Your prompt is kept, and the current design has not changed.</p>
              <Button v-if="item.run.id === latest?.id" variant="outline" size="sm" class="mt-3 text-foreground" :disabled="locked" @click="again(item.run)"><RotateCcw />Try again</Button>
            </AppAlert>
          </li>

          <li v-else-if="item.run.status === 'cancelled'" class="text-sm text-muted-foreground">Stopped. The design has not changed.</li>

          <li v-else class="flex items-center gap-3 text-sm text-muted-foreground">
            <Spinner />
            {{ item.run.status === 'queued' ? 'Waiting to start…' : 'Writing the email. This can take a few minutes; you can leave this page.' }}
          </li>
        </template>
      </template>
    </ol>

    <div v-else class="custom-scrollbar flex min-h-0 flex-1 flex-col items-center gap-2 overflow-y-auto px-2 py-4 text-center">
      <span class="mt-auto mb-2 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Sparkles class="size-4" /></span>
      <p class="text-base font-medium">{{ editor.blank ? 'What is the email about?' : 'What should change?' }}</p>
      <p class="max-w-sm text-muted-foreground">
        {{ editor.blank
          ? 'Describe it in your own words. The AI writes the code, with a footer, and you see it in the preview.'
          : 'Say it in your own words. The AI works on the code you have now.' }}
      </p>
      <div class="mt-3 mb-auto flex flex-col items-center gap-2">
        <button v-for="idea in ideas" :key="idea" type="button" :class="IDEA" @click="takeIdea(idea)">{{ idea }}</button>
      </div>
    </div>

    <p class="flex items-start gap-2 text-muted-foreground" role="status">
      <CodeXml class="mt-0.5 size-4 shrink-0" />
      <span>{{ startsFrom }}</span>
    </p>

    <div
      :class="cn(
        'rounded-2xl border border-input bg-background transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
        dragging && 'border-ring ring-3 ring-ring/50',
      )"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <div v-if="images.length || uploading" class="flex flex-wrap gap-2 px-3 pt-3">
        <div v-for="image in images" :key="image.id" class="relative">
          <img :src="image.url" :alt="image.alt ?? image.filename" :title="image.filename" class="size-16 rounded-xl border object-cover" />
          <button
            type="button"
            class="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            :aria-label="`Remove ${image.filename}`"
            @click="images = images.filter((other) => other.id !== image.id)"
          >
            <X class="size-3" />
          </button>
        </div>
        <div v-for="i in uploading" :key="`uploading-${i}`" class="flex size-16 items-center justify-center rounded-xl border"><Spinner class="text-muted-foreground" /></div>
      </div>

      <div v-if="countdown" class="flex px-3 pt-3">
        <div class="flex items-center rounded-full border text-sm">
          <button type="button" class="flex items-center gap-2 rounded-l-full py-1.5 pr-1 pl-3 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50" title="Change the countdown" @click="addCountdown">
            <Timer class="size-4 text-muted-foreground" />Countdown to {{ formatDay(countdown.date) }}
          </button>
          <button type="button" class="rounded-r-full py-2 pr-3 pl-1.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50" aria-label="Remove the countdown" @click="countdown = null"><X class="size-4" /></button>
        </div>
      </div>

      <textarea
        ref="promptBox"
        v-model="prompt"
        class="field-sizing-content block max-h-40 w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-sm leading-6 outline-none placeholder:text-muted-foreground"
        :class="editor.blank ? 'min-h-24' : 'min-h-12'"
        maxlength="4000"
        aria-label="Describe the email"
        :placeholder="!editor.blank ? 'Ask for a change, e.g. a shorter headline, or our new logo at the top' : 'Describe the email: what it is about, who it is for, and what they should do. Add images to use in it, or a screenshot of an email you like.'"
        @paste="onPaste"
        @keydown.enter.exact="onEnter"
      />

      <div class="flex items-center gap-1 px-2 pb-2">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon" aria-label="Add image or countdown" title="Add image or countdown"><Plus class="size-5" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" class="w-60">
            <DropdownMenuItem @select="fileInput?.click()"><Upload />Upload image</DropdownMenuItem>
            <DropdownMenuItem @select="pickImage"><Images />Choose from media library</DropdownMenuItem>
            <DropdownMenuItem :disabled="locked" @select="addCountdown"><Timer />Countdown</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input ref="fileInput" type="file" multiple :accept="IMAGE_TYPES" class="hidden" @change="onFiles" />
        <span class="hidden truncate text-xs text-muted-foreground sm:block">Paste or drop images here</span>
        <span class="flex-1" />
        <Button v-if="design.active" variant="outline" size="icon" aria-label="Stop" title="Stop" :disabled="design.working" @click="design.stop()"><Square class="size-3.5" /></Button>
        <Button v-else size="icon" aria-label="Send" title="Send (Enter)" :disabled="!canSend" @click="send">
          <Spinner v-if="starting" />
          <ArrowUp v-else />
        </Button>
      </div>
    </div>

    <div v-if="thread.length && !design.active && !prompt" class="custom-scrollbar flex shrink-0 gap-2 overflow-x-auto">
      <button v-for="idea in ideas" :key="idea" type="button" :class="cn(IDEA, 'shrink-0 whitespace-nowrap')" @click="takeIdea(idea)">{{ idea }}</button>
    </div>

    <p class="text-muted-foreground">Check links, prices and dates yourself.</p>

    <MediaPickerDialog ref="picker" />
    <CountdownDialog ref="countdownDialog" />
  </template>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, toRefs, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowUp, CodeXml, Images, Plus, RotateCcw, Sparkles, Square, Timer, Upload, X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import type { CodeEditor } from '@/composables/useCodeEditor';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { IMAGE_TYPES, imagesIn, uploadMedia } from '@/composables/useMediaLibrary';
import type { CountdownConfig, DesignRun, DesignVersion } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { toast } from '@/utils/toast';
import CountdownDialog from './CountdownDialog.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import VersionChip from './VersionChip.vue';
import { findCountdown } from './countdown';
import type { EmailContentForm } from './emailContent';
import { formatDay } from './newInstalls';

/**
 * The "AI prompt" tab of the code editor: ask for an email in words and
 * images, then for changes to the code as it is now. The conversation is kept
 * with the campaign, so it is still there tomorrow.
 */
const props = defineProps<{
  design: EmailDesign;
  editor: CodeEditor;
  /** Undefined until it is known. */
  aiAvailable?: boolean;
  /** False for a new campaign that was not saved yet. */
  hasCampaign: boolean;
}>();
/** The page's reactive form: a suggested subject goes in there. */
const content = defineModel<EmailContentForm>({ required: true });

/** Mirrors TemplateWriter::MAX_IMAGES. */
const MAX_IMAGES = 3;
const IDEAS = ['Year-end offer: 40% off yearly plans until December 24, with a countdown', 'Announce our new bundle discounts feature', 'Win back stores that uninstalled'];
const CHANGES = ['Make the button blue', 'Make it shorter', 'Write a new headline'];
const IDEA = 'rounded-full border px-3 py-1.5 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50';

const router = useRouter();
const authStore = useAuthStore();

const { prompt, images, countdown } = toRefs(props.design.draft);
const uploading = ref(0);
const starting = ref(false);
const dragging = ref(false);
const promptBox = ref<HTMLTextAreaElement | null>(null);
const threadBox = ref<HTMLOListElement | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);

const ideas = computed(() => {
  if (props.editor.blank) return IDEAS;
  return [...(props.editor.footer.link ? [] : ['Add a footer']), ...CHANGES, ...(findCountdown(props.editor.text) ? ['Remove the countdown'] : [])];
});
/** What the next request works on. */
const startsFrom = computed(() => {
  const { blank, dirty, nextVersion } = props.editor;
  if (props.design.active) return 'The code is locked until the AI is done.';
  if (blank) return 'There is no code yet. The AI writes it for you, and you can edit it in the Code tab.';
  if (dirty) return `The AI starts from the code as it is now, with your unsaved changes. They are first saved as version ${nextVersion}.`;
  return `The AI changes the code in the Code tab, now version ${props.design.current?.number}.`;
});
const locked = computed(() => !!props.design.active || props.design.working || starting.value);
const canSend = computed(() => !locked.value && !uploading.value && (!!prompt.value.trim() || images.value.length > 0 || !!countdown.value));

/* -- The conversation: requests, and edits made by hand in between -- */
/** Of storeVersion() in CampaignTemplateController.php, now and earlier. */
const EDITED = /^(Code|HTML) edited by hand$/;
type ThreadItem = { key: string; at: string } & ({ kind: 'run'; run: DesignRun; version: DesignVersion | null } | { kind: 'edit'; version: DesignVersion; first: boolean });

const thread = computed<ThreadItem[]>(() => {
  const { runs, versions } = props.design.state;
  return [
    ...runs.map((run) => ({ key: `run-${run.id}`, at: run.created_at, kind: 'run' as const, run, version: versions.find((version) => version.id === run.version_id) ?? null })),
    ...versions
      .filter((version) => version.source === 'user' && EDITED.test(version.note ?? ''))
      .map((version) => ({ key: `version-${version.id}`, at: version.created_at, kind: 'edit' as const, version, first: version.number === 1 })),
  ].sort((a, b) => a.at.localeCompare(b.at));
});
const latest = computed(() => props.design.state.runs[props.design.state.runs.length - 1] ?? null);

watch(
  () => [thread.value.length, latest.value?.status],
  async () => {
    await nextTick();
    threadBox.value?.scrollTo({ top: threadBox.value.scrollHeight });
  },
  { immediate: true },
);

/** OpenAI's own messages do not always end with a full stop. */
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** The last answer's subject, while it differs from what is in the field. */
const suggestion = computed(() => {
  const version = props.design.state.versions.find((item) => item.id === latest.value?.version_id);
  return version?.subject && version.subject !== content.value.subject.trim() ? version : null;
});
const useSuggestion = () => {
  const { subject, preheader } = suggestion.value!;
  content.value.subject = subject!;
  if (!content.value.preheader.trim()) content.value.preheader = preheader ?? '';
};

/* -- What an answer changed -- */
const seeLabel = (versionId: number) => {
  const lines = props.editor.answers.get(versionId)?.length;
  return lines ? `See the ${lines === 1 ? 'changed line' : `${lines} changed lines`}` : 'See the code';
};

/* -- Images -- */
const attach = (item: DesignRun['images'][number]) => {
  if (!images.value.some((image) => image.id === item.id)) images.value.push(item);
};

const addFiles = async (files: File[]) => {
  const room = MAX_IMAGES - images.value.length - uploading.value;
  if (files.length > room) toast.error(`Up to ${MAX_IMAGES} images at a time`);
  for (const file of files.slice(0, Math.max(0, room))) {
    uploading.value++;
    uploadMedia(file).then((item) => {
      uploading.value--;
      if (item) attach(item);
    });
  }
};
const onFiles = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  addFiles(files);
};
const onPaste = (event: ClipboardEvent) => {
  const files = imagesIn(event.clipboardData);
  if (!files.length) return;
  event.preventDefault();
  addFiles(files);
};
const onDrop = (event: DragEvent) => {
  dragging.value = false;
  addFiles(imagesIn(event.dataTransfer));
};
const pickImage = async () => {
  if (images.value.length >= MAX_IMAGES) {
    toast.error(`Up to ${MAX_IMAGES} images at a time`);
    return;
  }
  const item = await picker.value?.pick();
  if (item) attach(item);
};

/* -- Countdown: put in the code at once, or kept with the request while there is none -- */
const countdownDialog = ref<InstanceType<typeof CountdownDialog> | null>(null);
const addCountdown = () => props.editor.editCountdown(countdownDialog.value);

/* -- Asking -- */
const start = async (text: string, mediaIds: number[], withCountdown: CountdownConfig | null): Promise<boolean> => {
  starting.value = true;
  try {
    // Emptied on purpose: a new design, not a change to the one that is saved.
    const fresh = props.editor.blank && !!props.design.current;
    return (await props.editor.ensureCampaign())
      && (await props.editor.keep())
      && (await props.design.generate({ prompt: text, media_ids: mediaIds, subject: content.value.subject, preheader: content.value.preheader, countdown: withCountdown, fresh }));
  } finally {
    starting.value = false;
  }
};

const send = async () => {
  if (!canSend.value) return;
  // Cleared only once it is accepted, so a refusal does not lose it.
  if (await start(prompt.value.trim(), images.value.map((image) => image.id), countdown.value)) {
    prompt.value = '';
    images.value = [];
    countdown.value = null;
  }
};
const again = (run: DesignRun) => start(run.prompt, run.images.map((image) => image.id), run.countdown);

const onEnter = (event: KeyboardEvent) => {
  // Enter also accepts a word while typing Japanese or Bangla, for example.
  if (event.isComposing) return;
  event.preventDefault();
  send();
};

const takeIdea = (idea: string) => {
  prompt.value = idea;
  promptBox.value?.focus();
};
</script>
