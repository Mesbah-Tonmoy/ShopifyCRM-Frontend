<template>
  <div class="mx-auto max-w-6xl">
    <Button variant="ghost" class="-ml-3 mb-2 text-muted-foreground" @click="router.push({ name: 'announcements' })">
      <ArrowLeft />
      Announcements
    </Button>

    <PageHeader :title="isNew ? 'New announcement' : 'Edit announcement'">
      <template #actions>
        <StatusBadge v-if="!loading" :tone="isPublished ? 'success' : 'neutral'" dot>
          {{ isPublished ? `Published ${formatDate(record?.published_at)}` : 'Draft' }}
        </StatusBadge>
      </template>
    </PageHeader>

    <div v-if="loading" class="flex justify-center py-20"><Spinner class="size-6" /></div>

    <div v-else class="flex flex-wrap items-start gap-6">
      <!-- Form -->
      <Card class="min-w-0 flex-[999_1_32rem] gap-0 p-6">
        <FieldGroup>
          <Field :data-invalid="!!errors.title || undefined">
            <FieldLabel for="ann-title">Title</FieldLabel>
            <Input id="ann-title" v-model="form.title" maxlength="160" placeholder="e.g. Email campaigns are live" :aria-invalid="!!errors.title" />
            <FieldError v-if="errors.title">{{ errors.title }}</FieldError>
          </Field>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Category</FieldLegend>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Category">
              <Button
                v-for="option in ANNOUNCEMENT_CATEGORIES"
                :key="option.value"
                type="button"
                size="sm"
                variant="outline"
                :aria-pressed="form.category === option.value"
                :class="form.category === option.value && 'border-primary bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary'"
                @click="form.category = option.value"
              >
                <CategoryIcon :category="option.value" />
                {{ option.label }}
              </Button>
            </div>
          </FieldSet>

          <Field :data-invalid="!!errors.summary || undefined">
            <div class="flex items-baseline gap-2">
              <FieldLabel for="ann-summary">Summary</FieldLabel>
              <span class="text-sm text-muted-foreground">optional</span>
              <span class="ml-auto text-xs tabular-nums text-muted-foreground">{{ form.summary.length }}/300</span>
            </div>
            <Input id="ann-summary" v-model="form.summary" maxlength="300" placeholder="One or two sentences" />
            <FieldDescription>Shown in the bell, the pop-up and the email. Leave it empty to use the start of the body.</FieldDescription>
            <FieldError v-if="errors.summary">{{ errors.summary }}</FieldError>
          </Field>

          <Field :data-invalid="!!errors.body_html || undefined">
            <Tabs v-model="form.body_mode" class="gap-3">
              <div class="flex flex-wrap items-center gap-2">
                <FieldLabel>Body</FieldLabel>
                <span class="flex-1" />
                <TabsList aria-label="How to write the body">
                  <TabsTrigger value="editor"><PencilLine />Manual editor</TabsTrigger>
                  <TabsTrigger value="code"><CodeXml />Code editor</TabsTrigger>
                </TabsList>
              </div>
              <TabsContent value="editor">
                <RichTextEditor
                  v-model="form.body_html"
                  :json="initialJson"
                  placeholder="What changed, why it helps, and where to find it."
                  aria-label="Body"
                  :invalid="!!errors.body_html"
                  :upload-image="announcementService.uploadBodyImage"
                  @update:json="(json) => (form.body_json = json)"
                />
              </TabsContent>
              <TabsContent value="code"><AnnouncementCodeEditor v-model="form.body_code" /></TabsContent>
            </Tabs>
            <FieldDescription v-if="otherBody">{{ otherBody }}</FieldDescription>
            <FieldError v-if="errors.body_html">{{ errors.body_html }}</FieldError>
          </Field>

          <Field>
            <div class="flex items-baseline gap-2">
              <FieldLabel>Cover image</FieldLabel>
              <span class="text-sm text-muted-foreground">optional</span>
            </div>
            <div v-if="coverPreview" class="relative overflow-hidden rounded-xl border">
              <img :src="coverPreview" alt="Cover image" class="max-h-64 w-full object-cover" />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                class="absolute top-2 right-2 shadow-sm"
                :disabled="coverBusy"
                @click="removeCover"
              >
                <X />
                Remove
              </Button>
            </div>
            <label
              v-else
              class="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-muted-foreground/40 px-4 py-5 text-sm text-muted-foreground transition-colors hover:border-ring hover:bg-muted/40"
            >
              <Spinner v-if="coverBusy" />
              <ImageUp v-else class="size-5" />
              <span>Click to upload · PNG, JPG, GIF or WebP, up to 2 MB</span>
              <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="sr-only" @change="pickCover" />
            </label>
          </Field>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field :data-invalid="!!errors.link_url || undefined">
              <div class="flex items-baseline gap-2">
                <FieldLabel for="ann-link">Button link</FieldLabel>
                <span class="text-sm text-muted-foreground">optional</span>
              </div>
              <Input id="ann-link" v-model="form.link_url" placeholder="/installations" />
              <FieldError v-if="errors.link_url">{{ errors.link_url }}</FieldError>
            </Field>
            <Field>
              <FieldLabel for="ann-link-label">Button label</FieldLabel>
              <Input id="ann-link-label" v-model="form.link_label" maxlength="60" placeholder="Try it" :disabled="!form.link_url" />
            </Field>
          </div>

          <FieldSet class="gap-3">
            <FieldLegend variant="label">Who gets notified</FieldLegend>
            <p v-if="isPublished" class="text-sm text-muted-foreground">
              Sent to {{ audienceText }}{{ form.send_email ? ' by bell and email' : '' }}. This can't change after publishing.
            </p>
            <template v-else>
              <RadioGroup v-model="form.audienceType" class="grid gap-3 sm:grid-cols-3">
                <label
                  v-for="option in audienceOptions"
                  :key="option.value"
                  :class="cn(
                    'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors hover:bg-muted/40',
                    form.audienceType === option.value && 'border-primary ring-1 ring-primary',
                  )"
                >
                  <RadioGroupItem :value="option.value" class="mt-0.5" />
                  <span class="flex flex-col gap-0.5">
                    <span class="text-sm font-medium">{{ option.label }}</span>
                    <span class="text-sm text-muted-foreground">{{ option.description }}</span>
                  </span>
                </label>
              </RadioGroup>

              <div v-if="form.audienceType === 'roles'" class="flex flex-wrap gap-2">
                <label
                  v-for="role in roles"
                  :key="role.id"
                  :class="cn(
                    'flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-muted/40',
                    form.roleIds.includes(role.id) && 'border-primary bg-primary/10 font-medium text-primary',
                  )"
                >
                  <Checkbox
                    :model-value="form.roleIds.includes(role.id)"
                    @update:model-value="(checked) => toggleRole(role.id, checked === true)"
                  />
                  {{ role.name }}
                </label>
                <p v-if="roles.length === 0" class="text-sm text-muted-foreground">No roles found.</p>
              </div>
              <template v-else-if="form.audienceType === 'users'">
                <p v-if="peopleFailed" class="text-sm text-muted-foreground">
                  The list of people could not be loaded.
                  <Button type="button" variant="link" class="h-auto p-0" @click="loadPeople">Try again</Button>
                </p>
                <PeoplePicker v-else v-model="form.userIds" :people="people" />
              </template>
              <p v-if="form.audienceType !== 'all'" class="text-sm text-muted-foreground">
                Everyone else can still read it under CRM Updates. They just aren't notified.
              </p>
              <FieldError v-if="errors.audience">{{ errors.audience }}</FieldError>

              <label class="mt-1 flex cursor-pointer items-start gap-3">
                <Checkbox v-model="form.send_email" class="mt-0.5" />
                <span class="flex flex-col gap-0.5">
                  <span class="text-sm font-medium">Also send by email</span>
                  <span class="text-sm text-muted-foreground">Off by default — the bell is enough for small changes. Turn it on for big launches.</span>
                  <span v-if="form.send_email" class="text-sm text-muted-foreground">
                    {{ form.body_mode === 'code'
                      ? 'The email is your whole design from the Code editor. The cover image and button link are only on the update page.'
                      : 'The email has the title, the summary and a button to the update.' }}
                  </span>
                </span>
              </label>
            </template>
          </FieldSet>
        </FieldGroup>

        <div class="mt-8 flex flex-wrap items-center gap-2 border-t pt-6">
          <template v-if="!isPublished">
            <Button variant="outline" :disabled="busy" @click="saveDraft">
              <Spinner v-if="busyAction === 'save'" />
              Save draft
            </Button>
            <Button variant="outline" :disabled="busy || !canSubmit" @click="sendTest">
              <Spinner v-if="busyAction === 'test'" />
              <Bell v-else />
              Send test to me
            </Button>
            <span class="flex-1" />
            <Button :disabled="busy || !canSubmit" @click="publish">
              <Spinner v-if="busyAction === 'publish'" />
              <Send v-else />
              Publish…
            </Button>
          </template>
          <template v-else>
            <span class="text-sm text-muted-foreground">Saving changes does not notify anyone again.</span>
            <span class="flex-1" />
            <Button :disabled="busy || !canSubmit" @click="saveChanges">
              <Spinner v-if="busyAction === 'save'" />
              Save changes
            </Button>
          </template>
        </div>
        <p v-if="!canSubmit" class="mt-3 text-sm text-muted-foreground">{{ missingText }}</p>
      </Card>

      <!-- Live preview -->
      <aside class="flex min-w-0 flex-[1_1_20rem] flex-col gap-4 lg:sticky lg:top-0">
        <h2 class="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Preview</h2>

        <div class="flex flex-col gap-2">
          <span class="text-sm text-muted-foreground">In the bell</span>
          <Card class="flex-row px-4 py-3">
            <NotificationItem :category="form.category" :title="previewTitle" :summary="previewSummary" time="just now" unread />
          </Card>
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-sm text-muted-foreground">As a pop-up, if the CRM is open</span>
          <Card class="flex-row items-start gap-3 px-4 py-3 shadow-lg">
            <span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Bell class="size-4" />
            </span>
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="text-sm font-semibold">New CRM update</span>
              <span class="line-clamp-2 text-sm text-muted-foreground">{{ previewTitle }}</span>
            </span>
            <span class="text-sm font-semibold text-primary">View</span>
          </Card>
        </div>

        <Card class="gap-1.5 px-4 py-4">
          <template v-if="isPublished">
            <span class="text-sm font-semibold">Sent to {{ record?.recipients_count ?? 0 }} {{ (record?.recipients_count ?? 0) === 1 ? 'person' : 'people' }}</span>
            <span class="text-sm text-muted-foreground">{{ record?.read_count ?? 0 }} have read it.</span>
          </template>
          <template v-else>
            <span class="text-sm font-semibold">
              <template v-if="countFailed">Will notify everyone in the audience</template>
              <template v-else-if="audienceCount === null">Counting recipients…</template>
              <template v-else>Will notify {{ peopleText(audienceCount) }}</template>
            </span>
            <span class="text-sm text-muted-foreground">
              {{ form.send_email ? 'Bell notification + pop-up + email' : 'Bell notification + pop-up (no email)' }}
            </span>
            <span class="text-sm text-muted-foreground">You (the author) and people who haven't accepted their invite yet are not notified.</span>
          </template>
        </Card>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowLeft, Bell, CodeXml, ImageUp, PencilLine, Send, X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import PageHeader from '@/components/common/PageHeader.vue';
