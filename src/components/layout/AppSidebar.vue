<script setup lang="ts">
import { computed, onMounted, ref, watch, type Component } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import {
  AppWindow,
  Blocks,
  Building2,
  ChevronRight,
  CircleDollarSign,
  FolderOpen,
  Layers,
  Images,
  LayoutDashboard,
  Mail,
  Megaphone,
  MessageSquareText,
  Network,
  Rocket,
  Send,
  Server,
  Sparkles,
  Users,
  Zap,
} from '@lucide/vue';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar';
import { useAppsStore } from '@/stores/apps';
import { useAuthStore } from '@/stores/auth';
import { useMyPortalsStore } from '@/stores/portals';
import { useNotificationsStore } from '@/stores/notifications';

interface NavLink {
  title: string;
  to: RouteLocationRaw;
  isActive: boolean;
  permission?: string;
  /** Only for the super-admin role (a role check, not a permission). */
  superAdmin?: boolean;
  /** A count shown at the end of the item, e.g. unread updates. */
  badge?: number;
}

/** Another of the organisation's portals: a plain link, it leaves the SPA. */
interface ExternalLink {
  external: true;
  title: string;
  href: string;
  icon: Component;
  permission?: undefined;
  superAdmin?: undefined;
  children?: undefined;
}

type NavItem =
  | (NavLink & { icon: Component; children?: undefined; external?: false })
  | ExternalLink
  | { title: string; icon: Component; permission?: string; superAdmin?: undefined; children: NavLink[]; external?: false };

/** A labelled block of the sidebar, as in the shadcn sidebar examples. */
interface NavSection {
  label: string;
  items: NavItem[];
}

const route = useRoute();
const authStore = useAuthStore();
const appsStore = useAppsStore();
const portalsStore = useMyPortalsStore();
const notificationsStore = useNotificationsStore();
const { state, setOpen } = useSidebar();

const can = (permission?: string, superAdmin?: boolean) =>
  (!superAdmin || authStore.isSuperAdmin) && (!permission || authStore.hasPermission(permission));

const link = (title: string, name: string, permission?: string): NavLink => ({
  title,
  to: { name },
  isActive: route.name === name,
  permission,
});

const navigation = computed<NavSection[]>(() => {
  const sections: NavSection[] = [
    {
      label: 'Overview',
      items: [
        { ...link('Dashboard', 'dashboard'), icon: LayoutDashboard },
        {
          ...link('CRM Updates', 'crm-updates'),
          isActive: route.name === 'crm-updates' || route.name === 'crm-update',
          icon: Rocket,
          badge: notificationsStore.unreadCount,
        },
      ],
    },
    {
      label: 'Apps',
      items: [
        { ...link('Apps', 'apps', 'apps.view'), icon: Blocks },
        {
          title: 'Installation List',
          icon: FolderOpen,
          permission: 'installations.view',
          children: [
            {
              title: 'All Installations',
              to: { name: 'installations' },
              isActive: route.name === 'installations' && !route.query.app_id,
            },
            { title: 'Store locations', to: { name: 'store-locations' }, isActive: route.name === 'store-locations' },
            ...appsStore.apps.map((app) => ({
              title: app.app_name,
              to: { name: 'installations', query: { app_id: app.id } },
              isActive: route.name === 'installations' && route.query.app_id === String(app.id),
            })),
          ],
        },
        { ...link('Pricing Plan', 'pricing-plan', 'pricing_plans.view'), icon: CircleDollarSign },
      ],
    },
    {
      label: 'Product',
      items: [
        {
          title: 'Feature Requests',
          icon: MessageSquareText,
          children: [
            link('All Requests', 'feature-requests', 'feature_requests.view'),
            link('Board Settings', 'board-settings', 'board_settings.edit'),
          ],
        },
        { ...link("What's New", 'features', 'features.view'), icon: Sparkles },
      ],
    },
    {
      label: 'Email',
      items: [
        {
          ...link('Campaigns', 'campaigns', 'campaigns.view'),
          isActive: ['campaigns', 'campaign-edit', 'campaign-detail'].includes(String(route.name)),
          icon: Send,
        },
        { ...link('Media library', 'media-library', 'campaigns.view'), icon: Images },
        { ...link('Email Templates', 'email-templates', 'email_templates.view'), icon: Mail },
        { ...link('SMTP Setup', 'smtp-setup', 'smtp.view'), icon: Server },
        { ...link('SES Tenants', 'ses-tenants', 'ses_tenants.view'), icon: Building2 },
      ],
    },
    {
      label: 'Settings',
      items: [
        { ...link('Integrations', 'integrations', 'integrations.view'), icon: Zap },
        { ...link('Portal Registry', 'portal-registry', 'portals.view'), icon: Network },
        {
          ...link('Announcements', 'announcements'),
          isActive: ['announcements', 'announcement-edit'].includes(String(route.name)),
          superAdmin: true,
          icon: Megaphone,
        },
        {
          title: 'Accounts',
          icon: Users,
          children: [
            link('Users', 'accounts-users', 'users.view'),
            link('Permissions', 'accounts-permissions', 'permissions.view'),
            link('Roles', 'accounts-roles', 'roles.view'),
          ],
        },
      ],
    },
    {
      // The organisation's other portals this user can open (signed in via SSO).
      label: 'Portals',
      items: portalsStore.portals.map((portal) => ({ external: true as const, title: portal.name, href: portal.url, icon: AppWindow })),
    },
  ];

  // Drop what the user cannot open; a sub-menu or section left empty disappears with it.
  return sections
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => can(item.permission, item.superAdmin))
        .map((item) => (item.children ? { ...item, children: item.children.filter((child) => can(child.permission, child.superAdmin)) } : item))
        .filter((item) => !item.children || item.children.length > 0),
    }))
    .filter((section) => section.items.length > 0);
});

