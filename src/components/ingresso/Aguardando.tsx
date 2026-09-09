"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CASA, linkWhatsApp } from "@/lib/casa";

/* ============================================================
   A espera entre pagar e receber o ingresso.

   O Pix aprova em segundos, mas nao instantaneamente: o webhook do
   Mercado Pago ainda precisa chegar. Sem esta tela o comprador ve
   "pedido nao encontrado" logo depois de pagar -- e liga para a
   casa achando que perdeu o dinheiro.
============================================================ */

const INTERVALO_MS = 2500;
/** Dois minutos. Depois disso o problema nao se resolve olhando. */
const TENTATIVAS = 48;

export function Aguardando({
  ref: referencia,
  tom,
}: {
  ref: string | null;
  tom: "sucesso" | "pendente";
}) {
  const router = useRouter();
  const [tentativas, setTentativas] = useState(0);
  const [status, setStatus] = useState<string>("pendente");

  useEffect(() => {
    if (!referencia || tentativas >= TENTATIVAS) return;

    let vivo = true;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/pedidos/${referencia}`, { cache: "no-store" });
        const dados = await r.json();
        if (!vivo) return;
        setStatus(dados.status);
        if (dados.id) {
          router.replace(`/ingresso/${dados.id}`);
          return;
        }
      } catch {
        // Rede oscilando na saida do banco e comum: segue tentando.
      }
      if (vivo) setTentativas((n) => n + 1);
    }, tentativas === 0 ? 400 : INTERVALO_MS);

    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [referencia, tentativas, router]);

  const desistiu = tentativas >= TENTATIVAS;
  const recusado = status === "recusado" || status === "expirado";

  return (
    <div className="mx-auto max-w-md px-5 py-20 text-center">
      {!desistiu && !recusado ? (
        <>
          <div className="mx-auto mb-6 size-10 animate-pulso rounded-full border-2 border-rubi-500 border-t-transparent" />
          <h1 className="display text-2xl text-noite-50">
            {tom === "sucesso" ? "Pagamento recebido" : "Pagamento em análise"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-noite-400">
            Estamos emitindo seu ingresso. Isso costuma levar poucos segundos —
            não feche esta página.
          </p>
        </>
      ) : recusado ? (
        <>
          <h1 className="display text-2xl text-rubi-400">Pagamento não aprovado</h1>
          <p className="mt-3 text-sm leading-relaxed text-noite-400">
            O lugar que estava separado voltou para a venda. Você pode tentar de
            novo.
          </p>
          <Link
            href="/"
            className="mt-8 inline-block rounded-card bg-rubi-600 px-6 py-3 font-bold text-white"
          >
            Ver eventos
          </Link>
        </>
      ) : (
        <>
          <h1 className="display text-2xl text-noite-100">Está demorando mais que o normal</h1>
          <p className="mt-3 text-sm leading-relaxed text-noite-400">
            Se o pagamento foi debitado, o ingresso ainda vai ser emitido — e
            também chega no seu e-mail. Guarde o código do pedido:
          </p>
          {referencia && (
            <p className="mt-4 font-mono text-sm tracking-widest text-ouro-400">
              {referencia}
            </p>
          )}
          <a
            href={linkWhatsApp(
              `Oi! Paguei um ingresso e não recebi. Meu pedido é ${referencia ?? ""}`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-block rounded-card border border-noite-700 px-6 py-3 text-sm font-semibold text-noite-200 transition hover:border-rubi-600"
          >
            Falar com a casa · {CASA.telefoneVisivel}
          </a>
        </>
      )}
    </div>
  );
}
