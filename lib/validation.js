// Input validation shared by the auth screens.
//
// Every validator returns the SAME shape — { ok, value, message } — with all
// three keys always present. A discriminated union ({ ok: true, value } vs
// { ok: false, message }) reads nicely but forces callers to narrow before
// touching `.value` or `.message`, which TypeScript cannot do through an
// array lookup. A uniform shape keeps call sites simple and still reads fine.
//
// Scope note: this cannot prove an address exists — only a confirmation email
// can. What it CAN do is reject shapes people type by accident (missing dot,
// missing @) and throwaway domains, so a typo is caught before it becomes an
// account nobody can recover.

const pass = (value) => ({ ok: true, value, message: '' });
const fail = (message) => ({ ok: false, value: '', message });

/**
 * Common disposable / throwaway mailbox providers.
 *
 * Not exhaustive — no list is — but it covers the ones that show up in junk
 * signups. A Set keeps lookups O(1).
 */
const DISPOSABLE_DOMAINS = new Set([
  '10minutemail.com',
  '20minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'tempmail.net',
  'guerrillamail.com',
  'guerrillamail.net',
  'sharklasers.com',
  'grr.la',
  'guerrillamailblock.com',
  'mailinator.com',
  'mailinator.net',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'nada.email',
  'dispostable.com',
  'fakeinbox.com',
  'mintemail.com',
  'mytemp.email',
  'spamgourmet.com',
  'maildrop.cc',
  'emailondeck.com',
  'moakt.com',
  'tempr.email',
  'discard.email',
]);

/** Domains that only exist for examples — never a real signup. */
const RESERVED_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'test.test',
  'localhost',
  'invalid',
  'fake.com',
  'asdf.com',
]);

/**
 * A deliberately strict address check.
 *
 * Requires: a local part, exactly one `@`, a domain with at least one dot, and
 * a TLD of two or more letters. Stricter than the RFC on purpose — the RFC
 * permits shapes nobody types, and a signup form should catch typos.
 */
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export function validateEmail(raw) {
  const email = String(raw ?? '').trim().toLowerCase();

  if (!email) return fail('Enter your email address.');
  if (/\s/.test(email)) return fail('An email address cannot contain spaces.');
  if (email.includes('..')) return fail('That email address has a double dot.');
  if (!email.includes('@')) return fail('An email address needs an “@”.');

  const [local, domain, ...rest] = email.split('@');
  if (rest.length) return fail('An email address can only have one “@”.');
  if (!local) return fail('That email is missing the part before “@”.');
  if (!domain) return fail('That email is missing the part after “@”.');
  if (!domain.includes('.')) return fail('That domain is incomplete — did you mean “.com”?');

  if (!EMAIL_RE.test(email)) {
    return fail('That does not look like a valid email address.');
  }

  // Check the domain lists last, so their message is the one the user sees.
  // (Checking a heuristic like "too short" first would mask these.)
  if (RESERVED_DOMAINS.has(domain)) {
    return fail('Please use a real email address, not a test one.');
  }
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return fail('Disposable email addresses are not accepted.');
  }

  return pass(email);
}

/** Minimum length we accept. Supabase's own default floor is 6. */
export const MIN_PASSWORD_LENGTH = 8;

export function validatePassword(raw) {
  const password = String(raw ?? '');

  if (!password) return fail('Choose a password.');

  if (password.length < MIN_PASSWORD_LENGTH) {
    return fail(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  if (password.length > 72) {
    // bcrypt, which Supabase uses, silently truncates past 72 bytes.
    return fail('Passwords cannot be longer than 72 characters.');
  }

  if (/\s/.test(password)) {
    return fail('Passwords cannot contain spaces.');
  }

  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return fail('Mix letters and numbers for a stronger password.');
  }

  return pass(password);
}

export function validatePasswordConfirm(password, confirm) {
  const value = String(confirm ?? '');
  if (!value) return fail('Re-enter your password to confirm it.');
  if (String(password ?? '') !== value) return fail('Those passwords do not match.');
  return pass(value);
}

export function validateName(raw) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');

  if (!name) return fail('Enter your name.');
  if (name.length < 2) return fail('That name is too short.');
  if (name.length > 60) return fail('That name is too long.');
  if (/\d/.test(name)) return fail('Names cannot contain numbers.');

  // Letters in any script, plus the punctuation real names use.
  if (!/^\p{L}[\p{L}\s'’.-]*$/u.test(name)) {
    return fail('Use letters, spaces, hyphens or apostrophes.');
  }

  return pass(name);
}