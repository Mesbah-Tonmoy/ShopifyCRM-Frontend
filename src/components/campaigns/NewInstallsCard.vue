<template>
  <Card class="gap-0 p-6">
    <h2 class="font-heading text-base font-medium">New installs</h2>
    <p class="mt-1 mb-5 text-sm text-muted-foreground">Stores that install your apps after this has gone out.</p>

    <div class="flex items-start gap-3">
      <Switch id="new-installs" :model-value="settings !== null" class="mt-0.5" @update:model-value="toggle" />
      <div>
        <Label for="new-installs">Also send this to stores that install later</Label>
        <p class="mt-1 text-sm text-muted-foreground">
          For stores that match the same audience. Each gets it once. You can also turn this on later, from the campaign's page.
        </p>
      </div>
    </div>

    <div v-if="settings" class="mt-5 flex flex-col gap-5 sm:pl-11">
      <NewInstallOptions v-model="settings" :error="error" />
      <AppAlert v-if="endWarning" tone="warning">{{ endWarning }} You can clear that date in Audience.</AppAlert>
      <CountdownEndAlert v-if="countdownEnds" v-model="settings" :ends="countdownEnds" />
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import AppAlert from '@/components/common/AppAlert.vue';
import type { CampaignAudience, NewInstallSettings } from '@/services/campaignService';
import CountdownEndAlert from './CountdownEndAlert.vue';
import NewInstallOptions from './NewInstallOptions.vue';
import { audienceEndWarning, defaultNewInstalls } from './newInstalls';

/** The New installs card of the Review step. */
const props = defineProps<{ audience: CampaignAudience; error?: string; countdownEnds?: { on: string; at: string } | null }>();
const settings = defineModel<NewInstallSettings | null>({ required: true });

// Switching off and on again keeps what was picked.
let last = settings.value;
const toggle = (on: boolean) => {
  if (!on) last = settings.value;
  settings.value = on ? (last ?? defaultNewInstalls()) : null;
};

const endWarning = computed(() => audienceEndWarning(props.audience));
</script>
