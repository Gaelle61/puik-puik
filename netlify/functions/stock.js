const { connectLambda, getStore } = require("@netlify/blobs");

// Renvoie le nombre d'exemplaires déjà vendus par modèle : { sold: { "PR-01": 1 } }
exports.handler = async (event) => {
  try {
    connectLambda(event);
    const store = getStore("sold");
    const { blobs } = await store.list();
    const sold = {};
    await Promise.all(blobs.map(async ({ key }) => { sold[key] = Number(await store.get(key)) || 0; }));
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({ sold }),
    };
  } catch (err) {
    console.error("Stock indisponible :", err.message);
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sold: {} }) };
  }
};
