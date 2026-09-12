import { supabase } from '../lib/supabase';
import { scrubJson } from '../lib/text';

/**
 * Persist the raw transcript BEFORE parsing.
 * Audit log + future training data.
 */
export const insertVoiceInput = (transcript, userId) =>
  supabase
    .from('voice_inputs')
    .insert({ user_id: userId, transcript, parsed: null })
    .select()
    .single();

export const updateVoiceInputParsed = (id, parsed) =>
  supabase.from('voice_inputs').update({ parsed }).eq('id', id).select().single();

export const getVoiceInputs = () =>
  supabase.from('voice_inputs').select('*').order('created_at', { ascending: false });

export const deleteVoiceInput = (id) => supabase.from('voice_inputs').delete().eq('id', id);

/**
 * `supabase.functions.invoke` reports every non-2xx reply as the same
 * generic message ("Edge Function returned a non-2xx status code") and
 * throws away the body. Read the real reason out of the Response that
 * ships on `error.context` so the caller can show something useful.
 */
/** True when a string is serialized JSON rather than something a person wrote. */
function looksLikeJson(value) {
  const text = String(value ?? '').trim();
  return text.startsWith('{') || text.startsWith('[');
}

/**
 * Pull one short, human-readable sentence out of whatever the function
 * returned. Serialized JSON is never handed to the UI — showing the user a
 * raw `{"error":...}` blob is worse than showing nothing.
 */
function readableMessage(body) {
  if (typeof body === 'string') {
    const text = scrubJson(body);
    return text && !looksLikeJson(text) ? text.slice(0, 200) : null;
  }
  if (!body || typeof body !== 'object') return null;

  for (const key of ['error', 'message', 'detail', 'reason']) {
    const value = body[key];
    if (typeof value !== 'string' || !value.trim()) continue;
    const text = scrubJson(value);
    if (text && !looksLikeJson(text)) return text.slice(0, 200);
  }
  return null;
}

async function describeFunctionError(error) {
  const response = error?.context ?? error?.response ?? null;
  const status = response?.status ? ` (${response.status})` : '';

  if (response && typeof response.json === 'function') {
    try {
      const message = readableMessage(await response.clone().json());
      if (message) return new Error(`${message}${status}`);
    } catch {
      // Body was not JSON — fall through to the raw text.
    }
    try {
      const message = readableMessage(await response.clone().text());
      if (message) return new Error(`${message}${status}`);
    } catch {
      // Body already consumed or unreadable.
    }
  }

  const raw = error instanceof Error ? error.message : String(error ?? '');
  // The message can be a bare JSON body, or ordinary prose with a JSON blob
  // embedded in it. Both must be stripped before reaching the user.
  const message = scrubJson(raw);
  if (!message || looksLikeJson(message)) {
    return new Error('Voice parsing failed. Please try again.');
  }
  return new Error(message.slice(0, 200));
}

/**
 * Call the `parse-voice` Edge Function.
 * The OpenAI key lives in Supabase secrets — never in the app.
 */
export async function parseVoice(transcript, { timezone, locale } = {}) {
  const { data, error } = await supabase.functions.invoke('parse-voice', {
    body: { transcript, timezone, locale },
  });

  if (error) return { data: null, error: await describeFunctionError(error) };
  if (data?.error) return { data: null, error: new Error(data.error) };

  return { data, error: null };
}