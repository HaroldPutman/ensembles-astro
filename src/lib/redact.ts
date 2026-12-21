/**
 * Helpers for obfuscating personal data (names and email addresses) before it
 * is written to logs.
 */

/** "Harold Putman" -> "Har_ Put_" */
export function redactName(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map(part => `${part.slice(0, 3)}_`)
    .join(' ');
}

/** "h.putman@ieee.org" -> "h.put_@ieee.org" */
export function redactEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at === -1) return '_';
  return `${email.slice(0, Math.max(0, at - 3))}_${email.slice(at)}`;
}

/** Redact any email address embedded in free text (e.g. error messages). */
export function scrubEmails(text: string): string {
  return text.replace(/[^\s@<>"',;]+@[^\s@<>"',;]+/g, match =>
    redactEmail(match)
  );
}

/**
 * Serialize an arbitrary value (e.g. an API error payload) for logging, with
 * any embedded email addresses redacted.
 */
export function scrubForLog(value: unknown): string {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return scrubEmails(text ?? String(value));
}