import RichTextEditor from '@/components/common/RichTextEditor.vue';
import StatusBadge from '@/components/common/StatusBadge.vue';
import AnnouncementCodeEditor from '@/components/updates/AnnouncementCodeEditor.vue';
import CategoryIcon from '@/components/updates/CategoryIcon.vue';
import NotificationItem from '@/components/updates/NotificationItem.vue';
import PeoplePicker from '@/components/updates/PeoplePicker.vue';
import { ANNOUNCEMENT_CATEGORIES, audienceLabel } from '@/components/updates/announcementMeta';
import { aclService } from '@/services/aclService';
import {
  announcementService,
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementBodyMode,
  type AnnouncementCategory,
  type AnnouncementInput,
  type AnnouncementPerson,
} from '@/services/announcementService';
import type { Role } from '@/types';
import { useFormErrors } from '@/composables/useFormErrors';
import { useLeaveGuard } from '@/composables/useLeaveGuard';
import { useNotificationsStore } from '@/stores/notifications';
import { confirmDialog } from '@/utils/confirm';
import { formatDate } from '@/utils/date';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

const route = useRoute();
const router = useRouter();
const notifications = useNotificationsStore();

// The route is /settings/announcements/new until the first save.
const id = ref<number | null>(route.params.id && route.params.id !== 'new' ? Number(route.params.id) : null);
const isNew = computed(() => id.value === null);
const record = ref<Announcement | null>(null);
const isPublished = computed(() => record.value?.status === 'published');

