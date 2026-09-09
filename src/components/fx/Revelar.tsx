"use client";

import { useRef } from "react";
import { gsap, prefereMenosMovimento, SUAVE, useGSAP } from "./gsap";

/* ============================================================
   Entradas por rolagem.

   Uma armadilha que custou caro no projeto irmao e vale nao
   repetir: se o elemento nasce deslocado DENTRO de um pai com
   `overflow: hidden`, o gatilho preso nele nunca "entra em vista"
   -- o observador recorta pelo overflow do ancestral. A animacao
   nunca dispara e o conteudo fica invisivel para sempre.

   Por isso o trigger e SEMPRE o invólucro, nunca o filho que se
   move.
============================================================ */

type Direcao = "baixo" | "esquerda" | "direita" | "escala";

export function Revelar({
  children,
  direcao = "baixo",
  atraso = 0,
  className,
}: {
  children: React.ReactNode;
  direcao?: Direcao;
  atraso?: number;
  className?: string;
}) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const alvo = raiz.current?.firstElementChild ?? raiz.current;
      if (!alvo) return;

      if (prefereMenosMovimento()) {
        // Cumpre a preferencia sem deixar o conteudo invisivel: so a
        // opacidade entra, sem deslocamento.
        gsap.fromTo(
          alvo,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.3,
            scrollTrigger: { trigger: raiz.current, start: "top 92%" },
          },
        );
        return;
      }

      const de =
        direcao === "baixo"
          ? { y: 38, opacity: 0 }
          : direcao === "esquerda"
            ? { x: -36, opacity: 0 }
            : direcao === "direita"
              ? { x: 36, opacity: 0 }
              : { scale: 0.94, opacity: 0 };

      gsap.fromTo(alvo, de, {
        x: 0,
        y: 0,
        scale: 1,
        opacity: 1,
        duration: 0.9,
        delay: atraso,
        ease: SUAVE,
        scrollTrigger: { trigger: raiz.current, start: "top 88%" },
      });
    },
    { scope: raiz },
  );

  return (
    <div ref={raiz} className={className}>
      {children}
    </div>
  );
}

/** Entrada em cascata para listas -- os cartoes de evento entram um
 *  atras do outro em vez de aparecerem todos de uma vez. */
export function RevelarLista({
  children,
  className,
  seletor = ":scope > *",
}: {
  children: React.ReactNode;
  className?: string;
  seletor?: string;
}) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const filhos = raiz.current?.querySelectorAll(seletor);
      if (!filhos?.length) return;

      if (prefereMenosMovimento()) {
        gsap.fromTo(
          filhos,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.3,
            stagger: 0.04,
            scrollTrigger: { trigger: raiz.current, start: "top 92%" },
          },
        );
        return;
      }

      gsap.fromTo(
        filhos,
        { y: 44, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          // Cascata curta: 90 ms lê como "um atrás do outro"; acima
          // de 200 ms lê como "a página está lenta".
          stagger: 0.09,
          ease: SUAVE,
          scrollTrigger: { trigger: raiz.current, start: "top 86%" },
        },
      );
    },
    { scope: raiz },
  );

  return (
    <div ref={raiz} className={className}>
      {children}
    </div>
  );
}
