<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { MailCheck } from '@lucide/vue';
import type { ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import AppAlert from '@/components/common/AppAlert.vue';
import AuthShell from '@/components/auth/AuthShell.vue';

const route = useRoute();

const email = ref(typeof route.query.email === 'string' ? route.query.email : '');
const sending = ref(false);
const sentTo = ref<string | null>(null);
const error = ref<string | null>(null);
const fieldError = ref<string | null>(null);

const submit = async () => {
  sending.value = true;
  error.value = null;
  fieldError.value = null;

  try {
    await accountService.forgotPassword(email.value);
    sentTo.value = email.value;
  } catch (err) {
    const apiError = err as ApiError;
    fieldError.value = apiError.errors?.email?.[0] ?? null;
    error.value = fieldError.value ? null : apiError.message;
  } finally {
    sending.value = false;
  }
};
</script>

<template>
  <AuthShell
    v-if="sentTo"
    title="Check your email"
  >
    <template #description>
      If an account exists for <span class="font-medium text-foreground">{{ sentTo }}</span>, we've sent a link to reset its password. The link works once and expires in 60 minutes.
    </template>

    <div class="flex flex-col gap-4">
      <AppAlert tone="info" title="Nothing arrived?">
        Check your spam folder, and that the address is the one you sign in with. You can ask for another link in a minute.
      </AppAlert>

      <Button size="lg" class="w-full" as-child>
        <router-link :to="{ name: 'login' }">Back to sign in</router-link>
      </Button>
      <Button variant="link" size="sm" class="h-auto p-0" @click="sentTo = null">
        Use a different address
      </Button>
    </div>
  </AuthShell>

  <AuthShell
    v-else
    title="Forgot your password?"
    description="Enter the email you sign in with and we'll send you a link to choose a new password."
  >
    <form @submit.prevent="submit">
      <FieldGroup>
        <Field :data-invalid="!!fieldError || undefined">
          <FieldLabel for="email">Email</FieldLabel>
          <Input
            id="email"
            v-model="email"
            type="email"
            required
            autofocus
            placeholder="Enter your email"
            autocomplete="username"
            :aria-invalid="!!fieldError || undefined"
          />
          <FieldError v-if="fieldError">{{ fieldError }}</FieldError>
        </Field>

        <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>

        <Button type="submit" size="lg" class="w-full" :disabled="sending || !email">
          <Spinner v-if="sending" />
          <MailCheck v-else />
          {{ sending ? 'Sending...' : 'Send reset link' }}
        </Button>

        <div class="text-center text-sm">
          <router-link :to="{ name: 'login' }" class="font-semibold text-foreground transition-colors hover:text-primary">
            Back to sign in
          </router-link>
        </div>
      </FieldGroup>
    </form>
  </AuthShell>
</template>
