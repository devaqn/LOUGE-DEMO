import { Flyer } from "@/components/evento/Flyer";
import { codigoLegivel } from "@/lib/qr";
import { reais } from "@/lib/utils";
import type { Evento, Ingresso } from "@/lib/types";
import { dataLonga, hora } from "@/components/evento/CartaoEvento";

/* ============================================================
   O ingresso na tela.

   O QR vem pronto do servidor como SVG: nada de biblioteca de
   geracao no pacote do cliente, e a imagem continua na tela depois
   que a pagina carregou -- inclusive com o celular sem sinal
   dentro da fila.
============================================================ */

export function CartaoIngresso({
  ingresso,
  evento,
  setorNome,
  svgDoQr,
  numero,
  total,
}: {
  ingresso: Ingresso;
  evento: Evento;
  setorNome: string;
  svgDoQr: string;
  numero: number;
  total: number;
}) {
  const usado = ingresso.status === "usado";
  const morto = ingresso.status === "estornado" || ingresso.status === "cancelado";

  return (
    <article data-ingresso className="cartao relative overflow-hidden">
      <div className="border-b border-noite-800 bg-noite-950 px-5 py-4">
        <div className="flex items-start gap-3">
          <Flyer
            url={evento.flyerUrl}
            nome={evento.nome}
            inicio={evento.inicio}
            tamanho="linha"
            className="w-12"
          />
          <div className="min-w-0 flex-1">
            <p className="rotulo text-noite-500">
              {dataLonga(evento.inicio)} · {hora(evento.inicio)}
            </p>
            <h2 className="display mt-1 truncate text-xl text-noite-50">
              {evento.nome}
            </h2>
          </div>
          {total > 1 && (
            <span className="shrink-0 rounded-pill border border-noite-700 px-2.5 py-1 text-[10px] font-bold text-noite-400">
              {numero}/{total}
            </span>
          )}
        </div>
      </div>

      {/* Passa uma vez, no carregamento, e some. Ver EntradaDoIngresso. */}
      <span
        aria-hidden
        data-brilho
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1/3 -skew-x-12 opacity-0"
        style={{
          background:
            "linear-gradient(90deg, transparent, rgba(231,206,143,0.16), transparent)",
        }}
      />

      <div className="flex flex-col items-center px-5 py-7">
        <div className="relative">
          {/* O QR fica em fundo BRANCO sempre. Camera de celular
              barato erra muito em QR invertido, e a porta nao e
              lugar para descobrir isso. */}
          <div
            className={`rounded-lg bg-white p-3 transition ${
              usado || morto ? "opacity-25" : ""
            }`}
            dangerouslySetInnerHTML={{ __html: svgDoQr }}
          />

          {(usado || morto) && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span
                className={`display -rotate-12 rounded-md border-4 px-4 py-2 text-2xl ${
                  morto
                    ? "border-rubi-500 text-rubi-400"
                    : "border-noite-400 text-noite-300"
                }`}
              >
                {morto ? "CANCELADO" : "UTILIZADO"}
              </span>
            </div>
          )}
        </div>

        <p className="mt-4 font-mono text-sm tracking-[0.2em] text-noite-400">
          {codigoLegivel(ingresso.codigo)}
        </p>

        {ingresso.aniversariante && (
          <span className="mt-3 rounded-pill bg-ouro-900 px-3 py-1 text-xs font-bold text-ouro-300">
            🎂 ANIVERSARIANTE
          </span>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-px border-t border-noite-800 bg-noite-800 text-center">
        <Dado rotulo="Titular" valor={ingresso.titular.split(" ")[0]} />
        <Dado rotulo="Setor" valor={setorNome} />
        <Dado
          rotulo="Valor"
          valor={
            ingresso.precoPagoCentavos === 0
              ? "Cortesia"
              : reais(ingresso.precoPagoCentavos)
          }
        />
      </dl>

      {usado && ingresso.checkinEm && (
        <p className="bg-noite-950 px-5 py-3 text-center text-xs text-noite-500">
          Entrada registrada às {hora(ingresso.checkinEm)}
          {ingresso.checkinPorta && ` · ${ingresso.checkinPorta}`}
        </p>
      )}
    </article>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="bg-noite-900 px-2 py-3">
      <dt className="text-[10px] uppercase tracking-wider text-noite-500">
        {rotulo}
      </dt>
      <dd className="mt-1 truncate text-sm font-semibold text-noite-100">{valor}</dd>
    </div>
  );
}
