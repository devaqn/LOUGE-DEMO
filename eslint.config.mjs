import next from "eslint-config-next";
import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      ".data/**",
      // Service worker: roda fora do bundle, com globais proprios
      // (self, caches, clients) que o parser do app nao conhece.
      "public/sw.js",
    ],
  },
  ...[next, coreWebVitals, typescript].flat(),
  {
    rules: {
      // O driver do Supabase converte linhas cruas do Postgres. Tipar
      // cada uma duplicaria o modelo de dominio sem ganho real -- as
      // funcoes `paraEvento`, `paraPedido` etc. ja sao a fronteira
      // onde o tipo volta a existir.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
];

export default config;
