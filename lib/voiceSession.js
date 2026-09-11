// Carries the in-flight voice capture between the Voice, Processing and
// Confirmation screens. The parsed action list is too large for route params,
// so it is handed over in memory instead.

let current = null;

export function setVoiceSession(session) {
  current = session ?? null;
  return current;
}

export function getVoiceSession() {
  return current;
}

export function patchVoiceSession(patch) {
  current = { ...(current ?? {}), ...(patch ?? {}) };
  return current;
}

export function clearVoiceSession() {
  current = null;
}