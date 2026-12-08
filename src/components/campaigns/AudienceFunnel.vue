<template>
  <Card class="gap-3 px-4 py-4">
    <div class="flex items-center gap-2">
      <span class="text-sm font-semibold">Who gets it</span>
      <Spinner v-if="loading" class="size-3.5 text-muted-foreground" />
    </div>

    <p v-if="failed" class="text-sm text-muted-foreground">Could not count the audience. It will be counted again when you change it.</p>
    <p v-else-if="!preview" class="text-sm text-muted-foreground">Counting…</p>
    <dl v-else class="flex flex-col gap-1.5 text-sm">
      <div class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Installations matched</dt>
        <dd class="tabular-nums">{{ formatCount(preview.installations) }}</dd>
      </div>
      <div v-if="preview.no_email" class="flex justify-between gap-4">
        <dt class="text-muted-foreground">No usable email</dt>
        <dd class="tabular-nums text-muted-foreground">−{{ formatCount(preview.no_email) }}</dd>
      </div>
      <div v-if="preview.duplicates" class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Same merchant, merged</dt>
        <dd class="tabular-nums text-muted-foreground">−{{ formatCount(preview.duplicates) }}</dd>
      </div>
      <div v-if="preview.suppressed" class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Unsubscribed</dt>
        <dd class="tabular-nums text-muted-foreground">−{{ formatCount(preview.suppressed) }}</dd>
      </div>
      <Separator class="my-1" />
      <div class="flex justify-between gap-4 font-semibold">
        <dt>Will receive this</dt>
        <dd class="tabular-nums">{{ formatCount(preview.will_receive) }}</dd>
      </div>
    </dl>

    <template v-if="showSample && preview && preview.sample.length">
      <Separator class="my-1" />
      <span class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">First stores</span>
      <ul class="flex flex-col gap-2">
        <li v-for="store in preview.sample" :key="store.installation_id" class="flex min-w-0 flex-col text-sm">
          <span class="truncate font-medium">{{ store.store_name || store.store_url }}</span>
          <span class="truncate text-xs text-muted-foreground">
            {{ store.email }} · {{ store.app_names }}{{ store.plan_name ? ` · ${store.plan_name}` : '' }}{{ store.is_active ? '' : ' · uninstalled' }}
          </span>
        </li>
      </ul>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import type { AudiencePreview } from '@/services/campaignService';
import { formatCount } from './campaignMeta';

/** "1,284 installations → … → 1,083 will receive this", and optionally the first stores. */
withDefaults(defineProps<{ preview: AudiencePreview | null; loading?: boolean; failed?: boolean; showSample?: boolean }>(), {
  loading: false,
  failed: false,
  showSample: false,
});
</script>
