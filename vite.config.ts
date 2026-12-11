import { cpSync, createReadStream, existsSync, statSync } from "node:fs";
import { join, normalize, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const DATA_DIR = resolve(import.meta.dirname, "data");

/**
 * Serves ./data at /data during development and copies it into dist/data on build,
 * so the collector output never has to live inside web/.
 */
function dataDir(): Plugin {
  return {
    name: "githubs-eye-data",
    configureServer(server) {
      server.middlewares.use("/data", (req, res, next) => {
        const rel = normalize(decodeURIComponent((req.url ?? "/").split("?")[0])).replace(/^(\.\.[/\\])+/, "");
        const file = join(DATA_DIR, rel);
        if (!file.startsWith(DATA_DIR) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader("content-type", file.endsWith(".json") ? "application/json" : "application/geo+json");
        res.setHeader("cache-control", "no-cache");
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (existsSync(DATA_DIR)) cpSync(DATA_DIR, resolve(import.meta.dirname, "dist", "data"), { recursive: true });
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
