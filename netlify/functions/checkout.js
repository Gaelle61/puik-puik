const Stripe = require("stripe");
const { connectLambda, getStore } = require("@netlify/blobs");
// Le catalogue est intégré à la fonction au moment du déploiement :
// les prix viennent toujours d'ici, jamais du navigateur.
const { products } = require("../../data/products.json");
const settings = require("../../data/site.json");

const SHIPPING_EUR = Number(settings.shipping_eur);
const SHIPPING_LABEL = settings.shipping_label;
const MAX_QTY_PER_REF = 20;

const CATALOG = {};
for (const p of products) {
  CATALOG[p.ref] = p;
}

const json = (statusCode, body) => ({
  statusCode,
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify(body),
});

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Méthode non autorisée." });

  if (!Number.isFinite(SHIPPING_EUR) || SHIPPING_EUR < 0 || typeof SHIPPING_LABEL !== "string" || !SHIPPING_LABEL.trim()) {
    console.error("Configuration des frais de port invalide dans data/site.json");
    return json(500, { error: "Les frais de port ne sont pas correctement configurés." });
  }

  if (!process.env.STRIPE_SECRET_KEY) {
    console.error("STRIPE_SECRET_KEY manquante");
    return json(500, { error: "Le paiement en ligne n'est pas encore configuré." });
  }

  let items;
  try {
    ({ items } = JSON.parse(event.body || "{}"));
  } catch {
    return json(400, { error: "Commande illisible." });
  }
  if (!items || typeof items !== "object" || Array.isArray(items) || !Object.keys(items).length) {
    return json(400, { error: "Votre panier est vide." });
  }

  let soldMap = {};
  try {
    connectLambda(event);
    const store = getStore("sold");
    const { blobs } = await store.list();
    await Promise.all(blobs.map(async ({ key }) => { soldMap[key] = Number(await store.get(key)) || 0; }));
  } catch (err) {
    console.error("Lecture du stock impossible :", err.message);
  }
  const stockOf = (p) => (Number.isFinite(Number(p.stock)) && p.stock !== "" && p.stock !== null && p.stock !== undefined ? Number(p.stock) : 1);

  const refused = [];
  const lineItems = [];
  for (const [ref, rawQty] of Object.entries(items)) {
    const product = Object.prototype.hasOwnProperty.call(CATALOG, ref) ? CATALOG[ref] : null;
    if (!product || product.available === false || stockOf(product) - (soldMap[ref] || 0) <= 0) {
      refused.push(ref);
      continue;
    }
    const qty = Number(rawQty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_REF) {
      return json(400, { error: `Quantité invalide pour ${ref}.` });
    }
    const left = stockOf(product) - (soldMap[ref] || 0);
    if (qty > left) return json(400, { error: `Il ne reste que ${left} exemplaire(s) de ${product.name} (${ref}). Modifiez votre panier puis réessayez.`, refused: [ref] });
    lineItems.push({ product, qty });
  }
  if (refused.length) {
    return json(400, {
      error: `Ces modèles ne sont plus disponibles : ${refused.join(", ")}. Retirez-les du panier puis réessayez.`,
      refused,
    });
  }

  const origin = process.env.URL || event.headers.origin || `https://${event.headers.host}`;
  const withImages = origin.startsWith("https://");

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "fr",
      line_items: lineItems.map(({ product, qty }) => ({
        quantity: qty,
        price_data: {
          currency: "eur",
          unit_amount: Math.round(Number(product.price) * 100),
          product_data: {
            name: `${product.name} (Réf. ${product.ref})`,
            ...(withImages && { images: [new URL(product.image, origin + "/").href] }),
            metadata: { ref: product.ref },
          },
        },
      })),
      shipping_address_collection: { allowed_countries: ["FR"] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: SHIPPING_LABEL,
            fixed_amount: { amount: Math.round(SHIPPING_EUR * 100), currency: "eur" },
          },
        },
      ],
      metadata: { commande: lineItems.map(({ product, qty }) => `${product.ref} x${qty}`).join(", ").slice(0, 500) },
      success_url: `${origin}/merci.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/annule.html`,
    });
    return json(200, { url: session.url });
  } catch (err) {
    console.error("Erreur Stripe :", err.message);
    return json(502, { error: "Le paiement n'a pas pu démarrer. Réessayez dans un instant." });
  }
};
