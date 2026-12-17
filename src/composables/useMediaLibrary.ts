import { ref } from 'vue';
import { campaignService, type MediaFilters, type MediaItem } from '@/services/campaignService';
import type { PaginatedResponse } from '@/types';
import { confirmDialog } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { toast } from '@/utils/toast';

export const IMAGE_TYPES = 'image/png,image/jpeg,image/gif,image/webp';
const MAX_BYTES = 5 * 1024 * 1024;

/** The images among pasted or dropped files. */
export const imagesIn = (data: DataTransfer | null): File[] => Array.from(data?.files ?? []).filter((file) => file.type.startsWith('image/'));

/** What to say about the image when nothing was written. */
export const altOf = (item: Pick<MediaItem, 'alt' | 'filename'>) => item.alt ?? item.filename.replace(/\.[^.]+$/, '');

/** Add a file to the library. Null, with the reason shown, when it was refused. */
export async function uploadMedia(file: File): Promise<MediaItem | null> {
  if (file.size > MAX_BYTES) {
    toast.error('That image is larger than 5 MB', { description: 'Choose a smaller PNG, JPG, WebP or GIF.' });
    return null;
  }
  try {
    const { data } = await campaignService.uploadMedia(file);
    return data;
  } catch (error) {
    toast.error(`Could not add ${file.name || 'the image'}`, { description: errorMessage(error, 'Please try again.') });
    return null;
  }
}

/**
 * The library as a list, for its page and for the picker: loading, uploading,
 * and taking images out. An image of a sent email is first put in `inUse`, for
 * MediaInUseDialog to ask what to do.
 */
export function useMediaLibrary() {
  const page = ref<PaginatedResponse<MediaItem> | null>(null);
  const loading = ref(true);
  const failed = ref(false);
  const uploading = ref(0);
  const inUse = ref<MediaItem | null>(null);
  let request = 0;

  const load = async (filters: MediaFilters) => {
    const current = ++request;
    loading.value = true;
    try {
      const { data } = await campaignService.media(filters);
      if (current !== request) return;
      page.value = data;
      failed.value = false;
    } catch {
      if (current === request) failed.value = true;
    } finally {
      if (current === request) loading.value = false;
    }
  };

  /** One after the other, newest first in the list. Returns the last one added. */
  const upload = async (files: File[]): Promise<MediaItem | null> => {
    let last: MediaItem | null = null;
    uploading.value += files.length;
    for (const file of files) {
      const item = await uploadMedia(file);
      uploading.value--;
      if (!item) continue;
      last = item;
      if (page.value) {
        const rest = page.value.data.filter((other) => other.id !== item.id);
        if (rest.length === page.value.data.length) page.value.total++;
        page.value.data = [item, ...rest];
      }
    }
    return last;
  };

  const replace = (item: MediaItem) => {
    if (page.value) page.value.data = page.value.data.map((other) => (other.id === item.id ? item : other));
  };

  const drop = (id: number) => {
    if (!page.value) return;
    page.value.data = page.value.data.filter((item) => item.id !== id);
    page.value.total--;
  };

  const destroy = async (item: MediaItem, evenIfSent = false): Promise<boolean> => {
    try {
      await campaignService.deleteMedia(item.id, evenIfSent);
      drop(item.id);
      toast.success('Image deleted');
      return true;
    } catch (error) {
      toast.error('Could not delete it', { description: errorMessage(error, 'Please try again.') });
      return false;
    }
  };

  const hide = async (item: MediaItem): Promise<boolean> => {
    try {
      await campaignService.updateMedia(item.id, { hidden: true });
      drop(item.id);
      toast.success('Hidden from the library', { description: 'Sent emails still show it.' });
      return true;
    } catch (error) {
      toast.error('Could not hide it', { description: errorMessage(error, 'Please try again.') });
      return false;
    }
  };

  /** Ask, then delete. False when it was kept, or the question is now MediaInUseDialog's. */
  const remove = async (item: MediaItem): Promise<boolean> => {
    if (item.used_in.some((campaign) => campaign.sent)) {
      inUse.value = item;
      return false;
    }
    const drafts = item.used_in.map((campaign) => campaign.name);
    const { confirmed } = await confirmDialog({
      title: 'Delete this image?',
      description: drafts.length
        ? `${item.filename} is in ${drafts.length === 1 ? 'a draft' : 'drafts'}: ${drafts.join(', ')}. ${drafts.length === 1 ? 'It' : 'They'} will need another image. This cannot be undone.`
        : `${item.filename} is not used in any campaign. This cannot be undone.`,
      confirmText: 'Delete',
      destructive: true,
    });
    return confirmed && destroy(item);
  };

  return { page, loading, failed, uploading, inUse, load, upload, replace, remove, destroy, hide };
}
