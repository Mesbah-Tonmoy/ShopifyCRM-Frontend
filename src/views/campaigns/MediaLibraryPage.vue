<template>
  <div @dragover.prevent @drop.prevent="onDrop">
    <PageHeader title="Media library" description="Every image added to a campaign is kept here, ready to use again.">
      <template v-if="canManage" #actions>
        <Button :disabled="uploading > 0" @click="fileInput?.click()">
          <Spinner v-if="uploading > 0" />
          <Upload v-else />
          {{ uploading > 0 ? 'Uploading…' : 'Upload images' }}
        </Button>
        <input ref="fileInput" type="file" multiple :accept="IMAGE_TYPES" class="hidden" @change="onFiles" />
      </template>
    </PageHeader>

    <div class="mb-4 flex flex-wrap items-center gap-3">
      <SearchInput v-model="search" placeholder="Search images" container-class="w-full sm:w-72" />
      <SelectInput v-model="usage" :options="USAGE_OPTIONS" select-class="w-44" aria-label="Usage" />
      <span v-if="page" class="ml-auto text-sm text-muted-foreground">{{ plural(page.total, 'image') }}</span>
    </div>

    <div class="flex flex-wrap items-start gap-6">
      <div class="min-w-0 flex-[999_1_24rem]">
        <AppAlert v-if="failed" tone="danger" title="Could not load the images">
          <Button variant="outline" size="sm" class="mt-2" @click="reload()"><RotateCcw />Try again</Button>
        </AppAlert>

        <div v-else-if="!page" class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          <Skeleton v-for="i in 10" :key="i" class="aspect-[4/3] rounded-xl" />
        </div>

        <template v-else-if="page.data.length">
          <MediaGrid
            :items="page.data"
            :selected="selected?.id ?? null"
            :class="cn('transition-opacity lg:grid-cols-4 2xl:grid-cols-5', loading && 'opacity-60')"
            @select="select"
          />
          <AppPagination
            v-if="page.last_page > 1"
            class="mt-6 rounded-xl border"
            :current-page="page.current_page"
            :last-page="page.last_page"
            :per-page="page.per_page"
            :total="page.total"
            :from="page.from"
            :to="page.to"
            item-label="images"
            :per-page-options="[]"
            @update:current-page="reload"
          />
        </template>

        <Card v-else class="p-0">
          <Empty class="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon"><Images /></EmptyMedia>
              <EmptyTitle>{{ filtered ? 'No images match' : 'No images yet' }}</EmptyTitle>
              <EmptyDescription>
                {{ filtered ? 'Try another search or filter.' : 'Upload one here, or add images while writing a campaign. They are kept here.' }}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      </div>

      <Card v-if="selected" ref="details" class="min-w-0 flex-[1_1_20rem] gap-0 overflow-hidden p-0 lg:sticky lg:top-0">
        <div class="bg-muted"><img :src="selected.url" :alt="selected.alt ?? ''" class="max-h-64 w-full object-contain" /></div>
        <div class="flex flex-col gap-5 p-5">
          <div class="flex items-start gap-2">
            <div class="min-w-0 flex-1 text-sm text-muted-foreground">
              <h2 class="font-heading text-base font-medium break-all text-foreground">{{ selected.filename }}</h2>
              <p class="mt-1">{{ selected.width }} × {{ selected.height }} pixels, {{ fileSize(selected.size) }}</p>
              <p>Added {{ formatDate(selected.created_at) }}{{ selected.uploaded_by ? ` by ${selected.uploaded_by.name}` : '' }}</p>
            </div>
            <Button variant="ghost" size="icon-sm" aria-label="Close details" @click="selectedId = null"><X /></Button>
          </div>

          <Field>
            <FieldLabel for="media-alt">Alternative text</FieldLabel>
            <Input id="media-alt" v-model="alt" maxlength="255" placeholder="What the image shows" :disabled="!canManage" @change="saveAlt" />
            <FieldDescription>Read aloud, and shown while images are blocked. Used the next time you add the image.</FieldDescription>
          </Field>

          <div class="flex flex-col gap-2 text-sm">
            <h3 class="font-medium">Used in</h3>
            <p v-if="!selected.used_in.length" class="text-muted-foreground">Not used in any campaign.</p>
            <ul v-else class="flex flex-col gap-1.5">
              <li v-for="campaign in selected.used_in" :key="campaign.id" class="flex items-center gap-2">
                <Send v-if="campaign.sent" class="size-3.5 shrink-0 text-muted-foreground" />
                <PencilLine v-else class="size-3.5 shrink-0 text-muted-foreground" />
                <RouterLink :to="{ name: campaign.sent || !canManage ? 'campaign-detail' : 'campaign-edit', params: { id: campaign.id } }" class="min-w-0 truncate underline-offset-4 hover:underline">
                  {{ campaign.name }}
                </RouterLink>
                <span class="text-muted-foreground">{{ campaign.sent ? 'sent' : 'draft' }}</span>
              </li>
            </ul>
          </div>

          <div class="flex flex-wrap gap-2">
            <Button variant="outline" @click="copyText(selected.url, 'Address')"><Link />Copy address</Button>
            <Button v-if="canManage" variant="outline" class="text-destructive hover:text-destructive" @click="remove(selected)"><Trash2 />Delete</Button>
          </div>
        </div>
      </Card>
    </div>

    <MediaInUseDialog v-model="inUse" :busy="busy" @hide="(item) => settle(() => hide(item))" @delete="(item) => settle(() => destroy(item, true))" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { Images, Link, PencilLine, RotateCcw, Send, Trash2, Upload, X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import AppPagination from '@/components/common/AppPagination.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SearchInput from '@/components/common/SearchInput.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import MediaGrid from '@/components/campaigns/MediaGrid.vue';
import MediaInUseDialog from '@/components/campaigns/MediaInUseDialog.vue';
import { plural } from '@/components/campaigns/campaignMeta';
import { IMAGE_TYPES, imagesIn, useMediaLibrary } from '@/composables/useMediaLibrary';
import { campaignService, type MediaItem } from '@/services/campaignService';
import { useAuthStore } from '@/stores/auth';
import { copyText } from '@/utils/clipboard';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

/** The images campaigns use: what each is, where it is used, and taking it out. */
const USAGE_OPTIONS: { value: 'used' | 'unused' | null; label: string }[] = [
  { value: null, label: 'All images' },
  { value: 'used', label: 'In use' },
  { value: 'unused', label: 'Not used' },
];

const canManage = useAuthStore().hasPermission('campaigns.manage');
const { page, loading, failed, uploading, inUse, load, upload, replace, remove, destroy, hide } = useMediaLibrary();

const search = ref('');
const usage = ref<'used' | 'unused' | null>(null);
const filtered = computed(() => !!search.value.trim() || !!usage.value);

const details = ref<InstanceType<typeof Card> | null>(null);
const selectedId = ref<number | null>(null);
const selected = computed(() => page.value?.data.find((item) => item.id === selectedId.value) ?? null);
const select = async (item: MediaItem) => {
  selectedId.value = item.id === selectedId.value ? null : item.id;
  await nextTick();
  // On a phone the details come after the images.
  details.value?.$el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
};
const alt = ref('');
watch(selected, (item, before) => {
  if (item?.id !== before?.id) alt.value = item?.alt ?? '';
});

const reload = (number = 1) => load({ search: search.value.trim(), usage: usage.value, page: number, per_page: 40 });

let searchTimer: number | undefined;
watch(search, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => reload(), 300);
});
onBeforeUnmount(() => window.clearTimeout(searchTimer));
watch(usage, () => reload());
onMounted(() => reload());

const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

const fileInput = ref<HTMLInputElement | null>(null);
const add = async (files: File[]) => {
  if (!files.length) return;
  const last = await upload(files);
  if (last) selectedId.value = last.id;
};
const onFiles = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  add(files);
};
const onDrop = (event: DragEvent) => {
  if (canManage) add(imagesIn(event.dataTransfer));
};

const saveAlt = async () => {
  const item = selected.value;
  if (!item) return;
  try {
    const { data } = await campaignService.updateMedia(item.id, { alt: alt.value.trim() || null });
    replace(data);
    toast.success('Alternative text saved');
  } catch (error) {
    toast.error('Could not save it', { description: errorMessage(error, 'Please try again.') });
  }
};

const busy = ref(false);
const settle = async (task: () => Promise<boolean>) => {
  busy.value = true;
  if (await task()) inUse.value = null;
  busy.value = false;
};
</script>
