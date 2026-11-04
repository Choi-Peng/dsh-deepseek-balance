// AI 生成声明:本插件代码由 AI 生成,可能存在错误或安全隐患,使用前请 review 并实测。
// DeepSeek Balance — Host half (dsh 0.2 generation)
//
// dsh 0.2 derives every settings form from the Loader entry's exported
// `Config` schema: the settings seam (@deepseek-ai/dsh-settings) projects the
// volatile fields of that schema into a form, and writes land in the profile
// patch row through `ctx.settings` / `remote.settings`. This file therefore
// registers no settings namespace of its own — it exports the schema the seam
// projects, and keeps one HTTP route that reads the account balance with the
// server-side API key.
//
// Volatile fields matter here: the loader treats a config change confined to
// them as a live update (`loader/volatile-update`), so saving from the Plugins
// page never remounts this entry and never drops the route.
//
// The browser cannot reach the DeepSeek API directly (the key is host-only and
// the endpoint is cross-origin), so /deepseek-balance stays as the one proxy.
// The settings themselves no longer need a proxy: the client half reads and
// writes them through `ctx.configForms`, the browser face of the same seam.
import z from '@deepseek-ai/schemastery';

/** Cordis plugin name. */
const name = 'deepseek-balance';

/**
 * Settings schema; also defines the defaults. Every field is volatile so the
 * seam exposes it as an editable form field and edits apply without a remount.
 */
export const Config = z.object({
  displayCurrency: z.union(['cny', 'usd', 'both']).default('cny').volatile(),
  warningThresholdCny: z.number().min(0).default(0).volatile(),
  warningThresholdUsd: z.number().min(0).default(0).volatile(),
});

/** Read DEEPSEEK_API_KEY from the process environment. */
function resolveApiKey() {
  if (typeof process !== 'undefined' && process.env && process.env.DEEPSEEK_API_KEY) {
    return process.env.DEEPSEEK_API_KEY;
  }
  return undefined;
}

async function fetchBalance() {
  const key = resolveApiKey();
  if (!key) return { error: 'no-api-key' };
  const res = await fetch('https://api.deepseek.com/user/balance', {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: 'bad-json', detail: text.slice(0, 200) };
  }
  if (parsed && Array.isArray(parsed.balance_infos) && parsed.balance_infos.length > 0) {
    const balances = [];
    for (const info of parsed.balance_infos) {
      const currency = String(info.currency || '');
      const num = Number(info.total_balance);
      if (currency && Number.isFinite(num)) {
        balances.push({ currency, balance: num });
      }
    }
    if (balances.length > 0) return { balances };
  }
  if (parsed && parsed.balance !== undefined) {
    return { balances: [{ currency: String(parsed.currency || 'CNY'), balance: Number(parsed.balance) }] };
  }
  const msg = parsed && parsed.error ? (parsed.error.message || parsed.error) : 'unexpected-response';
  return { error: String(msg), detail: text.slice(0, 200) };
}

/** Write a JSON response. */
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  // Only reflect the request origin when it is a local web-server origin,
  // avoiding a wildcard cross-origin policy for an authenticated endpoint.
  const req = res.req;
  const origin = req && req.headers && req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  res.writeHead(status, headers);
  res.end(body);
}

function apply(ctx) {
  // The HTTP route registry is a soft probe, not a hard inject: the callback
  // rides a child fiber, so a composition without a web server (headless
  // profiles, profiles missing @deepseek-ai/dsh-web-app) activates this entry
  // cleanly and the route simply never registers. When the service appears —
  // including after a config-HMR restart — the registration rides the child
  // fiber and unloads with it.
  ctx.inject(['webServer'], (sctx) => {
    sctx.effect(() => sctx.webServer.register({
      kind: 'exact',
      path: '/deepseek-balance',
      handler: async (_req, res) => {
        try {
          sendJson(res, 200, await fetchBalance());
        } catch (err) {
          sendJson(res, 500, { error: String(err && err.message ? err.message : err) });
        }
      },
    }), 'deepseek-balance: route');
  });
}

export { apply, name };
export default { apply, name, Config };
