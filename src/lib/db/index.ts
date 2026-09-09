import "server-only";
import { bancoLocal } from "./local";
import { bancoSupabase } from "./supabase";
import type { Database } from "./types";

export type { Database } from "./types";

/**
 * Escolhe o driver pela presenca das variaveis do Supabase.
 *
 * Nenhuma tela sabe qual esta ativo: trocar de disco para Postgres
 * nao toca em componente nenhum. E o que permite o sistema inteiro
 * -- venda, QR, portaria, remarcacao -- rodar hoje, sem credencial,
 * e virar producao so preenchendo o `.env`.
 */
export function getDb(): Database {
  if (supabaseConfigurado()) return bancoSupabase;
  return bancoLocal;
}

export function supabaseConfigurado(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
