import Stripe from "stripe";
import { readSold, json } from "../_lib/stock.js";
// Le catalogue est intégré à la fonction au moment du déploiement :
// les prix viennent toujours d'ici, jamais du navigateur.
import catalog from "../../data/products.json";
import settings from "../../data/site.json";

const SHIPPING_EUR = Number(settings.shipping_eur);
const SHIPPING_LABEL = settings.shipping_label;
const FREE_SHIPPING_MIN = Number(settings.free_shipping_min) || 0;
const GIFT_EUR = Number.isFinite(Number(settings.gift_eur)) ? Number(settings.gift_eur) : 2;
const MAX_QTY_PER_REF = 20;

const CATALOG = {};
for (const p of catalog.products) CATALOG[p.ref] = p;

const stockOf = (p) => (Number.isFinite(Number(p.stock)) && p.stock !== "" && p.stock !== null && p.stock !== undefined ? Number(p.stock) : 1);

export async function onRequestPost({ request, env }) {
  if (!Number.isFinite(SHIPPING_EUR) || SHIPPING_EUR < 0 || typeof SHIPPING_LABEL !== "string" || !SHIPPING_LABEL.trim()) {
    console.error("Configuration des frais de port invalide dans data/site.json");
    return json({ error: "Les frais de port ne sont pas correctement configurés." }, 500);
  }
  if (!env.STRIPE_SECRET_KEY) {
    console.error("STRIPE_SECRET_KEY manquante");
    return json({ error: "Le paiement en ligne n'est pas encore configuré." }, 500);
  }

  let items, gift;
  try {
    ({ items, gift } = await request.json());
  } catch {
    return json({ error: "Commande illisible." }, 400);
  }
  if (!items || typeof items !== "object" || Array.isArray(items) || !Object.keys(items).length) {
    return json({ error: "Votre panier est vide." }, 400);
  }

  let soldMap = {};
  try { soldMap = await readSold(env); } catch (err) { console.error("Lecture du stock impossible :", err.message); }

  const refused = [];
  const lineItems = [];
  for (const [ref, rawQty] of Object.entries(items)) {
    const product = Object.prototype.hasOwnProperty.call(CATALOG, ref) ? CATALOG[ref] : null;
    if (!product || product.available === false || stockOf(product) - (soldMap[ref] || 0) <= 0) {
      refused.push(ref);
      continue;
    }
    const qty = Number(rawQty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_REF) return json({ error: `Quantité invalide pour ${ref}.` }, 400);
    const left = stockOf(product) - (soldMap[ref] || 0);
    if (qty > left) return json({ error: `Il ne reste que ${left} exemplaire(s) de ${product.name} (${ref}). Modifiez votre panier puis réessayez.`, refused: [ref] }, 400);
    lineItems.push({ product, qty });
  }
  if (refused.length) {
    return json({ error: `Ces modèles ne sont plus disponibles : ${refused.join(", ")}. Retirez-les du panier puis réessayez.`, refused }, 400);
  }

  const subtotal = lineItems.reduce((t, { product, qty }) => t + Number(product.price) * qty, 0);
  const freeShipping = FREE_SHIPPING_MIN > 0 && subtotal >= FREE_SHIPPING_MIN;
  const shippingEur = freeShipping ? 0 : SHIPPING_EUR;

  const origin = new URL(request.url).origin;
  const withImages = origin.startsWith("https://");

  try {
    const stripe = new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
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
      })).concat(gift ? [{
        quantity: 1,
        price_data: { currency: "eur", unit_amount: Math.round(GIFT_EUR * 100), product_data: { name: "Emballage cadeau" } },
      }] : []),
      shipping_address_collection: { allowed_countries: ["FR"] },
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: freeShipping ? "Livraison offerte" : SHIPPING_LABEL,
            fixed_amount: { amount: Math.round(shippingEur * 100), currency: "eur" },
          },
        },
      ],
      metadata: { commande: lineItems.map(({ product, qty }) => `${product.ref} x${qty}`).join(", ").slice(0, 500), ...(gift && { cadeau: "oui", mot_cadeau: String(gift.note || "").slice(0, 150) }) },
      success_url: `${origin}/merci.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/annule.html`,
    });
    return json({ url: session.url });
  } catch (err) {
    console.error("Erreur Stripe :", err.message);
    return json({ error: "Le paiement n'a pas pu démarrer. Réessayez dans un instant." }, 502);
  }
}
