/**
 * Country names from ISO 3166-1 alpha-2 codes (as the Shopify apps
 * report a store's country), using the browser's own country list.
 */
const names = new Intl.DisplayNames(['en'], { type: 'region' });

/** "BD" → "Bangladesh"; the code itself when the browser doesn't know it. */
export const countryName = (code: string | null | undefined): string | null => {
  if (!code) return null;
  try {
    return names.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};
