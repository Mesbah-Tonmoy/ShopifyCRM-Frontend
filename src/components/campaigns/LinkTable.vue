<template>
  <Card class="gap-0 overflow-hidden py-0">
    <div class="flex flex-wrap items-center gap-3 border-b px-6 py-4">
      <h2 class="mr-auto font-heading text-base font-semibold">Link activity</h2>
      <div class="flex gap-2"><slot name="actions" /></div>
    </div>
    <Table>
      <TableHeader class="bg-muted/50">
        <TableRow>
          <TableHead class="px-6">Top links</TableHead>
          <TableHead class="px-6">Unique clicks</TableHead>
          <TableHead class="px-6">Total clicks</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="row in rows" :key="row.key">
          <TableCell class="w-full px-6 py-4 whitespace-normal">
            <span class="block font-medium">{{ row.label }}</span>
            <span class="block text-xs break-all text-muted-foreground">{{ row.detail }}</span>
          </TableCell>
          <TableCell class="px-6 py-4">
            <Button
              v-if="row.stores"
              variant="link"
              size="sm"
              class="h-auto p-0 font-semibold tabular-nums"
              :aria-label="`${plural(row.stores, 'store')} clicked ${row.label}. Show them.`"
              @click="emit('show', row.key)"
            >
              {{ formatCount(row.stores) }}
              <ArrowRight />
            </Button>
            <span v-else class="text-muted-foreground tabular-nums">0</span>
          </TableCell>
          <TableCell class="px-6 py-4 tabular-nums" :class="!row.clicks && 'text-muted-foreground'">{{ formatCount(row.clicks) }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
    <p v-if="report.automatic_clicks" class="border-t px-6 py-3 text-xs text-muted-foreground">
      {{ plural(report.automatic_clicks, 'click') }} left out: they look automatic, as when a mail scanner opens every link in an email.
    </p>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { CampaignReport } from '@/services/campaignService';
import { formatCount, plural } from './campaignMeta';

/** The links of the email, the most clicked first. A number opens the stores behind it. */
const props = defineProps<{ report: CampaignReport }>();
/** The link to list in the activity log, as its `link` filter. */
const emit = defineEmits<{ show: [link: string] }>();

const rows = computed(() => [
  ...[...props.report.links]
    .sort((a, b) => b.stores - a.stores || b.clicks - a.clicks || a.position - b.position)
    .map((link) => ({ key: String(link.id), label: link.label, detail: link.url, stores: link.stores, clicks: link.clicks })),
  { key: 'unsubscribe', label: 'Unsubscribe link', detail: 'Visits to our own unsubscribe page', ...props.report.unsubscribe_page },
]);
</script>
