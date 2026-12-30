export function normalizeText(text: unknown): string {
  if (!text) return '';
  return String(text).toLowerCase().replace(/\s+/g, '');
}
