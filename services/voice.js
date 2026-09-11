import { supabase } from '../lib/supabase';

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
async function describeFunctionError(error) {
  const response = error?.context ?? error?.response ?? null;

  if (response && typeof response.json === 'function') {
    try {
      const body = await response.clone().json();
      const detail =
        body?.error ?? body?.message ?? body?.detail ?? (body ? JSON.stringify(body) : null);
      if (detail) {
        const status = response.status ? ` (${response.status})` : '';
        return new Error(`${detail}${status}`);
      }
    } catch {
      // Body was not JSON — fall through to the raw text.
    }
    try {
      const text = await response.clone().text();
      if (text) {
        const status = response.status ? ` (${response.status})` : '';
        return new Error(`${text.slice(0, 300)}${status}`);
      }
    } catch {
      // Body already consumed or unreadable.
    }
  }

  return error instanceof Error ? error : new Error(String(error));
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