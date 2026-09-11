import { supabase } from '../lib/supabase';

export const createEvent = (event) => supabase.from('events').insert(event).select().single();

export const getEvents = () =>
  supabase.from('events').select('*').order('starts_at', { ascending: true });

export const updateEvent = (id, updates) =>
  supabase.from('events').update(updates).eq('id', id).select().single();

export const deleteEvent = (id) => supabase.from('events').delete().eq('id', id);