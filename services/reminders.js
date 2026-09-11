import { supabase } from '../lib/supabase';
import { cancelScheduled, scheduleReminder } from '../lib/notifications';

export const createReminder = (reminder) =>
  supabase.from('reminders').insert(reminder).select().single();

export const getReminders = () =>
  supabase.from('reminders').select('*').order('remind_at', { ascending: true });

export const updateReminder = async (id, updates) => {
  const { data: current } = await supabase
    .from('reminders')
    .select('*')
    .eq('id', id)
    .single();

  // A changed time invalidates the notification already on the device.
  if (updates.remind_at !== undefined) {
    await cancelScheduled(current?.notification_id);
  }

  const { data, error } = await supabase
    .from('reminders')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) return { data, error };

  if (data && updates.remind_at !== undefined) {
    const notificationId = await scheduleReminder(data.remind_at, data.title);
    if (notificationId) {
      return supabase
        .from('reminders')
        .update({ notification_id: notificationId })
        .eq('id', id)
        .select()
        .single();
    }
  }

  return { data, error };
};

export const deleteReminder = async (id) => {
  const { data: current } = await supabase
    .from('reminders')
    .select('notification_id')
    .eq('id', id)
    .single();

  await cancelScheduled(current?.notification_id);
  return supabase.from('reminders').delete().eq('id', id);
};