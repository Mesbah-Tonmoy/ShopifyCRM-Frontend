import { apiService, type ApiResponse } from '@/config/api';
import type { PaginatedResponse } from '@/types';
import { toQuery } from '@/utils/query';

export type CampaignStatus = 'draft' | 'scheduled' | 'preparing' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed';
export type RecipientStatus = 'pending' | 'sending' | 'sent' | 'failed' | 'skipped' | 'bounced';
export type SuppressionReason = 'unsubscribed' | 'bounced' | 'complained' | 'manual';

/** One app in the audience: its stores, narrowed by plan, plan status and trial. */
export interface AudienceApp {
  app_id: number;
  /** Empty = every plan. */
  plan_names: string[];
  /** Empty = any status. */
  plan_status: string[];
  has_trial: boolean | null;
}

/** Who a campaign goes to. Apps are OR-ed; the global filters apply to all of them. */
export interface CampaignAudience {
  apps: AudienceApp[];
  /** Off = uninstalled stores too (win-back). */
  active_only: boolean;
  shopify_plans: string[];
  installed_from: string | null;
  installed_to: string | null;
  timezone: string | null;
}

/** What a campaign records, and the UTM tags its links get. */
export interface CampaignTracking {
  clicks: boolean;
  opens: boolean;
  utm: boolean;
  utm_source: string | null;
  utm_medium: string | null;
  /** Null: made from the campaign's name. */
  utm_campaign: string | null;
  utm_content: string | null;
}

export interface UserRef {
  id: number;
  name: string;
}

export type ContentMode = 'editor' | 'template';

/** The parts of an email that can be written. (A design is saved through its versions.) */
export interface EmailContent {
  subject: string | null;
  preheader: string | null;
  from_name: string | null;
  /** Null is the email provider's own address. */
  from_email: string | null;
  reply_to: string | null;
  /** Which is sent: what is written in the manual editor, or the design. */
  content_mode: ContentMode;
  body_html: string | null;
  body_json: Record<string, unknown> | null;
}

/** Sending to stores that install later: how long after, and until when. */
export interface NewInstallSettings {
  delay: number;
  unit: 'hours' | 'days' | 'weeks';
  /** The last day, "2027-01-31", in `timezone`; null goes on until it is turned off. */
  stop_on: string | null;
  timezone: string;
}

export type SendKind = 'first' | 'once' | 'automatic';
export type SendStatus = 'preparing' | 'sending' | 'paused' | 'completed' | 'cancelled' | 'failed' | 'active' | 'off';

/** One round of sending a campaign. */
export interface CampaignSend {
  id: number;
  kind: SendKind;
  status: SendStatus;
  version_id: number;
  installed_after: string | null;
  started_at: string;
  finished_at: string | null;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  bounced_count: number;
  error: string | null;
  retryable_count: number;
}

/** An email stores have got: as first sent, or edited for new installs. */
export interface SentVersion {
  id: number;
  edited: boolean;
  at: string;
  /** Of its countdown: the moment, and the day as it was picked. Only on the New installs tab. */
  countdown_ends?: { on: string; at: string } | null;
}

/** The New installs tab. */
export interface CampaignNewInstalls {
  /** When the first send's list was made; null before that. */
  since: string | null;
  /** Stores that would get it if it were sent now. */
  joined: number;
  can_send_once: boolean;
  /** The apps in the audience, by name. */
  apps: string[];
  /** Null: off. */
  settings: NewInstallSettings | null;
  /** Null until the first send has completed. */
  active: { send_id: number; version_id: number; installed_after: string } | null;
  /** An edited email that has not been sent. */
  draft: { id: number; edited: boolean; updated_at: string } | null;
  versions: SentVersion[];
  sends: CampaignSend[];
  waiting_count: number;
  /** The next ones due. */
  waiting: { installation_id: number; store_name: string | null; email: string; installed_at: string; due_at: string }[];
  latest: { id: number; store_name: string | null; email: string; installed_at: string | null; status: RecipientStatus; error: string | null; sent_at: string | null }[];
}

