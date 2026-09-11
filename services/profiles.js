import { supabase } from '../lib/supabase';

export const upsertProfile = (profile) =>
  supabase.from('profiles').upsert(profile, { onConflict: 'id' }).select().single();

export const getProfile = (userId) =>
  supabase.from('profiles').select('*').eq('id', userId).single();

export const updateProfile = (userId, updates) =>
  supabase.from('profiles').update(updates).eq('id', userId).select().single();