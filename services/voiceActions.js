import { createTask } from './tasks';
import { createEvent } from './events';
import { createNote } from './notes';
import { createItem, createList, getLists } from './lists';
import { createReminder, updateReminder } from './reminders';
import { scheduleReminder } from '../lib/notifications';
import { readableText } from '../lib/text';

/**
 * The title to persist for an action. The parser can hand back a nested object
 * or a serialized action; storing either would put JSON in the user's task
 * list forever, so unwrap it once here at the write boundary.
 */
function titleFor(action, fallback = 'Untitled') {
  return readableText(action?.title ?? action?.name, fallback);
}

/** Local YYYY-MM-DD for a date, avoiding UTC drift. */
function localDayKey(date = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Build a Date from the parser's `date` + `time`.
 *
 * A clock time with no day is still a real moment, so it falls back to today
 * rather than failing — that is what made "I will eat later 9pm" report
 * "An event needs a date or time." Only a completely empty action is null.
 */
export function combine(date, time) {
  if (!date && !time) return null;
  const day = date ?? localDayKey();
  const parsed = new Date(`${day}T${time ?? '09:00'}:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function saveAction(action, userId, context = {}) {
  switch (action.type) {
    case 'task': {
      const due = combine(action.date, action.time);
      const { error } = await createTask({
        user_id: userId,
        title: titleFor(action),
        due_at: due ? due.toISOString() : null,
      });
      return error ?? null;
    }
    case 'event': {
      const starts = combine(action.date, action.time);
      if (!starts) return new Error('An event needs a date or a time.');
      const { error } = await createEvent({
        user_id: userId,
        title: titleFor(action),
        starts_at: starts.toISOString(),
        notes: action.notes ?? null,
      });
      if (error) return error;
      // Date-only appointments ("dentist Friday") still get a nudge.
      await scheduleReminder(starts, titleFor(action));
      return null;
    }
    case 'reminder': {
      const at = combine(action.date, action.time);
      if (!at) return new Error('A reminder needs a date or time.');
      const { data, error } = await createReminder({
        user_id: userId,
        title: titleFor(action),
        remind_at: at.toISOString(),
      });
      if (error) return error;
      // Keep the notification id so the row can be cancelled or rescheduled.
      const notificationId = await scheduleReminder(at, titleFor(action));
      if (notificationId) {
        await updateReminder(data.id, { notification_id: notificationId });
      }
      return null;
    }
    case 'note': {
      const body = action.notes ? `${titleFor(action)}\n\n${action.notes}` : titleFor(action);
      const { error } = await createNote({ user_id: userId, body });
      return error ?? null;
    }
    case 'shopping_list': {
      const { data, error } = await createList({
        user_id: userId,
        // `name`, not `title` — see the note at the top of services/lists.js.
        name: titleFor(action, 'Shopping'),
      });
      if (error) return error;
      const items = Array.isArray(action.items) ? action.items : [];
      for (const raw of items) {
        // A list item can arrive as an object ("{name, quantity}") or as a
        // serialized one; both would otherwise be stored as raw JSON.
        const name = titleFor({ title: raw }, '');
        if (!name) continue;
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
        let list = (lists ?? []).find((entry) => entry.name === 'Shopping');
        if (!list) {
          const { data, error } = await createList({ user_id: userId, name: 'Shopping' });
          if (error) return error;
          list = data;
        }
        context.shoppingListId = list.id;
      }
      const { error } = await createItem({
        user_id: userId,
        list_id: context.shoppingListId,
        name: titleFor(action),
      });
      return error ?? null;
    }
    default:
      return null;
  }
}