const loading = ref(!isNew.value);
const busyAction = ref<'save' | 'test' | 'publish' | null>(null);
const busy = computed(() => busyAction.value !== null || coverBusy.value);

const roles = ref<Role[]>([]);
/** Who can be picked by name; null until they are loaded. */
const people = ref<AnnouncementPerson[] | null>(null);
const peopleFailed = ref(false);
const initialJson = ref<Record<string, unknown> | null>(null);

const form = reactive({
  title: '',
  category: 'new_feature' as AnnouncementCategory,
  summary: '',
  /** Which of the two bodies is saved. */
  body_mode: 'editor' as AnnouncementBodyMode,
  body_code: '',
  body_html: '',
  body_json: null as Record<string, unknown> | null,
  link_url: '',
  link_label: '',
  audienceType: 'all' as AnnouncementAudience['type'],
  roleIds: [] as number[],
  userIds: [] as number[],
  send_email: false,
});

const { errors, clearErrors, showErrors } = useFormErrors({
  title: () => form.title,
  category: () => form.category,
  summary: () => form.summary,
  body_html: () => [form.body_mode, form.body_html, form.body_code],
  link_url: () => form.link_url,
  link_label: () => form.link_label,
  audience: () => [form.audienceType, form.roleIds, form.userIds],
});

