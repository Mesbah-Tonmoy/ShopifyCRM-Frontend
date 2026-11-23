<script setup lang="ts">
import { computed, ref } from 'vue';
import { Lock } from '@lucide/vue';
import type { ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { useAuthStore } from '@/stores/auth';
import { meetsPasswordRules } from '@/lib/password';
import { formatRelative } from '@/utils/date';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import AppAlert from '@/components/common/AppAlert.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';
import NewPasswordFields from '@/components/auth/NewPasswordFields.vue';
import { toast } from '@/utils/toast';

const authStore = useAuthStore();

const current = ref('');
const password = ref('');
const confirmation = ref('');
const saving = ref(false);
const errors = ref<Record<string, string[]>>({});
const error = ref<string | null>(null);

const setAt = computed(() => authStore.security?.password_set_at);
const canSubmit = computed(
  () => !!current.value && meetsPasswordRules(password.value) && password.value === confirmation.value && !saving.value,
);

const submit = async () => {
  saving.value = true;
  errors.value = {};
  error.value = null;

  try {
    const { data } = await accountService.updatePassword({
      current_password: current.value,
      password: password.value,
      password_confirmation: confirmation.value,
    });

    authStore.setUser(data.user);
    current.value = password.value = confirmation.value = '';
    toast.success('Password changed', { description: 'Your other devices have been signed out.' });
  } catch (err) {
    const apiError = err as ApiError;
    errors.value = apiError.errors ?? {};
    if (!apiError.errors) error.value = apiError.message;
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <Card>
    <CardHeader>
      <div class="flex items-start gap-3">
        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Lock class="size-5" />
        </div>
        <div>
          <CardTitle class="font-semibold">Password</CardTitle>
          <CardDescription class="mt-1">
            Changing it signs you out everywhere else.
            <template v-if="setAt"> Last changed {{ formatRelative(setAt) }}.</template>
          </CardDescription>
        </div>
      </div>
    </CardHeader>

    <form @submit.prevent="submit">
      <CardContent>
        <FieldGroup class="max-w-md">
          <!-- Lets password managers match the change to this account. -->
          <input type="email" :value="authStore.user?.email" autocomplete="username" class="hidden" readonly aria-hidden="true" tabindex="-1">

          <Field :data-invalid="!!errors.current_password || undefined">
            <FieldLabel for="current-password">Current password</FieldLabel>
            <PasswordInput
              id="current-password"
              v-model="current"
              autocomplete="current-password"
              required
              :invalid="!!errors.current_password"
            />
            <FieldError v-if="errors.current_password" :errors="errors.current_password" />
          </Field>

          <NewPasswordFields
            v-model:password="password"
            v-model:confirmation="confirmation"
            id-prefix="change"
            :errors="errors.password"
          />

          <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>
        </FieldGroup>
      </CardContent>

      <CardFooter class="justify-end pt-6">
        <Button type="submit" :disabled="!canSubmit">
          <Spinner v-if="saving" />
          {{ saving ? 'Saving...' : 'Change password' }}
        </Button>
      </CardFooter>
    </form>
  </Card>
</template>
