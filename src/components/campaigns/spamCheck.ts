import type { Component } from 'vue';
import { Circle, CircleCheck, CircleQuestionMark, OctagonAlert, TriangleAlert } from '@lucide/vue';
import type { CheckGroup, CheckResult } from '@/services/campaignService';

/** How a finding looks. `wait`: not checked yet. */
export const CHECK_LOOK: Record<CheckResult['status'] | 'wait', { icon: Component; class: string; label: string }> = {
  ok: { icon: CircleCheck, class: 'text-emerald-600 dark:text-emerald-400', label: 'Passed' },
  warn: { icon: TriangleAlert, class: 'text-amber-600 dark:text-amber-400', label: 'Could be better' },
  bad: { icon: OctagonAlert, class: 'text-destructive', label: 'Needs fixing' },
  unsure: { icon: CircleQuestionMark, class: 'text-muted-foreground', label: 'Could not be checked' },
  wait: { icon: Circle, class: 'text-muted-foreground/50', label: 'Not checked' },
};

export const CHECK_GROUPS: { value: CheckGroup; label: string }[] = [
  { value: 'domain', label: 'Sending domain' },
  { value: 'required', label: 'Required parts' },
  { value: 'content', label: 'Content' },
];