/** The email of a send to new installs while it is edited. */
export interface NewInstallsDraft extends EmailContent {
  template_html: string | null;
  template_version_id: number | null;
  id: number;
  campaign: { id: number; name: string; audience: CampaignAudience };
  first_version_id: number;
  first_stores: number;
  since: string;
  joined: number;
  edited: boolean;
}

export type SendMode = 'now' | 'later' | 'timezones';

/** What is picked under "Send or schedule". */
export interface SendTiming {
  send_mode: SendMode;
  /** A clock reading, "2026-12-18T09:00": in schedule_timezone (later) or in each store's own zone (timezones). */
  local_send_at: string | null;
  /** The zone picked for "later"; for "timezones", the user's own. */
  schedule_timezone: string;
  /** For stores with no known zone; null leaves them out. */
  fallback_timezone: string | null;
}

export type TimezoneStatus = 'waiting' | 'next' | 'sending' | 'paused' | 'done' | 'cancelled';

export interface CampaignTimezone {
  timezone: string;
  /** The moment it is due there. */
  at: string;
  stores: number;
  /** How many of the stores have no known zone and follow the fallback. */
  unknown: number;
  /** Missing in the preview, before there is anything to follow. */
  status?: TimezoneStatus;
}

export interface TimezonePreview {
  known: number;
  unknown: number;
  zones: CampaignTimezone[];
}

export interface Campaign {
  id: number;
  name: string;
  subject: string | null;
  status: CampaignStatus;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  /** Accepted by the provider, then refused by the merchant's mail server. */
  bounced_count: number;
  /** Delivered, then marked as spam. */
  complained_count: number;
  /** Stores, automatic clicks left out. Null when clicks were not tracked (or nothing was sent). */
  clicked_count: number | null;
  opened_count: number | null;
  error: string | null;
  created_by: UserRef | null;
  sent_by: UserRef | null;
  /** When the server starts it; by time zone, shortly before the first zone. */
  scheduled_at: string | null;
  send_mode: SendMode;
  local_send_at: string | null;
  schedule_timezone: string | null;
  fallback_timezone: string | null;
  /** Also sent to stores that install later; null is off. */
  new_installs: NewInstallSettings | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
  // Present on a single campaign (show, save), not in the list.
  preheader?: string | null;
  from_name?: string | null;
  from_email?: string | null;
  reply_to?: string | null;
  content_mode?: ContentMode;
  template_html?: string | null;
  template_version_id?: number | null;
  body_html?: string | null;
  body_json?: Record<string, unknown> | null;
  audience?: CampaignAudience;
  /** Null on campaigns sent before tracking existed. */
  tracking?: CampaignTracking | null;
  mail_provider?: string | null;
  /** Failed emails Retry would send again (not addresses refused outright). */
  retryable_count?: number;
}

/** The counters and status pushed live over the campaign's channel. */
export type CampaignProgress = Pick<
  Campaign,
  | 'id'
  | 'status'
  | 'total_recipients'
  | 'sent_count'
  | 'failed_count'
  | 'skipped_count'
  | 'bounced_count'
  | 'complained_count'
  | 'error'
  | 'scheduled_at'
  | 'started_at'
  | 'finished_at'
>;

export interface CampaignInput extends SendTiming, EmailContent {
  name: string;
  audience: CampaignAudience;
  new_installs: NewInstallSettings | null;
  /** Left out until the defaults are known; the server then keeps what it has. */
  tracking?: CampaignTracking;
}

export interface AudienceOptions {
  apps: { id: number; app_name: string; plans: string[] }[];
  plan_statuses: string[];
  shopify_plans: string[];
  /** OpenAI is set up, so designs can be made with AI. */
  ai_available: boolean;
}

