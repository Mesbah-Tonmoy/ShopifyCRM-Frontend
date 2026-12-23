import type { Component } from 'vue';
import { Rocket, Server, TrendingUp, Wrench } from '@lucide/vue';
import { toneBadgeClasses, type Tone } from '@/lib/tones';
import type { AnnouncementAudience, AnnouncementCategory } from '@/services/announcementService';

export interface CategoryMeta {
  value: AnnouncementCategory;
  label: string;
  plural: string;
  tone: Tone;
  icon: Component;
}

/** Everything a CRM Update's category looks like: label, badge tone, icon. */
export const ANNOUNCEMENT_CATEGORIES: CategoryMeta[] = [
  { value: 'new_feature', label: 'New feature', plural: 'New features', tone: 'success', icon: Rocket },
  { value: 'improvement', label: 'Improvement', plural: 'Improvements', tone: 'info', icon: TrendingUp },
  { value: 'fix', label: 'Fix', plural: 'Fixes', tone: 'warning', icon: Wrench },
  { value: 'maintenance', label: 'Maintenance', plural: 'Maintenance', tone: 'neutral', icon: Server },
];

export const categoryMeta = (category: string): CategoryMeta | undefined =>
  ANNOUNCEMENT_CATEGORIES.find((c) => c.value === category);

/** Tinted tile behind the category icon when an update has no cover image. */
export const categoryTileClass = (category: string): string => toneBadgeClasses[categoryMeta(category)?.tone ?? 'neutral'];

/** "all users", "3 chosen people", the picked roles' names, or "selected roles" while names load. */
export const audienceLabel = (audience: AnnouncementAudience | undefined, roleNames: Record<number, string>): string => {
  if (!audience || audience.type === 'all') return 'all users';
  if (audience.type === 'users') return audience.user_ids.length === 1 ? '1 chosen person' : `${audience.user_ids.length} chosen people`;
  const names = audience.role_ids.map((id) => roleNames[id]).filter(Boolean);
  return names.length ? names.join(', ') : 'selected roles';
};
