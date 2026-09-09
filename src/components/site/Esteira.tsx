"use client";

import { useRef } from "react";
import { gsap, prefereMenosMovimento, useGSAP } from "@/components/fx/gsap";

/* ============================================================
   A esteira de atracoes.

   Casa de show anuncia line-up, nao "recursos". Esta faixa passa
   os nomes que vao tocar, como o letreiro de uma marquise.

   A rolagem e feita com UMA transformacao continua sobre duas
   copias da lista, e nao com uma animacao por item: mover cem
   elementos por quadro derruba o quadro em celular fraco, mover um
   contêiner nao.
============================================================ */

export function Esteira({ itens }: { itens: string[] }) {
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefereMenosMovimento()) return;
      const trilho = raiz.current?.querySelector("[data-trilho]");
      if (!trilho) return;

      // -50% porque o conteudo e duplicado: ao chegar na metade, a
      // segunda copia esta exatamente onde a primeira comecou, e o
      // laco reinicia sem salto visivel.
      gsap.to(trilho, {
        xPercent: -50,
        duration: Math.max(18, itens.length * 2.4),
        ease: "none",
        repeat: -1,
      });
    },
    { scope: raiz, dependencies: [itens.length] },
  );

  if (itens.length === 0) return null;

  return (
    <div
      ref={raiz}
      className="overflow-hidden border-y border-noite-800 bg-noite-950 py-3"
      aria-hidden
    >
      <div data-trilho className="flex w-max gap-8 whitespace-nowrap will-change-transform">
        {[...itens, ...itens].map((item, i) => (
          <span
            key={i}
            className="flex shrink-0 items-center gap-8 text-sm font-semibold uppercase tracking-[0.2em] text-noite-400"
          >
            {item}
            <span className="text-rubi-600">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}
