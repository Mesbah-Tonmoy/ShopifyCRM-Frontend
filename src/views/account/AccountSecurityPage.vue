<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import PageHeader from '@/components/common/PageHeader.vue';
import AppAlert from '@/components/common/AppAlert.vue';
import TwoFactorCard from '@/components/account/TwoFactorCard.vue';
import PasswordCard from '@/components/account/PasswordCard.vue';
import SessionsCard from '@/components/account/SessionsCard.vue';
import ActivityCard from '@/components/account/ActivityCard.vue';

const route = useRoute();
const authStore = useAuthStore();
const security = computed(() => authStore.security);

const mustEnrol = computed(() => !!security.value?.two_factor_required && !security.value.two_factor_enabled);
const sentHereToEnrol = computed(() => route.query.setup === '2fa');
</script>

<template>
  <div>
    <PageHeader title="Security" description="Your password, two-step verification and signed-in devices" />

    <div class="flex max-w-200 flex-col gap-5">
      <AppAlert v-if="mustEnrol" tone="warning" title="Two-step verification is required">
        Your account can manage users, roles or permissions, so it needs two-step verification before you can use the rest of the CRM.
      </AppAlert>
      <AppAlert v-else-if="security?.two_factor_recommended || (sentHereToEnrol && !security?.two_factor_enabled)" tone="info" title="Protect your account">
        Your account can manage users, roles or permissions. Turning on two-step verification keeps it safe even if your password leaks.
      </AppAlert>

      <TwoFactorCard />
      <PasswordCard />
      <SessionsCard />
      <ActivityCard />
    </div>
  </div>
</template>
