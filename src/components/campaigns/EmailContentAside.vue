<template>
  <aside class="flex min-w-0 flex-[1_1_22rem] flex-col gap-4 lg:sticky lg:top-0">
    <DesignToolbar v-if="showsDesign && design.state.versions.length" :design="design" :content="content" :audience="audience" @countdown="editCountdown()" />
    <EmailPreviewFrame :html="html" :subject="subject" :sample-label="sampleLabel" :loading="loading || !!design.active" :clickable-images="canReplace" @image="replaceImage" @countdown="editCountdown" />
    <p v-if="canReplace && hint" class="text-sm text-muted-foreground">{{ hint }}</p>
    <MediaPickerDialog ref="picker" />
    <CountdownDialog ref="countdown" />
  </aside>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { altOf } from '@/composables/useMediaLibrary';
import type { CampaignAudience } from '@/services/campaignService';
import { escapeHtml } from '@/utils/confirm';
import { toast } from '@/utils/toast';
import CountdownDialog from './CountdownDialog.vue';
import DesignToolbar from './DesignToolbar.vue';
import EmailPreviewFrame from './EmailPreviewFrame.vue';
import MediaPickerDialog from './MediaPickerDialog.vue';
import { editDesignCountdown } from './countdown';
import type { EmailContentForm } from './emailContent';

/** Next to the content fields: the preview, and for a design its versions and HTML. */
const props = defineProps<{
  design: EmailDesign;
  content: EmailContentForm;
  audience: CampaignAudience;
  /** The rendered email, from useEmailPreview. */
  html: string;
  subject?: string | null;
  sampleLabel?: string | null;
  loading?: boolean;
}>();

const IMAGE = /<img\b[^>]*>/gi;

const picker = ref<InstanceType<typeof MediaPickerDialog> | null>(null);
const showsDesign = computed(() => props.content.content_mode === 'template');
const canReplace = computed(() => showsDesign.value && !!props.design.current && !props.design.active && !props.design.working);
const hint = computed(() => {
  const hasImages = /<img\b/i.test(props.content.template_html);
  if (props.design.state.countdowns.length) return hasImages ? 'Click an image to replace it, or the countdown to change it.' : 'Click the countdown to change it.';
  return hasImages ? 'Click an image to replace it.' : '';
});

const countdown = ref<InstanceType<typeof CountdownDialog> | null>(null);
const editCountdown = (id?: string) => editDesignCountdown(countdown.value, props.design, id);

/** The design with another image in place of its nth one, as a new version. */
const replaceImage = async (index: number) => {
  const before = props.content.template_html;
  if (!before.match(IMAGE)?.[index]) return;
  const item = await picker.value?.pick();
  if (!item) return;

  let position = -1;
  const html = before.replace(IMAGE, (tag) => {
    if (++position !== index) return tag;
    const alt = `alt="${escapeHtml(altOf(item))}"`;
    // A fixed height was made for the other image's shape.
    const next = tag.replace(/\ssrc="[^"]*"/i, () => ` src="${item.url}"`).replace(/\sheight="[^"]*"/i, '');
    return /\salt="[^"]*"/i.test(next) ? next.replace(/\salt="[^"]*"/i, () => ` ${alt}`) : next.replace(/^<img/i, () => `<img ${alt}`);
  });
  if (await props.design.save(html, 'Image replaced')) toast.success('Image replaced');
};
</script>
