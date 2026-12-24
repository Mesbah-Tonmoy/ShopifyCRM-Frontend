/**
 * The footer of an email from the code editor. Nothing is added when it is
 * sent, so the code has to hold it: an unsubscribe link and the sender's
 * postal address. What counts mirrors CampaignFooter.php.
 */

export type FooterPart = 'unsubscribe' | 'address';

interface FooterState {
  link: boolean;
  /** unset: {{postal_address}} is there, but no address is saved. */
  address: 'ok' | 'unset' | 'none';
}

/** What is missing, in words, and what one click adds. */
interface FooterProblem {
  title: string;
  why: string;
  button: string;
  /** Empty: the code is fine, but an address has to be saved. */
  parts: FooterPart[];
  /** It cannot be sent like this. */
  blocks: boolean;
}

const LINK = '{{unsubscribe_url}}';
const ADDRESS = '{{postal_address}}';

/** MailerLite's, in code that was made there. Mirrors CampaignFooter::ownLink(). */
export const withOwnLink = (html: string): string => html.replace(/(?:\{|%7B)\s*(?:\$|%24)unsubscribe\s*(?:\}|%7D)/gi, LINK);

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Every word of the address close together, in any order and with others between them. */
const hasAddressWords = (text: string, address: string): boolean => {
  const wanted = wordsOf(address);
  const unique = [...new Set(wanted)];
  const words = wordsOf(text);
  return unique.length > 0 && words.some((word, at) => unique.includes(word) && unique.every((each) => words.slice(at, at + wanted.length * 2).includes(each)));
};

/** Its text, with a space between elements: "Dhaka<br>1213" is two words. */
const textIn = (element: Element): string => {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  while (walker.nextNode()) parts.push(walker.currentNode.textContent ?? '');
  return parts.join(' ');
};

/** @param saved the address saved in the CRM, '' for none; null while it is not known */
export const footerOf = (html: string, saved: string | null): FooterState => {
  // Parsed only: nothing in it runs or loads.
  const page = new DOMParser().parseFromString(html.replace(/\{\{\s*(\w+)\s*\}\}/g, '{{$1}}'), 'text/html');
  page.querySelectorAll('style, script, title').forEach((element) => element.remove());
  const text = page.body.textContent ?? '';
  const link = text.includes(LINK) || Array.from(page.links, (item) => item.getAttribute('href')?.trim() ?? '').some((href) => href.startsWith(LINK));

  if (saved === null) return { link, address: 'ok' };
  if (text.includes(ADDRESS)) return { link, address: saved ? 'ok' : 'unset' };
  // Typed by hand, it may be spread over lines, have other commas, or another order.
  const typed = plain(saved) && (plain(text).includes(plain(saved)) || hasAddressWords(textIn(page.body), saved));
  return { link, address: typed ? 'ok' : 'none' };
};

export const missingParts = ({ link, address }: FooterState): FooterPart[] => [...(link ? [] : ['unsubscribe' as const]), ...(address === 'none' ? ['address' as const] : [])];

export const footerProblem = (state: FooterState): FooterProblem | null => {
  if (state.link && state.address === 'ok') return null;
  const parts = missingParts(state);
  const blocks = !state.link;

  if (parts.length > 1) {
    return { parts, blocks, title: 'The code has no unsubscribe link, and we did not find your postal address', why: 'Anti-spam laws ask for both. The email cannot be sent without the unsubscribe link.', button: 'Add a footer' };
  }
  if (blocks) {
    return { parts, blocks, title: 'The code has no unsubscribe link', why: 'Anti-spam laws ask for one. The email cannot be sent without it.', button: 'Add unsubscribe link' };
  }
  return state.address === 'unset'
    ? { parts, blocks, title: 'No postal address is saved yet', why: 'The code has a place for it, but that stays empty until you save one. Anti-spam laws ask for it.', button: 'Save an address' }
    : { parts, blocks, title: 'We did not find your postal address in the code', why: 'Anti-spam laws ask for one. If you typed another address yourself, you can leave this.', button: 'Add postal address' };
};

/** For the summary. */
export const footerText = ({ link, address }: FooterState): string => {
  if (!link) return address === 'none' ? 'No unsubscribe link or postal address' : 'No unsubscribe link';
  return { ok: 'In the code', unset: 'No postal address saved', none: 'Postal address not found' }[address];
};

/* -- Putting it in -- */

const FONT = 'font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:19px;color:#66706c';

export const UNSUBSCRIBE_LINK = `<a href="${LINK}" style="color:#66706c;text-decoration:underline">Unsubscribe</a>`;

interface Tag {
  name: string;
  closes: boolean;
  start: number;
  end: number;
  html: string;
}

/** The tables, rows and cells in the code, in order. */
const tableTags = (html: string): Tag[] =>
  Array.from(html.matchAll(/<!--[\s\S]*?-->|<style\b[\s\S]*?<\/style\s*>|<(\/?)(table|tr|td|th)\b[^>]*>/gi))
    .filter((match) => match[2])
    .map((match) => ({ name: match[2]!.toLowerCase(), closes: match[1] === '/', start: match.index, end: match.index + match[0].length, html: match[0] }));

