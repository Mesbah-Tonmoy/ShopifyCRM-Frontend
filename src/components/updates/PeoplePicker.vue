<template>
  <div class="overflow-hidden rounded-xl border">
    <div class="flex flex-wrap items-center gap-3 border-b p-3">
      <SearchInput v-model="search" placeholder="Search by name, email or role" container-class="min-w-0 flex-[1_1_14rem]" clearable />
      <span class="text-sm text-muted-foreground" aria-live="polite">{{ picked.length }} picked</span>
      <Button v-if="picked.length" type="button" variant="ghost" size="sm" @click="picked = []">Clear</Button>
    </div>

    <div v-if="!people" class="flex justify-center py-8"><Spinner class="size-5" /></div>
    <ul v-else-if="found.length" class="custom-scrollbar max-h-72 divide-y overflow-y-auto" aria-label="People">
      <li v-for="person in found" :key="person.id">
        <label class="flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/40">
          <Checkbox
            :model-value="picked.includes(person.id)"
            @update:model-value="(checked) => (picked = toggleInList(picked, person.id, checked))"
          />
          <UserAvatar :name="person.name" :image="person.image" class="size-8" />
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="truncate text-sm font-medium">{{ person.name }}</span>
            <span class="truncate text-sm text-muted-foreground">{{ person.email }}</span>
          </span>
          <span class="hidden max-w-[40%] truncate text-sm text-muted-foreground sm:block">{{ person.roles.join(', ') }}</span>
        </label>
      </li>
    </ul>
    <p v-else class="px-3.5 py-8 text-center text-sm text-muted-foreground">
      {{ people.length ? 'Nobody matches your search.' : 'There is nobody else to notify yet.' }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Spinner } from '@/components/ui/spinner';
import SearchInput from '@/components/common/SearchInput.vue';
import UserAvatar from '@/components/common/UserAvatar.vue';
import { toggleInList } from '@/lib/list';
import type { AnnouncementPerson } from '@/services/announcementService';

/** `people` is null while they load. */
const props = defineProps<{ people: AnnouncementPerson[] | null }>();
const picked = defineModel<number[]>({ required: true });

const search = ref('');
const found = computed(() => {
  const term = search.value.trim().toLowerCase();
  return (props.people ?? []).filter((person) => [person.name, person.email, ...person.roles].some((text) => text.toLowerCase().includes(term)));
});
</script>
