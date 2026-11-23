<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { useAuthStore } from '@/stores/auth';
import { meetsPasswordRules } from '@/lib/password';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import AppAlert from '@/components/common/AppAlert.vue';
import AuthShell from '@/components/auth/AuthShell.vue';
import NewPasswordFields from '@/components/auth/NewPasswordFields.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';
import { toast } from '@/utils/toast';

/**
 * Shown once to anyone who has never chosen their own password: their
 * current one was typed by an admin, or they have only used Google. The API
 * keeps the rest of the CRM closed until this is done.
 */
const router = useRouter();
const authStore = useAuthStore();

const current = ref('');
const currentErrors = ref<string[]>([]);
const password = ref('');
const confirmation = ref('');
const saving = ref(false);
const passwordErrors = ref<string[]>([]);
const error = ref<string | null>(null);

const hasPassword = computed(() => authStore.security?.has_password ?? false);
const canSubmit = computed(
  () => (!hasPassword.value || !!current.value) && meetsPasswordRules(password.value) && password.value === confirmation.value && !saving.value,
);

const submit = async () => {
  saving.value = true;
  error.value = null;
  passwordErrors.value = [];
  currentErrors.value = [];

  try {
    const { data } = await accountService.updatePassword({
      current_password: hasPassword.value ? current.value : undefined,
      password: password.value,
      password_confirmation: confirmation.value,
    });

    authStore.setUser(data.user);
    toast.success('Your password is set.');
    router.replace({ name: 'dashboard' });
  } catch (err) {
    const apiError = err as ApiError;

    if (apiError.errors?.password || apiError.errors?.current_password) {
      passwordErrors.value = apiError.errors.password ?? [];
      currentErrors.value = apiError.errors.current_password ?? [];
    } else {
      error.value = apiError.message;
    }
  } finally {
    saving.value = false;
  }
};

const signOut = async () => {
  await authStore.logout();
  router.replace({ name: 'login' });
};
</script>

<template>
  <AuthShell title="Choose your own password">
    <template #description>
      <template v-if="hasPassword">Your current password was set by an administrator. Choose one only you know before you continue.</template>
      <template v-else>Set a password so you can still sign in if Google sign-in is ever unavailable.</template>
    </template>

    <form @submit.prevent="submit">
      <FieldGroup>
        <Field>
          <FieldLabel for="email">Email</FieldLabel>
          <Input id="email" :model-value="authStore.user?.email" type="email" autocomplete="username" readonly />
        </Field>

        <!-- Proves this is the account's owner, not just someone at their keyboard. -->
        <Field v-if="hasPassword" :data-invalid="!!currentErrors.length || undefined">
          <FieldLabel for="current-password">Current password</FieldLabel>
          <PasswordInput
            id="current-password"
            v-model="current"
            autocomplete="current-password"
            required
            :invalid="!!currentErrors.length"
          />
          <FieldError v-if="currentErrors.length" :errors="currentErrors" />
        </Field>

        <NewPasswordFields v-model:password="password" v-model:confirmation="confirmation" :errors="passwordErrors" />

        <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>

        <Button type="submit" size="lg" class="w-full" :disabled="!canSubmit">
          <Spinner v-if="saving" />
          {{ saving ? 'Saving...' : 'Save and continue' }}
        </Button>

        <Button type="button" variant="link" size="sm" class="h-auto p-0 text-muted-foreground" @click="signOut">
          Sign out
        </Button>
      </FieldGroup>
    </form>
  </AuthShell>
</template>
