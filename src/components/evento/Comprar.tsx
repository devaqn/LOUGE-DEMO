"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cpfMascara, reais } from "@/lib/utils";
import type { Evento, SetorAVenda } from "@/lib/types";

/* ============================================================
   Compra em duas etapas: escolher e identificar.

   Duas e o limite. Cada campo a mais e gente desistindo no meio --
   e o publico chega aqui pelo Instagram, no celular, muitas vezes
   ja na fila do Uber.
============================================================ */

const MAX_POR_COMPRA = 10;

export function Comprar({
  evento,
  setores,
  promoter,
}: {
  evento: Evento;
  setores: SetorAVenda[];
  promoter: string | null;
}) {
  const router = useRouter();
  const disponiveis = setores.filter((s) => s.lote && !s.esgotado);

  const [setorId, setSetorId] = useState<string | null>(
    disponiveis[0]?.setor.id ?? null,
  );
  const [quantidade, setQuantidade] = useState(1);
  const [etapa, setEtapa] = useState<"escolher" | "dados">("escolher");
  const [enviando, setEnviando] = useState(false);

  const [form, setForm] = useState({
    nome: "",
    cpf: "",
    email: "",
    whatsapp: "",
    nascimento: "",
    aceite: false,
  });

  const escolhido = disponiveis.find((s) => s.setor.id === setorId) ?? null;
  const lote = escolhido?.lote ?? null;
  const total = lote ? lote.precoCentavos * quantidade : 0;
  const teto = Math.min(MAX_POR_COMPRA, escolhido?.disponiveis ?? 1);

  if (evento.status !== "publicado") {
    return (
      <div className="cartao p-6 text-center">
        <p className="text-noite-300">
          {evento.status === "remarcado"
            ? "Este evento foi remarcado. Veja a nova data acima."
            : evento.status === "cancelado"
              ? "Este evento foi cancelado."
              : "As vendas deste evento estão encerradas."}
        </p>
      </div>
    );
  }

  if (disponiveis.length === 0) {
    return (
      <div className="cartao p-6 text-center">
        <p className="display text-xl text-noite-400">ESGOTADO</p>
        <p className="mt-2 text-sm text-noite-400">
          Todos os setores estão sem ingresso.
        </p>
      </div>
    );
  }

  async function enviar() {
    if (!lote) return;
    setEnviando(true);
    try {
      const resposta = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          loteId: lote.id,
          quantidade,
          nome: form.nome,
          cpf: form.cpf.replace(/\D/g, ""),
          email: form.email,
          whatsapp: form.whatsapp.replace(/\D/g, ""),
          nascimento: form.nascimento,
          promoter,
          aceite: form.aceite,
        }),
      });

      const dados = await resposta.json();
      if (!resposta.ok) {
        toast.error(dados.erro ?? "Não foi possível concluir.");
        // 409 significa que o estoque mudou embaixo do cliente:
        // recarregar mostra o preco e o restante de verdade.
        if (resposta.status === 409) router.refresh();
        return;
      }
      // Link do Mercado Pago e externo; o modo simulado devolve rota
      // interna.
      if (dados.redirecionar.startsWith("http")) {
        window.location.href = dados.redirecionar;
      } else {
        router.push(dados.redirecionar);
      }
    } catch {
      toast.error("Falha de conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="cartao overflow-hidden">
      {etapa === "escolher" ? (
        <div className="p-5 sm:p-6">
          <h2 className="rotulo mb-4">Escolha o setor</h2>

          <div className="grid gap-3">
            {setores.map((s) => {
              const indisponivel = s.esgotado || !s.lote;
              const marcado = s.setor.id === setorId;
              return (
                <button
                  key={s.setor.id}
                  type="button"
                  disabled={indisponivel}
                  onClick={() => {
                    setSetorId(s.setor.id);
                    setQuantidade(1);
                  }}
                  className={[
                    "flex items-center justify-between rounded-card border p-4 text-left transition",
                    marcado
                      ? "border-rubi-600 bg-rubi-900/30"
                      : "border-noite-800 hover:border-noite-600",
                    indisponivel && "cursor-not-allowed opacity-45",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-noite-100">{s.setor.nome}</p>
                    {s.setor.descricao && (
                      <p className="mt-0.5 text-xs text-noite-500">
                        {s.setor.descricao}
                      </p>
                    )}
                    {s.lote && !indisponivel && (
                      <p className="mt-1.5 text-[11px] font-semibold tracking-wide text-rubi-400">
                        {s.lote.nome}
                        {/* Escassez só quando é verdade. Contador
                            inflado é mentira que o cliente descobre. */}
                        {s.disponiveis <= 30 && ` · restam ${s.disponiveis}`}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0 text-right">
                    {indisponivel ? (
                      <span className="text-xs font-bold text-noite-500">
                        ESGOTADO
                      </span>
                    ) : (
                      <span className="display text-lg text-ouro-400">
                        {reais(s.lote!.precoCentavos)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {escolhido && (
            <>
              <div className="mt-6 flex items-center justify-between">
                <span className="rotulo">Quantidade</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                    disabled={quantidade <= 1}
                    className="size-10 rounded-md border border-noite-700 text-lg text-noite-200 transition hover:border-rubi-600 disabled:opacity-35"
                    aria-label="Diminuir"
                  >
                    −
                  </button>
                  <span className="w-12 text-center text-lg font-bold tabular-nums text-noite-50">
                    {quantidade}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantidade((q) => Math.min(teto, q + 1))}
                    disabled={quantidade >= teto}
                    className="size-10 rounded-md border border-noite-700 text-lg text-noite-200 transition hover:border-rubi-600 disabled:opacity-35"
                    aria-label="Aumentar"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-noite-800 pt-5">
                <span className="text-sm text-noite-400">Total</span>
                <span className="display text-2xl text-ouro-300">
                  {reais(total)}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setEtapa("dados")}
                className="mt-5 w-full rounded-card bg-rubi-600 py-4 font-bold tracking-wide text-white transition hover:bg-rubi-500"
              >
                CONTINUAR
              </button>

              <p className="mt-3 text-center text-[11px] text-noite-500">
                Pagamento por Pix ou cartão · sem taxa de plataforma
              </p>
            </>
          )}
        </div>
      ) : (
        <form
          className="p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void enviar();
          }}
        >
          <div className="mb-5 flex items-center justify-between">
            <h2 className="rotulo">Seus dados</h2>
            <button
              type="button"
              onClick={() => setEtapa("escolher")}
              className="text-xs text-noite-400 underline transition hover:text-noite-200"
            >
              voltar
            </button>
          </div>

          <div className="grid gap-3">
            <Campo
              rotulo="Nome completo"
              valor={form.nome}
              onChange={(v) => setForm({ ...form, nome: v })}
              autoComplete="name"
              required
            />
            <Campo
              rotulo="CPF"
              valor={form.cpf}
              onChange={(v) => setForm({ ...form, cpf: cpfMascara(v) })}
              inputMode="numeric"
              required
            />
            <Campo
              rotulo="E-mail"
              tipo="email"
              valor={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              autoComplete="email"
              required
            />
            <Campo
              rotulo="WhatsApp"
              valor={form.whatsapp}
              onChange={(v) => setForm({ ...form, whatsapp: v })}
              inputMode="tel"
              autoComplete="tel"
              required
            />
            <Campo
              rotulo="Data de nascimento"
              tipo="date"
              valor={form.nascimento}
              onChange={(v) => setForm({ ...form, nascimento: v })}
              required
              ajuda="A casa é 18+. Também é como a gente identifica aniversariante."
            />
          </div>

          <label className="mt-5 flex cursor-pointer gap-3 text-xs leading-relaxed text-noite-400">
            <input
              type="checkbox"
              checked={form.aceite}
              onChange={(e) => setForm({ ...form, aceite: e.target.checked })}
              className="mt-0.5 size-4 shrink-0 accent-[var(--color-rubi-600)]"
            />
            <span>
              Li e aceito os{" "}
              <a href="/termos" target="_blank" className="text-rubi-300 underline">
                termos de compra
              </a>
              , e confirmo que tenho 18 anos ou mais.
            </span>
          </label>

          <div className="mt-6 flex items-center justify-between border-t border-noite-800 pt-5">
            <div>
              <p className="text-xs text-noite-500">
                {quantidade}× {escolhido?.setor.nome}
              </p>
              <p className="text-sm text-noite-300">Total</p>
            </div>
            <span className="display text-2xl text-ouro-300">{reais(total)}</span>
          </div>

          <button
            type="submit"
            disabled={enviando || !form.aceite}
            className="mt-5 w-full rounded-card bg-rubi-600 py-4 font-bold tracking-wide text-white transition hover:bg-rubi-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {enviando ? "AGUARDE…" : "IR PARA O PAGAMENTO"}
          </button>
        </form>
      )}
    </div>
  );
}

function Campo({
  rotulo,
  valor,
  onChange,
  tipo = "text",
  ajuda,
  ...resto
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  ajuda?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "type">) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-noite-400">
        {rotulo}
      </span>
      <input
        {...resto}
        type={tipo}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none transition placeholder:text-noite-600 focus:border-rubi-600"
      />
      {ajuda && <span className="mt-1 block text-[11px] text-noite-500">{ajuda}</span>}
    </label>
  );
}
