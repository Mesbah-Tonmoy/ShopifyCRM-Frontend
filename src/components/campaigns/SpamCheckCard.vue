<template>
  <Card class="flex-row flex-wrap items-center gap-4 p-6">
    <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
      <Spinner v-if="spam.active" />
      <component :is="look.icon" v-else :class="cn('size-4', look.class)" />
    </span>
    <div class="min-w-0 flex-[1_1_11rem] text-sm" aria-live="polite">
      <h2 class="font-heading text-base font-medium">{{ look.title }}</h2>
      <p class="mt-1 text-muted-foreground">{{ look.text }}</p>
    </div>
    <Button variant="outline" :disabled="disabled && !spam.check" @click="go">{{ look.button }}</Button>
  </Card>
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue';
import { CircleCheck, OctagonAlert, ShieldCheck, TriangleAlert } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import type { SpamCheckState } from '@/composables/useSpamCheck';
import { formatDateTime } from '@/utils/date';
import { CHECK_LOOK } from './spamCheck';

/** The spam check on the Review step: where it stands, and the way in. It never holds up sending. */
const props = defineProps<{
  spam: SpamCheckState;
  /** There is no email to check yet. */
  disabled: boolean;
}>();

const look = computed<{ icon: Component; class?: string; title: string; text: string; button: string }>(() => {
  const { check, active, stale, counts, verdict } = props.spam;
  if (active) return { icon: ShieldCheck, title: 'Checking', text: 'Looking at this email and the sending domain.', button: 'See progress' };
  if (!check) {
    return { icon: ShieldCheck, title: 'Check for spam problems', text: 'Look for the usual reasons an email is filtered, before sending.', button: 'Start check' };
  }
  if (stale) return { icon: ShieldCheck, title: 'Spam check: out of date', text: `The email was changed since ${formatDateTime(check.created_at)}.`, button: 'Check again' };
  if (check.status === 'failed') return { icon: TriangleAlert, class: CHECK_LOOK.warn.class, title: 'Spam check: not finished', text: check.error ?? '', button: 'See results' };

  return {
    icon: counts.bad ? OctagonAlert : counts.warn ? TriangleAlert : CircleCheck,
    class: CHECK_LOOK[counts.bad ? 'bad' : counts.warn ? 'warn' : counts.unsure ? 'unsure' : 'ok'].class,
    title: `Spam check: ${verdict}`,
    text: `Checked ${formatDateTime(check.created_at)}.`,
    button: 'See results',
  };
});

const go = () => {
  if (!props.spam.active && (!props.spam.check || props.spam.stale)) return props.spam.start();
  props.spam.show();
};
</script>
