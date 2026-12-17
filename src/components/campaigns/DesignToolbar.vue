<template>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <DropdownMenu>
      <DropdownMenuTrigger as-child>
        <Button variant="outline" :disabled="locked">
          <History />
          {{ design.current ? `Version ${design.current.number}` : 'Versions' }}
          <ChevronDown class="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="max-h-96 w-80 max-w-[80vw]">
        <DropdownMenuItem v-for="version in design.state.versions" :key="version.id" class="items-start gap-3" @select="version.id !== design.state.version_id && design.use(version.id)">
          <Check :class="cn('mt-0.5', version.id !== design.state.version_id && 'invisible')" />
          <span class="min-w-0 flex-1">
            <span class="block font-medium">Version {{ version.number }}</span>
            <span class="block text-xs break-words text-muted-foreground">{{ version.note }}</span>
            <span class="block text-xs text-muted-foreground">{{ formatDateTime(version.created_at) }}</span>
          </span>
          <StatusBadge tone="neutral">{{ version.source === 'ai' ? 'AI' : 'You' }}</StatusBadge>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <div class="flex flex-wrap items-center gap-2">
      <Button variant="outline" :disabled="locked" @click="emit('countdown')"><Timer />{{ design.state.countdowns.length ? 'Countdown' : 'Add countdown' }}</Button>
      <Button variant="outline" :disabled="locked" @click="editing = true"><CodeXml />Edit HTML</Button>
    </div>

    <HtmlEditorDialog v-model:open="editing" :design="design" :content="content" :audience="audience" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, ChevronDown, CodeXml, History, Timer } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { EmailDesign } from '@/composables/useEmailDesign';
import type { CampaignAudience } from '@/services/campaignService';
import { formatDateTime } from '@/utils/date';
import HtmlEditorDialog from './HtmlEditorDialog.vue';
import type { EmailContentForm } from './emailContent';

/** Above the preview of a design: its versions, its countdown, and its HTML. */
const props = defineProps<{ design: EmailDesign; content: EmailContentForm; audience: CampaignAudience }>();
const emit = defineEmits<{ countdown: [] }>();

const editing = ref(false);
// A design being made starts from the version in use; changing that now would be lost.
const locked = computed(() => !!props.design.active || props.design.working);
</script>
