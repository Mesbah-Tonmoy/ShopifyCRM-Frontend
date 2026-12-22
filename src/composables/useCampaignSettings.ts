import { ref } from 'vue';
import { campaignService, type CampaignSettings } from '@/services/campaignService';
import { confirmDialog } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

/** What every campaign shares, such as the postal address. */
export function useCampaignSettings() {
  /** Null until loaded, and when that failed. */
  const settings = ref<CampaignSettings | null>(null);

  const load = async (): Promise<CampaignSettings | null> => {
    try {
      settings.value = (await campaignService.settings()).data;
    } catch {
      // Only shown where it is known.
    }
    return settings.value;
  };

  /** Ask for the address and save it. False when it was not changed. */
  const editPostalAddress = async (): Promise<boolean> => {
    const { confirmed, value } = await confirmDialog({
      title: 'Postal address',
      description: 'It is used in every campaign from now on, including scheduled ones: in the footer, and where code has {{postal_address}}.',
      confirmText: 'Save address',
      input: {
        type: 'text',
        label: 'Address',
        placeholder: 'Company name, street, city, postcode, country',
        hint: 'Your registered office, or where you receive mail. One line.',
        initialValue: settings.value?.postal_address ?? '',
        validate: (text) => {
          if (!String(text).trim()) return 'Enter the address.';
          return String(text).trim().length > 255 ? 'Keep it under 255 characters.' : null;
        },
      },
    });
    if (!confirmed) return false;

    try {
      const { data } = await campaignService.updateSettings({ postal_address: String(value).trim() });
      settings.value = data;
      toast.success('Postal address saved');
      return true;
    } catch (error) {
      toast.error('Could not save the address', { description: errorMessage(error, 'Please try again.') });
      return false;
    }
  };

  return { settings, load, editPostalAddress };
}
