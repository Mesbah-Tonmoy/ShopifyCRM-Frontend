import { altOf } from '@/composables/useMediaLibrary';
import type { MediaItem } from '@/services/campaignService';
import { escapeHtml } from '@/utils/confirm';

/** The most work spent on finding changed lines; above it, everything in between counts. */
const MAX_COMPARED = 400_000;

/** The lines of `after`, counted from 0, that `before` does not have. */
export const changedLines = (before: string, after: string): number[] => {
  const a = before.split('\n');
  const b = after.split('\n');
  let start = 0;
  let endA = a.length;
  let endB = b.length;
  while (start < endA && start < endB && a[start] === b[start]) start++;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const rows = endA - start;
  const columns = endB - start;
  if (!rows || rows * columns > MAX_COMPARED) return Array.from({ length: columns }, (_, i) => start + i);

  // The longest run of lines both have; the rest of `after` is new.
  const width = columns + 1;
  const common = new Uint32Array((rows + 1) * width);
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = columns - 1; j >= 0; j--) {
      common[i * width + j] = a[start + i] === b[start + j] ? common[(i + 1) * width + j + 1]! + 1 : Math.max(common[(i + 1) * width + j]!, common[i * width + j + 1]!);
    }
  }

  const changed: number[] = [];
  let i = 0;
  let j = 0;
  while (j < columns) {
    if (i < rows && a[start + i] === b[start + j]) {
      i++;
      j++;
    } else if (i < rows && common[(i + 1) * width + j]! > common[i * width + j + 1]!) {
      i++;
    } else {
      changed.push(start + j++);
    }
  }
  return changed;
};

const SRC = /\ssrc\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i;
const ALT = /\salt\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i;

export const imageTag = (item: MediaItem): string => {
  const shown = Math.min(item.width, 600);
  return `<img src="${item.url}" alt="${escapeHtml(altOf(item))}" width="${shown}" style="display:block;width:100%;max-width:${shown}px;height:auto">`;
};

/** The code with another image in place of the nth one that is shown. Unchanged when there is none. */
export const withImage = (html: string, index: number, item: MediaItem): string => {
  let position = -1;
  return html.replace(/<!--[\s\S]*?-->|<img\b[^>]*>/gi, (tag) => {
    if (tag.startsWith('<!--') || !SRC.test(tag) || ++position !== index) return tag;
    const alt = `alt="${escapeHtml(altOf(item))}"`;
    // A fixed height was made for the other image's shape.
    const next = tag.replace(SRC, () => ` src="${item.url}"`).replace(/\sheight\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '');
    return ALT.test(next) ? next.replace(ALT, () => ` ${alt}`) : next.replace(/^<img/i, () => `<img ${alt}`);
  });
};
