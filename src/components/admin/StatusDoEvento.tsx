"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { definirStatusAction } from "@/app/admin/actions";
import type { StatusEvento } from "@/lib/types";

/* ============================================================
   Publicar e despublicar.

   Publicar e um clique. Tirar do ar, quando ja existe ingresso
   vendido, pede confirmacao -- o site some para quem ainda ia
   comprar, e quem ja comprou fica sem a pagina do evento para
   conferir horario e endereco.
============================================================ */

export function StatusDoEvento({
  eventoId,
  status,
  vendidos,
}: {
  eventoId: string;
  status: StatusEvento;
  vendidos: number;
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);

  // Evento cancelado, remarcado ou finalizado nao volta por aqui:
  // sao estados que a remarcacao controla, e um botao solto
  // desfazendo isso criaria contradicao com os ingressos.
  if (status !== "rascunho" && status !== "publicado") return null;

  function mudar(novo: "rascunho" | "publicado") {
    iniciar(async () => {
      const r = await definirStatusAction(eventoId, novo);
      if (r.ok) {
        toast.success(
          novo === "publicado" ? "Evento no ar." : "Evento tirado do ar.",
        );
        router.refresh();
      } else {
        toast.error(r.erro ?? "Não foi possível mudar o status.");
      }
      setConfirmando(false);
    });
  }

  if (status === "rascunho") {
    return (
      <button
        onClick={() => mudar("publicado")}
        disabled={enviando}
        className="shrink-0 rounded-pill bg-rubi-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-rubi-500 disabled:opacity-50"
      >
        {enviando ? "…" : "PUBLICAR"}
      </button>
    );
  }

  if (confirmando) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <span className="text-[11px] text-rubi-300">
          {vendidos > 0 ? `${vendidos} já compraram.` : "Tirar do ar?"}
        </span>
        <button
          onClick={() => mudar("rascunho")}
          disabled={enviando}
          className="rounded-pill bg-rubi-700 px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
        >
          confirmar
        </button>
        <button
          onClick={() => setConfirmando(false)}
          className="text-[11px] text-noite-500 underline"
        >
          não
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirmando(true)}
      className="shrink-0 rounded-pill border border-noite-700 px-4 py-2 text-xs font-semibold text-noite-400 transition hover:border-noite-600 hover:text-noite-200"
    >
      tirar do ar
    </button>
  );
}
