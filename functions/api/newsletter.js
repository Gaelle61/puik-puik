import { json } from "../_lib/stock.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Inscription newsletter : adresse gardée dans KV, Gaëlle reçoit un e-mail,
// et si RESEND_AUDIENCE_ID est défini, le contact est ajouté à l'audience Resend.
export async function onRequestPost({ request, env }) {
  const f = await request.formData();
  if (f.get("bot-field")) return json({ ok: true });
  const email = String(f.get("email") || "").trim().toLowerCase().slice(0, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Adresse invalide." }, 400);
  if (!env.STOCK) return json({ error: "Inscription indisponible." }, 500);

  const key = "sub:" + email;
  if (await env.STOCK.get(key)) return json({ ok: true });
  await env.STOCK.put(key, new Date().toISOString());

  if (env.RESEND_API_KEY) {
    const headers = { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" };
    if (env.RESEND_AUDIENCE_ID) {
      const r = await fetch(`https://api.resend.com/audiences/${env.RESEND_AUDIENCE_ID}/contacts`, { method: "POST", headers, body: JSON.stringify({ email }) });
      if (!r.ok) console.error("Audience Resend :", r.status, await r.text());
    }
    if (env.NOTIFY_EMAIL) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from: env.FROM_EMAIL || "Puik-Puik <onboarding@resend.dev>",
          to: [env.NOTIFY_EMAIL],
          subject: "Nouvelle inscription à la newsletter",
          html: `<p>Nouvelle inscription : <b>${esc(email)}</b></p>`,
        }),
      });
      if (!r.ok) console.error("Notification newsletter :", r.status, await r.text());
    }
  }
  return json({ ok: true });
}
