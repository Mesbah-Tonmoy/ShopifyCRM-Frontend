<template>
  <Dialog :open="spam.visible" @update:open="spam.show">
    <DialogContent class="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl" @close-auto-focus="(event) => spam.closed() && event.preventDefault()">
      <DialogHeader class="border-b px-6 py-5 pr-14 sm:px-8 sm:pr-14">
        <DialogTitle>Spam check</DialogTitle>
        <DialogDescription>
          This finds the usual reasons an email is filtered. Nobody can promise the inbox: providers also weigh your sending history and each reader's habits.
        </DialogDescription>
      </DialogHeader>

      <div class="custom-scrollbar relative flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto p-6 sm:p-8">
        <section>
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <div class="min-w-0 flex-[1_1_14rem]" aria-live="polite">
              <h3 class="font-medium">Content and setup</h3>
              <p class="text-muted-foreground">{{ status }}</p>
            </div>
            <Button variant="outline" size="sm" :disabled="spam.active" @click="spam.start()"><RotateCcw />Check again</Button>
          </div>

          <ProgressBar v-if="spam.active" class="mb-4 w-full" :percent="percent" label="Spam check" />
          <AppAlert v-else-if="spam.stale" tone="warning" class="mb-4" title="Out of date">
            The email, or something it depends on, was changed since this check. Check again to see whether it helped.
          </AppAlert>
          <AppAlert v-else-if="spam.check?.status === 'failed'" tone="danger" class="mb-4" title="The check stopped half-way">
            {{ spam.check.error }} You can check again, or send without it.
          </AppAlert>

          <div class="flex flex-col gap-5">
            <div v-for="group in groups" :key="group.value">
              <h4 class="mb-1 text-xs font-medium text-muted-foreground">{{ group.label }}</h4>
              <ul class="divide-y rounded-xl border">
                <SpamCheckItem v-for="item in group.items" :key="item.key" :label="item.label" :result="item.result" :waiting="spam.active" :ask-ai="spam.askAi" :can-send="canSend" @act="spam.act" />
              </ul>
            </div>
          </div>
        </section>

        <section>
          <h3 class="font-medium">Inbox placement test</h3>
          <p class="mb-3 text-muted-foreground">
            Shows where this email really lands: copies go to test mailboxes of our own at Gmail, Outlook and others, and we look in which folder they arrived. No merchant gets one.
          </p>
          <div class="flex flex-col gap-2 rounded-xl border border-dashed px-5 py-5">
            <p class="font-medium">Not set up yet</p>
            <p class="text-muted-foreground">It needs test mailboxes at each provider, which the CRM does not have yet. Until then, send a test to your own addresses and see where it arrives.</p>
          </div>
        </section>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RotateCcw } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppAlert from '@/components/common/AppAlert.vue';
import ProgressBar from '@/components/common/ProgressBar.vue';
import type { SpamCheckState } from '@/composables/useSpamCheck';
import { useAuthStore } from '@/stores/auth';
import SpamCheckItem from './SpamCheckItem.vue';
import { CHECK_GROUPS } from './spamCheck';

/**
 * Everything the spam check found, with how to fix it. Put it outside the
 * page's tabs: a fix can switch to another step while this is still closing.
 */
const props = defineProps<{ spam: SpamCheckState }>();

/** Who may change the postal address. */
const canSend = computed(() => useAuthStore().hasPermission('campaigns.send'));

const results = computed(() => props.spam.check?.results ?? []);
const outline = computed(() => props.spam.report?.outline ?? []);
const percent = computed(() => Math.round((results.value.length / (outline.value.length || 1)) * 100));

const groups = computed(() => CHECK_GROUPS.map(({ value, label }) => ({
  value,
  label: value === 'domain' && props.spam.report?.domain ? `${label}, ${props.spam.report.domain}` : label,
  items: outline.value.filter((item) => item.group === value).map((item) => ({ ...item, result: results.value.find((result) => result.key === item.key) ?? null })),
})));

const status = computed(() => {
  if (props.spam.active) return 'Checking this email and the sending domain';
  if (props.spam.check?.status === 'failed') return 'Not finished';
  const { bad, warn } = props.spam.counts;
  return props.spam.verdict + (bad + warn > 1 ? '. Each one has the steps to fix it.' : bad + warn ? '. The steps are listed with it.' : '');
});
</script>
