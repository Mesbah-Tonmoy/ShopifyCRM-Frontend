<template>
  <div class="flex flex-col gap-3">
    <div class="relative h-96">
      <HtmlCodeEditor v-model="code" label="HTML of the body" />
      <div v-if="!code.trim()" class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
        <p class="text-base font-medium">Paste or write your HTML here</p>
        <p class="max-w-sm text-sm text-muted-foreground">A whole page or a part of one. Images inside the code are saved for you.</p>
      </div>
    </div>

    <AppAlert v-if="code.trim() && removed.length" tone="warning">
      Removed for safety: {{ removed.join(', ') }}. Announcements can't run scripts or forms, so these are left out when you save.
    </AppAlert>
    <FieldError v-if="failed">{{ failed }}</FieldError>

    <template v-if="code.trim()">
      <div class="flex items-center gap-2">
        <h3 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">On the update page</h3>
        <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
      </div>
      <div class="custom-scrollbar max-h-[36rem] overflow-y-auto rounded-xl border bg-white">
        <HtmlFrame :html="body" title="Preview of the body" />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue';
import { FieldError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import HtmlFrame from '@/components/common/HtmlFrame.vue';
import { announcementService } from '@/services/announcementService';
import { errorMessage } from '@/utils/errors';

/**
 * The body as HTML code, with a preview of what is left of it once the
 * server has cleaned it. Images inside the code (data:) come back as files.
 */
const code = defineModel<string>({ required: true });

// The code editor is large; it is loaded the first time it is needed.
const HtmlCodeEditor = defineAsyncComponent(() => import('@/components/common/HtmlCodeEditor.vue'));

const body = ref('');
const removed = ref<string[]>([]);
const loading = ref(false);
const failed = ref('');
let timer: number | undefined;
let request = 0;

const preview = async () => {
  const current = ++request;
  const sent = code.value;
  if (!sent.trim()) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const { data } = await announcementService.previewCode(sent);
    // Something was typed meanwhile, and a newer preview is on its way.
    if (current !== request || code.value !== sent) return;
    body.value = data.body;
    removed.value = data.removed;
    failed.value = '';
    shown = data.html;
    code.value = data.html;
  } catch (error) {
    if (current === request) failed.value = errorMessage(error, 'The preview could not be made. Please try again.');
  } finally {
    if (current === request) loading.value = false;
  }
};

/** The code the preview was made from. */
let shown: string | null = null;
watch(code, (now, before) => {
  window.clearTimeout(timer);
  if (now === shown) return;
  // At once when it is opened or pasted into an empty editor.
  timer = window.setTimeout(preview, before?.trim() ? 600 : 0);
}, { immediate: true });
onBeforeUnmount(() => {
  request++;
  window.clearTimeout(timer);
});
</script>
