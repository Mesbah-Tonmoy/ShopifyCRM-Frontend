<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button v-if="outlined" type="button" variant="outline" size="sm" :disabled="disabled"><Braces />{{ label }}</Button>
      <Button v-else type="button" variant="ghost" size="sm" class="h-7 gap-1.5 px-2 text-xs text-muted-foreground" :disabled="disabled">
        <Braces />
        {{ label }}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent :align="outlined ? 'start' : 'end'" class="w-64">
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
const props = withDefaults(
  defineProps<{
    withLinks?: boolean;
    /** With the postal address: only code has to place it itself. */
    withAddress?: boolean;
    label?: string;
    outlined?: boolean;
    disabled?: boolean;
  }>(),
  { withLinks: true, withAddress: false, label: 'Insert variable', outlined: false, disabled: false },
);

const emit = defineEmits<{ pick: [placeholder: string] }>();

// A link is no use in a subject line.
const variables = computed(() => CAMPAIGN_VARIABLES.filter(({ key }) => (props.withLinks || key !== 'unsubscribe_url') && (props.withAddress || key !== 'postal_address')));
</script>
