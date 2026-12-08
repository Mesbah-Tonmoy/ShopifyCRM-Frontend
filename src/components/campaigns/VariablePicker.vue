<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button type="button" variant="ghost" size="sm" class="h-7 gap-1.5 px-2 text-xs text-muted-foreground">
        <Braces />
        Insert variable
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-60">
      <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">Filled in for each store</DropdownMenuLabel>
      <DropdownMenuItem
        v-for="variable in variables"
        :key="variable.key"
        class="flex items-center justify-between gap-3"
        @select="emit('pick', `{{${variable.key}}}`)"
      >
        <span>{{ variable.label }}</span>
        <code class="text-xs text-muted-foreground">{{ variable.key }}</code>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { Braces } from '@lucide/vue';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CAMPAIGN_VARIABLES } from './campaignMeta';

/** "Insert variable": emits the chosen placeholder, e.g. "{{store_name}}". */
const props = withDefaults(defineProps<{ withLinks?: boolean }>(), { withLinks: true });

const emit = defineEmits<{ pick: [placeholder: string] }>();

// A link is no use in a subject line.
const variables = computed(() => (props.withLinks ? CAMPAIGN_VARIABLES : CAMPAIGN_VARIABLES.filter((v) => v.key !== 'unsubscribe_url')));
</script>
