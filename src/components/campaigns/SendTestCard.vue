<template>
  <Card class="gap-0 p-6">
    <FieldSet class="gap-3">
      <FieldLegend variant="label">Send a test</FieldLegend>
      <FieldDescription>
        Goes out now to up to five addresses, rendered for a store in the audience and marked [Test]. Nobody else gets it.
      </FieldDescription>
      <div class="flex flex-wrap gap-2">
        <Input
          v-model="emails"
          class="min-w-0 flex-[1_1_16rem]"
          placeholder="you@example.com, teammate@example.com"
          aria-label="Test addresses"
          :disabled="!canSend"
        />
        <Button variant="outline" :disabled="disabled || !canSend || !emails.trim()" @click="emit('send')">
          <Spinner v-if="sending" />
          <FlaskConical v-else />
          Send test
        </Button>
      </div>
    </FieldSet>
  </Card>
</template>

<script setup lang="ts">
import { FlaskConical } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';

defineProps<{ canSend: boolean; sending: boolean; disabled: boolean }>();
const emit = defineEmits<{ send: [] }>();
const emails = defineModel<string>({ required: true });
</script>
