"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { criarEventoAction, type Resultado } from "@/app/admin/actions";

/* ============================================================
   Cadastro de evento.

   O formulario NAO nasce em branco. A casa faz festa toda semana
   com a MESMA estrutura -- FRONT e CAMAROTE OPEN BAR, dois lotes
   cada -- entao o modelo ja vem montado e o que muda de verdade
   (nome, data, atracao, preco) fica no topo.

   Formulario em branco obrigaria a remontar setor e lote toda
   sexta-feira, e e ai que aparece o erro de digitacao que vende
   camarote pelo preco da pista.
============================================================ */

interface Lote {
  nome: string;
  preco: number;
  capacidade: number;
}
interface Setor {
  nome: string;
  capacidade: number;
  exigeDocumento: boolean;
  lotes: Lote[];
}

const MODELO_DA_CASA: Setor[] = [
  {
    nome: "FRONT",
    capacidade: 650,
    exigeDocumento: false,
    lotes: [
      { nome: "LOTE PROMO", preco: 50, capacidade: 250 },
      { nome: "2º LOTE", preco: 70, capacidade: 400 },
    ],
  },
  {
    nome: "CAMAROTE OPEN BAR",
    capacidade: 150,
    // Onde a fraude de print compensa: o scanner mostra "conferir
    // documento" na tela verde.
    exigeDocumento: true,
    lotes: [
      { nome: "LOTE PROMO", preco: 120, capacidade: 60 },
      { nome: "2º LOTE", preco: 150, capacidade: 90 },
    ],
  },
];

