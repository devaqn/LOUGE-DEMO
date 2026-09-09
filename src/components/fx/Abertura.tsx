"use client";

import { useRef } from "react";
import { gsap, prefereMenosMovimento, ELASTICO, SUAVE, useGSAP } from "./gsap";

/* ============================================================
   A abertura da home.

   O wordmark monta letra por letra, o fio dourado se abre do
   centro e o brilho vermelho respira por baixo. E a primeira coisa
   que a pessoa ve depois de clicar no link do Instagram -- e o
   unico momento da compra em que vale gastar um segundo com
   espetaculo.

   Depois daqui, nada mais chama atencao para si: quem esta
   comprando ingresso quer o preco, nao o show.
============================================================ */

export function Abertura({ children }: { children: React.ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(raiz);

      if (prefereMenosMovimento()) {
        gsap.set(q("[data-fx]"), { opacity: 1, y: 0, scale: 1 });
        gsap.from(q("[data-fx]"), { opacity: 0, duration: 0.4, stagger: 0.05 });
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: SUAVE } });

      tl.from(q("[data-fx='rotulo']"), { y: 14, opacity: 0, duration: 0.7 })
        .from(
          q("[data-fx='letra']"),
          {
            y: 64,
            opacity: 0,
            rotateX: -70,
            duration: 1.1,
            // 55 ms por letra: LOUNGE inteiro monta em ~0,4 s. Mais
            // que isso e a marca demora a existir na tela.
            stagger: 0.055,
            ease: ELASTICO,
          },
          "-=0.35",
        )
        .from(
          q("[data-fx='chamada']"),
          { y: 18, opacity: 0, duration: 0.8 },
          "-=0.55",
        )
        .from(
          q("[data-fx='fio']"),
          { scaleX: 0, opacity: 0, duration: 1, transformOrigin: "center" },
          "-=0.6",
        )
        .from(q("[data-fx='texto']"), { y: 16, opacity: 0, duration: 0.8 }, "-=0.7");

      // O brilho respira devagar, sem fim. E a unica animacao em
      // laco do site: por ser difusa e sem borda, nao força o
      // compositor a redesenhar nada por cima dela.
      gsap.to(q("[data-fx='brilho']"), {
        scale: 1.16,
        opacity: 0.3,
        duration: 5.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    },
    { scope: raiz },
  );

  return <div ref={raiz}>{children}</div>;
}

/** O wordmark quebrado em letras, para a abertura montar uma a uma. */
export function WordmarkAnimado() {
  return (
    <span className="display ouro-texto inline-flex text-4xl tracking-[0.24em] sm:text-6xl">
      {"LOUNGE".split("").map((letra, i) => (
        <span key={i} data-fx="letra" className="inline-block will-change-transform">
          {letra}
        </span>
      ))}
    </span>
  );
}
