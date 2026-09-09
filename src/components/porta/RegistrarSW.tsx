"use client";

import { useEffect } from "react";

/** Registra o service worker so na portaria: o site publico nao
 *  ganha nada com cache offline e um SW mal invalidado ali serviria
 *  preco velho. */
export function RegistrarSW() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
