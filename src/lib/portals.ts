/** "manager" → "Manager", "support_lead" → "Support lead". */
export function roleLabel(role: string): string {
  const words = role.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The host a portal lives on, shown under its name. */
export function portalHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}
