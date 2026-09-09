"use client";

import { openDB, type IDBPDatabase } from "idb";
import type { CheckinEnviado } from "@/lib/db/types";
import type { Roster } from "@/lib/types";

/* ============================================================
   O que fica no celular da portaria.

   Duas coisas: a LISTA baixada antes da festa e a FILA de leituras
   ainda nao sincronizadas. Precisa sobreviver a fechar o navegador,
   o Android matar a aba por memoria, e o aparelho reiniciar no meio
   da noite -- por isso IndexedDB, e nao memoria nem sessionStorage.
============================================================ */

const BANCO = "lounge-porta";
const VERSAO = 1;
const LISTA = "lista";
const FILA = "fila";

let conexao: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  conexao ??= openDB(BANCO, VERSAO, {
    upgrade(banco) {
      if (!banco.objectStoreNames.contains(LISTA)) banco.createObjectStore(LISTA);
      // A chave e o id gerado no celular: gravar a mesma leitura
      // duas vezes simplesmente sobrescreve, nunca duplica.
      if (!banco.objectStoreNames.contains(FILA)) banco.createObjectStore(FILA);
    },
  });
  return conexao;
}

export async function guardarRoster(roster: Roster): Promise<void> {
  await (await db()).put(LISTA, roster, "atual");
}

export async function lerRoster(): Promise<Roster | null> {
  return (await (await db()).get(LISTA, "atual")) ?? null;
}

export async function enfileirar(leitura: CheckinEnviado): Promise<void> {
  await (await db()).put(FILA, leitura, leitura.id);
}

export async function lerFila(): Promise<CheckinEnviado[]> {
  return (await (await db()).getAll(FILA)) as CheckinEnviado[];
}

export async function limparFila(ids: string[]): Promise<void> {
  const banco = await db();
  const tx = banco.transaction(FILA, "readwrite");
  await Promise.all(ids.map((id) => tx.store.delete(id)));
  await tx.done;
}

export async function tamanhoDaFila(): Promise<number> {
  return (await db()).count(FILA);
}

/**
 * Marca o ingresso como usado NA LISTA LOCAL.
 *
 * Sem isso, ler o mesmo QR duas vezes no MESMO aparelho, offline,
 * mostraria verde nas duas -- e o furo que o sistema mais precisa
 * fechar estaria aberto no caso mais facil de todos.
 */
export async function marcarUsadoLocalmente(
  codigo: string,
  quando: string,
): Promise<void> {
  const roster = await lerRoster();
  if (!roster) return;
  const item = roster.itens.find((i) => i.codigo === codigo);
  if (!item || item.checkinEm) return;
  item.checkinEm = quando;
  item.status = "usado";
  await guardarRoster(roster);
}

export async function esquecerTudo(): Promise<void> {
  const banco = await db();
  await banco.clear(LISTA);
  await banco.clear(FILA);
}