/** An image of the media library. */
export interface MediaItem {
  id: number;
  /** Absolute, as emails need it. */
  url: string;
  filename: string;
  mime: string;
  width: number;
  height: number;
  /** Bytes. */
  size: number;
  alt: string | null;
  hidden: boolean;
  uploaded_by: UserRef | null;
  created_at: string;
  used_in: { id: number; name: string; sent: boolean }[];
}

export interface MediaFilters {
  search?: string;
  usage?: 'used' | 'unused' | null;
  page?: number;
  per_page?: number;
}

/** One step in the history of a design. */
export interface DesignVersion {
  id: number;
  number: number;
  source: 'ai' | 'user';
  note: string | null;
  /** Suggested by the AI. */
  subject: string | null;
  preheader: string | null;
  created_at: string;
}

export type CountdownUnit = 'days' | 'hours' | 'minutes' | 'seconds';

/** The settings of a countdown. Mirrors Countdown.php. */
export interface CountdownConfig {
  /** What a clock on the wall shows: "2026-12-24", "23:59". */
  date: string;
  time: string;
  /** One moment for everyone, on the clock of `timezone`; or each store's own clock, and `timezone` for stores whose zone is not known. */
  mode: 'same' | 'local';
  timezone: string;
  units: CountdownUnit[];
  background: string;
  numbers: string;
  labels: string;
  text_colour: string;
  after: 'message' | 'zeros' | 'hide';
  message: string;
  /** Under the image. {date}, {time} and {zone} are filled in. */
  text: string;
  spacing: Record<'above' | 'below' | 'inside' | 'between' | 'text', number>;
}

/** One in a design. Other settings make another one, so emails already sent keep theirs. */
export interface DesignCountdown {
  id: string;
  config: CountdownConfig;
  ends_at: string;
}

/** Images as data URLs: counting, stuck on the first frame, and over. */
export interface CountdownPreview {
  running: string;
  frozen: string;
  ended: string;
  text: string;
}

/** One request to the AI, and what came of it. */
export interface DesignRun {
  id: number;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  prompt: string;
  images: Pick<MediaItem, 'id' | 'url' | 'filename' | 'alt'>[];
  countdown: CountdownConfig | null;
  message: string | null;
  version_id: number | null;
  error: string | null;
  created_by: string | null;
  created_at: string;
}

/** An email's design: the HTML in use, its versions (newest first) and the conversation (oldest first). */
export interface Design {
  html: string | null;
  version_id: number | null;
  versions: DesignVersion[];
  /** Those in `html`. */
  countdowns: DesignCountdown[];
  runs: DesignRun[];
}

export interface AudienceSample {
  installation_id: number;
  store_name: string;
  store_url: string;
  email: string;
  app_name: string;
  app_names: string;
  plan_name: string | null;
  is_active: boolean;
}

