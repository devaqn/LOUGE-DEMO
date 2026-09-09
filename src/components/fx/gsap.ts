"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

/* ============================================================
   Registro central do GSAP.

   Um lugar so, por dois motivos:

   1. `registerPlugin` chamado em varios modulos duplica o plugin e
      o ScrollTrigger passa a calcular a mesma posicao duas vezes.
   2. A PORTARIA NAO IMPORTA ESTE ARQUIVO. O scanner roda em
      celular fraco, com a fila andando -- animacao la e atraso, e
      o pacote nem precisa carregar.
============================================================ */

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);

  // Movimento reduzido: corte dirigido, nao interruptor geral.
  // Zerar tudo cumpre a preferencia mas deixa a interface morta,
  // sem nem retorno de hover. Aqui caem os lacos decorativos e os
  // deslocamentos grandes; ficam opacidade e cor.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

export const SUAVE = "power3.out";
export const ELASTICO = "expo.out";

export { gsap, ScrollTrigger, useGSAP };

export function prefereMenosMovimento(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
