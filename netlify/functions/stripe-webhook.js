const Stripe = require("stripe");
const { connectLambda, getStore } = require("@netlify/blobs");

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "Méthode non autorisée" };
  const { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY, NOTIFY_EMAIL } = process.env;
  if (!STRIPE_SECRET_KEY || !STRIPE_WEBHOOK_SECRET) return { statusCode: 500, body: "Configuration manquante" };

  const stripe = new Stripe(STRIPE_SECRET_KEY);
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  let evt;
  try {
    evt = stripe.webhooks.constructEvent(raw, event.headers["stripe-signature"], STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    return { statusCode: 400, body: "Signature invalide" };
  }
  if (evt.type !== "checkout.session.completed") return { statusCode: 200, body: "ignoré" };

  try {
    connectLambda(event);
    const session = evt.data.object;
    const orders = getStore("orders");
    if (await orders.get(session.id)) return { statusCode: 200, body: "déjà traité" };

    const lines = (await stripe.checkout.sessions.listLineItems(session.id, { limit: 100, expand: ["data.price.product"] })).data;
    const sold = getStore("sold");
    const items = [];
    for (const l of lines) {
      const ref = l.price?.product?.metadata?.ref;
      if (!ref) continue;
      items.push({ ref, name: l.description, qty: l.quantity });
      const current = Number(await sold.get(ref)) || 0;
      await sold.set(ref, String(current + l.quantity));
    }
    await orders.set(session.id, "ok");

    if (RESEND_API_KEY && NOTIFY_EMAIL) {
      const ship = session.shipping_details || session.collected_information?.shipping_details || {};
      const a = ship.address || {};
      const html = `<h2>Nouvelle commande payée 🎉</h2>
<p><b>À envoyer :</b></p><ul>${items.map((i) => `<li>${esc(i.qty)} × ${esc(i.name)}</li>`).join("")}</ul>
<p><b>Livraison :</b><br>${esc(ship.name || session.customer_details?.name)}<br>${esc(a.line1)}${a.line2 ? "<br>" + esc(a.line2) : ""}<br>${esc(a.postal_code)} ${esc(a.city)}</p>
<p><b>Client :</b> ${esc(session.customer_details?.email)}${session.customer_details?.phone ? " · " + esc(session.customer_details.phone) : ""}</p>
<p><b>Total payé :</b> ${(session.amount_total / 100).toFixed(2).replace(".", ",")} € (port inclus)</p>`;
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: "Puik-Puik <onboarding@resend.dev>",
          to: [NOTIFY_EMAIL],
          subject: `Nouvelle commande : ${items.map((i) => `${i.qty}× ${i.ref}`).join(", ")}`,
          html,
        }),
      });
      if (!r.ok) console.error("Email non envoyé :", r.status, await r.text());
    }
    return { statusCode: 200, body: "ok" };
  } catch (err) {
    console.error("Webhook en erreur :", err.message);
    return { statusCode: 500, body: "Erreur" };
  }
};
