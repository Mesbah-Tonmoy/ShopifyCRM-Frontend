<template>
  <div class="flex flex-wrap items-center gap-2 pr-10">
    <h2 class="mr-auto font-heading text-base font-medium">Edit HTML</h2>
    <Tabs v-model="view" class="lg:hidden">
      <TabsList>
        <TabsTrigger value="code">Code</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>
    </Tabs>
    <VariablePicker @pick="insert" />
    <Button variant="outline" size="sm" @click="addImage"><ImagePlus />Image</Button>
    <Button variant="outline" size="sm" @click="editCountdown"><Timer />Countdown</Button>
  </div>

  <div class="flex min-h-0 flex-1 gap-4">
    <div :class="cn('min-h-0 min-w-0 flex-1 flex-col lg:flex', view === 'code' ? 'flex' : 'hidden')">
      <HtmlCodeEditor ref="code" v-model="text" />
    </div>
    <div :class="cn('min-h-0 min-w-0 flex-1 flex-col gap-3 lg:flex', view === 'preview' ? 'flex' : 'hidden')">
      <div class="flex items-center gap-2">
        <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Live preview</h3>
        <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
        <PreviewWidthToggle v-model="width" class="ml-auto" />
      </div>
      <div ref="previewBox" class="min-h-0 flex-1 overflow-hidden rounded-xl border">
        <ScaledEmailFrame :html="rendered?.html ?? ''" :mode="width" :height="previewHeight" />
      </div>
    </div>
  </div>

  <AppAlert v-if="rendered?.removed?.length" tone="warning">
    Removed for safety: {{ rendered.removed.join(', ') }}. Emails can't run scripts or forms, so these are left out when you save.
  </AppAlert>

  <div class="flex flex-wrap items-center gap-2">
    <p class="min-w-0 flex-[1_1_18rem] text-muted-foreground">Saving makes a new version. AI changes after that start from your version.</p>
    <Button variant="outline" @click="emit('cancel')">Cancel</Button>
    <Button :disabled="!changed || saving" @click="emit('save', text)">
      <Spinner v-if="saving" />
      Save as version {{ nextVersion }}
    </Button>
  </div>

  <MediaPickerDialog ref="picker" />
  <CountdownDialog ref="countdown" />
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { useElementSize } from '@vueuse/core';
import { ImagePlus, Timer } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppAlert from '@/components/common/AppAlert.vue';
import { useEmailPreview } from '@/composables/useEmailPreview';
import { altOf } from '@/composables/useMediaLibrary';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { campaignService, type CampaignAudience, type CountdownConfig } from '@/services/campaignService';
import { escapeHtml } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import CountdownDialog from './CountdownDialog.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import PreviewWidthToggle from './PreviewWidthToggle.vue';
import ScaledEmailFrame from './ScaledEmailFrame.vue';
import VariablePicker from './VariablePicker.vue';
import { countdownMark, findCountdown } from './countdown';
import type { EmailContentForm } from './emailContent';

/** The inside of HtmlEditorDialog: code on the left, the email on the right. */
const props = defineProps<{ design: EmailDesign; html: string; nextVersion: number; saving: boolean; content: EmailContentForm; audience: CampaignAudience }>();
const emit = defineEmits<{ save: [html: string]; cancel: [] }>();

// The code editor is large; it is loaded the first time it is needed.
const HtmlCodeEditor = defineAsyncComponent(() => import('./HtmlCodeEditor.vue'));

const text = ref(props.html);
const changed = computed(() => text.value !== props.html);
defineExpose({ changed });

const view = ref<string>('code');
const width = ref<'desktop' | 'mobile'>('desktop');
const previewBox = ref<HTMLElement | null>(null);
const { height: boxHeight } = useElementSize(previewBox);
const previewHeight = computed(() => Math.max(200, Math.round(boxHeight.value)));

const { rendered, loading, refresh } = useEmailPreview(() => ({ ...props.content, content_mode: 'template', template_html: text.value, audience: props.audience }));
onMounted(refresh);

const code = ref<{ insert: (value: string) => void; replace: (before: string, after: string) => void } | null>(null);
const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);
const insert = (value: string) => {
  view.value = 'code';
  code.value?.insert(value);
};

const addImage = async () => {
  const item = await picker.value?.pick();
  if (!item) return;
  const shown = Math.min(item.width, 600);
  insert(`<img src="${item.url}" alt="${escapeHtml(altOf(item))}" width="${shown}" style="display:block;width:100%;max-width:${shown}px;height:auto">`);
};

/* -- Countdown: its settings are kept apart, and the HTML only says where it goes -- */
const countdown = ref<InstanceType<typeof CountdownDialog> | null>(null);
/** Made here, so the design does not know them yet. */
const made = new Map<string, CountdownConfig>();

const editCountdown = () => {
  const found = findCountdown(text.value);
  const config = found && (made.get(found.id) ?? props.design.state.countdowns.find(({ id }) => id === found.id)?.config);
  const put = (mark: string) => (found ? code.value?.replace(found.mark, mark) : insert(mark));

  countdown.value?.edit(config ?? null, {
    save: async (next) => {
      try {
        const { data } = await campaignService.createCountdown(props.design.campaignId!, next);
        made.set(data.id, next);
        put(countdownMark(data.id));
        return true;
      } catch (error) {
        toast.error('Could not save the countdown', { description: errorMessage(error, 'Please try again.') });
        return false;
      }
    },
    remove: found
      ? async () => {
          put('');
          return true;
        }
      : undefined,
  });
};
</script>
