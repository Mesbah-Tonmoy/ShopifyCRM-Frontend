<template>
  <FieldGroup>
    <FieldSet class="gap-3">
      <FieldLegend variant="label">Apps</FieldLegend>
      <FieldDescription>
        Stores using any of the apps you pick. A merchant with several of them gets one email, and the first app picked is the one
        <code class="rounded bg-muted px-1 py-0.5 text-xs">{{ appNameToken }}</code> names.
      </FieldDescription>

      <p v-if="!options" class="text-sm text-muted-foreground">Loading apps…</p>
      <p v-else-if="options.apps.length === 0" class="text-sm text-muted-foreground">No apps are connected yet.</p>

      <div v-else class="flex flex-col gap-3">
        <div
          v-for="app in options.apps"
          :key="app.id"
          :class="cn('rounded-xl border transition-colors', entryFor(app.id) && 'border-primary ring-1 ring-primary')"
        >
          <label class="flex cursor-pointer items-center gap-3 p-3.5">
            <Checkbox
              :model-value="!!entryFor(app.id)"
              :disabled="disabled"
              @update:model-value="(checked) => toggleApp(app.id, checked === true)"
            />
            <span class="flex-1 text-sm font-medium">{{ app.app_name }}</span>
            <span v-if="entryFor(app.id)" class="text-xs text-muted-foreground">
              {{ orderLabel(app.id) }}
            </span>
          </label>

          <div v-if="entryFor(app.id)" class="flex flex-col gap-4 border-t px-3.5 pt-3.5 pb-4">
            <div class="flex flex-col gap-2">
              <span class="text-sm font-medium">Plans</span>
              <ToggleGroup
                v-if="app.plans.length"
                type="multiple"
                variant="outline"
                size="sm"
                :spacing="2"
                class="flex-wrap"
                :disabled="disabled"
                :model-value="entryFor(app.id)!.plan_names"
                @update:model-value="(value) => patchEntry(app.id, { plan_names: value as string[] })"
              >
                <ToggleGroupItem v-for="plan in app.plans" :key="plan" :value="plan" :class="CHIP">{{ plan }}</ToggleGroupItem>
              </ToggleGroup>
              <span class="text-xs text-muted-foreground">
                {{ entryFor(app.id)!.plan_names.length ? 'Only the plans selected.' : app.plans.length ? 'None selected: every plan.' : 'No plans recorded for this app: every store.' }}
              </span>
            </div>

            <div v-if="options.plan_statuses.length" class="flex flex-col gap-2">
              <span class="text-sm font-medium">Plan status</span>
              <ToggleGroup
                type="multiple"
                variant="outline"
                size="sm"
                :spacing="2"
                class="flex-wrap"
                :disabled="disabled"
                :model-value="entryFor(app.id)!.plan_status"
                @update:model-value="(value) => patchEntry(app.id, { plan_status: value as string[] })"
              >
                <ToggleGroupItem v-for="status in options.plan_statuses" :key="status" :value="status" :class="CHIP">
                  {{ statusLabel(status) }}
                </ToggleGroupItem>
              </ToggleGroup>
              <span class="text-xs text-muted-foreground">
                {{ entryFor(app.id)!.plan_status.length ? 'Only stores whose plan has one of these statuses.' : 'None selected: any status.' }}
              </span>
            </div>

            <div class="flex flex-col gap-2">
              <span class="text-sm font-medium">Trial</span>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                :spacing="2"
                class="flex-wrap"
                :disabled="disabled"
                :model-value="trialValue(entryFor(app.id)!.has_trial)"
                @update:model-value="(value) => value && patchEntry(app.id, { has_trial: value === 'any' ? null : value === 'yes' })"
              >
                <ToggleGroupItem value="any" :class="CHIP">Any</ToggleGroupItem>
                <ToggleGroupItem value="yes" :class="CHIP">On a trial</ToggleGroupItem>
                <ToggleGroupItem value="no" :class="CHIP">Not on a trial</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </div>
        </div>
      </div>
      <FieldError v-if="error">{{ error }}</FieldError>
    </FieldSet>

    <FieldSet class="gap-3">
      <FieldLegend variant="label">All apps</FieldLegend>

      <label class="flex cursor-pointer items-start gap-3">
        <Switch
          :model-value="!modelValue.active_only"
          :disabled="disabled"
          class="mt-0.5"
          @update:model-value="(on) => patch({ active_only: !on })"
        />
        <span class="flex flex-col gap-0.5">
          <span class="text-sm font-medium">Include uninstalled stores</span>
          <span class="text-sm text-muted-foreground">Off by default. Turn it on for a win-back campaign. Unsubscribed addresses are always left out.</span>
        </span>
      </label>

      <div v-if="options?.shopify_plans.length" class="flex flex-col gap-2">
        <span class="text-sm font-medium">Shopify plan</span>
        <ToggleGroup
          type="multiple"
          variant="outline"
          size="sm"
          :spacing="2"
          class="flex-wrap"
          :disabled="disabled"
          :model-value="modelValue.shopify_plans"
          @update:model-value="(value) => patch({ shopify_plans: value as string[] })"
        >
          <ToggleGroupItem v-for="plan in options.shopify_plans" :key="plan" :value="plan" :class="CHIP">{{ plan }}</ToggleGroupItem>
        </ToggleGroup>
        <span class="text-xs text-muted-foreground">{{ modelValue.shopify_plans.length ? 'Only stores on these Shopify plans.' : 'None selected: any Shopify plan.' }}</span>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel for="audience-from">Installed from</FieldLabel>
          <Input
            id="audience-from"
            type="date"
            :disabled="disabled"
            :model-value="modelValue.installed_from ?? ''"
            @update:model-value="(value) => patch({ installed_from: String(value) || null })"
          />
        </Field>
        <Field>
          <FieldLabel for="audience-to">Installed to</FieldLabel>
          <Input
            id="audience-to"
            type="date"
            :disabled="disabled"
            :min="modelValue.installed_from ?? undefined"
            :model-value="modelValue.installed_to ?? ''"
            @update:model-value="(value) => patch({ installed_to: String(value) || null })"
          />
        </Field>
      </div>
    </FieldSet>
  </FieldGroup>
