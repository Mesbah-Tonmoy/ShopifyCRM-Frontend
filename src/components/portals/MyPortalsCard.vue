<script setup lang="ts">
import { onMounted } from 'vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import PortalMark from '@/components/portals/PortalMark.vue';
import { useMyPortalsStore } from '@/stores/portals';
import { portalHost, roleLabel } from '@/lib/portals';

/**
 * Dashboard "My Portals": the organisation's other portals this user can
 * open. Opening one signs them in through the CRM without a password.
 * Hidden entirely for someone with no portal access.
 */
const store = useMyPortalsStore();

onMounted(() => store.fetchPortals());
</script>

<template>
  <Card v-if="store.portals.length">
    <CardHeader>
      <CardTitle>My Portals</CardTitle>
      <CardDescription>Apps your account can open. You won't be asked to sign in again.</CardDescription>
    </CardHeader>
    <CardContent class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div
        v-for="portal in store.portals"
        :key="portal.key"
        class="flex items-center gap-4 rounded-xl border p-4"
      >
        <PortalMark :name="portal.name" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <p class="truncate text-sm font-semibold text-foreground">{{ portal.name }}</p>
            <Badge v-if="portal.role" variant="secondary">{{ roleLabel(portal.role) }}</Badge>
          </div>
          <p class="truncate text-xs text-muted-foreground">
            <template v-if="portal.description">{{ portal.description }} · </template>{{ portalHost(portal.url) }}
          </p>
        </div>
        <Button as-child variant="outline" size="sm">
          <a :href="portal.url">Open</a>
        </Button>
      </div>
    </CardContent>
  </Card>
</template>
