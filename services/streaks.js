import { supabase } from '../lib/supabase';
import { addDays, startOfDay } from '../lib/date';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Local YYYY-MM-DD key for a date (avoids UTC drift). */
function dayKey(date) {
  const d = new Date(date);
  const pad = (value) => String(value).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Fetch the raw activity rows that can mark a day as "done".
 *
 * A day counts when the user completed >= 1 task, checked >= 1 item, or made
 * >= 1 voice note. `shopping_items` has no `checked_at` column, so a checked
 * item is attributed to the day it was created — good enough for momentum and
 * never wrong in the user's favour.
 */
export async function getActivitySince(sinceIso) {
  const [tasks, items, voice] = await Promise.all([
    supabase
      .from('tasks')
      .select('completed_at')
      .not('completed_at', 'is', null)
      .gte('completed_at', sinceIso),
    supabase
      .from('shopping_items')
      .select('created_at')
      .eq('checked', true)
      .gte('created_at', sinceIso),
    supabase.from('voice_inputs').select('created_at').gte('created_at', sinceIso),
  ]);

  const error = tasks.error ?? items.error ?? voice.error;
  if (error) return { data: null, error };

  return {
    data: {
      taskCompletions: (tasks.data ?? []).map((row) => row.completed_at),
      checkedItems: (items.data ?? []).map((row) => row.created_at),
      voiceNotes: (voice.data ?? []).map((row) => row.created_at),
    },
    error: null,
  };
}

/**
 * Derive the weekly view + current streak from activity rows.
 *
 * @param activity  result of `getActivitySince`
 * @param days      number of days in the window (default 7)
 * @param today     reference date (default now)
 */
export function buildStreak(activity, { days = 7, today = new Date() } = {}) {
  const timestamps = [
    ...(activity?.taskCompletions ?? []),
    ...(activity?.checkedItems ?? []),
    ...(activity?.voiceNotes ?? []),
  ];

  const activeDays = new Set();
  for (const iso of timestamps) {
    if (iso) activeDays.add(dayKey(iso));
  }

  // Oldest -> newest, so the last entry is today.
  const window = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = startOfDay(addDays(today, -offset));
    window.push({
      key: dayKey(date),
      date,
      done: activeDays.has(dayKey(date)),
      isToday: offset === 0,
    });
  }

  // Current streak: walk backwards from today. If today is still empty the
  // streak is not broken yet — it just starts yesterday.
  let streak = 0;
  for (let i = window.length - 1; i >= 0; i -= 1) {
    if (window[i].done) {
      streak += 1;
    } else if (i === window.length - 1) {
      continue;
    } else {
      break;
    }
  }

  const tasksThisWeek = (activity?.taskCompletions ?? []).length;
  const itemsThisWeek = (activity?.checkedItems ?? []).length;
  const notesThisWeek = (activity?.voiceNotes ?? []).length;

  return {
    window,
    streak,
    tasksThisWeek,
    itemsThisWeek,
    notesThisWeek,
    totalThisWeek: tasksThisWeek + itemsThisWeek + notesThisWeek,
  };
}

/** ISO timestamp for `days` ago at local midnight. */
export function activityWindowStart(days = 7, today = new Date()) {
  return startOfDay(addDays(today, -(days - 1))).toISOString();
}

export { DAY_MS, dayKey };