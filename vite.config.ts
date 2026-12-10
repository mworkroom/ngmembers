import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function offlineWorker(): Plugin {
  return {
    name: "ngmembers-offline-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const source = readFileSync(new URL("./scripts/offline-worker.js", import.meta.url), "utf8");
      const assets = Object.keys(bundle).filter((path) => /\.(js|css)$/.test(path)).sort();
      const version = createHash("sha256").update(source).update(JSON.stringify(assets)).digest("hex");
      this.emitFile({
        type: "asset",
        fileName: "offline-worker.js",
        source: `const BUILD = ${JSON.stringify({ version, assets })};\n${source}`
      });
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), offlineWorker()]
});
