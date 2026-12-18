/**
 * Class Planner — push reminder server (Cloudflare Worker, free plan is enough).
 * The page syncs its upcoming reminders here; a cron trigger (every minute) sends an EMPTY
 * Web Push to your phone when one is due, and the service worker then pulls the text from /due.
 *
 * Bindings / variables (Settings → Variables and Secrets):
 *   KV                 KV namespace binding
 *   VAPID_PUBLIC       public key  (from the app: "ساخت کلید VAPID")
 *   VAPID_PRIVATE_JWK  private key JWK JSON string (from the same button)  [secret]
 *   VAPID_SUBJECT      e.g. mailto:you@example.com
 *   ALLOWED_ORIGIN     (optional) e.g. https://your-site.pages.dev  — default *
 * Trigger: Cron  * * * * *
 */
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = (s) => b64u(enc.encode(s));
async function sha256hex(s) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}
const json = (env, obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(env) } });

export async function vapidHeader(env, endpoint, nowMs = Date.now()) {
  const aud = new URL(endpoint).origin;
  const head = b64uStr(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64uStr(JSON.stringify({ aud, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || 'mailto:admin@example.com' }));
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE_JWK), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + claims));
  return `vapid t=${head}.${claims}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}

async function getIds(env) { return JSON.parse((await env.KV.get('ids')) || '[]'); }

async function handleSync(req, env) {
  let body;
  try { body = await req.json(); } catch { return json(env, { error: 'bad json' }, 400); }
  const sub = body && body.sub;
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || sub.endpoint.length > 600) return json(env, { error: 'bad subscription' }, 400);
  const id = await sha256hex(sub.endpoint);
  const old = JSON.parse((await env.KV.get('sub:' + id)) || 'null');
  const sent = new Set(old ? old.items.filter((i) => i.sent).map((i) => i.k + '|' + i.at) : []);
  const items = (Array.isArray(body.items) ? body.items : []).slice(0, 300).map((i) => ({
    k: String(i.k || '').slice(0, 80),
    at: Number(i.at),
    title: String(i.title || '').slice(0, 120),
    body: String(i.body || '').slice(0, 160),
  })).filter((i) => i.k && Number.isFinite(i.at)).map((i) => ({ ...i, sent: sent.has(i.k + '|' + i.at) }));
  const rec = { sub: { endpoint: sub.endpoint }, items, pending: old ? old.pending : [] };
  await env.KV.put('sub:' + id, JSON.stringify(rec));
  const ids = await getIds(env);
  if (!ids.includes(id)) { ids.push(id); await env.KV.put('ids', JSON.stringify(ids.slice(-20))); }
  return json(env, { ok: true, id, count: items.length });
}

async function handleDue(url, env) {
  const id = url.searchParams.get('id') || '';
  if (!/^[0-9a-f]{64}$/.test(id)) return json(env, { items: [] });
  const rec = JSON.parse((await env.KV.get('sub:' + id)) || 'null');
  if (!rec || !rec.pending.length) return json(env, { items: [] });
  const items = rec.pending.slice(0, 5);
  rec.pending = rec.pending.slice(5);
  await env.KV.put('sub:' + id, JSON.stringify(rec));
  return json(env, { items });
}

export async function tick(env, nowMs = Date.now(), fetchFn = fetch) {
  const ids = await getIds(env);
  const gone = [];
  for (const id of ids) {
    const rec = JSON.parse((await env.KV.get('sub:' + id)) || 'null');
    if (!rec) { gone.push(id); continue; }
    const due = rec.items.filter((i) => !i.sent && i.at <= nowMs && i.at > nowMs - 10 * 60000);
    for (const i of rec.items) if (!i.sent && i.at <= nowMs) i.sent = true;   // also marks missed ones
    if (!due.length) continue;
    rec.pending = [...rec.pending, ...due.map(({ k, title, body }) => ({ k, title, body }))].slice(-20);
    await env.KV.put('sub:' + id, JSON.stringify(rec));
    try {
      const res = await fetchFn(rec.sub.endpoint, {
        method: 'POST',
        headers: { Authorization: await vapidHeader(env, rec.sub.endpoint, nowMs), TTL: '300', Urgency: 'high', 'Content-Length': '0' },
      });
      if (res.status === 404 || res.status === 410) { await env.KV.delete('sub:' + id); gone.push(id); }
    } catch (e) { /* retried via /due next time the page opens */ }
  }
  if (gone.length) await env.KV.put('ids', JSON.stringify(ids.filter((x) => !gone.includes(x))));
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    if (req.method === 'POST' && url.pathname === '/sync') return handleSync(req, env);
    if (req.method === 'GET' && url.pathname === '/due') return handleDue(url, env);
    if (url.pathname === '/') return new Response('class-planner push server OK', { headers: cors(env) });
    return new Response('not found', { status: 404, headers: cors(env) });
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(tick(env)); },
};
