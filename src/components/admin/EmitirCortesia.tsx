"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { emitirCortesiaAction, type Resultado } from "@/app/admin/actions";
import { dataCurta } from "@/lib/data";
import type { Evento } from "@/lib/types";

interface Opcao {
  evento: Evento;
  setores: { nome: string; loteId: string }[];
}

export function EmitirCortesia({ opcoes }: { opcoes: Opcao[] }) {
  const [eventoId, setEventoId] = useState(opcoes[0]?.evento.id ?? "");
  const [estado, acao] = useActionState<Resultado | null, FormData>(
    emitirCortesiaAction,
    null,
  );

  const escolhido = opcoes.find((o) => o.evento.id === eventoId);

  if (opcoes.length === 0) {
    return (
      <p className="text-sm text-noite-400">
        Nenhum evento com venda aberta para emitir cortesia.
      </p>
    );
  }

  return (
    <form action={acao} className="cartao space-y-4 p-5">
      <h2 className="rotulo">Emitir cortesia</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Evento
          </span>
          <select
            value={eventoId}
            onChange={(e) => setEventoId(e.target.value)}
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          >
            {opcoes.map((o) => (
              <option key={o.evento.id} value={o.evento.id}>
                {o.evento.nome} —{" "}
                {dataCurta(o.evento.inicio)}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Setor
          </span>
          <select
            name="lote"
            required
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          >
            {escolhido?.setores.map((s) => (
              <option key={s.loteId} value={s.loteId}>
                {s.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-noite-400">
          Nome de quem vai entrar
        </span>
        <input
          name="titular"
          required
          placeholder="Nome completo"
          className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
        />
      </label>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-noite-300">
        <input
          type="checkbox"
          name="aniversariante"
          className="size-4 accent-[var(--color-rubi-600)]"
        />
        {/* Marcado aqui, o scanner mostra o selo na porta -- e o
            seguranca confere a data no documento. */}
        Aniversariante (aparece na porta para conferência)
      </label>

      {estado?.erro && <p className="text-sm text-rubi-400">{estado.erro}</p>}
      {estado?.mensagem && (
        <p className="text-sm text-porta-verde">{estado.mensagem}</p>
      )}

      <Enviar />
    </form>
  );
}

function Enviar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-card bg-rubi-600 py-3 font-bold text-white transition hover:bg-rubi-500 disabled:opacity-50 sm:w-auto sm:px-8"
    >
      {pending ? "EMITINDO…" : "EMITIR CORTESIA"}
    </button>
  );
}
