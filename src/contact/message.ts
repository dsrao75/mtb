/** Contact form rules, shared by the page and the Worker so both apply the same limits. */
export const TOPICS = ['A result looks wrong', 'Suggest a calculator', 'Accessibility problem', 'Something else'] as const;
export const LIMITS = { name: 80, email: 254, messageMin: 10, message: 4000 } as const;

export interface ContactMessage { topic: string; name: string; email: string; message: string }
export type ContactErrors = Partial<Record<keyof ContactMessage, string>>;

const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]{2,}$/;
const field = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Treats the input as untrusted data: unknown keys are dropped and every value is checked. */
export function checkMessage(input: unknown): { ok: true; value: ContactMessage } | { ok: false; errors: ContactErrors } {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const value: ContactMessage = {
    topic: field(raw.topic),
    name: field(raw.name).replace(/\s+/g, ' '),
    email: field(raw.email),
    message: field(raw.message).replace(/\r\n?/g, '\n'),
  };
  const errors: ContactErrors = {};
  if (!(TOPICS as readonly string[]).includes(value.topic)) errors.topic = 'Choose a topic.';
  if (value.name.length > LIMITS.name) errors.name = `Keep your name under ${LIMITS.name} characters.`;
  if (value.email && (value.email.length > LIMITS.email || !EMAIL.test(value.email))) errors.email = 'Enter an email address such as name@example.com, or leave it blank.';
  if (value.message.length < LIMITS.messageMin) errors.message = `Write a message of at least ${LIMITS.messageMin} characters.`;
  else if (value.message.length > LIMITS.message) errors.message = `Keep your message under ${LIMITS.message.toLocaleString('en-US')} characters.`;
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
