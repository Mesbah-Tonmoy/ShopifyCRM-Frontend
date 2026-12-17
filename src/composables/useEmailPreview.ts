import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { campaignService, type CampaignAudience, type RenderedEmail } from '@/services/campaignService';

/**
 * Unsaved content as a recipient gets it, rendered by the server a moment
 * after the last change. Call refresh() once the form is filled.
 */
export function useEmailPreview(source: () => { subject: string; preheader: string; body_html: string; audience: CampaignAudience }) {
  const rendered = ref<RenderedEmail | null>(null);
  const loading = ref(false);
  let timer: number | undefined;
  let request = 0;

  const sampleLabel = computed(() => {
    const sample = rendered.value?.sample;
    return sample ? `As ${sample.store_name} (${sample.email})` : 'As a sample store';
  });

  const refresh = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      const current = ++request;
      loading.value = true;
      try {
        const { subject, preheader, body_html, audience } = source();
        const { data } = await campaignService.preview({ subject, preheader: preheader || null, body_html, audience });
        if (current === request) rendered.value = data;
      } catch {
        // The last good preview stays; the editor itself is unaffected.
      } finally {
        if (current === request) loading.value = false;
      }
    }, 600);
  };

  watch(() => {
    const { subject, preheader, body_html, audience } = source();
    return JSON.stringify([subject, preheader, body_html, audience]);
  }, refresh);
  onBeforeUnmount(() => window.clearTimeout(timer));

  return { rendered, loading, sampleLabel, refresh };
}
