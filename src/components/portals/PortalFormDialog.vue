<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { PortalPayload, RegisteredPortal } from '@/services/portalService';

/**
 * Add or edit a portal. The key is chosen once: it names the portal's
 * permissions (portal.<key>.access, <key>.leads.view), so it never changes.
 */
const props = defineProps<{
  /** The portal being edited; null to add one. */
  portal: RegisteredPortal | null;
  defaultRoles: string[];
  saving: boolean;
  /** Laravel validation errors from the last save. */
  errors: Record<string, string[]>;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ save: [payload: PortalPayload] }>();

const form = ref({
  name: '',
  key: '',
  description: '',
  url: '',
  redirectUris: '',
  postLogoutUris: '',
  roles: '',
  isActive: true,
});
const keyEdited = ref(false);

const lines = (value: string) => value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
const words = (value: string) => value.split(/[\s,]+/).map((word) => word.trim().toLowerCase()).filter(Boolean);

const slugFromName = (name: string) =>
  name
    .toLowerCase()
    .replace(/\bportal\b/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 32);

watch(open, (isOpen) => {
  if (!isOpen) return;

  const portal = props.portal;
  keyEdited.value = !!portal;
  form.value = {
    name: portal?.name ?? '',
    key: portal?.key ?? '',
    description: portal?.description ?? '',
    url: portal?.url ?? '',
    redirectUris: portal?.redirect_uris.join('\n') ?? '',
    postLogoutUris: portal?.post_logout_redirect_uris.join('\n') ?? '',
    roles: (portal?.roles ?? props.defaultRoles).join(', '),
    isActive: portal?.is_active ?? true,
  };
});

watch(
  () => form.value.name,
  (name) => {
    if (!props.portal && !keyEdited.value) form.value.key = slugFromName(name);
  },
);

/** First message for a field, including its array items (redirect_uris.0). */
const errorFor = (field: string) =>
  Object.entries(props.errors).find(([key]) => key === field || key.startsWith(`${field}.`))?.[1]?.[0];

const canSave = computed(() => form.value.name && form.value.key && form.value.url && lines(form.value.redirectUris).length && words(form.value.roles).length);

const submit = () => {
  emit('save', {
    ...(props.portal ? {} : { key: form.value.key }),
    name: form.value.name,
    description: form.value.description || null,
    url: form.value.url,
    redirect_uris: lines(form.value.redirectUris),
    post_logout_redirect_uris: lines(form.value.postLogoutUris),
    roles: words(form.value.roles),
    is_active: form.value.isActive,
  });
};
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-8">
      <DialogHeader>
        <DialogTitle>{{ portal ? `Edit ${portal.name}` : 'Add Portal' }}</DialogTitle>
        <DialogDescription>
          The portal signs its users in through the CRM (OpenID Connect). Its developers need the client ID and secret shown after saving.
        </DialogDescription>
      </DialogHeader>

      <form id="portalForm" class="space-y-8" @submit.prevent="submit">
        <FieldGroup class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field :data-invalid="!!errorFor('name') || undefined">
            <FieldLabel for="portal-name">Name</FieldLabel>
            <Input id="portal-name" v-model="form.name" required placeholder="e.g. Sales Portal" />
            <FieldError v-if="errorFor('name')">{{ errorFor('name') }}</FieldError>
          </Field>

          <Field :data-invalid="!!errorFor('key') || undefined">
            <FieldLabel for="portal-key">Key</FieldLabel>
            <Input
              id="portal-key"
              v-model="form.key"
              required
              class="font-mono"
              placeholder="sales"
              :disabled="!!portal"
              @input="keyEdited = true"
            />
            <FieldDescription class="text-xs">
              Names its permissions: <code class="font-mono">portal.{{ form.key || 'key' }}.access</code>. Can't be changed later.
            </FieldDescription>
            <FieldError v-if="errorFor('key')">{{ errorFor('key') }}</FieldError>
          </Field>

          <Field class="md:col-span-2" :data-invalid="!!errorFor('description') || undefined">
            <FieldLabel for="portal-description">Description</FieldLabel>
            <Input id="portal-description" v-model="form.description" placeholder="e.g. Leads, deals and reports" />
            <FieldError v-if="errorFor('description')">{{ errorFor('description') }}</FieldError>
          </Field>

          <Field class="md:col-span-2" :data-invalid="!!errorFor('url') || undefined">
            <FieldLabel for="portal-url">Home URL</FieldLabel>
            <Input id="portal-url" v-model="form.url" type="url" required placeholder="https://sales.zapioapps.com/" />
            <FieldDescription class="text-xs">Where "Open" and the portal switcher take people.</FieldDescription>
            <FieldError v-if="errorFor('url')">{{ errorFor('url') }}</FieldError>
          </Field>

          <Field class="md:col-span-2" :data-invalid="!!errorFor('redirect_uris') || undefined">
            <FieldLabel for="portal-redirects">Redirect URLs</FieldLabel>
            <Textarea
              id="portal-redirects"
              v-model="form.redirectUris"
              rows="2"
              class="font-mono text-xs"
              placeholder="https://sales.zapioapps.com/auth/callback"
            />
            <FieldDescription class="text-xs">One per line. The portal's callback, matched exactly.</FieldDescription>
            <FieldError v-if="errorFor('redirect_uris')">{{ errorFor('redirect_uris') }}</FieldError>
          </Field>

          <Field class="md:col-span-2" :data-invalid="!!errorFor('post_logout_redirect_uris') || undefined">
            <FieldLabel for="portal-logout">Sign-out return URLs</FieldLabel>
            <Textarea
              id="portal-logout"
              v-model="form.postLogoutUris"
              rows="2"
              class="font-mono text-xs"
              placeholder="https://sales.zapioapps.com/"
            />
            <FieldDescription class="text-xs">Optional. Where the portal may send people after "Log out" signs them out of the CRM too.</FieldDescription>
            <FieldError v-if="errorFor('post_logout_redirect_uris')">{{ errorFor('post_logout_redirect_uris') }}</FieldError>
          </Field>

          <Field class="md:col-span-2" :data-invalid="!!errorFor('roles') || undefined">
            <FieldLabel for="portal-roles">Roles</FieldLabel>
            <Input id="portal-roles" v-model="form.roles" class="font-mono" placeholder="admin, manager, viewer" />
            <FieldDescription class="text-xs">
              Coarse roles sent to the portal as <code class="font-mono">portal_roles</code>. Each becomes a permission to grant on the Roles page.
            </FieldDescription>
            <FieldError v-if="errorFor('roles')">{{ errorFor('roles') }}</FieldError>
          </Field>

          <Field orientation="horizontal" class="md:col-span-2 rounded-lg border bg-muted/50 p-4">
            <FieldContent>
              <FieldLabel for="portal-active">Active</FieldLabel>
              <FieldDescription class="text-xs">Inactive portals can't sign anyone in, and their tokens stop working.</FieldDescription>
            </FieldContent>
            <Switch id="portal-active" v-model="form.isActive" />
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button type="button" variant="outline" size="lg" class="flex-1" @click="open = false">Cancel</Button>
          <Button type="submit" size="lg" class="flex-1" :disabled="saving || !canSave">
            <Spinner v-if="saving" />
            {{ saving ? 'Saving...' : portal ? 'Save Changes' : 'Add Portal' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