const audienceOptions = [
  { value: 'all', label: 'All users', description: 'Everyone with a CRM login' },
  { value: 'roles', label: 'Specific roles', description: 'Only people with the roles you pick' },
  { value: 'users', label: 'Specific people', description: 'Only the people you pick' },
] as const;

/* -- Derived -- */
const body = computed(() => (form.body_mode === 'code' ? form.body_code : form.body_html));
const isEmptyHtml = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return !doc.body.textContent?.trim() && !doc.body.querySelector('img');
};
const bodyIsEmpty = computed(() => isEmptyHtml(body.value));
/** Both tabs hold something: say which one counts. */
const otherBody = computed(() => {
  if (bodyIsEmpty.value || isEmptyHtml(form.body_mode === 'code' ? form.body_html : form.body_code)) return '';
  return `Only the ${form.body_mode === 'code' ? 'code' : 'text'} in this tab is saved. The other tab is left out.`;
});
const missing = computed(() => {
  const list: string[] = [];
  if (!form.title.trim()) list.push('a title');
  if (bodyIsEmpty.value) list.push('a body');
  if (!isPublished.value && form.audienceType === 'roles' && form.roleIds.length === 0) list.push('at least one role');
  if (!isPublished.value && form.audienceType === 'users' && form.userIds.length === 0) list.push('at least one person');
  return list;
});
const canSubmit = computed(() => missing.value.length === 0);
const missingText = computed(() => `To ${isPublished.value ? 'save' : 'publish'}, add ${missing.value.join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`);

const previewTitle = computed(() => form.title.trim() || 'Your title appears here');
const previewSummary = computed(() => {
  if (form.summary.trim()) return form.summary.trim();
  const doc = new DOMParser().parseFromString(body.value, 'text/html');
  doc.querySelectorAll('style, script, title').forEach((el) => el.remove());
  const first = Array.from(doc.body.children).map((el) => el.textContent?.trim() ?? '').find(Boolean) ?? '';
  return first ? (first.length > 160 ? `${first.slice(0, 157)}…` : first) : 'The summary — or the start of the body — appears here.';
});

const peopleText = (count: number) => (count === 1 ? '1 person' : `${count} people`);

const audience = (): AnnouncementAudience => {
  if (form.audienceType === 'roles') return { type: 'roles', role_ids: form.roleIds };
  if (form.audienceType === 'users') return { type: 'users', user_ids: form.userIds };
  return { type: 'all' };
};

const audienceText = computed(() =>
  audienceLabel(audience(), Object.fromEntries(roles.value.map((role) => [role.id, role.name]))),
);

