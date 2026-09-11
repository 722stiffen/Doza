import { createTask } from './tasks';
import { createEvent } from './events';
import { createNote } from './notes';
import { createItem, createList, getLists } from './lists';
import { createReminder, updateReminder } from './reminders';
import { scheduleReminder } from '../lib/notifications';

export function combine(date, time) {
  if (!date) return null;
  const parsed = new Date(`${date}T${time ?? '09:00'}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function saveAction(action, userId, context = {}) {
  switch (action.type) {
    case 'task': {
      const due = combine(action.date, action.time);
      const { error } = await createTask({
        user_id: userId,
        title: action.title,
        due_at: due ? due.toISOString() : null,
      });
      return error ?? null;
    }
    case 'event': {
      const starts = combine(action.date, action.time);
      if (!starts) return new Error('An event needs a date or time.');
      const { error } = await createEvent({
        user_id: userId,
        title: action.title,
        starts_at: starts.toISOString(),
        notes: action.notes ?? null,
      });
      if (error) return error;
      // Date-only appointments ("dentist Friday") still get a nudge.
      await scheduleReminder(starts, action.title);
      return null;
    }
    case 'reminder': {
      const at = combine(action.date, action.time);
      if (!at) return new Error('A reminder needs a date or time.');
      const { data, error } = await createReminder({
        user_id: userId,
        title: action.title,
        remind_at: at.toISOString(),
      });
      if (error) return error;
      // Keep the notification id so the row can be cancelled or rescheduled.
      const notificationId = await scheduleReminder(at, action.title);
      if (notificationId) {
        await updateReminder(data.id, { notification_id: notificationId });
      }
      return null;
    }
    case 'note': {
      const body = action.notes ? `${action.title}\n\n${action.notes}` : action.title;
      const { error } = await createNote({ user_id: userId, body });
      return error ?? null;
    }
    case 'shopping_list': {
      const { data, error } = await createList({
        user_id: userId,
        title: action.title || 'Shopping',
      });
      if (error) return error;
      const items = Array.isArray(action.items) ? action.items : [];
      for (const name of items) {
        const { error: itemError } = await createItem({
          user_id: userId,
          list_id: data.id,
          name,
        });
        if (itemError) return itemError;
      }
      return null;
    }
    case 'shopping_item': {
      if (!context.shoppingListId) {
        const { data: lists } = await getLists();
        let list = (lists ?? []).find((entry) => entry.title === 'Shopping');
        if (!list) {
          const { data, error } = await createList({ user_id: userId, title: 'Shopping' });
          if (error) return error;
          list = data;
        }
        context.shoppingListId = list.id;
      }
      const { error } = await createItem({
        user_id: userId,
        list_id: context.shoppingListId,
        name: action.title,
      });
      return error ?? null;
    }
    default:
      return null;
  }
}