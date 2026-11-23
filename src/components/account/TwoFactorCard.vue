<script setup lang="ts">
import { computed, ref } from 'vue';
import { Copy, KeyRound, Mail, ShieldCheck, Smartphone } from '@lucide/vue';
import type { ApiError } from '@/config/api';
import { accountService, type EmailSetup, type TotpSetup } from '@/services/accountService';
import { useAuthStore } from '@/stores/auth';
import type { TwoFactorMethod } from '@/types';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import AppAlert from '@/components/common/AppAlert.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import VerificationCodeInput from '@/components/auth/VerificationCodeInput.vue';
import RecoveryCodesPanel from '@/components/account/RecoveryCodesPanel.vue';
import { confirmDialog } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';
import { useCountdown } from '@/composables/useCountdown';

const authStore = useAuthStore();
const security = computed(() => authStore.security);

const setup = ref<TotpSetup | EmailSetup | null>(null);
const recoveryCodes = ref<string[] | null>(null);
const code = ref('');
const codeError = ref<string | null>(null);
const busy = ref<string | null>(null);
const showSecret = ref(false);
const { remaining: resendIn, start: startCountdown } = useCountdown();
const RESEND_SECONDS = 60;


const methodLabel = (method: TwoFactorMethod | null | undefined) =>
  method === 'email' ? 'Email codes' : 'Authenticator app';

/** The secret in groups of four, for typing into an app by hand. */
const groupedSecret = computed(() =>
  setup.value?.method === 'totp' ? setup.value.secret.match(/.{1,4}/g)?.join(' ') ?? '' : '',
);

const start = async (method: TwoFactorMethod) => {
  busy.value = method;
  try {
    const response = await accountService.enableTwoFactor(method);
    if (!response) return; // password prompt cancelled

    setup.value = response.data;
    code.value = '';
    codeError.value = null;
    showSecret.value = false;
    if (method === 'email') startCountdown(RESEND_SECONDS);
  } catch (err) {
    toast.error(errorMessage(err, 'Could not start setup.'));
  } finally {
    busy.value = null;
  }
};

const confirm = async () => {
  busy.value = 'confirm';
  codeError.value = null;
  try {
    const { data } = await accountService.confirmTwoFactor(code.value);
    authStore.setUser(data.user);
    setup.value = null;
    recoveryCodes.value = data.recovery_codes;
    toast.success('Two-step verification is on.');
  } catch (err) {
    const error = err as ApiError;
    codeError.value = error.errors?.code?.[0] ?? error.message;
    code.value = '';
  } finally {
    busy.value = null;
  }
};

const resendSetupCode = async () => {
  try {
    await accountService.sendSetupCode();
    toast.success('A new code is on its way.');
    startCountdown(RESEND_SECONDS);
  } catch (err) {
    const error = err as ApiError;
    if (error.retryAfter) startCountdown(error.retryAfter);
    toast.error(error.message);
  }
};

const cancelSetup = async () => {
  setup.value = null;
  try {
    await accountService.cancelTwoFactorSetup();
  } catch {
    // Nothing was switched on; an unconfirmed setup is harmless.
  }
};

const regenerate = async () => {
  const { confirmed } = await confirmDialog({
    title: 'Make new recovery codes?',
    description: 'Your current recovery codes will stop working straight away.',
    confirmText: 'Make new codes',
  });
  if (!confirmed) return;

  busy.value = 'regenerate';
  try {
    const response = await accountService.regenerateRecoveryCodes();
    if (!response) return;
    recoveryCodes.value = response.data.recovery_codes;
    await authStore.fetchUser();
  } catch (err) {
    toast.error(errorMessage(err, 'Could not make new codes.'));
  } finally {
    busy.value = null;
  }
};

const disable = async () => {
  const { confirmed } = await confirmDialog({
    title: 'Turn off two-step verification?',
    description: 'Signing in will only need your password. Your recovery codes will stop working.',
    confirmText: 'Turn off',
    destructive: true,
  });
  if (!confirmed) return;

  busy.value = 'disable';
  try {
    const response = await accountService.disableTwoFactor();
    if (!response) return;
    authStore.setUser(response.data.user);
    toast.success('Two-step verification is off.');
  } catch (err) {
    toast.error(errorMessage(err, 'Could not turn it off.'));
  } finally {
    busy.value = null;
  }
};

const copySecret = async () => {
  if (setup.value?.method !== 'totp') return;
  try {
    await navigator.clipboard.writeText(setup.value.secret);
    toast.success('Key copied');
  } catch {
    showSecret.value = true;
  }
};
</script>

