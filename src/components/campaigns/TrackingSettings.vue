<template>
  <Card class="gap-0 p-6">
    <h2 class="font-heading text-base font-medium">Tracking</h2>
    <p class="mt-1 mb-5 text-sm text-muted-foreground">For this campaign. New campaigns start with the settings of the last one sent.</p>

    <div class="flex flex-col gap-5">
      <div v-for="option in OPTIONS" :key="option.key" class="flex items-start gap-3">
        <Switch :id="`tracking-${option.key}`" :model-value="tracking[option.key]" class="mt-0.5" @update:model-value="(on) => patch({ [option.key]: on })" />
        <div>
          <Label :for="`tracking-${option.key}`">{{ option.label }}</Label>
          <p class="mt-1 text-sm text-muted-foreground">{{ option.hint }}</p>
        </div>
      </div>

      <div v-if="tracking.utm" class="flex flex-col gap-4 sm:pl-11">
        <div class="grid gap-4 sm:grid-cols-2">
          <Field v-for="tag in TAGS" :key="tag.key">
            <FieldLabel :for="`tracking-${tag.key}`">
              {{ tag.label }}
              <span class="font-normal text-muted-foreground">{{ tag.key }}</span>
            </FieldLabel>
            <Input
              :id="`tracking-${tag.key}`"
              :model-value="tracking[tag.key] ?? ''"
              maxlength="100"
              :placeholder="placeholders[tag.key]"
              @update:model-value="(value) => patch({ [tag.key]: String(value) || null })"
            />
          </Field>
        </div>
        <div class="rounded-xl bg-muted/60 px-4 py-3">
          <span class="block text-xs text-muted-foreground">Example link</span>
          <span class="mt-1 block text-xs leading-5 break-all">{{ exampleUrl }}</span>
        </div>
      </div>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Card } from '@/components/ui/card';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { CampaignTracking } from '@/services/campaignService';

/** The Tracking card of the Review step: clicks, opens and UTM tags. */
const props = defineProps<{ campaignName: string; bodyHtml: string }>();
const tracking = defineModel<CampaignTracking>({ required: true });

const OPTIONS = [
  {
    key: 'clicks',
    label: 'Track link clicks',
    hint: 'Links go through your own address first, then on to the page. The most reliable sign of interest. The unsubscribe link stays direct; we only count visits to our own unsubscribe page.',
  },
  {
    key: 'opens',
    label: 'Track opens',
    hint: 'Adds an invisible image. Apple Mail and some image proxies load it without anyone reading, so opens are always an estimate.',
  },
  {
    key: 'utm',
    label: 'Add UTM tags to links',
    hint: 'So Google Analytics and similar tools show visits from this campaign. Links that already have UTM tags are left as they are.',
  },
] as const;

const TAGS = [
  { key: 'utm_source', label: 'Source' },
  { key: 'utm_medium', label: 'Medium' },
  { key: 'utm_campaign', label: 'Campaign' },
  { key: 'utm_content', label: 'Content' },
] as const;

const patch = (change: Partial<CampaignTracking>) => (tracking.value = { ...tracking.value, ...change });

/** What an empty field stands for, as on the server (CampaignTracking.php). */
const placeholders = computed(() => ({
  utm_source: 'shopify-crm',
  utm_medium: 'email',
  utm_campaign: props.campaignName.normalize('NFKD').toLowerCase().replace(/[^a-z0-9\s_-]/g, '').trim().replace(/[\s_-]+/g, '-') || 'campaign',
  utm_content: 'optional',
}));

/** The email's first link with its tags, or a made-up one. */
const exampleUrl = computed(() => {
  const links = [...new DOMParser().parseFromString(props.bodyHtml, 'text/html').querySelectorAll('a')].map((link) => link.getAttribute('href') ?? '');
  const url = links.find((href) => /^https?:\/\//i.test(href) && !/[?&]utm_[a-z]+=/i.test(href)) ?? 'https://apps.example.com/upgrade';

  const tags = TAGS.map(({ key }) => [key, tracking.value[key]?.trim() || (key === 'utm_content' ? '' : placeholders.value[key])] as const)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  const [address = '', fragment] = url.split(/#(.*)/s);
  return `${address}${address.includes('?') ? '&' : '?'}${tags}${fragment === undefined ? '' : `#${fragment}`}`;
});
</script>
