import { reactive, watch } from 'vue';
import type { ApiError } from '@/config/api';

/**
 * What the server refused, by field. An error goes as soon as its field is
 * changed, not only at the next save.
 *
 * `fields` gives the value behind each error. Errors about something inside
 * one (audience.apps.0) are shown as that field's own.
 */
export const useFormErrors = (fields: Record<string, () => unknown>) => {
  const errors = reactive<Record<string, string>>({});

  const clearErrors = () => Object.keys(errors).forEach((key) => delete errors[key]);

  const showErrors = (error: unknown) => {
    clearErrors();
    for (const [key, messages] of Object.entries((error as ApiError).errors ?? {})) {
      const field = Object.keys(fields).find((name) => key.startsWith(`${name}.`)) ?? key;
      errors[field] ??= messages[0] ?? '';
    }
  };

  for (const [name, value] of Object.entries(fields)) {
    watch(value, () => delete errors[name], { deep: true });
  }

  return { errors, clearErrors, showErrors };
};
