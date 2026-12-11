import Stripe from "stripe";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const text = (body, status = 200) => new Response(body, { status });

export async function onRequestPost({ request, env }) {
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, NOTIFY_EMAIL, STOCK } = env;
  if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET || !STOCK) return text("Configuration manquante", 500);

  const stripe = new Stripe(STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
  const raw = await request.text();
  let evt;
  try {
    evt = await stripe.webhooks.constructEventAsync(raw, request.headers.get("stripe-signature"), STRIPE_WEBHOOK_SECRET, undefined, Stripe.createSubtleCryptoProvider());
  } catch (err) {
    return text("Signature invalide", 400);
  }
  if (evt.type !== "checkout.session.completed") return text("ignoré");

  try {
    const session = evt.data.object;
    if (await STOCK.get("order:" + session.id)) return text("déjà traité");

    const lines = (await stripe.checkout.sessions.listLineItems(session.id, { limit: 100, expand: ["data.price.product"] })).data;
    const items = [];
    for (const l of lines) {
      const ref = l.price?.product?.metadata?.ref;
      if (!ref) continue;
      items.push({ ref, name: l.description, qty: l.quantity });
      const current = Number(await STOCK.get("sold:" + ref)) || 0;
      await STOCK.put("sold:" + ref, String(current + l.quantity));
    }
    await STOCK.put("order:" + session.id, "ok");

    if (RESEND_API_KEY && NOTIFY_EMAIL) {
      const ship = session.shipping_details || session.collected_information?.shipping_details || {};
      const a = ship.address || {};
      const html = `<h2>Nouvelle commande payée 🎉</h2>
<p><b>À envoyer :</b></p><ul>${items.map((i) => `<li>${esc(i.qty)} × ${esc(i.name)}</li>`).join("")}</ul>
<p><b>Livraison :</b><br>${esc(ship.name || session.customer_details?.name)}<br>${esc(a.line1)}${a.line2 ? "<br>" + esc(a.line2) : ""}<br>${esc(a.postal_code)} ${esc(a.city)}</p>
<p><b>Client :</b> ${esc(session.customer_details?.email)}${session.customer_details?.phone ? " · " + esc(session.customer_details.phone) : ""}</p>
${session.metadata?.cadeau ? `<p><b>🎁 Emballage cadeau</b>${session.metadata.mot_cadeau ? `<br>Petit mot : « ${esc(session.metadata.mot_cadeau)} »` : ""}</p>` : ""}
<p><b>Total payé :</b> ${(session.amount_total / 100).toFixed(2).replace(".", ",")} € (port inclus)</p>`;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.FROM_EMAIL || "Puik-Puik <onboarding@resend.dev>",
          to: [NOTIFY_EMAIL],
          subject: `Nouvelle commande : ${items.map((i) => `${i.qty}× ${i.ref}`).join(", ")}`,
          html,
        }),
      });
      if (!r.ok) console.error("Email non envoyé :", r.status, await r.text());
    }
    return text("ok");
  } catch (err) {
    console.error("Webhook en erreur :", err.message);
    return text("Erreur", 500);
  }
}
