<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="outline" size="sm" :disabled="disabled">
        <History />
        {{ design.current ? `Version ${design.current.number}` : 'Versions' }}
        <ChevronDown class="text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="max-h-96 w-80 max-w-[80vw]">
      <DropdownMenuItem v-for="version in design.state.versions" :key="version.id" class="items-start gap-3" @select="emit('use', version.id)">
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
</template>

<script setup lang="ts">
import { Check, ChevronDown, History } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import StatusBadge from '@/components/common/StatusBadge.vue';
import type { EmailDesign } from '@/composables/useEmailDesign';
import { formatDateTime } from '@/utils/date';

/** The versions of a design, to go back or forward to one. */
defineProps<{ design: EmailDesign; disabled?: boolean }>();
const emit = defineEmits<{ use: [id: number] }>();
</script>
