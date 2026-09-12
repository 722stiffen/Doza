// Carries the in-flight voice capture between the Voice, Processing and
// Confirmation screens. The parsed action list is too large for route params,
// so it is handed over in memory instead.
//
// Every write is sanitised here. This is the single point through which all
// voice actions travel, so cleaning on write means no screen — present or
// future — has to defend itself, and a malformed action can never reach the
// review cards even if a caller forgets to normalise first.

import { sanitizeActions } from './text';

let current = null;

/** Build the stored session with a normalised action list. */
function normalise(session) {
  if (!session) return null;
  return {
    ...session,
    actions: sanitizeActions(session.actions),
  };
}

export function setVoiceSession(session) {
  current = normalise(session);
  return current;
}

export function getVoiceSession() {
  return current;
}

export function patchVoiceSession(patch) {
  const merged = { ...(current ?? {}), ...(patch ?? {}) };
  current = normalise(merged);
  return current;
}

export function clearVoiceSession() {
  current = null;
}