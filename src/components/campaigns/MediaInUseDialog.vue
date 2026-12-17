<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ sent.length === 1 ? 'A sent campaign shows this image' : `${sent.length} sent campaigns show this image` }}</DialogTitle>
        <DialogDescription>
          Emails load {{ shown?.filename }} from our server each time they are opened. If you delete the file, it breaks in inboxes that already have it.
        </DialogDescription>
      </DialogHeader>

      <ul class="flex max-h-40 flex-col gap-1.5 overflow-auto rounded-xl border px-4 py-3">
        <li v-for="campaign in sent" :key="campaign.id" class="break-words">{{ campaign.name }}</li>
      </ul>

      <AppAlert tone="neutral">Hiding removes it from the library but keeps the file, so emails already sent stay intact.</AppAlert>

      <Label class="items-start gap-3 leading-5 font-normal">
        <Checkbox v-model="understood" class="mt-0.5" />
        I understand that those emails will show a broken image
      </Label>

      <div class="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" class="text-destructive hover:text-destructive" :disabled="!understood || busy" @click="emit('delete', shown!)">Delete file anyway</Button>
        <span class="flex-1" />
        <Button variant="outline" :disabled="busy" @click="open = false">Keep it</Button>
        <Button :disabled="busy" @click="emit('hide', shown!)">Hide from library</Button>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import AppAlert from '@/components/common/AppAlert.vue';
import type { MediaItem } from '@/services/campaignService';

/** Deleting an image that sent emails show: hide it instead, or say you know. Open while `item` is set. */
defineProps<{ busy?: boolean }>();
const item = defineModel<MediaItem | null>({ required: true });
const emit = defineEmits<{ hide: [item: MediaItem]; delete: [item: MediaItem] }>();

// Kept while the dialog closes, so its text does not vanish first.
const shown = ref<MediaItem | null>(null);
const understood = ref(false);
const sent = computed(() => shown.value?.used_in.filter((campaign) => campaign.sent) ?? []);
const open = computed({
  get: () => item.value !== null,
  set: (value) => {
    if (!value) item.value = null;
  },
});

watch(item, (value) => {
  if (!value) return;
  shown.value = value;
  understood.value = false;
});
</script>
