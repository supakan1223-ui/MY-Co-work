/** Normalize a spoken word token for matching, preserving Thai letters, combining tone/vowel marks, and digits. */
export function normalizeToken(w) {
  return String(w ?? '').toLowerCase().replace(/[^\p{L}\p{N}\p{M}']/gu, '')
}
