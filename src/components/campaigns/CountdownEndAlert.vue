<template>
  <AppAlert v-if="tooLate" tone="warning">
    {{ ended ? `The countdown in this email ended on ${formatDay(ends.on)}.` : `The countdown in this email ends on ${formatDay(ends.on)}.` }}
    Stores that get it later see an offer that is over.
    <div v-if="lastDay">
      <Button variant="outline" size="sm" class="mt-3 text-foreground" @click="settings = { ...settings, stop_on: lastDay, timezone: browserTimezone }">
        Stop after {{ formatDay(lastDay) }}
      </Button>
    </div>
  </AppAlert>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Button } from '@/components/ui/button';
import AppAlert from '@/components/common/AppAlert.vue';
import type { NewInstallSettings } from '@/services/campaignService';
import { browserTimezone } from '@/utils/timezone';
import { lastOfferDay } from './countdown';
import { formatDay } from './newInstalls';

/** Automatic sending that would go on after the email's countdown is over. */
const props = defineProps<{ ends: { on: string; at: string } }>();
const settings = defineModel<NewInstallSettings>({ required: true });

const ended = computed(() => new Date(props.ends.at).getTime() <= Date.now());
const lastDay = computed(() => lastOfferDay(props.ends.at));
const tooLate = computed(() => !lastDay.value || settings.value.stop_on === null || settings.value.stop_on > lastDay.value);
</script>
