<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { meetsPasswordRules } from '@/lib/password';
import { useEmailedLink } from '@/composables/useEmailedLink';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import AppAlert from '@/components/common/AppAlert.vue';
import AuthShell from '@/components/auth/AuthShell.vue';
import NewPasswordFields from '@/components/auth/NewPasswordFields.vue';

const router = useRouter();
const { token, email } = useEmailedLink();

const password = ref('');
const confirmation = ref('');
const saving = ref(false);
const passwordErrors = ref<string[]>([]);
const linkError = ref<string | null>(token && email ? null : 'This reset link is incomplete. Please request a new one.');
const error = ref<string | null>(null);

const canSubmit = computed(() => meetsPasswordRules(password.value) && password.value === confirmation.value && !saving.value);

const submit = async () => {
  saving.value = true;
  error.value = null;
  passwordErrors.value = [];

  try {
    await accountService.resetPassword({
      token,
      email,
      password: password.value,
      password_confirmation: confirmation.value,
    });

    router.replace({ name: 'login', query: { reset: '1' } });
  } catch (err) {
    const apiError = err as ApiError;

    if (apiError.errors?.token) {
      linkError.value = apiError.errors.token[0] ?? null;
    } else if (apiError.errors?.password) {
      passwordErrors.value = apiError.errors.password;
    } else {
      error.value = apiError.message;
    }
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <AuthShell v-if="linkError" title="This link doesn't work">
    <div class="flex flex-col gap-4">
      <AppAlert tone="danger">{{ linkError }}</AppAlert>
      <Button size="lg" class="w-full" as-child>
        <router-link :to="{ name: 'forgot-password', query: email ? { email } : {} }">Request a new link</router-link>
      </Button>
      <div class="text-center text-sm">
        <router-link :to="{ name: 'login' }" class="font-semibold text-foreground transition-colors hover:text-primary">
          Back to sign in
        </router-link>
      </div>
    </div>
  </AuthShell>

  <AuthShell v-else title="Choose a new password" description="Every other device signed in to your account will be signed out.">
    <form @submit.prevent="submit">
      <FieldGroup>
        <!-- Lets password managers file the new password under the right account. -->
        <Field>
          <FieldLabel for="email">Email</FieldLabel>
          <Input id="email" :model-value="email" type="email" autocomplete="username" readonly />
        </Field>

        <NewPasswordFields v-model:password="password" v-model:confirmation="confirmation" :errors="passwordErrors" />

        <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>

        <Button type="submit" size="lg" class="w-full" :disabled="!canSubmit">
          <Spinner v-if="saving" />
          {{ saving ? 'Saving...' : 'Reset password' }}
        </Button>
      </FieldGroup>
    </form>
  </AuthShell>
</template>