/** "1,284 installations → 1,120 unique emails → 37 unsubscribed → 1,083 will receive this" */
export interface AudiencePreview {
  installations: number;
  no_email: number;
  unique_emails: number;
  duplicates: number;
  suppressed: number;
  will_receive: number;
  sample: AudienceSample[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
  sample: { installation_id: number; store_name: string; email: string } | null;
  /** What saving this HTML leaves out, e.g. "<script>". Only in the preview of a design. */
  removed?: string[];
}

export interface CampaignRecipient {
  id: number;
  email: string;
  status: RecipientStatus;
  error: string | null;
  /** The address was refused outright; Retry leaves it alone. */
  permanent_failure: boolean;
  attempts: number;
  sent_at: string | null;
  bounced_at: string | null;
  complained_at: string | null;
  store_name: string | null;
  store_url: string | null;
  app_name: string | null;
  first_clicked_at: string | null;
  click_count: number;
  first_opened_at: string | null;
  /** Opened by a machine (Apple Mail, a scanner); says nothing when first_opened_at is set. */
  opened_automatically: boolean;
}

export interface ReportLink {
  id: number;
  position: number;
  label: string;
  url: string;
  stores: number;
  clicks: number;
}

export interface ClickMapData {
  html: string | null;
  clicked: number;
  links: ReportLink[];
}

/** Counts stores unless it says clicks or opens; automatic ones are left out unless it says all. */
export interface CampaignReport {
  tracks_clicks: boolean;
  tracks_opens: boolean;
  clicked: number;
  opened: number;
  opened_all: number;
  unsubscribed: number;
  /** Per step of `step_hours`, counted from when each store was sent its copy. */
  timeline: { step_hours: number; clicks: number[]; opens: number[]; opens_all: number[] };
  links: ReportLink[];
  versions: SentVersion[];
  unsubscribe_page: { stores: number; clicks: number };
  automatic_clicks: number;
  countries: { code: string; stores: number }[];
  country_unknown: number;
}

interface ActivityStore {
  id: number;
  store_name: string | null;
  store_url: string | null;
  email: string | null;
  link: string;
}

/** One click. */
export interface LinkClick extends ActivityStore {
  occurred_at: string;
}

/** One store's clicks together. */
export interface LinkStore extends ActivityStore {
  clicks: number;
  first_at: string;
  last_at: string;
}

export interface LinkActivityFilters {
  /** A link's id, or 'unsubscribe' for visits to our own page. */
  link?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface CampaignFilters {
  status?: CampaignStatus;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface Suppression {
  id: number;
  email: string;
  reason: SuppressionReason;
  detail: string | null;
  /** Unsubscribes and spam complaints were the merchant's choice: not removable. */
  removable: boolean;
  campaign: { id: number; name: string } | null;
  created_by: UserRef | null;
  created_at: string;
}

export interface SuppressionFilters {
  reason?: SuppressionReason;
  search?: string;
  page?: number;
  per_page?: number;
}

export interface SuppressionList extends ApiResponse<PaginatedResponse<Suppression>> {
  counts: Partial<Record<SuppressionReason, number>>;
}

export interface SuppressionAddResult extends ApiResponse<null> {
  added: number;
  already: number;
  invalid: string[];
}

export interface RecipientFilters {
  status?: RecipientStatus | 'clicked' | 'opened';
  search?: string;
  page?: number;
  per_page?: number;
}

/** Shared by every campaign. */
export interface CampaignSettings {
  /** Printed in every footer; null when none is set. */
  postal_address: string | null;
  /** The email provider's address, for a campaign without one of its own. */
  from_email: string;
  /** What a new campaign starts with. */
  tracking_defaults: CampaignTracking;
}

export type CheckGroup = 'domain' | 'required' | 'content';

/** The one button under the steps of a finding. */
export type CheckAction =
  | { type: 'edit' | 'subject'; prompt: string }
  | { type: 'postal_address' }
  /** Put it in the code of the email. */
  | { type: 'footer'; part: 'unsubscribe' | 'address' }
  | { type: 'reply_to'; value: string }
  | { type: 'link'; label: string; value: string };

/** What to do about a finding. */
export interface CheckGuide {
  why: string;
  who: string;
  steps: string[];
  /** What it is made of, e.g. each link with its problem. */
  parts: { value: string; name: string; advice: string }[];
  /** DNS records to copy. */
  records: { type: string; name: string; value: string }[];
  action: CheckAction | null;
}

export interface CheckResult {
  key: string;
  label: string;
  group: CheckGroup;
  /** unsure: it could not be checked. */
  status: 'ok' | 'warn' | 'bad' | 'unsure';
  text: string;
  guide: CheckGuide | null;
}

export interface SpamCheck {
  id: number;
  status: 'queued' | 'running' | 'completed' | 'failed';
  /** They come in one by one while it runs. */
  results: CheckResult[];
  error: string | null;
  /** False: the email, or something it depends on, was changed since. */
  is_current: boolean;
  created_at: string;
}

export interface SpamCheckReport {
  /** The one emails are sent from. */
  domain: string;
  /** Every check there is, in order. */
  outline: Pick<CheckResult, 'key' | 'label' | 'group'>[];
  /** The latest; null when there was none. */
  check: SpamCheck | null;
}

export const campaignService = {
  settings(): Promise<ApiResponse<CampaignSettings>> {
    return apiService.get<CampaignSettings>('/campaigns/settings');
  },

  updateSettings(data: Pick<CampaignSettings, 'postal_address'>): Promise<ApiResponse<CampaignSettings>> {
    return apiService.put<CampaignSettings>('/campaigns/settings', data);
  },

  list(filters?: CampaignFilters): Promise<ApiResponse<PaginatedResponse<Campaign>>> {
    return apiService.get<PaginatedResponse<Campaign>>(`/campaigns${toQuery(filters, { skipEmpty: true })}`);
  },

  get(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.get<Campaign>(`/campaigns/${id}`);
  },

  create(data: CampaignInput): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>('/campaigns', data);
  },

  update(id: number, data: CampaignInput): Promise<ApiResponse<Campaign>> {
    return apiService.put<Campaign>(`/campaigns/${id}`, data);
  },

  delete(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/${id}`);
  },

  duplicate(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/duplicate`);
  },

