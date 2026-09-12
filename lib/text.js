// Text helpers shared by every screen that shows a user- or model-supplied
// string. Titles come from the voice parser, which can occasionally hand back a
// serialized object instead of a plain name — that must never reach the UI.

/** True when a string is serialized JSON rather than something a person wrote. */
export function looksLikeJson(value) {
  const text = String(value ?? '').trim();
  return text.startsWith('{') || text.startsWith('[');
}

/**
 * A short, readable string for display.
 *
 * Handles the cases a raw `String(value)` gets wrong:
 *   - a real title passes through unchanged
 *   - a serialized action `{"type":"task","title":"Buy milk"}` yields "Buy milk"
 *   - an object yields its own `title` / `name` / `text` field
 *   - anything unreadable becomes the supplied fallback
 *
 * @param {unknown} value
 * @param {string}  [fallback]
 */
export function readableText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  if (typeof value === 'string') {
    const text = value.trim();
    if (!text) return fallback;
    if (!looksLikeJson(text)) return text;

    try {
      const parsed = JSON.parse(text);
      return readableText(parsed?.title ?? parsed?.name ?? parsed?.text, fallback);
    } catch {
      // Not valid JSON after all — it is just text that starts with a brace.
      return text;
    }
  }

  if (typeof value === 'number' || typeof value === 'boolean') return String(value);

  if (typeof value === 'object') {
    return readableText(value.title ?? value.name ?? value.text, fallback);
  }

  return fallback;
}