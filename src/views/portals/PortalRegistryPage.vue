<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { KeyRound, Network, Pencil, Plus, Trash2 } from '@lucide/vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldTitle } from '@/components/ui/field';
import AppAlert from '@/components/common/AppAlert.vue';
import CopyableCode from '@/components/common/CopyableCode.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import PortalCredentialsDialog from '@/components/portals/PortalCredentialsDialog.vue';
import PortalFormDialog from '@/components/portals/PortalFormDialog.vue';
import PortalMark from '@/components/portals/PortalMark.vue';
import { portalService, type PortalPayload, type RegisteredPortal, type RegistryMeta } from '@/services/portalService';
import { useAuthStore } from '@/stores/auth';
import { useMyPortalsStore } from '@/stores/portals';
import { confirmDialog } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { formatRelative } from '@/utils/date';
import { toast } from '@/utils/toast';
import type { ApiError } from '@/config/api';
import { portalHost, roleLabel } from '@/lib/portals';

/**
 * Settings → Portal Registry: the organisation's other portals that sign in
 * through the CRM. Who may use each one is set on the Roles page, through
 * the permissions a portal gets when it is added.
 */
const authStore = useAuthStore();
const myPortals = useMyPortalsStore();

const portals = ref<RegisteredPortal[]>([]);
const meta = ref<RegistryMeta | null>(null);
const loading = ref(false);

const formOpen = ref(false);
const editing = ref<RegisteredPortal | null>(null);
const saving = ref(false);
const formErrors = ref<Record<string, string[]>>({});

const credentialsOpen = ref(false);
const credentials = ref<RegisteredPortal | null>(null);

const fetchPortals = async () => {
  loading.value = true;
  try {
    const response = await portalService.getRegistry();
    portals.value = response.data;
    meta.value = response.meta;
  } catch (error) {
    toast.error('Error', { description: errorMessage(error, 'Failed to load portals') });
  } finally {
    loading.value = false;
  }
};

onMounted(fetchPortals);

const openForm = (portal: RegisteredPortal | null) => {
  editing.value = portal;
  formErrors.value = {};
  formOpen.value = true;
};

const showCredentials = (portal: RegisteredPortal) => {
  credentials.value = portal;
  credentialsOpen.value = true;
};

const afterChange = async () => {
  await fetchPortals();
  // The sidebar and dashboard list follow the registry.
  myPortals.fetchPortals(true);
};

const save = async (payload: PortalPayload) => {
  saving.value = true;
  formErrors.value = {};

  try {
    if (editing.value) {
      const response = await portalService.update(editing.value.id, payload);
      toast.success(response.message || 'Portal updated');
      formOpen.value = false;
    } else {
      const response = await portalService.create(payload);
      if (!response) return; // password prompt cancelled
      formOpen.value = false;
      showCredentials(response.data);
    }
    await afterChange();
  } catch (error) {
    formErrors.value = (error as ApiError).errors ?? {};
    toast.error('Error', { description: errorMessage(error, 'Failed to save the portal') });
  } finally {
    saving.value = false;
  }
};

const rotateSecret = async (portal: RegisteredPortal) => {
  const { confirmed } = await confirmDialog({
    title: `New secret for ${portal.name}?`,
    description: 'The current secret stops working at once: the portal cannot sign anyone in until its developers install the new one.',
    confirmText: 'Create new secret',
    destructive: true,
  });
  if (!confirmed) return;

  try {
    const response = await portalService.rotateSecret(portal.id);
    if (response) showCredentials(response.data);
  } catch (error) {
    toast.error('Error', { description: errorMessage(error, 'Failed to rotate the secret') });
  }
};

const remove = async (portal: RegisteredPortal) => {
  const { confirmed } = await confirmDialog({
    title: `Remove ${portal.name}?`,
    description: `Everyone is signed out of it at their next refresh, and its permissions (${portal.access_permission} and every ${portal.key}.*) are deleted from all roles.`,
    confirmText: 'Remove portal',
    destructive: true,
  });
  if (!confirmed) return;

  try {
    const response = await portalService.remove(portal.id);
    if (!response) return;
    toast.success(response.message || 'Portal removed');
    await afterChange();
  } catch (error) {
    toast.error('Error', { description: errorMessage(error, 'Failed to remove the portal') });
  }
};
</script>

