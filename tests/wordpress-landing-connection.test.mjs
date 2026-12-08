import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

test('dedicated WordPress credential only authenticates landing intake and a no-write check', async () => {
  const key = 'tte_wp_' + 'a'.repeat(64);
  process.env.WEBSITE_LEADS_WEBHOOK_SECRET = 'legacy-main-fixture';
  process.env.LEADS_WEBHOOK_SECRET = 'tickets-fixture';
  process.env.MAIN_WHATSAPP_DESTINATIONS = '{"shared":"919999999991"}';
  process.env.TICKETS_WHATSAPP_DESTINATIONS = '{"shared":"919999999992"}';
  const { default: handler } = await import('../api/leads.ts');

  let fingerprint = createHash('sha256').update(key).digest('hex');
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push(String(url));
    assert.ok(!String(url).includes(key));
    if (String(url).includes('crm_wordpress_landing_connection')) {
      return Response.json([{ fingerprint }]);
    }
    if (String(url).includes('rpc/crm_route_')) {
      assert.equal(init.method, 'POST');
      return Response.json({ ok: true, created: true });
    }
    assert.fail('Unexpected network request');
  };

  const scope = { website: 'rannutsav.in', source: 'tte_whatsapp_click', pageId: 15047 };
  const enquiry = { ...scope, name: 'Fixture', phone: '+447700900123', requestId: 'fixture-request' };
  async function send(body, headers = { authorization: 'Bearer ' + key }, query = {}) {
    let result;
    await handler({ method: 'POST', body, headers, query }, {
      status(status) { this.code = status; return this; },
      json(json) { result = { status: this.code, json }; },
    });
    return result;
  }

  try {
    assert.deepEqual(await send({ ...scope, action: 'check_connection' }), { status: 200, json: { ok: true, connected: true } });
    assert.equal(calls.length, 1);
    assert.equal((await send(enquiry)).status, 200);
    assert.match(calls.at(-1), /rpc\/crm_route_main_whatsapp$/);
    const validCallCount = calls.length;
    assert.equal((await send({ ...enquiry, pageId: 15048 })).status, 401);
    assert.equal((await send({ ...enquiry, source: 'website_form' })).status, 401);
    assert.equal((await send({ ...enquiry, website: 'rannutsavtickets.in' })).status, 401);
    assert.equal((await send(enquiry, {}, { key })).status, 401);
    assert.equal(calls.length, validCallCount);
    assert.equal((await send({ ...enquiry, form_fields: { website: 'rannutsavtickets.in' } })).status, 401);
    assert.ok(!calls.at(-1).includes('rpc/'));
    fingerprint = null;
    assert.equal((await send(enquiry)).status, 401);
    assert.ok(!calls.at(-1).includes('rpc/'));
    assert.equal((await send(enquiry, { authorization: 'Bearer legacy-main-fixture' })).status, 200);
    assert.match(calls.at(-1), /rpc\/crm_route_main_whatsapp$/);
    assert.equal((await send({ ...enquiry, website: 'rannutsavtickets.in', source: 'whatsapp_click', phone: '9999999991' },
      { authorization: 'Bearer tickets-fixture' })).status, 200);
    assert.match(calls.at(-1), /rpc\/crm_route_tickets_whatsapp$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
