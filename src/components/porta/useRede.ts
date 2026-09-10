"use client";

import { useSyncExternalStore } from "react";

/* ============================================================
   O estado da rede, lido do navegador.

   `useSyncExternalStore` existe exatamente para isto: refletir um
   sistema externo dentro do React sem efeito e sem renderizacao em
   cascata. A alternativa -- `useState` mais `useEffect` que chama
   `setState` no corpo -- funciona, mas re-renderiza duas vezes a
   cada mudanca e o compilador do React reclama com razao.

   No servidor devolve `true`: a portaria e renderizada uma vez no
   servidor, onde "sem rede" nao faz sentido, e marcar offline ali
   faria a tela piscar o aviso vermelho em todo carregamento.
============================================================ */

function assinar(aoMudar: () => void): () => void {
  window.addEventListener("online", aoMudar);
  window.addEventListener("offline", aoMudar);
  return () => {
    window.removeEventListener("online", aoMudar);
    window.removeEventListener("offline", aoMudar);
  };
}

export function useRede(): boolean {
  return useSyncExternalStore(
    assinar,
    () => navigator.onLine,
    () => true,
  );
}