const toggleRole = (roleId: number, checked: boolean) => {
  form.roleIds = checked ? [...new Set([...form.roleIds, roleId])] : form.roleIds.filter((r) => r !== roleId);
};

/* -- Audience count -- */
const audienceCount = ref<number | null>(null);
const countFailed = ref(false);
let countTimer: number | undefined;
let countRequest = 0;

/** Ask the server now; null when it failed. A newer request wins over an older one. */
const fetchCount = async (): Promise<number | null> => {
  const current = ++countRequest;
  try {
    const { data } = await announcementService.audienceCount(audience());
    if (current === countRequest) {
      audienceCount.value = data.count;
      countFailed.value = false;
    }
    return data.count;
  } catch {
    if (current === countRequest) countFailed.value = true;
    return null;
  }
};

const refreshCount = () => {
  window.clearTimeout(countTimer);
  if (isPublished.value) return;
  audienceCount.value = null;
  countFailed.value = false;
  countTimer = window.setTimeout(fetchCount, 250);
};

watch(() => [form.audienceType, form.roleIds.join(','), form.userIds.join(',')], refreshCount);
onBeforeUnmount(() => window.clearTimeout(countTimer));

/* -- Dirty tracking (warn before leaving with unsaved changes) -- */
const snapshot = () => JSON.stringify({ ...form, body_json: null });
const saved = ref(snapshot());
const dirty = computed(() => snapshot() !== saved.value || pendingCover.value !== null);

useLeaveGuard(dirty, {
  description: 'Your changes to this announcement will be lost.',
  skip: () => busyAction.value !== null,
});

/* -- Cover image (uploaded once the announcement exists) -- */
const coverBusy = ref(false);
const pendingCover = ref<File | null>(null);
const coverPreview = ref<string | null>(null);

/** Show this image; frees the previous local preview, if it was one. */
const setCoverPreview = (url: string | null) => {
  if (coverPreview.value?.startsWith('blob:')) URL.revokeObjectURL(coverPreview.value);
  coverPreview.value = url;
};
onBeforeUnmount(() => setCoverPreview(null));

const pickCover = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    toast.error('That image is larger than 2 MB.');
    return;
  }

  if (id.value === null) {
    pendingCover.value = file;
    setCoverPreview(URL.createObjectURL(file));
    return;
  }

  coverBusy.value = true;
  try {
    const { data } = await announcementService.uploadCover(id.value, file);
    setCoverPreview(data.image_url);
  } catch (error) {
    toast.error('Could not upload the image', { description: errorMessage(error, 'Please try again.') });
  } finally {
    coverBusy.value = false;
  }
};

const removeCover = async () => {
  if (pendingCover.value || id.value === null) {
    pendingCover.value = null;
    setCoverPreview(null);
    return;
  }
  coverBusy.value = true;
  try {
    await announcementService.removeCover(id.value);
    setCoverPreview(null);
  } catch (error) {
    toast.error('Could not remove the image', { description: errorMessage(error, 'Please try again.') });
  } finally {
    coverBusy.value = false;
  }
};

/* -- Saving -- */
const payload = (): AnnouncementInput => ({
  title: form.title.trim(),
  category: form.category,
  summary: form.summary.trim() || null,
  body_mode: form.body_mode,
  body_html: body.value,
  body_json: form.body_mode === 'code' ? null : form.body_json,
  link_url: form.link_url.trim() || null,
  link_label: form.link_url.trim() ? form.link_label.trim() || null : null,
  audience: audience(),
  send_email: form.send_email,
});

/** A cover picked before the draft existed; kept for the next save if it fails. */
const uploadPendingCover = async () => {
  if (!pendingCover.value || id.value === null) return;
  try {
    const { data } = await announcementService.uploadCover(id.value, pendingCover.value);
    pendingCover.value = null;
    setCoverPreview(data.image_url);
  } catch (error) {
    toast.error('Draft saved, but the image could not be uploaded', { description: errorMessage(error, 'Save again to retry.') });
  }
};

