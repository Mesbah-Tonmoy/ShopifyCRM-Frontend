<template>
  <Dialog v-model:open="open">
    <DialogContent class="custom-scrollbar max-h-[92vh] overflow-y-auto sm:max-w-xl">
      <DialogHeader>
        <DialogTitle>Send to new installs</DialogTitle>
        <DialogDescription>
          <template v-if="data.since">To stores that installed after {{ formatDateTime(data.since) }} and match the audience: {{ data.apps.join(', ') }}.</template>
          <template v-else>To stores that install after this has gone out and match the audience: {{ data.apps.join(', ') }}.</template>
        </DialogDescription>
      </DialogHeader>

      <div class="flex flex-col gap-3" role="radiogroup" aria-label="How to send">
        <template v-for="option in options" :key="option.mode">
          <label
            :class="cn(
              'flex items-center gap-4 rounded-xl border p-4 transition-colors has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
              option.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-muted/50',
            )"
          >
            <input v-model="mode" type="radio" name="new-installs-mode" class="sr-only" :value="option.mode" :disabled="option.disabled" />
            <span class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><component :is="option.icon" class="size-4" /></span>
            <span class="min-w-0 flex-1 text-sm">
              <span class="block font-medium">{{ option.label }}</span>
              <span class="block text-muted-foreground">{{ option.hint }}</span>
            </span>
          </label>

          <div v-if="option.mode === 'auto' && mode === 'auto'" class="flex flex-col gap-5 px-1 pb-3 sm:pl-14">
            <NewInstallOptions v-model="settings" />
            <div v-if="data.versions.length > 1" class="flex flex-wrap items-center gap-3 text-sm">
              <Label for="new-installs-version" class="font-normal">Email</Label>
              <SelectInput id="new-installs-version" v-model="versionId" :options="versionOptions" select-class="w-56" />
            </div>
            <div v-if="offerJoined" class="flex items-start gap-3">
              <Checkbox id="new-installs-joined" v-model="sendToJoined" class="mt-0.5" />
              <Label for="new-installs-joined" class="leading-5 font-normal">Also send it now to the {{ plural(data.joined, 'store') }} that already joined</Label>
            </div>
            <AppAlert v-if="endWarning" tone="warning">{{ endWarning }}</AppAlert>
            <CountdownEndAlert v-if="countdownEnds" v-model="settings" :ends="countdownEnds" />
          </div>
        </template>
      </div>

      <AppAlert v-if="mode === 'once' && onceTooLate" tone="warning">{{ onceTooLate }}</AppAlert>
      <AppAlert tone="neutral">
        No store gets this campaign twice, even after a reinstall. Unsubscribed addresses are left out.
        <template v-if="mode === 'once' && canEdit">You can edit the email first. The one the first stores got does not change.</template>
      </AppAlert>

      <DialogFooter>
        <Button variant="outline" :disabled="!!busy" @click="open = false">Cancel</Button>
        <template v-if="mode === 'once'">
          <Button v-if="canEdit" variant="outline" :disabled="!!busy || !data.joined" @click="emit('edit')">
            <Spinner v-if="busy === 'edit'" />
            <Pencil v-else />
            {{ data.draft ? 'Continue editing' : 'Edit email first' }}
          </Button>
          <Button :disabled="!!busy || !data.joined" @click="emit('once')">
            <Spinner v-if="busy === 'once'" />
            <Send v-else />
            Send to {{ plural(data.joined, 'store') }}
          </Button>
        </template>
        <Button v-else :disabled="!!busy || !!newInstallsProblem(settings)" @click="turnOn">
          <Spinner v-if="busy === 'auto'" />
          {{ data.settings ? 'Save' : 'Turn on' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Pencil, Repeat, Send } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AppAlert from '@/components/common/AppAlert.vue';
import SelectInput from '@/components/common/SelectInput.vue';
import type { CampaignAudience, CampaignNewInstalls, NewInstallSettings } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import { browserTimezone } from '@/utils/timezone';
import CountdownEndAlert from './CountdownEndAlert.vue';
import NewInstallOptions from './NewInstallOptions.vue';
import { plural } from './campaignMeta';
import { audienceEndWarning, defaultNewInstalls, formatDay, newInstallsProblem, versionLabel } from './newInstalls';

/** Once now, or automatically from now on. The page that opens it does the work. */
const props = defineProps<{
  data: CampaignNewInstalls;
  audience?: CampaignAudience;
  /** May change the email before sending it. */
  canEdit: boolean;
  busy: 'once' | 'auto' | 'edit' | null;
}>();
const emit = defineEmits<{
  once: [];
  edit: [];
  auto: [settings: NewInstallSettings & { version_id: number | null; send_to_joined: boolean }];
}>();
const open = defineModel<boolean>('open', { required: true });

const mode = ref<'once' | 'auto'>('once');
const settings = ref<NewInstallSettings>(defaultNewInstalls());
const versionId = ref<number | null>(null);
const sendToJoined = ref(true);

watch(open, (isOpen) => {
  if (!isOpen) return;
  mode.value = props.data.settings || !props.data.joined || !props.data.can_send_once ? 'auto' : 'once';
  settings.value = { ...(props.data.settings ?? defaultNewInstalls()) };
  versionId.value = props.data.active?.version_id ?? props.data.versions[0]?.id ?? null;
  sendToJoined.value = true;
}, { immediate: true });

const onceHint = computed(() => {
  const { can_send_once, joined, since, sends } = props.data;
  if (!can_send_once) return 'Available once the first send has finished.';
  if (joined) return `To the ${plural(joined, 'store')} that installed since ${formatDateTime(since)}.`;
  return sends.length > 1 ? 'No store has joined since the last send.' : 'No store has joined the audience yet.';
});

const options = computed(() => [
  { mode: 'once', icon: Send, label: 'Once, now', hint: onceHint.value, disabled: !props.data.can_send_once || !props.data.joined },
  { mode: 'auto', icon: Repeat, label: 'Automatically', hint: 'To every new store, a set time after it installs.', disabled: false },
] as const);

const versionOptions = computed(() => props.data.versions.map((version) => ({ value: version.id as number | null, label: versionLabel(version) })));
/** Only when turning it on: once it is on, those who joined since are waiting anyway. */
const offerJoined = computed(() => !props.data.settings && props.data.can_send_once && props.data.joined > 0);
/** Of the email picked for automatic sending. */
const countdownEnds = computed(() => props.data.versions.find(({ id }) => id === versionId.value)?.countdown_ends ?? null);
/** "Once" sends the email as the first stores got it. */
const onceTooLate = computed(() => {
  const ends = props.data.versions.find(({ edited }) => !edited)?.countdown_ends;
  return ends && new Date(ends.at).getTime() <= Date.now() ? `The countdown in this email ended on ${formatDay(ends.on)}, so the offer is over.${props.canEdit ? ' You can edit the email first.' : ''}` : '';
});
const endWarning = computed(() => audienceEndWarning(props.audience));

const turnOn = () => {
  const version = props.data.versions.find(({ id }) => id === versionId.value);
  emit('auto', {
    ...settings.value,
    timezone: settings.value.timezone || browserTimezone,
    version_id: version?.edited ? version.id : null,
    send_to_joined: offerJoined.value && sendToJoined.value,
  });
};
</script>