<template>
  <div>
    <PageHeader
      title="Portal Registry"
      description="The organisation's other portals that sign in with Shopify CRM accounts"
    >
      <template #actions>
        <Button v-if="authStore.hasPermission('portals.add')" @click="openForm(null)">
          <Plus />
          Add Portal
        </Button>
      </template>
    </PageHeader>

    <AppAlert v-if="meta" tone="info" title="Connecting a portal" class="mb-6">
      Portals use OpenID Connect (authorization code + PKCE). Give their developers the issuer below plus the client ID and secret.
      Then grant the portal's <span class="font-medium text-foreground">Access</span> permission, and a role, on the Roles page.
      <CopyableCode :value="meta.issuer" what="Issuer" class="mt-3 max-w-xl" />
    </AppAlert>

    <div v-if="loading" class="text-center py-12 text-muted-foreground">Loading portals...</div>

    <Empty v-else-if="portals.length === 0" class="border py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Network />
        </EmptyMedia>
        <EmptyTitle>No portals yet</EmptyTitle>
        <EmptyDescription>Add one to let its users sign in with their CRM account.</EmptyDescription>
      </EmptyHeader>
    </Empty>

    <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
      <Card v-for="portal in portals" :key="portal.id">
        <CardHeader>
          <div class="flex items-start gap-4">
            <PortalMark :name="portal.name" />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <CardTitle class="text-lg font-semibold">{{ portal.name }}</CardTitle>
                <Badge variant="secondary" class="font-mono">{{ portal.key }}</Badge>
                <StatusBadge :tone="portal.is_active ? 'success' : 'neutral'" dot>
                  {{ portal.is_active ? 'Active' : 'Inactive' }}
                </StatusBadge>
              </div>
              <CardDescription class="truncate">
                <template v-if="portal.description">{{ portal.description }} · </template>
                <a :href="portal.url" class="hover:text-foreground hover:underline">{{ portalHost(portal.url) }}</a>
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent class="flex flex-col gap-4">
          <Field class="gap-1.5">
            <FieldTitle>Client ID</FieldTitle>
            <CopyableCode :value="portal.client_id" what="Client ID" />
          </Field>

          <Field class="gap-1.5">
            <FieldTitle>Redirect URLs</FieldTitle>
            <code
              v-for="uri in portal.redirect_uris"
              :key="uri"
              class="truncate rounded-lg bg-muted px-2 py-1.5 font-mono text-xs text-foreground"
            >{{ uri }}</code>
          </Field>

          <Field class="gap-1.5">
            <FieldTitle>Roles</FieldTitle>
            <div class="flex flex-wrap gap-2">
              <Badge v-for="role in portal.roles" :key="role" variant="outline">{{ roleLabel(role) }}</Badge>
            </div>
          </Field>

          <p class="text-xs text-muted-foreground">
            Access permission <code class="font-mono text-foreground">{{ portal.access_permission }}</code>
            · Last sign-in {{ formatRelative(portal.last_sign_in_at, 'never') }}
          </p>
        </CardContent>

        <CardFooter v-if="authStore.hasPermission('portals.edit')" class="gap-2">
          <Button variant="outline" class="flex-1" @click="openForm(portal)">
            <Pencil />
            Edit
          </Button>
          <Button variant="outline" class="flex-1" @click="rotateSecret(portal)">
            <KeyRound />
            New Secret
          </Button>
          <Button variant="destructive" size="icon" :aria-label="`Remove ${portal.name}`" @click="remove(portal)">
            <Trash2 />
          </Button>
        </CardFooter>
      </Card>
    </div>

    <PortalFormDialog
      v-model:open="formOpen"
      :portal="editing"
      :default-roles="meta?.default_roles ?? ['admin', 'manager', 'viewer']"
      :saving="saving"
      :errors="formErrors"
      @save="save"
    />

    <PortalCredentialsDialog v-model:open="credentialsOpen" :portal="credentials" :issuer="meta?.issuer ?? ''" />
  </div>
</template>
