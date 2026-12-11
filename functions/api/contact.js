import { json } from "../_lib/stock.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Remplace Netlify Forms : le message du formulaire arrive par e-mail (Resend).
export async function onRequestPost({ request, env }) {
  const f = await request.formData();
  if (f.get("bot-field")) return json({ ok: true });
  const nom = String(f.get("nom") || "").slice(0, 100);
  const email = String(f.get("email") || "").slice(0, 200);
  const sujet = String(f.get("sujet") || "").slice(0, 100);
  const message = String(f.get("message") || "").slice(0, 5000);
  if (!nom || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !message) return json({ error: "Champs invalides." }, 400);
  if (!env.RESEND_API_KEY || !env.NOTIFY_EMAIL) return json({ error: "Messagerie non configurée." }, 500);

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.FROM_EMAIL || "Puik-Puik <onboarding@resend.dev>",
      to: [env.NOTIFY_EMAIL],
      reply_to: email,
      subject: `Message du site : ${sujet || "contact"} (${nom})`,
      html: `<p><b>${esc(nom)}</b> (${esc(email)}) · ${esc(sujet)}</p><p style="white-space:pre-wrap">${esc(message)}</p><p><i>Répondez directement à cet e-mail.</i></p>`,
    }),
  });
  if (!r.ok) { console.error("Contact non envoyé :", r.status, await r.text()); return json({ error: "Envoi impossible." }, 502); }
  return json({ ok: true });
}
