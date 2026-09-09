"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { criarPromoterAction, type Resultado } from "@/app/admin/actions";

export function NovoPromoter() {
  const [estado, acao] = useActionState<Resultado | null, FormData>(
    criarPromoterAction,
    null,
  );

  return (
    <form action={acao} className="cartao p-5">
      <h2 className="rotulo mb-4">Novo promoter</h2>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Nome
          </span>
          <input
            name="nome"
            required
            placeholder="Júnior Santos"
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Comissão %
          </span>
          <input
            name="comissao"
            type="number"
            min={0}
            max={50}
            defaultValue={10}
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600 sm:w-24"
          />
        </label>

        <Enviar />
      </div>

      {estado?.erro && <p className="mt-3 text-sm text-rubi-400">{estado.erro}</p>}
      {estado?.mensagem && (
        <p className="mt-3 font-mono text-sm text-porta-verde">{estado.mensagem}</p>
      )}
    </form>
  );
}

function Enviar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-card bg-rubi-600 px-5 py-2.5 font-bold text-white transition hover:bg-rubi-500 disabled:opacity-50"
    >
      {pending ? "…" : "CRIAR LINK"}
    </button>
  );
}
