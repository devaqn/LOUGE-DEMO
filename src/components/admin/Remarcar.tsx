"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { cancelarAction, remarcarAction, type Resultado } from "@/app/admin/actions";
import { reais } from "@/lib/utils";
import type { Evento } from "@/lib/types";

interface ComImpacto {
  evento: Evento;
  ingressos: number;
  valorCentavos: number;
}

/* ============================================================
   Remarcar ou cancelar.

   As duas telas mostram QUANTAS PESSOAS e QUANTO DINHEIRO estao
   em jogo antes de executar. Nenhuma das duas tem desfazer -- e
   remarcar 312 ingressos sem ver o numero primeiro e como assinar
   sem ler.
============================================================ */

export function Remarcar({
  eventos,
  destinos,
}: {
  eventos: ComImpacto[];
  destinos: Evento[];
}) {
  const [aba, setAba] = useState<"remarcar" | "cancelar">("remarcar");
  const [origemId, setOrigemId] = useState(eventos[0]?.evento.id ?? "");
  const [destinoId, setDestinoId] = useState("");

  const origem = eventos.find((e) => e.evento.id === origemId) ?? null;
  const opcoesDeDestino = destinos.filter((d) => d.id !== origemId);

  const [remarcado, acaoRemarcar] = useActionState<Resultado | null, FormData>(
    remarcarAction,
    null,
  );
  const [cancelado, acaoCancelar] = useActionState<Resultado | null, FormData>(
    cancelarAction,
    null,
  );

  if (eventos.length === 0) {
    return <p className="text-noite-400">Nenhum evento com ingresso vendido.</p>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="display text-2xl text-noite-50">Remarcar ou cancelar</h1>
        <p className="mt-2 text-sm leading-relaxed text-noite-400">
          Transfere ou estorna todo mundo de uma vez, em vez de resolver pessoa
          por pessoa no WhatsApp.
        </p>
      </div>

      <div className="flex gap-1">
        {(["remarcar", "cancelar"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setAba(v)}
            className={`rounded-pill px-4 py-2 text-sm font-semibold transition ${
              aba === v
                ? "bg-noite-800 text-noite-50"
                : "text-noite-500 hover:text-noite-300"
            }`}
          >
            {v === "remarcar" ? "Nova data" : "Cancelar e estornar"}
          </button>
        ))}
      </div>

      <label className="block">
        <span className="rotulo mb-2 block">Evento afetado</span>
        <select
          value={origemId}
          onChange={(e) => setOrigemId(e.target.value)}
          className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none focus:border-rubi-600"
        >
          {eventos.map((e) => (
            <option key={e.evento.id} value={e.evento.id}>
              {e.evento.nome} —{" "}
              {new Date(e.evento.inicio).toLocaleDateString("pt-BR")}
            </option>
          ))}
        </select>
      </label>

      {origem && (
        <div className="cartao border-ouro-800 bg-ouro-900/15 p-5">
          <p className="rotulo text-ouro-400">O que está em jogo</p>
          <div className="mt-3 flex flex-wrap gap-6">
            <div>
              <p className="display text-3xl text-noite-50">{origem.ingressos}</p>
              <p className="text-xs text-noite-400">ingressos válidos</p>
            </div>
            <div>
              <p className="display text-3xl text-ouro-300">
                {reais(origem.valorCentavos)}
              </p>
              <p className="text-xs text-noite-400">já pagos pelo público</p>
            </div>
          </div>
        </div>
      )}

      {aba === "remarcar" ? (
        <form action={acaoRemarcar} className="cartao space-y-4 p-5">
          <input type="hidden" name="origem" value={origemId} />

          <label className="block">
            <span className="rotulo mb-2 block">Transferir para</span>
            <select
              name="destino"
              value={destinoId}
              onChange={(e) => setDestinoId(e.target.value)}
              required
              className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none focus:border-rubi-600"
            >
              <option value="">escolha a nova data…</option>
              {opcoesDeDestino.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome} — {new Date(d.inicio).toLocaleDateString("pt-BR")}
                </option>
              ))}
            </select>
          </label>

          <p className="text-xs leading-relaxed text-noite-400">
            O QR Code de cada pessoa <strong className="text-noite-200">continua
            o mesmo</strong> — quem já salvou o print não precisa fazer nada. O
            setor é mantido: quem comprou camarote continua no camarote. A página
            do ingresso passa a mostrar a data nova sozinha.
          </p>

          {remarcado?.erro && <p className="text-sm text-rubi-400">{remarcado.erro}</p>}
          {remarcado?.mensagem && (
            <p className="text-sm text-porta-verde">{remarcado.mensagem}</p>
          )}

          <Enviar rotulo="TRANSFERIR TODO MUNDO" />
        </form>
      ) : (
        <form action={acaoCancelar} className="cartao space-y-4 border-rubi-800 p-5">
          <input type="hidden" name="evento" value={origemId} />

          <p className="text-sm leading-relaxed text-noite-300">
            Cancelar marca todos os ingressos como estornados e envia o pedido de
            devolução ao Mercado Pago. <strong>Não tem desfazer.</strong> Se a
            ideia é só mudar a data, use a aba <em>Nova data</em> — ninguém
            precisa comprar de novo.
          </p>

          <label className="block">
            <span className="rotulo mb-2 block">
              Escreva CANCELAR para confirmar
            </span>
            <input
              name="confirmacao"
              autoComplete="off"
              placeholder="CANCELAR"
              className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 font-mono tracking-widest text-noite-50 outline-none focus:border-rubi-600"
            />
          </label>

          {cancelado?.erro && <p className="text-sm text-rubi-400">{cancelado.erro}</p>}
          {cancelado?.mensagem && (
            <p className="text-sm text-porta-verde">{cancelado.mensagem}</p>
          )}

          <Enviar rotulo="CANCELAR E ESTORNAR" perigo />
        </form>
      )}
    </div>
  );
}

function Enviar({ rotulo, perigo }: { rotulo: string; perigo?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`w-full rounded-card py-3.5 font-bold text-white transition disabled:opacity-50 ${
        perigo ? "bg-rubi-700 hover:bg-rubi-600" : "bg-rubi-600 hover:bg-rubi-500"
      }`}
    >
      {pending ? "PROCESSANDO…" : rotulo}
    </button>
  );
}
