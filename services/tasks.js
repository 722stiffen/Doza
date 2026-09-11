import { supabase } from '../lib/supabase';

export const createTask = (task) => supabase.from('tasks').insert(task).select().single();

export const getTasks = () =>
  supabase.from('tasks').select('*').order('due_at', { ascending: true, nullsFirst: false });

export const getTasksForRange = (startIso, endIso) =>
  supabase
    .from('tasks')
    .select('*')
    .gte('due_at', startIso)
    .lt('due_at', endIso)
    .order('due_at', { ascending: true });

export const updateTask = (id, updates) =>
  supabase.from('tasks').update(updates).eq('id', id).select().single();

export const deleteTask = (id) => supabase.from('tasks').delete().eq('id', id);

export const completeTask = (id) => updateTask(id, { status: 'completed', completed_at: new Date().toISOString() });