  audienceOptions(): Promise<ApiResponse<AudienceOptions>> {
    return apiService.get<AudienceOptions>('/campaigns/audience-options');
  },

  audiencePreview(audience: CampaignAudience): Promise<ApiResponse<AudiencePreview>> {
    return apiService.post<AudiencePreview>('/campaigns/audience-preview', { audience });
  },

  /** Unsaved content, rendered as a recipient would get it. */
  preview(data: {
    subject: string | null;
    preheader: string | null;
    content_mode: ContentMode;
    body_html?: string | null;
    template_html?: string | null;
    audience: CampaignAudience;
  }): Promise<ApiResponse<RenderedEmail>> {
    return apiService.post<RenderedEmail>('/campaigns/preview', data);
  },

  sendTest(id: number, emails: string[]): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/campaigns/${id}/test`, { emails });
  },

  send(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/send`);
  },

  pause(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/pause`);
  },

  resume(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/resume`);
  },

  cancel(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/cancel`);
  },

  /** Send later, or by time zone. */
  schedule(id: number, timing: SendTiming): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/schedule`, timing);
  },

  /** Which time zones an unsaved audience covers, and when each is due. */
  timezonePreview(data: { audience: CampaignAudience; local_send_at: string; fallback_timezone: string | null }): Promise<ApiResponse<TimezonePreview>> {
    return apiService.post<TimezonePreview>('/campaigns/timezone-preview', data);
  },

  /** Of a scheduled or started campaign sent by time zone. */
  timezones(id: number): Promise<ApiResponse<{ zones: CampaignTimezone[] }>> {
    return apiService.get<{ zones: CampaignTimezone[] }>(`/campaigns/${id}/timezones`);
  },

  /** Back to a draft. */
  unschedule(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/unschedule`);
  },

  retryFailed(id: number): Promise<ApiResponse<Campaign>> {
    return apiService.post<Campaign>(`/campaigns/${id}/retry-failed`);
  },

  suppressions(filters?: SuppressionFilters): Promise<SuppressionList> {
    return apiService.get<PaginatedResponse<Suppression>>(`/campaigns/suppressions${toQuery(filters, { skipEmpty: true })}`) as Promise<SuppressionList>;
  },

  /** `emails`: one per line, or separated by commas. */
  addSuppressions(emails: string, detail: string | null): Promise<SuppressionAddResult> {
    return apiService.post<null>('/campaigns/suppressions', { emails, detail }) as Promise<SuppressionAddResult>;
  },

  removeSuppression(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/suppressions/${id}`);
  },

  recipients(id: number, filters?: RecipientFilters): Promise<ApiResponse<PaginatedResponse<CampaignRecipient>>> {
    return apiService.get<PaginatedResponse<CampaignRecipient>>(`/campaigns/${id}/recipients${toQuery(filters, { skipEmpty: true })}`);
  },

  report(id: number): Promise<ApiResponse<CampaignReport>> {
    return apiService.get<CampaignReport>(`/campaigns/${id}/report`);
  },

  /** An email that was sent, with each link's share of clicks on it; counts the stores that got that version. */
  clickMap(id: number, version?: number | null): Promise<ApiResponse<ClickMapData>> {
    return apiService.get<ClickMapData>(`/campaigns/${id}/click-map${toQuery({ version }, { skipEmpty: true })}`);
  },

  newInstalls(id: number): Promise<ApiResponse<CampaignNewInstalls>> {
    return apiService.get<CampaignNewInstalls>(`/campaigns/${id}/new-installs`);
  },

  /** Turn automatic sending on, or change it. `version_id` null: the email as first sent. */
  automate(id: number, data: NewInstallSettings & { version_id: number | null; send_to_joined: boolean }): Promise<ApiResponse<null>> {
    return apiService.put<null>(`/campaigns/${id}/automation`, data);
  },

  stopAutomation(id: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/${id}/automation`);
  },

  /** Once, now, with the email as first sent. */
  sendToNewInstalls(id: number): Promise<ApiResponse<{ id: number }>> {
    return apiService.post<{ id: number }>(`/campaigns/${id}/sends`);
  },

  controlSend(id: number, sendId: number, action: 'pause' | 'resume' | 'cancel' | 'retry-failed'): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/campaigns/${id}/sends/${sendId}/${action}`);
  },

  /** Opens the one unsent edited email, or makes it from the original. */
  openNewInstallsDraft(id: number): Promise<ApiResponse<{ id: number }>> {
    return apiService.post<{ id: number }>(`/campaigns/${id}/sends/draft`);
  },

  newInstallsDraft(id: number, sendId: number): Promise<ApiResponse<NewInstallsDraft>> {
    return apiService.get<NewInstallsDraft>(`/campaigns/${id}/sends/${sendId}`);
  },

  updateNewInstallsDraft(id: number, sendId: number, data: EmailContent): Promise<ApiResponse<NewInstallsDraft>> {
    return apiService.put<NewInstallsDraft>(`/campaigns/${id}/sends/${sendId}`, data);
  },

  discardNewInstallsDraft(id: number, sendId: number): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/${id}/sends/${sendId}`);
  },

  testNewInstallsDraft(id: number, sendId: number, emails: string[]): Promise<ApiResponse<null>> {
    return apiService.post<null>(`/campaigns/${id}/sends/${sendId}/test`, { emails });
  },

  sendNewInstallsDraft(id: number, sendId: number): Promise<ApiResponse<{ id: number }>> {
    return apiService.post<{ id: number }>(`/campaigns/${id}/sends/${sendId}/send`);
  },

  /** A sent email as a store that got it saw it. */
  sentVersion(id: number, versionId: number): Promise<ApiResponse<RenderedEmail>> {
    return apiService.get<RenderedEmail>(`/campaigns/${id}/versions/${versionId}`);
  },

  linkClicks(id: number, filters: LinkActivityFilters): Promise<ApiResponse<PaginatedResponse<LinkClick>>> {
    return apiService.get<PaginatedResponse<LinkClick>>(`/campaigns/${id}/link-activity${toQuery({ ...filters, mode: 'each' }, { skipEmpty: true })}`);
  },

  linkStores(id: number, filters: LinkActivityFilters): Promise<ApiResponse<PaginatedResponse<LinkStore>>> {
    return apiService.get<PaginatedResponse<LinkStore>>(`/campaigns/${id}/link-activity${toQuery({ ...filters, mode: 'store' }, { skipEmpty: true })}`);
  },

  /** Everything the filters match, as CSV, in the viewer's time zone. */
  exportLinkActivity(id: number, filters: LinkActivityFilters & { mode: 'each' | 'store' }): Promise<{ blob: Blob; filename: string }> {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return apiService.download(`/campaigns/${id}/link-activity/export${toQuery({ ...filters, timezone }, { skipEmpty: true })}`, 'link_activity.csv');
  },

  /* -- Designs (code editor). `sendId`: the email edited for new installs -- */

  design(id: number, sendId: number | null): Promise<ApiResponse<Design>> {
    return apiService.get<Design>(`/campaigns/${id}/template${toQuery({ send_id: sendId }, { skipEmpty: true })}`);
  },

  /** Ask the AI. It is done in the background: follow the run. */
  generateDesign(
    id: number,
    sendId: number | null,
    input: { prompt: string; media_ids: number[]; subject: string; preheader: string; countdown: CountdownConfig | null; fresh: boolean; timezone: string },
  ): Promise<ApiResponse<Design>> {
    return apiService.post<Design>(`/campaigns/${id}/ai-runs`, { ...input, send_id: sendId });
  },

  stopDesign(id: number, runId: number): Promise<ApiResponse<Design>> {
    return apiService.post<Design>(`/campaigns/${id}/ai-runs/${runId}/stop`);
  },

  /** Save HTML as a new version, and use it. */
  saveDesignVersion(id: number, sendId: number | null, html: string, note?: string): Promise<ApiResponse<Design>> {
    return apiService.post<Design>(`/campaigns/${id}/template-versions`, { html, note, send_id: sendId });
  },

  useDesignVersion(id: number, sendId: number | null, versionId: number): Promise<ApiResponse<Design>> {
    return apiService.post<Design>(`/campaigns/${id}/template-versions/${versionId}/use`, { send_id: sendId });
  },

  /**
   * Make a countdown, and get `html` back with it in: in place of `replace`,
   * or else above the button. The HTML itself is not saved.
   */
  createCountdown(id: number, config: CountdownConfig, html = ''): Promise<ApiResponse<{ id: string; html: string }>> {
    return apiService.post<{ id: string; html: string }>(`/campaigns/${id}/countdowns`, { config, html });
  },

  previewCountdown(config: CountdownConfig): Promise<ApiResponse<CountdownPreview>> {
    return apiService.post<CountdownPreview>('/campaigns/countdown-preview', { config });
  },

  /* -- Spam check. `sendId`: the email edited for new installs -- */

  spamCheck(id: number, sendId: number | null): Promise<ApiResponse<SpamCheckReport>> {
    return apiService.get<SpamCheckReport>(`/campaigns/${id}/checks${toQuery({ send_id: sendId }, { skipEmpty: true })}`);
  },

  /** Check the email as it is saved. It is done in the background: ask again until it has finished. */
  startSpamCheck(id: number, sendId: number | null): Promise<ApiResponse<SpamCheckReport>> {
    return apiService.post<SpamCheckReport>(`/campaigns/${id}/checks`, { send_id: sendId });
  },

  /* -- Media library -- */

  media(filters: MediaFilters = {}): Promise<ApiResponse<PaginatedResponse<MediaItem>>> {
    return apiService.get<PaginatedResponse<MediaItem>>(`/campaigns/media${toQuery(filters, { skipEmpty: true })}`);
  },

  uploadMedia(file: File): Promise<ApiResponse<MediaItem>> {
    const form = new FormData();
    form.append('image', file);
    return apiService.postForm<MediaItem>('/campaigns/media', form);
  },

  updateMedia(id: number, data: { alt?: string | null; hidden?: boolean }): Promise<ApiResponse<MediaItem>> {
    return apiService.patch<MediaItem>(`/campaigns/media/${id}`, data);
  },

  /** `evenIfSent`: sent emails that show it will have a broken image. */
  deleteMedia(id: number, evenIfSent = false): Promise<ApiResponse<null>> {
    return apiService.delete<null>(`/campaigns/media/${id}`, { even_if_sent: evenIfSent });
  },
};
