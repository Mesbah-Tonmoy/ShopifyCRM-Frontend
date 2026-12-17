import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import { useAuthStore } from '@/stores/auth'
import { resumeSso, ssoIntent } from '@/router/redirect'

const routes = [
  {
    path: '/',
    name: 'login',
    component: () => import('@/views/auth/LoginPage.vue'),
    meta: { isPublic: true, guestOnly: true },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('@/views/auth/ForgotPasswordPage.vue'),
    meta: { isPublic: true, guestOnly: true },
  },
  {
    // Emailed links. Public even when signed in: someone may open a reset
    // link for another account, and the link itself is the credential.
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('@/views/auth/ResetPasswordPage.vue'),
    meta: { isPublic: true },
  },
  {
    path: '/set-password',
    name: 'accept-invite',
    component: () => import('@/views/auth/AcceptInvitePage.vue'),
    meta: { isPublic: true },
  },
  {
    // Signed in, but has never chosen their own password.
    path: '/choose-password',
    name: 'choose-password',
    component: () => import('@/views/auth/ChoosePasswordPage.vue'),
    meta: { requiresAuth: true, accountSetup: true },
  },
  {
    // Where /oauth/authorize sends a signed-in user who may not use a portal.
    // Signed in, but outside the app shell: they came from another portal.
    path: '/portals/no-access',
    name: 'portal-no-access',
    component: () => import('@/views/portals/PortalNoAccessPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    // The API could not say who is signed in (server error, offline). Not a
    // sign-out: the session is untouched, and "Try again" usually just works.
    path: '/unavailable',
    name: 'unavailable',
    component: () => import('@/views/UnavailablePage.vue'),
    meta: { isPublic: true },
  },
  {
    path: '/auth/callback',
    name: 'auth-callback',
    component: () => import('@/views/AuthCallback.vue'),
    meta: { isPublic: true }
  },
  {
    // Merchant-facing board. Public and embedded in an iframe by each Shopify
    // app, so it sits outside the authenticated tree and skips the auth check.
    path: '/board/:slug',
    component: () => import('@/layouts/BoardLayout.vue'),
    meta: { isPublic: true, isBoard: true },
    children: [
      {
        // The roadmap is the whole board, and takes the bare path so that
        // embeds pointing at /board/{slug} land on it unchanged.
        path: '',
        name: 'board-roadmap',
        component: () => import('@/views/board/BoardRoadmapView.vue'),
      },
    ],
  },
  {
    path: '/',
    component: MainLayout,
    meta: { requiresAuth: true },
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/DashboardPage.vue'),
      },
      {
        path: 'updates',
        name: 'crm-updates',
        component: () => import('@/views/updates/CrmUpdatesPage.vue'),
      },
      {
        path: 'updates/:id(\\d+)',
        name: 'crm-update',
        component: () => import('@/views/updates/CrmUpdateDetailPage.vue'),
      },
      {
        path: 'settings/announcements',
        name: 'announcements',
        component: () => import('@/views/updates/AnnouncementsPage.vue'),
        meta: { superAdmin: true }
      },
      {
        // One record for new and edit: the editor swaps "new" for the id after
        // the first save without remounting (and keeps its leave guard).
        path: 'settings/announcements/:id(new|\\d+)',
        name: 'announcement-edit',
        component: () => import('@/views/updates/AnnouncementEditorPage.vue'),
        meta: { superAdmin: true }
      },
      {
        path: 'apps',
        name: 'apps',
        component: () => import('@/views/AppsPage.vue'),
        meta: { permission: 'apps.view' }
      },
      {
        path: 'installations',
        name: 'installations',
        component: () => import('@/views/InstallationsPage.vue'),
        meta: { permission: 'installations.view' }
      },
      {
        path: 'installations/locations',
        name: 'store-locations',
        component: () => import('@/views/StoreLocationsPage.vue'),
        meta: { permission: 'installations.view' }
      },
      {
        path: 'pricing-plan',
        name: 'pricing-plan',
        component: () => import('@/views/PricingPlanPage.vue'),
        meta: { permission: 'pricing_plans.view' }
      },
      {
        path: 'pricing-plan/:id/features',
        name: 'PricingPlanFeatures',
        component: () => import('@/views/PricingPlanFeaturesPage.vue'),
        meta: { permission: 'pricing_plans.view' }
      },
      {
        path: 'integrations',
        name: 'integrations',
        component: () => import('@/views/IntegrationsPage.vue'),
        meta: { permission: 'integrations.view' }
      },
      {
        path: 'smtp-setup',
        name: 'smtp-setup',
        component: () => import('@/views/SmtpProvidersPage.vue'),
        meta: { permission: 'smtp.view' }
      },
      {
        path: 'ses-tenants',
        name: 'ses-tenants',
        component: () => import('@/views/SesTenantsPage.vue'),
        meta: { permission: 'ses_tenants.view' }
      },
      {
        path: 'email-templates',
        name: 'email-templates',
        component: () => import('@/views/EmailTemplatesPage.vue'),
        meta: { permission: 'email_templates.view' }
      },
      {
        path: 'campaigns',
        name: 'campaigns',
        component: () => import('@/views/campaigns/CampaignsPage.vue'),
        meta: { permission: 'campaigns.view' }
      },
      {
        // One record for new and edit: the editor swaps "new" for the id after
        // the first save without remounting (and keeps its leave guard).
        path: 'campaigns/:id(new|\\d+)/edit',
        name: 'campaign-edit',
        component: () => import('@/views/campaigns/CampaignEditorPage.vue'),
        meta: { permission: 'campaigns.manage' }
      },
      {
        path: 'campaigns/:id(\\d+)',
        name: 'campaign-detail',
        component: () => import('@/views/campaigns/CampaignDetailPage.vue'),
        meta: { permission: 'campaigns.view' }
      },
      {
        path: 'campaigns/:id(\\d+)/sends/:sendId(\\d+)/edit',
        name: 'campaign-new-installs-email',
        component: () => import('@/views/campaigns/NewInstallsEmailPage.vue'),
        meta: { permission: 'campaigns.manage' }
      },
      {
        path: 'campaigns/media',
        name: 'media-library',
        component: () => import('@/views/campaigns/MediaLibraryPage.vue'),
        meta: { permission: 'campaigns.view' }
      },
      {
        path: 'campaigns/suppressions',
        name: 'campaign-suppressions',
        component: () => import('@/views/campaigns/SuppressionsPage.vue'),
        meta: { permission: 'campaigns.view' }
      },
      {
        path: 'feature-requests',
        name: 'feature-requests',
        component: () => import('@/views/FeatureRequestsPage.vue'),
        meta: { permission: 'feature_requests.view' }
      },
      {
        path: 'board-settings',
        name: 'board-settings',
        component: () => import('@/views/BoardSettingsPage.vue'),
        meta: { permission: 'board_settings.edit' }
      },
      {
        path: 'features',
        name: 'features',
        component: () => import('@/views/FeaturesPage.vue'),
        meta: { permission: 'features.view' }
      },
      {
        path: 'account/security',
        name: 'account-security',
        component: () => import('@/views/account/AccountSecurityPage.vue'),
        meta: { accountSetup: true },
      },
      {
        path: 'settings/portals',
        name: 'portal-registry',
        component: () => import('@/views/portals/PortalRegistryPage.vue'),
        meta: { permission: 'portals.view' }
      },
      {
        path: 'accounts/users',
        name: 'accounts-users',
        component: () => import('@/views/accounts/AccountsUsersPage.vue'),
        meta: { permission: 'users.view' }
      },
      {
        path: 'accounts/permissions',
        name: 'accounts-permissions',
        component: () => import('@/views/accounts/AccountsPermissionsPage.vue'),
        meta: { permission: 'permissions.view' }
      },
      {
        path: 'accounts/roles',
        name: 'accounts-roles',
        component: () => import('@/views/accounts/AccountsRolesPage.vue'),
        meta: { permission: 'roles.view' }
      }
    ]
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  // The public board never touches CRM auth: a merchant has no admin session,
  // and an admin browsing it should get no extra privileges.
  if (to.matched.some(record => record.meta.isBoard)) {
    return true
  }

  const authStore = useAuthStore()

  // Asks the API who is signed in, once per page load.
  await authStore.checkAuth()

  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  const guestOnly = to.matched.some(record => record.meta.guestOnly)

  // A server error is not a sign-out: say so, instead of showing sign-in.
  if (requiresAuth && authStore.unavailable && !authStore.isAuthenticated) {
    return { name: 'unavailable', query: { redirect: to.fullPath } }
  }

  if (requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login', query: to.fullPath !== '/dashboard' ? { redirect: to.fullPath } : {} }
  }

  if (guestOnly && authStore.isAuthenticated) {
    // Already signed in (another tab, say) while a portal sign-in waits:
    // finish it rather than stopping at the dashboard.
    const sso = ssoIntent(to.query.sso)
    if (sso && !authStore.security?.must_set_password) {
      resumeSso(sso)
      return false
    }

    return { name: 'dashboard' }
  }

  // Account setup comes first: the API refuses everything else until it is done.
  const security = authStore.security
  if (requiresAuth && security) {
    const onSetupPage = to.matched.some(record => record.meta.accountSetup)

    if (security.must_set_password && to.name !== 'choose-password') {
      return { name: 'choose-password' }
    }

    if (!security.must_set_password && to.name === 'choose-password') {
      return { name: 'dashboard' }
    }

    if (security.two_factor_required && !security.two_factor_enabled && !onSetupPage) {
      return { name: 'account-security', query: { setup: '2fa' } }
    }
  }

  // Writing CRM Updates belongs to the super-admin role alone.
  if (to.matched.some(record => record.meta.superAdmin) && !authStore.isSuperAdmin) {
    return { name: 'dashboard' }
  }

  const requiredPermission = to.meta.permission as string | undefined
  if (requiredPermission && !authStore.hasPermission(requiredPermission)) {
    console.warn(`User lacks permission: ${requiredPermission}`)
    return { name: 'dashboard' }
  }

  return true
})

export default router
