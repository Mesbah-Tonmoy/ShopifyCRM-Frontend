<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldGroup, FieldTitle } from '@/components/ui/field';
import AppAlert from '@/components/common/AppAlert.vue';
import CopyableCode from '@/components/common/CopyableCode.vue';
import type { RegisteredPortal } from '@/services/portalService';

/**
 * What a portal's developers configure, right after the portal is added or
 * its secret rotated. The secret is only in this response; it is stored
 * hashed and cannot be shown again.
 */
defineProps<{
  portal: RegisteredPortal | null;
  issuer: string;
}>();

const open = defineModel<boolean>('open', { required: true });
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent v-if="portal" class="sm:max-w-xl p-8">
      <DialogHeader>
        <DialogTitle>Credentials for {{ portal.name }}</DialogTitle>
        <DialogDescription>
          Send these to the portal's developers through a password manager or another private channel.
        </DialogDescription>
      </DialogHeader>

      <FieldGroup class="gap-5">
        <Field class="gap-1.5">
          <FieldTitle>Issuer</FieldTitle>
          <CopyableCode :value="issuer" what="Issuer" />
        </Field>

        <Field class="gap-1.5">
          <FieldTitle>Client ID</FieldTitle>
          <CopyableCode :value="portal.client_id" what="Client ID" />
        </Field>

        <Field v-if="portal.client_secret" class="gap-1.5">
          <FieldTitle>Client secret</FieldTitle>
          <AppAlert tone="warning" title="Copy it now — it is not shown again.">
            <CopyableCode :value="portal.client_secret" what="Secret" wrap class="mt-1" />
          </AppAlert>
        </Field>

        <AppAlert tone="info">
          Nobody can sign in yet: grant <code class="font-mono">{{ portal.access_permission }}</code> to a role on the Roles page.
        </AppAlert>
      </FieldGroup>

      <DialogFooter>
        <Button size="lg" class="flex-1" @click="open = false">Done</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
