import './assets/css/main.css'
import 'vue-sonner/style.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { initNotificationListener } from './utils/notificationListener'
import { applyColorMode } from './composables/useColorMode'
import { apiService } from './config/api'
import { useAuthStore } from './stores/auth'

const app = createApp(App)

// Sign-in used to keep a bearer token in localStorage. Those tokens are revoked
// server-side; clear the leftover copy too. (Safe to delete after a while.)
try {
  localStorage.removeItem('token')
} catch {
  // Storage blocked: nothing to clear.
}

app.use(createPinia())
app.use(router)

// The session ended while the app was open (it expired, or the user signed
// out on another device): drop the user and go to sign in.
apiService.onUnauthorized(() => {
  const authStore = useAuthStore()
  if (!authStore.isAuthenticated) return

  authStore.sessionExpired()
  const current = router.currentRoute.value
  if (current.matched.some(record => record.meta.requiresAuth)) {
    router.replace({ name: 'login', query: { expired: '1', redirect: current.fullPath } })
  }
})

// The API wants the account finished first (own password, or 2FA by policy).
// Refresh what we know of the user, and let the router guard send them there.
apiService.onAccountSetupRequired(async (code) => {
  const authStore = useAuthStore()
  await authStore.fetchUser()
  router.replace(
    code === 'password_setup_required'
      ? { name: 'choose-password' }
      : { name: 'account-security', query: { setup: '2fa' } },
  )
})

applyColorMode(router)

// Initialize Echo listener
initNotificationListener();

app.mount('#app')
