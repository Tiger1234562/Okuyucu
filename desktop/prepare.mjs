// Web uygulamasını (deponun kökü) desktop/dist içine kopyalar, Tauri onu paketler.
import { cpSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), dist = join(here, "dist");
rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
for (const f of ["index.html", "app.js", "parse.js", "store.js", "sync.js", "stats.js", "text.js", "defter.js", "gonder.js", "lib", "fonts", "icon-192.png"]) {
  if (!existsSync(join(root, f))) { console.error("eksik: " + f); process.exit(1); }
  cpSync(join(root, f), join(dist, f), { recursive: true });
}
console.log("web uygulaması desktop/dist içine kopyalandı");
