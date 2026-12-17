<template>
  <Dialog v-model:open="open">
    <DialogContent class="flex max-h-[90vh] flex-col sm:max-w-3xl" @dragover.prevent @drop.prevent="onDrop">
      <DialogHeader class="flex-row flex-wrap items-center gap-3 pr-10">
        <DialogTitle class="mr-auto">Media library</DialogTitle>
        <DialogDescription class="sr-only">Pick an image, or upload one.</DialogDescription>
        <Button variant="outline" size="sm" :disabled="uploading > 0" @click="fileInput?.click()">
          <Spinner v-if="uploading > 0" />
          <Upload v-else />
          Upload
        </Button>
        <input ref="fileInput" type="file" :accept="IMAGE_TYPES" class="hidden" @change="onFile" />
      </DialogHeader>

      <SearchInput v-model="search" placeholder="Search images" />

      <div class="custom-scrollbar -mx-1 min-h-48 flex-1 overflow-auto px-1 py-1">
        <div v-if="!page && loading" class="grid grid-cols-2 gap-4 sm:grid-cols-3"><Skeleton v-for="i in 6" :key="i" class="aspect-[4/3] rounded-xl" /></div>
        <AppAlert v-else-if="failed" tone="danger" title="Could not load the images">
          <Button variant="outline" size="sm" class="mt-2" @click="reload"><RotateCcw />Try again</Button>
        </AppAlert>
        <template v-else-if="page?.data.length">
          <MediaGrid :items="page.data" :selected="selected?.id ?? null" @select="(item) => (selected = item)" @open="use" />
          <p v-if="page.total > page.data.length" class="mt-4 text-center text-sm text-muted-foreground">
            The newest {{ page.data.length }} of {{ page.total }}. Search to find the others.
          </p>
        </template>
        <Empty v-else class="py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Images /></EmptyMedia>
            <EmptyTitle>{{ search.trim() ? 'No images match' : 'No images yet' }}</EmptyTitle>
            <EmptyDescription>{{ search.trim() ? 'Try another search.' : 'Upload one, or drop it here.' }}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Button v-if="selected" variant="ghost" class="text-destructive hover:text-destructive" @click="removeSelected">
          <Trash2 />
          Delete
        </Button>
        <span class="flex-1" />
        <Button variant="outline" @click="open = false">Cancel</Button>
        <Button :disabled="!selected" @click="use(selected!)">Use image</Button>
      </div>

      <MediaInUseDialog v-model="inUse" :busy="busy" @hide="(item) => settle(() => hide(item))" @delete="(item) => settle(() => destroy(item, true))" />
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { Images, RotateCcw, Trash2, Upload } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import { IMAGE_TYPES, imagesIn, useMediaLibrary } from '@/composables/useMediaLibrary';
import type { MediaItem } from '@/services/campaignService';
import MediaGrid from './MediaGrid.vue';
import MediaInUseDialog from './MediaInUseDialog.vue';

/**
 * Pick an image from the library, or add one there:
 *
 *   const item = await picker.value?.pick();   // null when cancelled
 */
const open = ref(false);
const search = ref('');
const selected = ref<MediaItem | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const busy = ref(false);
const { page, loading, failed, uploading, inUse, load, upload, remove, destroy, hide } = useMediaLibrary();

let answer: ((item: MediaItem | null) => void) | null = null;

const reload = () => load({ search: search.value.trim(), per_page: 60 });

const pick = (): Promise<MediaItem | null> => {
  answer?.(null);
  selected.value = null;
  search.value = '';
  open.value = true;
  reload();
  return new Promise((resolve) => (answer = resolve));
};

defineExpose({ pick });

const finish = (item: MediaItem | null) => {
  answer?.(item);
  answer = null;
};

const use = (item: MediaItem) => {
  finish(item);
  open.value = false;
};

watch(open, (isOpen) => {
  if (!isOpen) finish(null);
});
onBeforeUnmount(() => finish(null));

let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  if (open.value) searchTimer = window.setTimeout(reload, 300);
});
onBeforeUnmount(() => window.clearTimeout(searchTimer));

const add = async (files: File[]) => {
  const item = await upload(files.slice(0, 1));
  if (item) selected.value = item;
};

const onFile = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  add(files);
};

const onDrop = (event: DragEvent) => add(imagesIn(event.dataTransfer));

const removeSelected = async () => {
  if (await remove(selected.value!)) selected.value = null;
};

const settle = async (task: () => Promise<boolean>) => {
  busy.value = true;
  if (await task()) {
    inUse.value = null;
    selected.value = null;
  }
  busy.value = false;
};
</script>