export function NovoEvento({
  capacidadePadrao,
  inicioPadrao,
  fimPadrao,
}: {
  capacidadePadrao: number;
  /** Ja vem no formato do `datetime-local`, calculado no servidor
   *  com o fuso da casa -- ver a pagina que renderiza este form. */
  inicioPadrao: string;
  fimPadrao: string;
}) {
  const [estado, acao] = useActionState<Resultado | null, FormData>(
    criarEventoAction,
    null,
  );

  const [nome, setNome] = useState("");
  const [subtitulo, setSubtitulo] = useState("");
  const [inicio, setInicio] = useState(inicioPadrao);
  const [fim, setFim] = useState(fimPadrao);
  const [atracoes, setAtracoes] = useState("");
  const [descricao, setDescricao] = useState("");
  const [capacidadeCasa, setCapacidadeCasa] = useState(capacidadePadrao);
  const [setores, setSetores] = useState<Setor[]>(MODELO_DA_CASA);
  const [previa, setPrevia] = useState<string | null>(null);

  function alterarLote(iS: number, iL: number, campo: keyof Lote, valor: string) {
    setSetores((antes) =>
      antes.map((s, a) =>
        a !== iS
          ? s
          : {
              ...s,
              lotes: s.lotes.map((l, b) =>
                b !== iL
                  ? l
                  : { ...l, [campo]: campo === "nome" ? valor : Number(valor) },
              ),
            },
      ),
    );
  }

  function alterarSetor(iS: number, campo: keyof Setor, valor: string | boolean) {
    setSetores((antes) =>
      antes.map((s, a) =>
        a !== iS
          ? s
          : {
              ...s,
              [campo]:
                campo === "capacidade"
                  ? Number(valor)
                  : campo === "exigeDocumento"
                    ? Boolean(valor)
                    : valor,
            },
      ),
    );
  }

  const somaSetores = setores.reduce((s, x) => s + x.capacidade, 0);

  return (
    <form
      action={acao}
      className="max-w-2xl space-y-6"
      onSubmit={(e) => {
        // O payload viaja como um campo JSON: setores e lotes sao
        // aninhados, e montar isso com nomes de campo no FormData
        // vira uma gambiarra de `setores[0][lotes][1][preco]`.
        const dados = e.currentTarget.elements.namedItem(
          "payload",
        ) as HTMLInputElement;
        dados.value = JSON.stringify({
          nome,
          subtitulo: subtitulo.trim() || null,
          inicio: new Date(inicio).toISOString(),
          fim: new Date(fim).toISOString(),
          capacidadeCasa,
          atracoes: atracoes
            .split("\n")
            .map((a) => a.trim())
            .filter(Boolean),
          descricao: descricao.trim() || null,
          setores,
        });
      }}
    >
      <input type="hidden" name="payload" />

      {/* ---------------- o que muda toda semana ---------------- */}
      <section className="cartao space-y-4 p-5">
        <h2 className="rotulo">O evento</h2>

        <Campo rotulo="Nome" valor={nome} onChange={setNome} obrigatorio
          dica="Como aparece no flyer. Ex: ANIVERSÁRIO DA 18K" />
        <Campo rotulo="Subtítulo (opcional)" valor={subtitulo} onChange={setSubtitulo}
          dica="Ex: 10 anos de Lounge" />

        <div className="grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Começa" tipo="datetime-local" valor={inicio} onChange={setInicio} obrigatorio />
          <Campo rotulo="Termina" tipo="datetime-local" valor={fim} onChange={setFim} obrigatorio />
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Line-up
          </span>
          <textarea
            value={atracoes}
            onChange={(e) => setAtracoes(e.target.value)}
            rows={4}
            placeholder={"LELE JP\nJÚNIOR SANTOS"}
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          />
          <span className="mt-1 block text-[11px] text-noite-500">
            Uma atração por linha, na ordem em que aparecem no flyer.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Descrição (opcional)
          </span>
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          />
        </label>
      </section>

      {/* ---------------- flyer ---------------- */}
      <section className="cartao space-y-3 p-5">
        <h2 className="rotulo">Flyer</h2>
        <p className="text-xs leading-relaxed text-noite-400">
          Quadrado, como vocês postam no Instagram. Ele vira a capa do site e a
          imagem que aparece quando alguém manda o link no WhatsApp.
        </p>

        <input
          type="file"
          name="flyer"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setPrevia(f ? URL.createObjectURL(f) : null);
          }}
          className="block w-full text-sm text-noite-300 file:mr-3 file:rounded-md file:border-0 file:bg-noite-800 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-noite-100"
        />

        {previa && (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previa}
              alt="Prévia do flyer"
              className="mt-2 aspect-square w-40 rounded-card border border-noite-800 object-cover"
            />
            <p className="mt-2 text-[11px] text-ouro-400">
              Confira: a data escrita na arte precisa bater com a data acima.
            </p>
          </div>
        )}
      </section>

      {/* ---------------- setores e lotes ---------------- */}
      <section className="cartao space-y-5 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="rotulo">Setores e lotes</h2>
          <span className="text-[11px] text-noite-500">modelo da casa</span>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            Lotação da casa
          </span>
          <input
            type="number"
            min={1}
            value={capacidadeCasa}
            onChange={(e) => setCapacidadeCasa(Number(e.target.value))}
            className="w-40 rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
          />
          <span className="mt-1 block text-[11px] text-noite-500">
            O teto que impede vender mais gente do que cabe dentro. Use o número
            do alvará.
          </span>
        </label>

        {setores.map((setor, iS) => (
          <div key={iS} className="rounded-card border border-noite-800 p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_7rem]">
              <Campo
                rotulo="Setor"
                valor={setor.nome}
                onChange={(v) => alterarSetor(iS, "nome", v)}
                obrigatorio
              />
              <Campo
                rotulo="Capacidade"
                tipo="number"
                valor={String(setor.capacidade)}
                onChange={(v) => alterarSetor(iS, "capacidade", v)}
                obrigatorio
              />
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-noite-300">
              <input
                type="checkbox"
                checked={setor.exigeDocumento}
                onChange={(e) => alterarSetor(iS, "exigeDocumento", e.target.checked)}
                className="size-4 accent-[var(--color-rubi-600)]"
              />
              Conferir documento na porta
            </label>

            <div className="mt-4 space-y-2 border-t border-noite-850 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-noite-500">
                Lotes — o seguinte entra quando a cota do anterior esgota
              </p>
              {setor.lotes.map((lote, iL) => (
                <div key={iL} className="grid gap-2 sm:grid-cols-[1fr_6rem_6rem]">
                  <input
                    value={lote.nome}
                    onChange={(e) => alterarLote(iS, iL, "nome", e.target.value)}
                    placeholder="Nome do lote"
                    className="rounded-md border border-noite-700 bg-noite-1000 px-3 py-2 text-sm text-noite-50 outline-none focus:border-rubi-600"
                  />
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-noite-500">
                      R$
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={lote.preco}
                      onChange={(e) => alterarLote(iS, iL, "preco", e.target.value)}
                      className="w-full rounded-md border border-noite-700 bg-noite-1000 py-2 pl-9 pr-2 text-sm text-noite-50 outline-none focus:border-rubi-600"
                    />
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={lote.capacidade}
                    onChange={(e) => alterarLote(iS, iL, "capacidade", e.target.value)}
                    placeholder="qtd"
                    className="rounded-md border border-noite-700 bg-noite-1000 px-3 py-2 text-sm text-noite-50 outline-none focus:border-rubi-600"
                  />
                </div>
              ))}

              <p className="pt-1 text-[11px] text-noite-500">
                Os lotes somam{" "}
                <strong
                  className={
                    setor.lotes.reduce((s, l) => s + l.capacidade, 0) > setor.capacidade
                      ? "text-rubi-400"
                      : "text-noite-300"
                  }
                >
                  {setor.lotes.reduce((s, l) => s + l.capacidade, 0)}
                </strong>{" "}
                de {setor.capacidade} lugares do setor.
              </p>
            </div>
          </div>
        ))}

        <p className="text-[11px] leading-relaxed text-noite-500">
          Os setores somam <strong className="text-noite-300">{somaSetores}</strong>{" "}
          lugares. Passar da lotação da casa é normal — pista e camarote são
          montados assim. Quem segura o total é o teto da casa, na hora da venda.
        </p>
      </section>

      {estado?.erro && (
        <p className="rounded-card border border-rubi-800 bg-rubi-900/20 p-3 text-sm text-rubi-300">
          {estado.erro}
        </p>
      )}
      {estado?.mensagem && (
        <p className="rounded-card border border-porta-verde bg-porta-verde-fundo p-3 text-sm text-porta-verde">
          {estado.mensagem}
        </p>
      )}

      <Enviar />

      <p className="text-center text-[11px] text-noite-500">
        O evento nasce como <strong>rascunho</strong> — não aparece no site até
        você publicar.
      </p>
    </form>
  );
}

function Campo({
  rotulo,
  valor,
  onChange,
  tipo = "text",
  dica,
  obrigatorio,
}: {
  rotulo: string;
  valor: string;
  onChange: (v: string) => void;
  tipo?: string;
  dica?: string;
  obrigatorio?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-noite-400">
        {rotulo}
      </span>
      <input
        type={tipo}
        value={valor}
        required={obrigatorio}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-2.5 text-noite-50 outline-none focus:border-rubi-600"
      />
      {dica && <span className="mt-1 block text-[11px] text-noite-500">{dica}</span>}
    </label>
  );
}

function Enviar() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-card bg-rubi-600 py-4 font-bold tracking-wide text-white transition hover:bg-rubi-500 disabled:opacity-50"
    >
      {pending ? "CRIANDO…" : "CRIAR EVENTO"}
    </button>
  );
}
