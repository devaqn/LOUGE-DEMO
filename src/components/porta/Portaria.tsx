"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Leitor } from "./Leitor";
import { agoraCorrigido, decidir, desvioDoRelogio, type Decisao } from "@/lib/checkin";
import { codigoLegivel } from "@/lib/qr";
import {
  enfileirar,
  esquecerTudo,
  guardarRoster,
  lerFila,
  lerRoster,
  limparFila,
  marcarUsadoLocalmente,
  tamanhoDaFila,
} from "@/lib/porta-armazem";
import type { Evento, Roster, RosterItem } from "@/lib/types";

/* ============================================================
   A portaria.

   Tudo que decide entrada roda NESTE arquivo, no celular. A rede
   e um bonus: quando existe, sobe a fila e atualiza a lista;
   quando nao existe, a porta continua andando.
============================================================ */

const RECARGA_MS = 60_000;

export function Portaria({
  eventos,
  operador,
  dispositivo,
}: {
  eventos: Evento[];
  operador: string;
  dispositivo: string;
}) {
  const [roster, setRoster] = useState<Roster | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [decisao, setDecisao] = useState<Decisao | null>(null);
  const [pendentes, setPendentes] = useState(0);
  const [online, setOnline] = useState(true);
  const [busca, setBusca] = useState("");
  const [mostrarBusca, setMostrarBusca] = useState(false);
  const desvio = useRef(0);

  const lista = useMemo(
    () => new Map((roster?.itens ?? []).map((i) => [i.codigo, i])),
    [roster],
  );

  // ----------------------------------------------------------
  // Lista e fila
  // ----------------------------------------------------------

  const baixarRoster = useCallback(async (eventoId: string) => {
    setCarregando(true);
    try {
      const r = await fetch(`/api/porta/roster?evento=${eventoId}`, {
        cache: "no-store",
      });
      if (!r.ok) throw new Error();
      const novo: Roster = await r.json();
      // Mede o desvio do relogio ANTES de qualquer leitura: e ele que
      // decide quem entrou primeiro quando dois aparelhos leem o
      // mesmo print offline.
      desvio.current = desvioDoRelogio(novo.servidorEm);
      await guardarRoster(novo);
      setRoster(novo);
    } catch {
      toast.error("Não deu para baixar a lista. Verifique o sinal.");
    } finally {
      setCarregando(false);
    }
  }, []);

  const sincronizar = useCallback(async () => {
    const fila = await lerFila();
    if (fila.length === 0) return;
    const eventoId = (await lerRoster())?.eventoId;
    if (!eventoId) return;

    try {
      const r = await fetch("/api/porta/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventoId, leituras: fila }),
      });
      if (!r.ok) return;
      const resultado = await r.json();
      // So limpa o que o servidor confirmou ter recebido.
      await limparFila(fila.map((l) => l.id));
      setPendentes(await tamanhoDaFila());
      if (resultado.incidentes?.length) {
        toast.warning(
          `${resultado.incidentes.length} ingresso(s) lidos mais de uma vez.`,
        );
      }
    } catch {
      // Sem rede: a fila fica onde esta e tenta de novo depois.
    }
  }, []);

  // Retoma o estado ao abrir: o Android mata a aba por memoria numa
  // noite longa, e o operador nao pode perder a lista nem a fila.
  useEffect(() => {
    void (async () => {
      const guardado = await lerRoster();
      if (guardado) {
        setRoster(guardado);
        desvio.current = desvioDoRelogio(guardado.servidorEm);
      }
      setPendentes(await tamanhoDaFila());
    })();
  }, []);

  useEffect(() => {
    const mudou = () => setOnline(navigator.onLine);
    mudou();
    window.addEventListener("online", mudou);
    window.addEventListener("offline", mudou);
    return () => {
      window.removeEventListener("online", mudou);
      window.removeEventListener("offline", mudou);
    };
  }, []);

  // Sobe a fila no primeiro sinal que aparecer -- e o que encurta a
  // janela em que uma duplicata offline passa despercebida.
  useEffect(() => {
    if (online) void sincronizar();
  }, [online, sincronizar]);

  useEffect(() => {
    if (!roster) return;
    const t = setInterval(() => {
      if (!navigator.onLine) return;
      void sincronizar();
      void baixarRoster(roster.eventoId);
    }, RECARGA_MS);
    return () => clearInterval(t);
  }, [roster, sincronizar, baixarRoster]);

  // ----------------------------------------------------------
  // Leitura
  // ----------------------------------------------------------

  const registrar = useCallback(
    async (d: Decisao, forcado: boolean) => {
      if (!roster || !d.codigo) return;
      const lidoEm = agoraCorrigido(desvio.current);

      await enfileirar({
        id: crypto.randomUUID(),
        codigo: d.codigo,
        dispositivo,
        operador,
        lidoEmDispositivo: new Date().toISOString(),
        lidoEm,
        resultado: forcado ? "fora_da_lista" : d.resultado,
      });

      if (d.veredito === "liberado") {
        await marcarUsadoLocalmente(d.codigo, lidoEm);
        setRoster(await lerRoster());
      }

      setPendentes(await tamanhoDaFila());
      if (navigator.onLine) void sincronizar();
    },
    [roster, dispositivo, operador, sincronizar],
  );

  const processar = useCallback(
    async (texto: string) => {
      if (!roster || decisao) return;

      const d = await decidir(texto, roster.chaveEvento, roster.eventoRef, lista);

      // Amarelo com sinal: pergunta ao servidor antes de incomodar o
      // operador. Ingresso vendido ha dois minutos vira verde aqui.
      let final = d;
      if (d.veredito === "fora_da_lista" && navigator.onLine && d.codigo) {
        try {
          const r = await fetch(`/api/porta/consultar?codigo=${d.codigo}`, {
            cache: "no-store",
          });
          const dados = await r.json();
          if (dados.achado) {
            const item = dados.item as RosterItem;
            const comItem = new Map(lista);
            comItem.set(item.codigo, item);
            final = await decidir(texto, roster.chaveEvento, roster.eventoRef, comItem);
          }
        } catch {
          // Sem resposta: fica o amarelo mesmo.
        }
      }

      vibrar(final.cor);
      setDecisao(final);
      if (final.veredito !== "fora_da_lista") await registrar(final, false);
    },
    [roster, decisao, lista, registrar],
  );

  const achados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (termo.length < 2) return [];
    return (roster?.itens ?? [])
      .filter(
        (i) =>
          i.titular.toLowerCase().includes(termo) ||
          i.codigo.toLowerCase().includes(termo.replace(/\s/g, "")),
      )
      .slice(0, 12);
  }, [busca, roster]);

  // ----------------------------------------------------------
  // Telas
  // ----------------------------------------------------------

  if (!roster) {
    return (
      <div className="mx-auto max-w-md px-5 py-10">
        <h1 className="display text-2xl text-noite-50">Escolha o evento</h1>
        <p className="mt-2 text-sm text-noite-400">
          A lista é baixada agora, para a porta funcionar mesmo sem sinal depois.
        </p>
        <div className="mt-6 grid gap-3">
          {eventos.map((e) => (
            <button
              key={e.id}
              onClick={() => void baixarRoster(e.id)}
              disabled={carregando}
              className="cartao p-4 text-left transition hover:border-rubi-600 disabled:opacity-50"
            >
              <p className="font-bold text-noite-100">{e.nome}</p>
              <p className="mt-1 text-xs text-noite-500">
                {new Date(e.inicio).toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "long",
                })}
              </p>
            </button>
          ))}
        </div>
        {carregando && (
          <p className="mt-6 text-center text-sm text-ouro-400">baixando a lista…</p>
        )}
      </div>
    );
  }

  const entraram = roster.itens.filter((i) => i.checkinEm).length;

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-6 pt-4">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-noite-100">
            {roster.eventoNome}
          </p>
          {/* O operador precisa VER se a lista esta velha -- e o
              unico jeito de ele desconfiar de um vermelho errado. */}
          <p className="text-[11px] text-noite-500">
            lista de{" "}
            {new Date(roster.geradoEm).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {roster.itens.length} ingressos
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-bold tabular-nums text-ouro-400">
            {entraram}
            <span className="text-noite-600">/{roster.itens.length}</span>
          </p>
          <p className="text-[11px] text-noite-500">entraram</p>
        </div>
      </header>

      <div className="mb-3 flex items-center gap-2 text-[11px]">
        <span
          className={`rounded-pill px-2 py-1 font-semibold ${
            online
              ? "bg-porta-verde-fundo text-porta-verde"
              : "bg-porta-ambar-fundo text-porta-ambar"
          }`}
        >
          {online ? "online" : "sem sinal"}
        </span>
        {pendentes > 0 && (
          <span className="rounded-pill bg-noite-800 px-2 py-1 text-noite-300">
            {pendentes} para enviar
          </span>
        )}
        <button
          onClick={() => setMostrarBusca((v) => !v)}
          className="ml-auto rounded-pill border border-noite-700 px-3 py-1 text-noite-300"
        >
          buscar por nome
        </button>
      </div>

      {mostrarBusca ? (
        <div className="flex-1">
          <input
            autoFocus
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou código do ingresso"
            className="w-full rounded-card border border-noite-700 bg-noite-1000 px-4 py-3 text-noite-50 outline-none focus:border-rubi-600"
          />
          <p className="mt-2 text-[11px] text-noite-500">
            Para quando o celular do cliente morreu ou o QR não lê.
          </p>
          <div className="mt-4 grid gap-2">
            {achados.map((i) => (
              <button
                key={i.codigo}
                onClick={() => {
                  const d: Decisao = i.checkinEm
                    ? {
                        veredito: "ja_usado",
                        titulo: "JÁ UTILIZADO",
                        detalhe: `${i.titular} — entrou às ${new Date(
                          i.checkinEm,
                        ).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}.`,
                        cor: "vermelho",
                        item: i,
                        codigo: i.codigo,
                        permiteForcar: false,
                        resultado: "duplicado",
                      }
                    : {
                        veredito: "liberado",
                        titulo: "PODE ENTRAR",
                        detalhe: i.titular,
                        cor: "verde",
                        item: i,
                        codigo: i.codigo,
                        permiteForcar: false,
                        resultado: "liberado",
                      };
                  vibrar(d.cor);
                  setDecisao(d);
                  void registrar(d, false);
                  setBusca("");
                  setMostrarBusca(false);
                }}
                className="cartao flex items-center justify-between p-3 text-left"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-noite-100">
                    {i.titular}
                  </p>
                  <p className="font-mono text-[11px] text-noite-500">
                    {codigoLegivel(i.codigo)} · {i.setor}
                  </p>
                </div>
                {i.checkinEm && (
                  <span className="shrink-0 text-[11px] font-bold text-rubi-400">
                    JÁ ENTROU
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Leitor onLeitura={(t) => void processar(t)} pausado={decisao !== null} />
      )}

      {decisao && (
        <Resultado
          decisao={decisao}
          onFechar={() => setDecisao(null)}
          onForcar={async () => {
            await registrar(decisao, true);
            setDecisao(null);
            toast.success("Entrada liberada e marcada para conferência.");
          }}
        />
      )}

      <button
        onClick={async () => {
          if (pendentes > 0) {
            toast.error(`Ainda há ${pendentes} leitura(s) para enviar.`);
            return;
          }
          await esquecerTudo();
          setRoster(null);
        }}
        className="mt-4 text-center text-[11px] text-noite-600 underline"
      >
        trocar de evento
      </button>
    </div>
  );
}

/** Vibracao curta = ok, longa dupla = problema. O seguranca sente a
 *  resposta sem tirar os olhos da fila. */
function vibrar(cor: Decisao["cor"]) {
  if (typeof navigator === "undefined" || !navigator.vibrate) return;
  navigator.vibrate(cor === "verde" ? 60 : cor === "ambar" ? [40, 60, 40] : [90, 70, 90]);
}

function Resultado({
  decisao,
  onFechar,
  onForcar,
}: {
  decisao: Decisao;
  onFechar: () => void;
  onForcar: () => void;
}) {
  // Fecha sozinho no verde: a fila nao pode esperar o seguranca
  // tocar na tela a cada pessoa.
  useEffect(() => {
    if (decisao.cor !== "verde") return;
    const t = setTimeout(onFechar, 1400);
    return () => clearTimeout(t);
  }, [decisao, onFechar]);

  const fundo = {
    verde: "bg-porta-verde-fundo",
    vermelho: "bg-porta-vermelho-fundo",
    ambar: "bg-porta-ambar-fundo",
  }[decisao.cor];

  const cor = {
    verde: "text-porta-verde",
    vermelho: "text-porta-vermelho",
    ambar: "text-porta-ambar",
  }[decisao.cor];

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      onClick={decisao.cor === "verde" ? onFechar : undefined}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-center ${fundo}`}
    >
      <p className={`display text-5xl leading-tight ${cor}`}>{decisao.titulo}</p>
      <p className="mt-4 max-w-xs text-lg text-noite-100">{decisao.detalhe}</p>

      {decisao.item && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-pill bg-black/35 px-3 py-1 text-sm font-semibold text-white">
            {decisao.item.setor}
          </span>
          {decisao.item.aniversariante && (
            <span className="rounded-pill bg-ouro-500 px-3 py-1 text-sm font-bold text-noite-1000">
              🎂 ANIVERSARIANTE
            </span>
          )}
          {decisao.item.exigeDocumento && (
            <span className="rounded-pill bg-black/35 px-3 py-1 text-sm font-semibold text-white">
              CONFERIR DOCUMENTO
            </span>
          )}
        </div>
      )}

      {decisao.codigo && (
        <p className="mt-6 font-mono text-xs tracking-[0.2em] text-white/45">
          {codigoLegivel(decisao.codigo)}
        </p>
      )}

      <div className="mt-10 flex w-full max-w-xs flex-col gap-3">
        {decisao.permiteForcar && (
          <button
            onClick={onForcar}
            className="rounded-card bg-white py-4 font-bold text-noite-1000"
          >
            LIBERAR MESMO ASSIM
          </button>
        )}
        <button
          onClick={onFechar}
          className="rounded-card border border-white/25 py-4 font-bold text-white"
        >
          {decisao.cor === "verde" ? "PRÓXIMO" : "FECHAR"}
        </button>
      </div>
    </div>
  );
}
