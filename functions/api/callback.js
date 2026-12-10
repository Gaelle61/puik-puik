// Connexion GitHub pour l'administration : étape 2, échange le code contre un jeton et le donne à Decap CMS.
const page = (status, content) => {
  const msg = `authorization:github:${status}:${JSON.stringify(content)}`;
  const html = `<!doctype html><meta charset="utf-8"><p>Connexion…</p><script>
(function(){var m=${JSON.stringify(msg)};
function receive(e){window.opener.postMessage(m,e.origin);window.removeEventListener("message",receive,false);window.close();}
window.addEventListener("message",receive,false);window.opener.postMessage("authorizing:github","*");})();
</script>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
};

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const cookie = (request.headers.get("Cookie") || "").match(/oauth_state=([^;]+)/);
  if (!code || !cookie || cookie[1] !== url.searchParams.get("state")) return page("error", { message: "Connexion refusée (état invalide)." });
  const r = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "puik-puik-admin" },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }),
  });
  const data = await r.json();
  if (!data.access_token) return page("error", data);
  return page("success", { token: data.access_token, provider: "github" });
}