/**
 * Where a last row fits in the column the email is laid out in: the table of
 * about 600 pixels that everything ends with. Null when there is none.
 */
const lastRow = (html: string): { at: number; columns: number } | null => {
  const open: { tag: Tag; columns: number; row: number }[] = [];
  let found: { at: number; end: number; columns: number } | null = null;

  for (const tag of tableTags(html)) {
    const table = open[open.length - 1];
    if (tag.name === 'table') {
      if (!tag.closes) {
        open.push({ tag, columns: 1, row: 0 });
      } else if (table) {
        open.pop();
        if (/\swidth\s*=\s*["']?(5[5-9]|6\d|70)\d\b|max-width\s*:\s*(5[5-9]|6\d|70)\dpx/i.test(table.tag.html)) found = { at: tag.start, end: tag.end, columns: table.columns };
      }
    } else if (table && !tag.closes) {
      if (tag.name === 'tr') table.row = 0;
      else table.columns = Math.max(table.columns, (table.row += Number(tag.html.match(/\scolspan\s*=\s*["']?(\d+)/i)?.[1] ?? 1)));
    }
  }

  // Only elements that close may follow it: no words, no image, no other table.
  if (!found || html.slice(found.end).replace(/<!--[\s\S]*?-->|<\/\w+\s*>/g, '').trim()) return null;
  const body = html.slice(0, found.at).match(/<\/tbody\s*>\s*$/i);
  return { at: body ? body.index! : found.at, columns: found.columns };
};

/** The code with these parts in it: next to what is there of a footer, or else as a small footer at the end. */
export const withFooter = (html: string, parts: FooterPart[]): string => {
  if (!parts.length) return html;
  if (parts.includes('unsubscribe')) {
    // MailerLite's link is there: that one, and not a second.
    const own = withOwnLink(html);
    if (own !== html && footerOf(own, null).link) return withFooter(own, parts.filter((part) => part !== 'unsubscribe'));
  }
  const lines = [
    ...(parts.length > 1 ? ["You're receiving this because your store uses {{app_names}}."] : []),
    ...(parts.includes('unsubscribe') ? [`${UNSUBSCRIBE_LINK} from these emails.`] : []),
    ...(parts.includes('address') ? [ADDRESS] : []),
  ];

  // The other half of it is there already: below that, in the same style.
  const other = parts.length === 1 ? html.match(parts[0] === 'address' ? /<a\b[^>]*\{\{\s*unsubscribe_url\s*\}\}[^>]*>[\s\S]*?<\/a\s*>/i : /\{\{\s*postal_address\s*\}\}/) : null;
  if (other) {
    const from = other.index! + other[0].length;
    const end = html.slice(from).search(/<\/(p|td|th|div|center|li)\s*>/i);
    if (end >= 0) {
      const before = html.slice(0, from + end);
      const indent = before.trimEnd().match(/(?:^|\n)([ \t]*)[^\n]*$/)?.[1] ?? '';
      return `${before.trimEnd()}<br>\n${indent}${lines[0]}${before.slice(before.trimEnd().length)}${html.slice(from + end)}`;
    }
  }

  const row = lastRow(html);
  if (row) {
    const before = html.slice(0, row.at);
    // As far in as what closes the table.
    const indent = before.match(/\n([ \t]*)$/)?.[1] ?? '';
    const span = row.columns > 1 ? ` colspan="${row.columns}"` : '';
    return `${before.trimEnd()}
${indent}  <tr>
${indent}    <td${span} align="center" style="padding:20px 24px 28px;text-align:center;${FONT}">
${indent}      ${lines.join(`<br>\n${indent}      `)}
${indent}    </td>
${indent}  </tr>
${indent}${html.slice(row.at)}`;
  }

  const block = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td align="center" style="padding:20px 24px 28px;text-align:center;${FONT}">
      ${lines.join('<br>\n      ')}
    </td>
  </tr>
</table>
`;
  const body = html.search(/<\/body\s*>/i);
  return body < 0 ? html.trimEnd() + block : html.slice(0, body).trimEnd() + block + html.slice(body);
};

/** Something to begin with, in the code editor. */
export const basicLayout = (): string => withFooter(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f2f5f4">
  <tr>
    <td align="center" style="padding:24px 12px">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff">
        <tr>
          <td style="padding:32px 40px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:25px;color:#3d4a45">
            <h1 style="margin:0 0 14px;font-size:28px;line-height:34px;color:#16211d">Your headline</h1>
            <p style="margin:0 0 20px">Hi {{customer_name}}, write your message here.</p>
            <a href="https://example.com" style="display:inline-block;padding:14px 28px;background-color:#0b6b4d;color:#ffffff;font-weight:bold;text-decoration:none">Button text</a>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
`, ['unsubscribe', 'address']);
