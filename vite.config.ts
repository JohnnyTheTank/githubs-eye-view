import {
  cpSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, normalize, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { detailChunks, encodeLayer, type Feature } from "./web/lib/mapdata.ts";

const DATA_DIR = resolve(import.meta.dirname, "data");

function readFeatures(id: string): Feature[] | undefined {
  const file = join(DATA_DIR, `${id}.geojson`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).features : undefined;
}

/** Writes data/map/<id>.json and data/details/<id>/<chunk>.json for every layer (ADR 0015). */
function writeCompact(out: string) {
  mkdirSync(join(out, "map"), { recursive: true });
  for (const file of readdirSync(DATA_DIR)) {
    if (!file.endsWith(".geojson")) continue;
    const id = file.slice(0, -".geojson".length);
    const features = readFeatures(id)!;
    writeFileSync(join(out, "map", `${id}.json`), JSON.stringify(encodeLayer(features)));
    mkdirSync(join(out, "details", id), { recursive: true });
    detailChunks(features).forEach((chunk, k) => {
      writeFileSync(join(out, "details", id, `${k}.json`), JSON.stringify(chunk));
    });
  }
}

/**
 * Serves ./data at /data during development and copies it into dist/data on build,
 * so the collector output never has to live inside web/. The compact files the browser
 * uses are derived from the GeoJSON here: on request in development, as files on build.
 */
function dataDir(): Plugin {
  return {
    name: "githubs-eye-data",
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0])).replace(/^(\.\.[/\\])+/, "");

        const compact = /^[/\\]?(map|details)[/\\]([a-z0-9-]+)(?:[/\\](\d+))?\.json$/.exec(rel);
        if (compact) {
          const features = readFeatures(compact[2]);
          if (!features) return next();
          const body = compact[1] === "map" ? encodeLayer(features) : detailChunks(features)[Number(compact[3])];
          res.setHeader("content-type", "application/json");
          res.setHeader("cache-control", "no-cache");
          res.end(JSON.stringify(body ?? []));
          return;
        }

        const file = join(DATA_DIR, rel);
        if (!file.startsWith(DATA_DIR) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader("content-type", file.endsWith(".json") ? "application/json" : "application/geo+json");
        res.setHeader("cache-control", "no-cache");
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (!existsSync(DATA_DIR)) return;
      const out = resolve(import.meta.dirname, "dist", "data");
      cpSync(DATA_DIR, out, { recursive: true });
      writeCompact(out);
    },
  };
}

export default defineConfig({
  root: "web",
  base: "./",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  plugins: [dataDir()],
});