</template>

<script setup lang="ts">
import { cn } from '@/lib/utils';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { AudienceApp, AudienceOptions, CampaignAudience } from '@/services/campaignService';

/**
 * The campaign audience: apps (each narrowed by plan, plan status and trial),
 * then filters that apply to all of them. Same filters as the Installations
 * page, run by the same query on the server.
 */
const props = withDefaults(
  defineProps<{
    modelValue: CampaignAudience;
    options: AudienceOptions | null;
    disabled?: boolean;
    error?: string;
  }>(),
  { disabled: false, error: '' },
);

const emit = defineEmits<{ 'update:modelValue': [audience: CampaignAudience] }>();

const CHIP = 'data-[state=on]:border-primary/40 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground';

const appNameToken = '{{app_name}}';

const entryFor = (appId: number) => props.modelValue.apps.find((entry) => entry.app_id === appId);

const patch = (changes: Partial<CampaignAudience>) => emit('update:modelValue', { ...props.modelValue, ...changes });

const patchEntry = (appId: number, changes: Partial<AudienceApp>) =>
  patch({ apps: props.modelValue.apps.map((entry) => (entry.app_id === appId ? { ...entry, ...changes } : entry)) });

const toggleApp = (appId: number, checked: boolean) => {
  const rest = props.modelValue.apps.filter((entry) => entry.app_id !== appId);
  patch({ apps: checked ? [...rest, { app_id: appId, plan_names: [], plan_status: [], has_trial: null }] : rest });
};

const orderLabel = (appId: number) => {
  if (props.modelValue.apps.length < 2) return '';
  const index = props.modelValue.apps.findIndex((entry) => entry.app_id === appId);
  return index === 0 ? '#1 · named in the email' : `#${index + 1}`;
};

const trialValue = (hasTrial: boolean | null) => (hasTrial === null ? 'any' : hasTrial ? 'yes' : 'no');

/** "ACTIVE" → "Active", "PENDING_PAYMENT" → "Pending payment". */
const statusLabel = (status: string) => {
  const words = status.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
</script>
