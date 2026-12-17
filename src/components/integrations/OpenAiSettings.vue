<template>
  <Card>
    <CardHeader>
      <div class="flex items-start gap-3">
        <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Sparkles class="size-5" />
        </div>
        <div>
          <CardTitle class="font-semibold">OpenAI</CardTitle>
          <CardDescription class="mt-1">
            Lets campaign writers draft an email with AI, from a description or a screenshot of an email.
          </CardDescription>
        </div>
      </div>
      <CardAction class="ml-4">
        <Switch
          aria-label="Enable OpenAI"
          :model-value="form.is_enabled"
          :disabled="!canEdit || loading || saving"
          @update:model-value="toggle"
        />
      </CardAction>
    </CardHeader>

    <CardContent>
      <div v-if="loading" class="flex justify-center py-6"><LoadingIcon size="md" /></div>
      <FieldGroup v-else>
        <AppAlert v-if="savedButOff" tone="warning">
          OpenAI is set up but switched off, so campaign writers don't see "Write with AI". Turn on the switch above to offer it.
        </AppAlert>

        <Field>
          <FieldLabel for="openai-key">API key</FieldLabel>
          <Input
            id="openai-key"
            v-model="form.api_key"
            type="password"
            autocomplete="off"
            :disabled="!canEdit"
            :placeholder="settings?.has_api_key ? `Saved (${settings.api_key_hint}). Leave empty to keep it.` : 'sk-...'"
          />
          <FieldDescription>Create one at platform.openai.com → API keys. It is stored encrypted and never shown again.</FieldDescription>
        </Field>

        <Field>
          <FieldLabel for="openai-model">Model</FieldLabel>
          <div class="flex flex-wrap gap-2">
            <Input
              id="openai-model"
              v-model="form.model"
              class="min-w-0 flex-[1_1_16rem] font-mono"
              list="openai-models"
              autocomplete="off"
              :disabled="!canEdit"
              placeholder="Test the key to list the models it can use"
            />
            <datalist id="openai-models">
              <option v-for="model in models" :key="model" :value="model" />
            </datalist>
            <Button variant="outline" :disabled="!canEdit || testing || (!form.api_key && !settings?.has_api_key)" @click="test">
              <Spinner v-if="testing" />
              <PlugZap v-else />
              Test key
            </Button>
          </div>
          <FieldDescription>
            Pick a current model that reads images (vision) and supports structured outputs, so screenshots work too.
          </FieldDescription>
        </Field>
      </FieldGroup>
    </CardContent>

    <CardFooter v-if="canEdit && !loading" class="justify-end">
      <Button :disabled="saving" @click="save()">
        <Spinner v-if="saving" />
        {{ saving ? 'Saving...' : 'Save' }}
      </Button>
    </CardFooter>
  </Card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { PlugZap, Sparkles } from '@lucide/vue';
import { LoadingIcon } from '@/components/icons';
import AppAlert from '@/components/common/AppAlert.vue';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { integrationService, type OpenAiSettings } from '@/services/integrationService';
import { useAuthStore } from '@/stores/auth';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

/**
 * The OpenAI key and model behind "Write with AI" on campaigns. The key is
 * write-only: the page only learns whether one is saved and its last four
 * characters.
 */
const authStore = useAuthStore();
const canEdit = computed(() => authStore.hasPermission('integrations.edit'));

const settings = ref<OpenAiSettings | null>(null);
// The usual slip: key and model saved with Save, switch left off.
const savedButOff = computed(() => !!settings.value?.has_api_key && !!settings.value.model && !settings.value.is_enabled);
const form = reactive({ is_enabled: false, model: '', api_key: '' });
const models = ref<string[]>([]);
const loading = ref(true);
const saving = ref(false);
const testing = ref(false);

const fill = (data: OpenAiSettings) => {
  settings.value = data;
  form.is_enabled = data.is_enabled;
  form.model = data.model ?? '';
  form.api_key = '';
};

onMounted(async () => {
  try {
    fill((await integrationService.getOpenAi()).data);
  } catch (error) {
    toast.error('Could not load the OpenAI settings', { description: errorMessage(error, 'Please try again.') });
  } finally {
    loading.value = false;
  }
});

const save = async (enabled = form.is_enabled) => {
  saving.value = true;
  try {
    const response = await integrationService.saveOpenAi({
      is_enabled: enabled,
      model: form.model.trim() || null,
      ...(form.api_key.trim() ? { api_key: form.api_key.trim() } : {}),
    });
    fill(response.data);
    toast.success(response.message || 'OpenAI settings saved');
  } catch (error) {
    toast.error('Could not save', { description: errorMessage(error, 'Please try again.') });
  } finally {
    saving.value = false;
  }
};

// The switch saves at once, with whatever is typed, like the other cards.
const toggle = (value: boolean) => save(value);

const test = async () => {
  testing.value = true;
  try {
    const response = await integrationService.testOpenAi(form.api_key.trim() || undefined);
    models.value = response.data.models;
    toast.success(response.message || 'Connected', { description: 'Pick a model from the list, then save.' });
  } catch (error) {
    toast.error('The key did not work', { description: errorMessage(error, 'Please check it and try again.') });
  } finally {
    testing.value = false;
  }
};
</script>
