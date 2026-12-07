<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { BACKEND_URL, type ApiError } from '@/config/api';
import { accountService } from '@/services/accountService';
import { GoogleIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import AppAlert from '@/components/common/AppAlert.vue';
import AuthShell from '@/components/auth/AuthShell.vue';
import PasswordInput from '@/components/auth/PasswordInput.vue';
import VerificationCodeInput from '@/components/auth/VerificationCodeInput.vue';
import { toast } from '@/utils/toast';
import { rememberSsoIntent, resumeSso, safeRedirect, ssoIntent } from '@/router/redirect';
import { portalService } from '@/services/portalService';
import type { Tone } from '@/lib/tones';
import { useCountdown } from '@/composables/useCountdown';

const router = useRouter();
const route = useRoute();
const authStore = useAuthStore();

const email = ref('');
const password = ref('');
const rememberMe = ref(false);

// A portal sign-in waiting on this one (see /oauth/authorize). Only its ID is
// in the URL; the portal's name comes from the API.
const sso = ssoIntent(route.query.sso);
const continueTo = ref<string | null>(null);

/** One-off messages carried in the URL by the page that sent the user here. */
const notice = computed((): { tone: Tone; text: string } | null => {
  if (route.query.reset) return { tone: 'success', text: 'Your password has been reset. Sign in with your new password.' };
  if (route.query.expired) return { tone: 'info', text: 'Your session has ended. Please sign in again.' };
  if (route.query.signed_out) return { tone: 'success', text: "You've been signed out of Shopify CRM." };
  return null;
});

onMounted(async () => {
  authStore.cancelTwoFactor();
  authStore.error = route.query.error ? String(route.query.error) : null;

  if (sso) {
    try {
      continueTo.value = (await portalService.getSsoIntent(sso)).data?.portal.name ?? null;
    } catch {
      // No banner; signing in still resumes (or lands on the dashboard).
    }
  }
});

const goToApp = () => {
  if (sso) {
    resumeSso(sso);
    return;
  }

  router.replace(safeRedirect(route.query.redirect));
};

const handleLogin = async () => {
  const result = await authStore.login({
    email: email.value,
    password: password.value,
    remember: rememberMe.value,
  });

  if (result === 'ok') {
    password.value = '';
    goToApp();
  } else if (result === 'two_factor') {
    password.value = '';
  }
};

// ------------------------------------------------- Verification-code step

const code = ref('');
const recoveryCode = ref('');
const useRecovery = ref(false);
const trustDevice = ref(false);
const codeError = ref<string | null>(null);
const verifying = ref(false);
const { remaining: resendIn, start: startCountdown } = useCountdown();
const RESEND_SECONDS = 60;

const pending = computed(() => authStore.pendingTwoFactor);


const backToSignIn = (message?: string) => {
  authStore.cancelTwoFactor();
  code.value = '';
  recoveryCode.value = '';
  useRecovery.value = false;
  codeError.value = null;
  authStore.error = message ?? null;
};

const verify = async () => {
  verifying.value = true;
  codeError.value = null;

  try {
    const { data } = await accountService.twoFactorChallenge(
      useRecovery.value
        ? { recovery_code: recoveryCode.value, trust_device: trustDevice.value }
        : { code: code.value, trust_device: trustDevice.value },
    );

    authStore.cancelTwoFactor();
    authStore.setUser(data.user);

    if (useRecovery.value) {
      toast.warning('You signed in with a recovery code', {
        description: `${data.user.security?.recovery_codes_left ?? 0} left. You can make new ones on the Security page.`,
      });
    }

    goToApp();
  } catch (err) {
    const error = err as ApiError;

    if (error.code === 'login_expired') {
      backToSignIn(error.message);
      return;
    }

    codeError.value = error.errors?.code?.[0] ?? error.errors?.recovery_code?.[0] ?? error.message;
    code.value = '';
  } finally {
    verifying.value = false;
  }
};

const resend = async () => {
  try {
    await accountService.resendChallengeCode();
    toast.success('A new code is on its way.');
    startCountdown(RESEND_SECONDS);
  } catch (err) {
    const error = err as ApiError;
    if (error.code === 'login_expired') return backToSignIn(error.message);
    if (error.retryAfter) startCountdown(error.retryAfter);
    toast.error(error.message);
  }
};

const switchToRecovery = (value: boolean) => {
  useRecovery.value = value;
  codeError.value = null;
};

// ------------------------------------------------------------- Google

const isGoogleLoading = ref(false);

const loginWithGoogle = () => {
  isGoogleLoading.value = true;
  rememberSsoIntent(sso);
  // The API keeps the box's state through the round trip to Google.
  window.location.href = `${BACKEND_URL}/auth/google${rememberMe.value ? '?remember=1' : ''}`;
};

// Email codes are sent the moment the code step opens, so the resend
// countdown starts then too.
watch(
  () => pending.value?.method,
  (method) => {
    if (method === 'email') startCountdown(RESEND_SECONDS);
  },
);
</script>

<template>
  <!-- Step 2: verification code -->
  <AuthShell
    v-if="pending"
    title="Two-step verification"
  >
    <template #description>
      <template v-if="useRecovery">Enter one of the recovery codes you saved when you set up two-step verification.</template>
      <template v-else-if="pending.method === 'email'">We emailed a 6-digit code to <span class="font-medium text-foreground">{{ pending.emailHint }}</span>. It expires in 10 minutes.</template>
      <template v-else>Open your authenticator app and enter the 6-digit code for Shopify CRM.</template>
    </template>

    <form @submit.prevent="verify">
      <FieldGroup>
        <Field v-if="useRecovery" :data-invalid="!!codeError || undefined">
          <FieldLabel for="recovery_code">Recovery code</FieldLabel>
          <Input
            id="recovery_code"
            v-model="recoveryCode"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            placeholder="abcde-12345"
            class="font-mono"
            required
            autofocus
            :aria-invalid="!!codeError || undefined"
          />
          <FieldError v-if="codeError">{{ codeError }}</FieldError>
        </Field>

        <Field v-else :data-invalid="!!codeError || undefined">
          <FieldLabel for="code">Verification code</FieldLabel>
          <VerificationCodeInput id="code" v-model="code" autofocus :invalid="!!codeError" />
          <FieldError v-if="codeError">{{ codeError }}</FieldError>
        </Field>

        <Field orientation="horizontal" class="gap-2.5">
          <Checkbox id="trust_device" v-model="trustDevice" />
          <div>
            <FieldLabel for="trust_device">Don't ask again on this browser for 30 days</FieldLabel>
            <FieldDescription class="text-xs">Only on a computer you trust.</FieldDescription>
          </div>
        </Field>

        <Button
          type="submit"
          size="lg"
          class="w-full"
          :disabled="verifying || (useRecovery ? !recoveryCode : code.length !== 6)"
        >
          <Spinner v-if="verifying" />
          {{ verifying ? 'Verifying...' : 'Verify' }}
        </Button>

        <div class="flex flex-col items-center gap-2 text-sm">
          <Button
            v-if="pending.method === 'email' && !useRecovery"
            type="button"
            variant="link"
            size="sm"
            class="h-auto p-0"
            :disabled="resendIn > 0"
            @click="resend"
          >
            {{ resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code' }}
          </Button>
          <Button type="button" variant="link" size="sm" class="h-auto p-0" @click="switchToRecovery(!useRecovery)">
            {{ useRecovery ? 'Use a verification code instead' : 'Use a recovery code' }}
          </Button>
          <Button type="button" variant="link" size="sm" class="h-auto p-0 text-muted-foreground" @click="backToSignIn()">
            Back to sign in
          </Button>
        </div>
      </FieldGroup>
    </form>
  </AuthShell>

  <!-- Step 1: email and password -->
  <AuthShell v-else title="Sign in" description="Welcome back! Please enter your details.">
    <form @submit.prevent="handleLogin">
      <FieldGroup>
        <AppAlert v-if="continueTo" tone="info">
          Sign in to continue to <span class="font-medium text-foreground">{{ continueTo }}</span>.
        </AppAlert>
        <AppAlert v-if="notice" :tone="notice.tone">{{ notice.text }}</AppAlert>

        <Field>
          <FieldLabel for="email">Email</FieldLabel>
          <Input
            id="email"
            v-model="email"
            type="email"
            required
            placeholder="Enter your email"
            autocomplete="username"
          />
        </Field>

        <Field>
          <FieldLabel for="password">Password</FieldLabel>
          <PasswordInput id="password" v-model="password" autocomplete="current-password" placeholder="••••••••" required />
        </Field>

        <div class="flex items-center justify-between">
          <Field orientation="horizontal" class="w-auto gap-2.5">
            <Checkbox id="remember_me" v-model="rememberMe" />
            <FieldLabel for="remember_me">Remember me</FieldLabel>
          </Field>
          <div class="text-sm">
            <router-link
              :to="{ name: 'forgot-password', query: email ? { email } : {} }"
              class="font-semibold text-foreground transition-colors hover:text-primary"
            >
              Forgot password?
            </router-link>
          </div>
        </div>

        <AppAlert v-if="authStore.error" tone="danger">
          {{ authStore.error }}
        </AppAlert>

        <Button
          type="submit"
          size="lg"
          class="w-full"
          :disabled="authStore.loading || isGoogleLoading"
        >
          <span v-if="authStore.loading">Signing in...</span>
          <span v-else>Sign In</span>
        </Button>

        <FieldSeparator class="my-1 *:data-[slot=field-separator-content]:bg-card">
          Or continue with
        </FieldSeparator>

        <Button
          type="button"
          variant="outline"
          size="lg"
          class="w-full"
          @click="loginWithGoogle"
          :disabled="authStore.loading || isGoogleLoading"
        >
          <template v-if="isGoogleLoading">
            <Spinner />
            Redirecting...
          </template>
          <template v-else>
            <GoogleIcon />
            Sign in with Google
          </template>
        </Button>
      </FieldGroup>
    </form>
  </AuthShell>
</template>