// The theme's sidebar-accent is barely darker than the sidebar and is also the hover
// colour, so the current page gets a firmer fill of its own.
const ACTIVE = 'data-active:bg-sidebar-foreground/10 data-active:font-semibold';

/** Which sub-menus are open, keyed by title. */
const expanded = ref<Record<string, boolean>>({});

const hasActiveChild = (item: NavItem) => !!item.children?.some((child) => child.isActive);

// Open the sub-menu holding the current page, so it is visible after navigating or reloading.
watch(
  navigation,
  (sections) => {
    for (const item of sections.flatMap((section) => section.items)) {
      if (hasActiveChild(item)) expanded.value[item.title] = true;
    }
  },
  { immediate: true }
);

const toggleGroup = (title: string) => {
  // Sub-menus are hidden in the icon rail, so a click there expands the sidebar onto them.
  if (state.value === 'collapsed') {
    setOpen(true);
    expanded.value[title] = true;
    return;
  }
  expanded.value[title] = !expanded.value[title];
};

onMounted(() => {
  appsStore.fetchApps(1, 100);
  portalsStore.fetchPortals();
});
</script>

<template>
  <Sidebar collapsible="icon">
    <!-- Same height as AppHeader, so its bottom border continues the header's line -->
    <SidebarHeader class="h-16 justify-center border-b border-sidebar-border">
      <SidebarMenu class="group-data-[collapsible=icon]:items-center">
        <SidebarMenuItem>
          <SidebarMenuButton size="lg" as-child>
            <RouterLink :to="{ name: 'dashboard' }">
              <div class="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <Layers />
              </div>
              <span class="font-heading text-base font-semibold">Shopify CRM</span>
            </RouterLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </SidebarHeader>

    <SidebarContent>
      <!-- py-2 instead of the default p-4: with the content's gap-2, sections sit 24px apart rather than 40px -->
      <SidebarGroup v-for="section in navigation" :key="section.label" class="py-2">
        <SidebarGroupLabel>{{ section.label }}</SidebarGroupLabel>
        <SidebarMenu class="group-data-[collapsible=icon]:items-center">
          <template v-for="item in section.items" :key="item.title">
            <Collapsible
              v-if="item.children"
              as-child
              :open="expanded[item.title]"
              class="group/collapsible"
            >
              <SidebarMenuItem>
                <SidebarMenuButton
                  :class="ACTIVE"
                  :tooltip="item.title"
                  :is-active="hasActiveChild(item) && (!expanded[item.title] || state === 'collapsed')"
                  :aria-expanded="!!expanded[item.title]"
                  @click="toggleGroup(item.title)"
                >
                  <component :is="item.icon" />
                  <span>{{ item.title }}</span>
                  <ChevronRight class="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                </SidebarMenuButton>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    <SidebarMenuSubItem v-for="child in item.children" :key="child.title">
                      <SidebarMenuSubButton as-child :class="ACTIVE" :is-active="child.isActive">
                        <RouterLink :to="child.to">
                          <span>{{ child.title }}</span>
                        </RouterLink>
                      </SidebarMenuSubButton>
                    </SidebarMenuSubItem>
                  </SidebarMenuSub>
                </CollapsibleContent>
              </SidebarMenuItem>
            </Collapsible>

            <SidebarMenuItem v-else-if="item.external">
              <SidebarMenuButton as-child :tooltip="item.title">
                <a :href="item.href">
                  <component :is="item.icon" />
                  <span>{{ item.title }}</span>
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>

            <SidebarMenuItem v-else>
              <SidebarMenuButton as-child :class="ACTIVE" :tooltip="item.title" :is-active="item.isActive">
                <RouterLink :to="item.to">
                  <component :is="item.icon" />
                  <span>{{ item.title }}</span>
                </RouterLink>
              </SidebarMenuButton>
              <SidebarMenuBadge
                v-if="item.badge"
                class="rounded-full bg-primary px-1.5 text-primary-foreground peer-hover/menu-button:text-primary-foreground peer-data-active/menu-button:text-primary-foreground"
                :aria-label="`${item.badge} unread`"
              >
                {{ item.badge > 99 ? '99+' : item.badge }}
              </SidebarMenuBadge>
            </SidebarMenuItem>
          </template>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>

    <SidebarRail />
  </Sidebar>
</template>
