import type { Tone } from '@/lib/tones';
import type { Campaign, CampaignAudience, CampaignStatus, RecipientStatus, SuppressionReason } from '@/services/campaignService';

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: Tone; live?: boolean }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  preparing: { label: 'Preparing', tone: 'info', live: true },
  sending: { label: 'Sending', tone: 'info', live: true },
  paused: { label: 'Paused', tone: 'warning', live: true },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  failed: { label: 'Failed', tone: 'danger' },
};

export const RECIPIENT_STATUS: Record<RecipientStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Pending', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'info' },
  sent: { label: 'Sent', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  skipped: { label: 'Skipped', tone: 'warning' },
  bounced: { label: 'Bounced', tone: 'danger' },
};

export const SUPPRESSION_REASON: Record<SuppressionReason, { label: string; tone: Tone }> = {
  unsubscribed: { label: 'Unsubscribed', tone: 'neutral' },
  bounced: { label: 'Bounced', tone: 'danger' },
  complained: { label: 'Marked as spam', tone: 'warning' },
  manual: { label: 'Added by hand', tone: 'info' },
};

/** Statuses whose counters still move, so the page polls for them. */
export const isInFlight = (status: CampaignStatus) => status === 'preparing' || status === 'sending';

/** Share of recipients dealt with (sent, failed, skipped or bounced), 0–100. */
export const progressPercent = (campaign: Campaign) => {
  if (!campaign.total_recipients) return campaign.status === 'completed' ? 100 : 0;
  const done = campaign.sent_count + campaign.failed_count + campaign.skipped_count + (campaign.bounced_count ?? 0);
  return Math.min(100, Math.round((done / campaign.total_recipients) * 100));
};

/** The mail provider a campaign went out through, by name. */
export const providerName = (key: string | null | undefined) => {
  const names: Record<string, string> = { ses: 'Amazon SES', sendgrid: 'SendGrid', mailtrap: 'Mailtrap' };
  return key ? (names[key] ?? key) : 'the default mailer';
};

/** Variables a campaign can use, for the picker. */
export const CAMPAIGN_VARIABLES: { key: string; label: string }[] = [
  { key: 'store_name', label: 'Store name' },
  { key: 'customer_name', label: 'Owner name' },
  { key: 'app_name', label: 'App name' },
  { key: 'app_names', label: 'All their apps' },
  { key: 'store_url', label: 'Store URL' },
  { key: 'shopify_plan', label: 'Shopify plan' },
  { key: 'installation_date', label: 'Install date' },
  { key: 'email', label: 'Email' },
  { key: 'unsubscribe_url', label: 'Unsubscribe link' },
  { key: 'postal_address', label: 'Postal address' },
];

export const emptyAudience = (): CampaignAudience => ({
  apps: [],
  active_only: true,
  shopify_plans: [],
  installed_from: null,
  installed_to: null,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
});

export const formatCount = (value: number) => value.toLocaleString();

/** "8.2%" of a total; a dash when there is no total yet. */
export const percentOf = (count: number, total: number) =>
  total > 0 ? `${((count / total) * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%` : '—';

/** "1 store" / "1,083 stores". */
export const plural = (count: number, one: string, many = `${one}s`) => `${formatCount(count)} ${count === 1 ? one : many}`;

/** A toggle in a row of choices, when it is on. */
export const CHIP = 'data-[state=on]:border-primary/40 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground';
