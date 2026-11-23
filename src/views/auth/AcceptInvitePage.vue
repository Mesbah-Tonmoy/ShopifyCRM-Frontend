<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { useAuthStore } from '@/stores/auth';
import { meetsPasswordRules } from '@/lib/password';
import { useEmailedLink } from '@/composables/useEmailedLink';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import AppAlert from '@/components/common/AppAlert.vue';
import AuthShell from '@/components/auth/AuthShell.vue';
import NewPasswordFields from '@/components/auth/NewPasswordFields.vue';
import { toast } from '@/utils/toast';

/**
 * Landing page for an invite email: check the link, then let the new user
 * choose their password. They are signed in once it is set.
 */
const router = useRouter();
const authStore = useAuthStore();
const { token, email } = useEmailedLink();

const checking = ref(true);
const name = ref('');
const linkError = ref<string | null>(null);

const password = ref('');
const confirmation = ref('');
const saving = ref(false);
const passwordErrors = ref<string[]>([]);
const error = ref<string | null>(null);

const canSubmit = computed(() => meetsPasswordRules(password.value) && password.value === confirmation.value && !saving.value);

onMounted(async () => {
  if (!token || !email) {
    linkError.value = 'This invite link is incomplete. Open it again from your email.';
    checking.value = false;
    return;
  }

  try {
    const { data } = await accountService.verifyInvitation(token, email);
    if (data.valid) {
      name.value = data.name ?? '';
    } else {
      linkError.value = data.message ?? 'This invite link is invalid or has expired.';
    }
  } catch (err) {
    linkError.value = (err as ApiError).message;
  } finally {
    checking.value = false;
  }
});

const submit = async () => {
  saving.value = true;
  error.value = null;
  passwordErrors.value = [];

  try {
    const { data } = await accountService.acceptInvitation({
      token,
      email,
      password: password.value,
      password_confirmation: confirmation.value,
    });

    authStore.setUser(data.user);
    toast.success(`Welcome, ${data.user.name}!`, { description: 'Your password is set and you are signed in.' });
    router.replace({ name: 'dashboard' });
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
  <AuthShell v-if="checking" title="Checking your invite..." description="One moment.">
    <div class="flex justify-center py-6"><Spinner class="size-6" /></div>
  </AuthShell>

  <AuthShell v-else-if="linkError" title="This invite link doesn't work">
    <div class="flex flex-col gap-4">
      <AppAlert tone="danger">{{ linkError }}</AppAlert>
      <p class="text-sm text-muted-foreground">
        Invite links last 72 hours and work once. Ask an administrator to send a new one — or, if you already set your password, sign in.
      </p>
      <Button size="lg" class="w-full" as-child>
        <router-link :to="{ name: 'login' }">Go to sign in</router-link>
      </Button>
    </div>
  </AuthShell>

  <AuthShell v-else :title="name ? `Welcome, ${name}` : 'Welcome'" description="Choose a password to activate your account.">
    <form @submit.prevent="submit">
      <FieldGroup>
        <Field>
          <FieldLabel for="email">Email</FieldLabel>
          <Input id="email" :model-value="email" type="email" autocomplete="username" readonly />
        </Field>

        <NewPasswordFields v-model:password="password" v-model:confirmation="confirmation" label="Password" :errors="passwordErrors" />

        <AppAlert v-if="error" tone="danger">{{ error }}</AppAlert>

        <Button type="submit" size="lg" class="w-full" :disabled="!canSubmit">
          <Spinner v-if="saving" />
          {{ saving ? 'Activating...' : 'Activate account' }}
        </Button>
      </FieldGroup>
    </form>
  </AuthShell>
</template>
