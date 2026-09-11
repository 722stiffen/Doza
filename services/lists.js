import { supabase } from '../lib/supabase';

export const createList = (list) =>
  supabase.from('shopping_lists').insert(list).select().single();

export const getLists = () =>
  supabase.from('shopping_lists').select('*').order('created_at', { ascending: false });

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