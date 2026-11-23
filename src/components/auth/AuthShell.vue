<script setup lang="ts">
import loginBg from '@/assets/login-bg.jpg';

/**
 * The split-screen frame every signed-out page shares: sign in, forgot and
 * reset password, invite, choose-your-password. Form panel on the left, the
 * photo on the right.
 */
defineProps<{
  title: string;
  description?: string;
}>();
</script>

<template>
  <!-- Full-screen split: the form on the left half, the photo filling the right -->
  <div class="flex min-h-svh w-full">
    <!-- Left Side: Form -->
    <div class="relative flex w-full flex-col justify-center overflow-hidden bg-background p-8 md:w-1/2 md:p-16">
      <!-- Soft glow in the bottom-left corner, in the theme colour so it works in dark mode -->
      <div aria-hidden="true" class="pointer-events-none absolute -bottom-24 -left-24 size-64 rounded-full bg-primary/15 blur-[80px]" />

      <!-- Bordered panel around the form -->
      <div class="relative flex flex-col gap-10 rounded-3xl border bg-card p-8 md:mx-auto md:w-[450px] md:p-10">
        <div class="flex flex-col gap-3">
          <!-- Brand logo: needs a light chip to stay legible in both themes -->
          <div class="mb-5 flex h-[45px] w-[100px] rounded-xl bg-white p-1.5 ring-1 ring-foreground/10">
            <img src="https://upload.wikimedia.org/wikipedia/commons/e/e1/Shopify_Logo.png" alt="Logo" class="w-full object-contain">
          </div>
          <h2 class="font-heading text-2xl font-semibold tracking-tight text-foreground">{{ title }}</h2>
          <p v-if="description || $slots.description" class="text-base text-muted-foreground">
            <slot name="description">{{ description }}</slot>
          </p>
        </div>

        <slot />
      </div>
    </div>

    <!-- Right Side: Image/Branding (text sits on the photo, so it stays white in both themes) -->
    <div class="relative hidden md:block md:w-1/2">
      <img :src="loginBg" alt="Shopify CRM" class="absolute inset-0 h-full w-full object-cover">
      <div class="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent"></div>
      <div class="absolute bottom-16 left-16 right-16 text-white drop-shadow-lg">
        <h3 class="font-heading mb-3 text-3xl font-semibold leading-tight text-white drop-shadow-md">Shopify CRM</h3>
        <p class="text-lg font-medium text-white/90">Streamlined tools for tracking installs, uninstalls, and customer subscriptions across our organization's apps.</p>
      </div>
    </div>
  </div>
</template>
