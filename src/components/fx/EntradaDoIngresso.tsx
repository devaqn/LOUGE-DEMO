"use client";

import { useRef } from "react";
import { gsap, prefereMenosMovimento, ELASTICO, SUAVE, useGSAP } from "./gsap";

/* ============================================================
   A chegada do ingresso.

   Este e o instante que decide se a pessoa confia no sistema: ela
   acabou de pagar e precisa ver, sem duvida nenhuma, que deu certo.
   O cartao entra com peso e o QR ganha um brilho unico que passa
   por cima -- uma vez so, como quem carimba.

   Nada disso se repete: brilho piscando de novo e de novo, na tela
   que a pessoa vai mostrar para o seguranca, so atrapalha a
   leitura.
============================================================ */

export function EntradaDoIngresso({ children }: { children: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(raiz);
      const cartoes = q("[data-ingresso]");
      if (!cartoes.length) return;

      if (prefereMenosMovimento()) {
        gsap.from(cartoes, { opacity: 0, duration: 0.35, stagger: 0.06 });
        return;
      }

      gsap
        .timeline({ defaults: { ease: SUAVE } })
        .from(q("[data-cabecalho]"), { y: 20, opacity: 0, duration: 0.7 })
        .from(
          cartoes,
          {
            y: 52,
            opacity: 0,
            scale: 0.95,
            duration: 1,
            stagger: 0.14,
            ease: ELASTICO,
          },
          "-=0.35",
        )
        .fromTo(
          q("[data-brilho]"),
          { xPercent: -130, opacity: 0 },
          { xPercent: 130, opacity: 1, duration: 1.1, stagger: 0.14 },
          "-=0.65",
        )
        .set(q("[data-brilho]"), { opacity: 0 })
        .from(q("[data-instrucoes]"), { y: 22, opacity: 0, duration: 0.7 }, "-=0.3");
    },
    { scope: raiz },
  );

  return <div ref={raiz}>{children}</div>;
}
