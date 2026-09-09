"use client";

import { useRef } from "react";
import { gsap, prefereMenosMovimento, ELASTICO, SUAVE, useGSAP } from "./gsap";

/* ============================================================
   A montagem do cartaz.

   O dia entra de baixo com peso, o mes e o nome vem em seguida e o
   line-up sobe em cascata -- na ordem em que a pessoa le um cartaz
   de rua: quando, o que, quem, quanto.

   E a unica sequencia longa do site. Da agenda para baixo, tudo
   entra rapido e discreto: quem esta comprando ingresso quer o
   preco, nao o show.
============================================================ */

export function Cartaz({ children }: { children: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(raiz);

      if (prefereMenosMovimento()) {
        gsap.from(q("[data-cartaz]"), {
          opacity: 0,
          duration: 0.4,
          stagger: 0.05,
        });
        return;
      }

      gsap
        .timeline({ defaults: { ease: SUAVE } })
        .from(q("[data-cartaz='etiqueta']"), {
          opacity: 0,
          x: -20,
          duration: 0.6,
        })
        .from(
          q("[data-cartaz='data']"),
          { opacity: 0, y: 70, duration: 1.1, ease: ELASTICO },
          "-=0.25",
        )
        .from(
          q("[data-cartaz='nome']"),
          { opacity: 0, y: 34, duration: 0.9 },
          "-=0.75",
        )
        .from(
          // O line-up sobe nome a nome, como creditos.
          q("[data-cartaz='lineup'] li"),
          { opacity: 0, y: 22, duration: 0.6, stagger: 0.08 },
          "-=0.55",
        )
        .from(
          q("[data-cartaz='acao']"),
          { opacity: 0, y: 22, duration: 0.7 },
          "-=0.3",
        );

      gsap.to(q("[data-cartaz='brilho']"), {
        scale: 1.2,
        opacity: 0.36,
        duration: 6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    },
    { scope: raiz },
  );

  return <div ref={raiz}>{children}</div>;
}
