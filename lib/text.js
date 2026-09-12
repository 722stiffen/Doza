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
      // A parsed object with no recognisable name still must not be printed
      // back as JSON — fall through to the caller's placeholder.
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

/**
 * True when a bracketed span is JSON rather than ordinary prose.
 *
 * Without this check the scanner cannot tell `{"a":1}` from `[draft]`, and
 * legitimate text loses its brackets — "Shopping list [draft]" would come back
 * as "Shopping list". Prose brackets are rare but real, so they are preserved.
 */
function looksLikeJsonSpan(span) {
  const inner = span.slice(1, -1).trim();
  if (!inner) return true; // {} or [] — empty containers are JSON
  if (inner.includes(':')) return true; // an object key
  if (inner.includes('{') || inner.includes('[')) return true; // nested structure
  if (inner.includes('"') && inner.includes(',')) return true; // array of strings
  return false;
}

/**
 * Drop every balanced `open`…`close` span that is JSON.
 *
 * This exists because a regex cannot do it. `/\{[^{}]*\}/` only matches a
 * brace pair containing no further braces, so a real Wit.ai payload — which
 * nests `entities` → `values` → objects several levels deep — comes back with
 * its inner braces removed and its keys left behind. The user then sees
 * `{ "entities": "intents": "text": ... }`: JSON with the values torn out.
 *
 * Walking the string instead lets nesting be handled correctly. String
 * literals are tracked so a brace inside quoted text does not open a span, an
 * unbalanced bracket (a lone `{` in prose) is kept rather than eating the rest
 * of the sentence, and a balanced span is only dropped when it actually looks
 * like JSON.
 */
function stripBalancedSpans(input, open, close) {
  let out = '';
  let i = 0;

  while (i < input.length) {
    if (input[i] !== open) {
      out += input[i];
      i += 1;
      continue;
    }

    let depth = 0;
    let inString = false;
    let escaped = false;
    let j = i;

    for (; j < input.length; j += 1) {
      const ch = input[j];

      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }

      if (ch === '"') inString = true;
      else if (ch === open) depth += 1;
      else if (ch === close) {
        depth -= 1;
        if (depth === 0) break;
      }
    }

    if (depth !== 0) {
      out += input[i]; // Unbalanced — keep the character as literal text.
      i += 1;
      continue;
    }

    const span = input.slice(i, j + 1);
    if (looksLikeJsonSpan(span)) {
      i = j + 1; // Balanced and JSON-shaped — drop the whole span.
    } else {
      out += span; // Balanced but prose ("[draft]") — keep it verbatim.
      i = j + 1;
    }
  }

  return out;
}

/**
 * Remove JSON from anywhere inside a string, nested or not.
 *
 * Speech and parse errors embed raw response bodies
 * ("Wit.ai returned no text (..., body: {...}, ...)"), and those start with
 * ordinary words — so a "does it begin with a brace" check misses them and the
 * JSON reaches the screen. Strip the spans, then tidy the punctuation left.
 */
export function scrubJson(value) {
  let text = String(value ?? '').trim();
  if (!text) return '';
  // Fast path: nothing brace-like means nothing to strip.
  if (!text.includes('{') && !text.includes('[')) return text;

  // Objects first. Because the scan is balanced, any array nested inside an
  // object is removed along with it.
  text = stripBalancedSpans(text, '{', '}');
  text = stripBalancedSpans(text, '[', ']');

  return text
    .replace(/\b(?:body|detail|raw|response|payload)\s*:\s*/gi, '')
    .replace(/\(\s*[,;]?\s*\)/g, '')
    .replace(/,\s*,/g, ',')
    .replace(/\s+([.,;:)])/g, '$1')
    .replace(/[,\s]{2,}/g, ' ')
    .trim();
}

/** Coerce a field to a trimmed string, or drop it entirely. */
function asString(value) {
  const text = readableText(value);
  return text || undefined;
}

/**
 * Clean one parsed action so every downstream consumer — cards, saved rows,
 * the confirmation list — is guaranteed to receive plain strings.
 *
 * This is the single chokepoint. Normalising here means no screen has to
 * defend itself, and a malformed response can never surface as JSON.
 *
 * @param {unknown} action
 * @returns {object|null} null when the action carries nothing usable
 */
export function sanitizeAction(action) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return null;

  const clean = {};
  clean.type = asString(action.type) ?? 'task';
  clean.title = readableText(action.title ?? action.name, 'Untitled');

  const date = asString(action.date);
  if (date) clean.date = date;
  const time = asString(action.time);
  if (time) clean.time = time;
  const notes = asString(action.notes);
  if (notes) clean.notes = notes;

  if (Array.isArray(action.items)) {
    const items = action.items.map((item) => readableText(item)).filter(Boolean);
    if (items.length) clean.items = items;
  }

  return clean;
}

/** Clean a whole action list, dropping anything unusable. */
export function sanitizeActions(actions) {
  if (!Array.isArray(actions)) return [];
  return actions.map(sanitizeAction).filter(Boolean);
}