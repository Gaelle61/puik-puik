import { readSold, json } from "../_lib/stock.js";

// Renvoie le nombre d'exemplaires déjà vendus par modèle : { sold: { "PR-01": 1 } }
export async function onRequestGet({ env }) {
  try {
    return json({ sold: await readSold(env) });
  } catch (err) {
    console.error("Stock indisponible :", err.message);
    return json({ sold: {} });
  }
}
