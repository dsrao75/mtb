import { checkMessage } from '../src/contact/message';

/**
 * The site's only server code: POST /api/contact emails the contact form to the owner.
 * Nothing is stored, and message content is never logged. All other pages are static
 * files that Cloudflare serves without running this Worker (see wrangler.jsonc).
 */
export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  EMAIL: { send(message: { to: string; from: { email: string; name: string }; replyTo?: string; subject: string; text: string }): Promise<unknown> };
  CONTACT_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** The owner's verified inbox. A secret set in Cloudflare, so it is not in the public code. */
  CONTACT_TO?: string;
}

const FROM = { email: 'contact-form@materialtoolbox.com', name: 'MaterialToolbox contact form' };
/** Longest valid message in UTF-8, plus the other fields. */
const MAX_BYTES = 20_000;

const reply = (status: number, body: object, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });

export async function handleContact(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return reply(405, { error: 'method' }, { allow: 'POST' });
  // Only the site's own page may post here.
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403, { error: 'origin' });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415, { error: 'type' });
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return reply(413, { error: 'size' });

  const { success } = await env.CONTACT_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
  if (!success) return reply(429, { error: 'rate' });

  const body = await request.text();
  if (new TextEncoder().encode(body).length > MAX_BYTES) return reply(413, { error: 'size' });
  let input: unknown;
  try { input = JSON.parse(body); } catch { return reply(400, { error: 'json' }); }

  // Hidden field that people never see. Answer as if sent, so bots learn nothing.
  if ((input as { website?: unknown } | null)?.website) return reply(200, { ok: true });

  const checked = checkMessage(input);
  if (!checked.ok) return reply(422, { error: 'fields', fields: checked.errors });
  if (!env.CONTACT_TO) { console.error('contact: CONTACT_TO is not set'); return reply(503, { error: 'unavailable' }); }

  const m = checked.value;
  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: FROM,
      ...(m.email ? { replyTo: m.email } : {}),
      subject: `MaterialToolbox: ${m.topic}`,
      text: `Topic: ${m.topic}\nName: ${m.name || '(not given)'}\nEmail: ${m.email || '(not given, no reply possible)'}\n\n${m.message}\n`,
    });
  } catch (e) {
    console.error('contact: send failed', (e as { code?: string }).code ?? 'unknown');
    return reply(502, { error: 'send' });
  }
  return reply(200, { ok: true });
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return new URL(request.url).pathname === '/api/contact' ? handleContact(request, env) : env.ASSETS.fetch(request);
  },
};
