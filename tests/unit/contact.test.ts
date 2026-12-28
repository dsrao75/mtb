import { describe, it, expect, vi } from 'vitest';
import { checkMessage } from '@/contact/message';
import worker, { type Env } from '../../worker/index';

const good = { topic: 'Something else', name: 'Sam', email: 'sam@example.com', message: 'The paint result looks too low.' };
const URL_ = 'https://materialtoolbox.com/api/contact';

function setup(over: Partial<Env> = {}) {
  const send = vi.fn(async () => ({ messageId: '1' }));
  const env: Env = {
    ASSETS: { fetch: async () => new Response('page') }, EMAIL: { send },
    CONTACT_LIMIT: { limit: async () => ({ success: true }) }, CONTACT_TO: 'owner@example.com', ...over,
  };
  const post = (body: unknown, headers: Record<string, string> = {}) => worker.fetch(new Request(URL_, {
    method: 'POST', headers: { origin: 'https://materialtoolbox.com', 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env);
  return { env, send, post };
}

describe('contact message rules', () => {
  it('accepts a message without a name or email', () => expect(checkMessage({ ...good, name: '', email: '' }).ok).toBe(true));
  it.each([
    ['topic', { topic: 'Buy now' }], ['message', { message: 'short' }], ['message', { message: 'x'.repeat(4001) }], ['name', { name: 'x'.repeat(81) }],
    ['email', { email: 'not-an-email' }], ['email', { email: 'a@b.com, c@d.com' }], ['email', { email: 'a@b.com\nBcc: c@d.com' }],
  ])('rejects a bad %s', (field, change) => {
    const r = checkMessage({ ...good, ...change });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual([field]);
  });
  it.each([null, 'text', 5, [], { topic: {}, message: ['x'] }])('treats %j as invalid input', (v) => expect(checkMessage(v).ok).toBe(false));
});

describe('POST /api/contact', () => {
  it('emails the owner and sets the reply address', async () => {
    const { post, send } = setup();
    expect((await post(good)).status).toBe(200);
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'owner@example.com', replyTo: 'sam@example.com', subject: 'MaterialToolbox: Something else', text: expect.stringContaining(good.message) }));
  });
  it('sends without a reply address when none is given', async () => {
    const { post, send } = setup();
    await post({ ...good, email: '' });
    expect(send).toHaveBeenCalledWith(expect.not.objectContaining({ replyTo: expect.anything() }));
  });
  it('never lets the visitor choose the recipient', async () => {
    const { post, send } = setup();
    await post({ ...good, to: 'victim@example.com', CONTACT_TO: 'victim@example.com' });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'owner@example.com' }));
  });
  it.each([
    ['another site', good, { origin: 'https://evil.example' }, 403], ['a plain form post', 'a=b', { 'content-type': 'application/x-www-form-urlencoded' }, 415],
    ['broken JSON', '{', {}, 400], ['an oversized body', { ...good, message: 'x'.repeat(30_000) }, {}, 413], ['a missing message', { ...good, message: '' }, {}, 422],
  ])('refuses %s', async (_n, body, headers, status) => {
    const { post, send } = setup();
    expect((await post(body, headers as Record<string, string>)).status).toBe(status);
    expect(send).not.toHaveBeenCalled();
  });
  it('quietly drops messages that fill the hidden field', async () => {
    const { post, send } = setup();
    expect((await post({ ...good, website: 'spam' })).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });
  it('limits repeated messages', async () => {
    const { post, send } = setup({ CONTACT_LIMIT: { limit: async () => ({ success: false }) } });
    expect((await post(good)).status).toBe(429);
    expect(send).not.toHaveBeenCalled();
  });
  it('reports a failure, without logging the message', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await setup({ CONTACT_TO: undefined }).post(good)).status).toBe(503);
    const failing = setup({ EMAIL: { send: async () => { throw Object.assign(new Error(good.message), { code: 'E_X' }); } } });
    expect((await failing.post(good)).status).toBe(502);
    expect(JSON.stringify(log.mock.calls)).not.toContain(good.message);
    log.mockRestore();
  });
  it('allows only POST, and serves everything else as pages', async () => {
    const { env } = setup();
    expect((await worker.fetch(new Request(URL_), env)).status).toBe(405);
    expect(await (await worker.fetch(new Request('https://materialtoolbox.com/about/'), env)).text()).toBe('page');
  });
});
