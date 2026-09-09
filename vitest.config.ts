import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./test/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    // Cada arquivo de teste ganha o proprio processo: o driver local
    // guarda o banco num modulo, e testes de concorrencia em paralelo
    // no mesmo processo compartilhariam esse estado.
    pool: "forks",
    poolOptions: { forks: { singleFork: false } },
  },
});
