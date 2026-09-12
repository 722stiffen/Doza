import { supabase } from '../lib/supabase';

// NOTE ON COLUMN NAMES — the deployed database is the source of truth, and
// `supabase/schema.sql` does NOT match it:
//
//   shopping_lists.name    EXISTS   (schema.sql says `title` — it does not exist)
//   profiles.display_name  EXISTS   (schema.sql says `full_name` — it does not exist)
//   reminders.notification_id  MISSING
//
// Always use `name` for a shopping list. Verified against the live project by
// probing PostgREST: selecting a missing column returns error 42703 before RLS
// is even evaluated, so that is a reliable way to check.

export const createList = (list) =>
  supabase.from('shopping_lists').insert(list).select().single();

export const getLists = () =>
  supabase.from('shopping_lists').select('*').order('created_at', { ascending: false });

export const getList = (id) =>
  supabase.from('shopping_lists').select('*').eq('id', id).single();

export const updateList = (id, updates) =>
  supabase.from('shopping_lists').update(updates).eq('id', id).select().single();

export const deleteList = (id) => supabase.from('shopping_lists').delete().eq('id', id);

export const getItems = (listId) =>
  supabase
    .from('shopping_items')
    .select('*')
    .eq('list_id', listId)
    .order('created_at', { ascending: true });

export const getAllItems = () =>
  supabase.from('shopping_items').select('*').order('created_at', { ascending: true });

export const createItem = (item) =>
  supabase.from('shopping_items').insert(item).select().single();

export const updateItem = (id, updates) =>
  supabase.from('shopping_items').update(updates).eq('id', id).select().single();

export const deleteItem = (id) => supabase.from('shopping_items').delete().eq('id', id);