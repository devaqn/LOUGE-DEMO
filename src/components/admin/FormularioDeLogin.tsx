"use client";

import { useActionState } from "react";
import Image from "next/image";
import { useFormStatus } from "react-dom";
import { entrarAction, type Resultado } from "@/app/admin/actions";
import { Wordmark } from "@/components/site/Wordmark";

export function FormularioDeLogin({
  avisoDeSeguranca,
}: {
  avisoDeSeguranca: boolean;
}) {
  const [estado, acao] = useActionState<Resultado | null, FormData>(
    entrarAction,
    null,
  );

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="flex items-center gap-3">
        <Image
          src="/logo-lounge.jpeg"
          alt="Lounge Music"
          width={44}
          height={44}
          priority
          className="size-11 rounded-full border border-noite-800 object-cover"
        />
        <div>
          <Wordmark tamanho="sm" />
          <p className="rotulo mt-1 text-[10px] text-noite-500">PAINEL DA CASA</p>
        </div>
      </div>

      <form action={acao} className="mt-8">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Senha
          </span>
          <input
            name="senha"
            type="password"
            autoFocus
            autoComplete="current-password"
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none transition focus:border-rubi-600"
          />
        </label>

        {estado?.erro && (
          <p className="mt-3 text-sm text-rubi-400">{estado.erro}</p>
        )}

        <Enviar />
      </form>

      {avisoDeSeguranca && (
        <div className="mt-8 rounded-card border border-ouro-800 bg-ouro-900/20 p-4 text-xs leading-relaxed text-ouro-200">
          <strong>Rodando com credenciais de desenvolvimento.</strong> Antes de
          publicar, defina <code className="font-mono">ADMIN_PASSWORD</code> e{" "}
          <code className="font-mono">APP_SECRET</code> — sem isso qualquer pessoa
          que leu o código entra aqui e consegue forjar ingresso.
        </div>
      )}
    </div>
  );
}

/** `useFormStatus` só enxerga o formulário se estiver num FILHO
 *  dele -- no mesmo componente do `<form>`, ele retorna sempre
 *  `pending: false`. */
function Enviar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-5 w-full rounded-card bg-rubi-600 py-3 font-bold text-white transition hover:bg-rubi-500 disabled:opacity-50"
    >
      {pending ? "ENTRANDO…" : "ENTRAR"}
    </button>
  );
}
