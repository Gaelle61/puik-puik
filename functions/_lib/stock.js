// Compteurs d'exemplaires vendus, stockés dans Cloudflare KV (liaison « STOCK »).
export async function readSold(env) {
  const sold = {};
  if (!env.STOCK) return sold;
  let cursor;
  do {
    const page = await env.STOCK.list({ prefix: "sold:", cursor });
    await Promise.all(page.keys.map(async ({ name }) => { sold[name.slice(5)] = Number(await env.STOCK.get(name)) || 0; }));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return sold;
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