<template>
  <Card>
    <CardHeader>
      <div class="flex items-start gap-3">
        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <ShieldCheck class="size-5" />
        </div>
        <div>
          <CardTitle class="font-semibold">Two-step verification</CardTitle>
          <CardDescription class="mt-1">
            Ask for a one-time code as well as your password when you sign in.
          </CardDescription>
        </div>
      </div>
      <CardAction class="ml-4">
        <StatusBadge :tone="security?.two_factor_enabled ? 'success' : 'neutral'" dot>
          {{ security?.two_factor_enabled ? 'On' : 'Off' }}
        </StatusBadge>
      </CardAction>
    </CardHeader>

    <CardContent class="flex flex-col gap-5">
      <!-- Recovery codes, straight after setup or regeneration -->
      <RecoveryCodesPanel v-if="recoveryCodes" :codes="recoveryCodes" @done="recoveryCodes = null" />

      <!-- Setup: authenticator app -->
      <template v-else-if="setup?.method === 'totp'">
        <ol class="flex flex-col gap-5 text-sm">
          <li class="flex flex-col gap-3">
            <span class="font-medium">1. Scan this QR code with your authenticator app</span>
            <span class="text-muted-foreground">Google Authenticator, Microsoft Authenticator, 1Password, Authy and others all work.</span>
            <!-- Server-generated SVG of the otpauth:// URL; white tile so it scans in dark mode too. -->
            <div class="w-fit rounded-xl bg-white p-3 ring-1 ring-foreground/10" v-html="setup.qr_svg" />
            <div>
              <Button v-if="!showSecret" variant="link" size="sm" class="h-auto p-0" @click="showSecret = true">
                Can't scan it? Enter a key instead
              </Button>
              <div v-else class="flex flex-wrap items-center gap-2">
                <code class="rounded-md bg-muted px-2 py-1 font-mono text-xs tracking-wider select-all">{{ groupedSecret }}</code>
                <Button variant="ghost" size="icon-sm" aria-label="Copy key" title="Copy key" @click="copySecret">
                  <Copy />
                </Button>
              </div>
            </div>
          </li>
          <li>
            <form class="flex flex-col gap-3" @submit.prevent="confirm">
              <Field :data-invalid="!!codeError || undefined" class="max-w-xs">
                <FieldLabel for="totp-setup-code">2. Enter the 6-digit code it shows</FieldLabel>
                <VerificationCodeInput id="totp-setup-code" v-model="code" :invalid="!!codeError" />
                <FieldError v-if="codeError">{{ codeError }}</FieldError>
              </Field>
              <div class="flex gap-2">
                <Button type="submit" :disabled="code.length !== 6 || busy === 'confirm'">
                  <Spinner v-if="busy === 'confirm'" />
                  Turn on
                </Button>
                <Button type="button" variant="outline" @click="cancelSetup">Cancel</Button>
              </div>
            </form>
          </li>
        </ol>
      </template>

      <!-- Setup: email codes -->
      <form v-else-if="setup?.method === 'email'" class="flex flex-col gap-3" @submit.prevent="confirm">
        <p class="text-sm text-muted-foreground">
          We emailed a 6-digit code to <span class="font-medium text-foreground">{{ setup.email_hint }}</span>. Enter it to turn on email codes.
        </p>
        <Field :data-invalid="!!codeError || undefined" class="max-w-xs">
          <FieldLabel for="email-setup-code">Verification code</FieldLabel>
          <VerificationCodeInput id="email-setup-code" v-model="code" :invalid="!!codeError" />
          <FieldError v-if="codeError">{{ codeError }}</FieldError>
        </Field>
        <div class="flex flex-wrap items-center gap-2">
          <Button type="submit" :disabled="code.length !== 6 || busy === 'confirm'">
            <Spinner v-if="busy === 'confirm'" />
            Turn on
          </Button>
          <Button type="button" variant="outline" @click="cancelSetup">Cancel</Button>
          <Button type="button" variant="link" size="sm" :disabled="resendIn > 0" @click="resendSetupCode">
            {{ resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code' }}
          </Button>
        </div>
      </form>

      <!-- On -->
      <template v-else-if="security?.two_factor_enabled">
        <div class="grid gap-3 text-sm sm:grid-cols-2">
          <div class="flex items-center gap-2">
            <Smartphone v-if="security.two_factor_method === 'totp'" class="size-4 text-muted-foreground" />
            <Mail v-else class="size-4 text-muted-foreground" />
            <span>{{ methodLabel(security.two_factor_method) }}</span>
          </div>
          <div class="flex items-center gap-2">
            <KeyRound class="size-4 text-muted-foreground" />
            <span>{{ security.recovery_codes_left }} recovery {{ security.recovery_codes_left === 1 ? 'code' : 'codes' }} left</span>
          </div>
        </div>

        <AppAlert v-if="security.recovery_codes_left <= 2" tone="warning">
          You are running low on recovery codes. Make new ones so you are not locked out if you lose your {{ security.two_factor_method === 'email' ? 'email access' : 'phone' }}.
        </AppAlert>

        <div class="flex flex-wrap gap-2">
          <Button variant="outline" :disabled="busy === 'regenerate'" @click="regenerate">
            <Spinner v-if="busy === 'regenerate'" />
            New recovery codes
          </Button>
          <Button
            v-if="!security.two_factor_required"
            variant="outline"
            class="text-destructive hover:text-destructive"
            :disabled="busy === 'disable'"
            @click="disable"
          >
            <Spinner v-if="busy === 'disable'" />
            Turn off
          </Button>
        </div>
        <p v-if="security.two_factor_required" class="text-xs text-muted-foreground">
          Required for accounts that can manage users, roles or permissions, so it can't be turned off.
        </p>
      </template>

      <!-- Off: choose a method -->
      <template v-else>
        <div class="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            class="flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/50 disabled:opacity-50"
            :disabled="!!busy"
            @click="start('totp')"
          >
            <span class="flex items-center gap-2 text-sm font-medium">
              <Spinner v-if="busy === 'totp'" />
              <Smartphone v-else class="size-4" />
              Authenticator app
              <StatusBadge tone="success" class="ml-auto">Recommended</StatusBadge>
            </span>
            <span class="text-xs text-muted-foreground">A code from an app on your phone. Works offline.</span>
          </button>
          <button
            type="button"
            class="flex flex-col gap-1 rounded-xl border p-4 text-left transition-colors hover:border-primary/50 hover:bg-muted/50 disabled:opacity-50"
            :disabled="!!busy"
            @click="start('email')"
          >
            <span class="flex items-center gap-2 text-sm font-medium">
              <Spinner v-if="busy === 'email'" />
              <Mail v-else class="size-4" />
              Email codes
            </span>
            <span class="text-xs text-muted-foreground">A code sent to {{ authStore.user?.email }} each time you sign in.</span>
          </button>
        </div>
      </template>
    </CardContent>
  </Card>
</template>
