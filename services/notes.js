import { supabase } from '../lib/supabase';

export const createNote = (note) => supabase.from('notes').insert(note).select().single();

export const getNotes = () =>
  supabase.from('notes').select('*').order('created_at', { ascending: false });

export const updateNote = (id, updates) =>
  supabase.from('notes').update(updates).eq('id', id).select().single();

export const deleteNote = (id) => supabase.from('notes').delete().eq('id', id);