/** Create or update; returns false (with errors shown) when it failed. */
const save = async (): Promise<boolean> => {
  try {
    const creating = id.value === null;
    const response = id.value === null
      ? await announcementService.create(payload())
      : await announcementService.update(id.value, payload());
    clearErrors();
    record.value = response.data;
    id.value = response.data.id;
    saved.value = snapshot();
    if (creating) await router.replace({ name: 'announcement-edit', params: { id: id.value } });
  } catch (error) {
    showErrors(error);
    toast.error('Could not save', { description: errorMessage(error, 'Please check the form.') });
    return false;
  }

  await uploadPendingCover();
  return true;
};

const run = async (action: 'save' | 'test' | 'publish', task: () => Promise<void>) => {
  busyAction.value = action;
  try {
    await task();
  } finally {
    busyAction.value = null;
  }
};

const saveDraft = () => run('save', async () => {
  if (await save()) toast.success('Draft saved', { description: 'Nobody has been notified.' });
});

const saveChanges = () => run('save', async () => {
  if (await save()) {
    toast.success('Changes saved', { description: 'Nobody is notified again.' });
    router.push({ name: 'announcements' });
  }
});

const sendTest = () => run('test', async () => {
  if (!(await save()) || id.value === null) return;
  try {
    const response = await announcementService.sendTest(id.value);
    toast.success(response.message || 'Test sent to you');
  } catch (error) {
    toast.error('Could not send the test', { description: errorMessage(error, 'Please try again.') });
  }
});

const publish = async () => {
  window.clearTimeout(countTimer);
  const count = await fetchCount();
  const who = count === null ? 'Everyone in the audience' : peopleText(count).replace(/^./, (c) => c.toUpperCase());
  const { confirmed } = await confirmDialog({
    title: 'Publish this update?',
    description:
      `${who} will get a bell notification, and a pop-up if they have the CRM open. `
      + (form.send_email ? 'They will also get an email. ' : 'No email will be sent. ')
      + 'You can still fix typos after publishing — people are not notified again.',
    confirmText: 'Publish & notify',
  });
  if (!confirmed) return;

  await run('publish', async () => {
    if (!(await save()) || id.value === null) return;
    try {
      const response = await announcementService.publish(id.value);
      saved.value = snapshot();
      // Publishing removed the test sends from this user's bell.
      notifications.fetch();
      toast.success('Published', { description: response.message });
      router.push({ name: 'announcements' });
    } catch (error) {
      toast.error('Could not publish', { description: errorMessage(error, 'Please try again.') });
    }
  });
};

/* -- Loading -- */
const loadPeople = async () => {
  peopleFailed.value = false;
  try {
    people.value = (await announcementService.people()).data;
  } catch {
    peopleFailed.value = true;
    return;
  }
  // Someone picked earlier who has left since: they can't be unticked here.
  if (isPublished.value) return;
  const unchanged = !dirty.value;
  form.userIds = form.userIds.filter((userId) => people.value?.some((person) => person.id === userId));
  if (unchanged) saved.value = snapshot();
};
/** Only when they are needed. */
watch(() => form.audienceType, (type) => {
  if (type === 'users' && !people.value && !isPublished.value) loadPeople();
});

const fill = (data: Announcement) => {
  record.value = data;
  initialJson.value = data.body_json ?? null;
  form.title = data.title;
  form.category = data.category;
  form.summary = data.summary ?? '';
  form.body_mode = data.body_mode;
  form.body_code = data.body_mode === 'code' ? data.body_html : '';
  form.body_html = data.body_mode === 'code' ? '' : data.body_html;
  form.body_json = data.body_json ?? null;
  form.link_url = data.link_url ?? '';
  form.link_label = data.link_label ?? '';
  form.audienceType = data.audience?.type ?? 'all';
  form.roleIds = data.audience?.type === 'roles' ? [...data.audience.role_ids] : [];
  form.userIds = data.audience?.type === 'users' ? [...data.audience.user_ids] : [];
  form.send_email = !!data.send_email;
  setCoverPreview(data.image_url);
  saved.value = snapshot();
};

onMounted(async () => {
  aclService.getRoles().then(({ data }) => (roles.value = data)).catch(() => {});

  if (id.value !== null) {
    try {
      const { data } = await announcementService.get(id.value);
      fill(data);
    } catch (error) {
      toast.error('Could not load the announcement', { description: errorMessage(error, 'It may have been deleted.') });
      router.replace({ name: 'announcements' });
      return;
    } finally {
      loading.value = false;
    }
  }

  refreshCount();
});
</script>
