<template>
  <EmailPreviewDialog v-model:open="open" :html="email?.html ?? ''" :subject="email?.subject ?? 'Email'" :note="note" :loading="!email" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { campaignService, type RenderedEmail } from '@/services/campaignService';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import EmailPreviewDialog from './EmailPreviewDialog.vue';

/** "View email": a version stores have got. Open while `versionId` is set. */
const props = defineProps<{ campaignId: number; note?: string }>();
const versionId = defineModel<number | null>({ required: true });

const email = ref<RenderedEmail | null>(null);
const open = computed({
  get: () => versionId.value !== null,
  set: (value) => {
    if (!value) versionId.value = null;
  },
});

watch(versionId, async (id) => {
  if (id === null) return;
  email.value = null;
  try {
    const { data } = await campaignService.sentVersion(props.campaignId, id);
    if (versionId.value === id) email.value = data;
  } catch (error) {
    toast.error('Could not load the email', { description: errorMessage(error, 'Please try again.') });
    versionId.value = null;
  }
});
</script>
