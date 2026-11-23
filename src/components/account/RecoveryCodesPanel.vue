<script setup lang="ts">
import { ref } from 'vue';
import { Check, Copy, Download } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import AppAlert from '@/components/common/AppAlert.vue';

/**
 * Recovery codes, shown once. Each one gets the user in without their phone,
 * once — so they need saving somewhere safe before this panel closes.
 */
const props = defineProps<{ codes: string[] }>();
const emit = defineEmits<{ done: [] }>();

const copied = ref(false);

const asText = () =>
  [
    'Shopify CRM — two-step verification recovery codes',
    `Generated ${new Date().toLocaleString()}`,
    'Each code works once. Keep them somewhere safe.',
    '',
    ...props.codes,
  ].join('\n');

const copy = async () => {
  try {
    await navigator.clipboard.writeText(props.codes.join('\n'));
    copied.value = true;
    window.setTimeout(() => (copied.value = false), 2000);
  } catch {
    // Clipboard blocked (e.g. insecure origin): the codes are still on screen.
  }
};

const download = () => {
  const url = URL.createObjectURL(new Blob([asText()], { type: 'text/plain' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'shopify-crm-recovery-codes.txt' });
  link.click();
  URL.revokeObjectURL(url);
};
</script>

<template>
  <div class="flex flex-col gap-4">
    <AppAlert tone="warning" title="Save these recovery codes now">
      If you lose your phone or can't get to your email, each code signs you in once. They won't be shown again.
    </AppAlert>

    <ul class="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-4 font-mono text-sm sm:grid-cols-4">
      <li v-for="code in codes" :key="code" class="select-all text-center">{{ code }}</li>
    </ul>

    <div class="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" @click="copy">
        <Check v-if="copied" />
        <Copy v-else />
        {{ copied ? 'Copied' : 'Copy' }}
      </Button>
      <Button variant="outline" size="sm" @click="download">
        <Download />
        Download
      </Button>
      <Button size="sm" class="ml-auto" @click="emit('done')">I've saved them</Button>
    </div>
  </div>
</template>
