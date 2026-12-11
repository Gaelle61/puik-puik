// Génère les miniatures WebP manquantes (img/m -> img/t). Ne bloque jamais le déploiement.
import { readdir, mkdir, access } from "node:fs/promises";
import path from "node:path";

try {
  const { default: sharp } = await import("sharp");
  await mkdir("img/t", { recursive: true });
  let n = 0;
  for (const f of await readdir("img/m")) {
    if (!/\.(jpe?g|png)$/i.test(f)) continue;
    const out = path.join("img/t", f.replace(/\.\w+$/, ".webp"));
    try { await access(out); continue; } catch {}
    await sharp(path.join("img/m", f)).rotate().resize({ width: 520, withoutEnlargement: true }).webp({ quality: 78 }).toFile(out);
    n++;
  }
  console.log(`Miniatures : ${n} créée(s)`);
} catch (e) {
  console.warn("Miniatures ignorées :", e.message);
}
