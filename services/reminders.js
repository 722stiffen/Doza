import { supabase } from '../lib/supabase';

export const createReminder = (reminder) =>
  supabase.from('reminders').insert(reminder).select().single();

export const getReminders = () =>
  supabase.from('reminders').select('*').order('remind_at', { ascending: true });

export const updateReminder = (id, updates) =>
  supabase.from('reminders').update(updates).eq('id', id).select().single();

export const deleteReminder = (id) => supabase.from('reminders').delete().eq('id', id);