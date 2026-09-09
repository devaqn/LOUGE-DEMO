import Link from "next/link";
import { Flyer } from "./Flyer";
import { reais } from "@/lib/utils";
import type { Evento, SetorAVenda } from "@/lib/types";

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const MESES = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];

/* ============================================================
   Uma data da agenda.

   Linha, nao cartao. Uma casa que faz evento toda semana tem uma
   AGENDA -- e agenda se le de cima para baixo, correndo o olho na
   data. Doze cartoes arredondados iguais viram parede; doze linhas
   com o dia grande na esquerda se lem em dois segundos.
============================================================ */

export function LinhaDeEvento({
  evento,
  setores,
}: {
  evento: Evento;
  setores: SetorAVenda[];
}) {
  const d = new Date(evento.inicio);
  const comPreco = setores.filter((s) => s.lote);
  const menor = comPreco.length
    ? Math.min(...comPreco.map((s) => s.lote!.precoCentavos))
    : null;
  const esgotado = setores.length > 0 && setores.every((s) => s.esgotado);

  // Escassez só quando é verdade: contador inflado é mentira que o
  // cliente descobre na hora que compra assim mesmo.
  const quaseAcabando = comPreco.some((s) => s.disponiveis > 0 && s.disponiveis <= 20);

  return (
    <Link
      href={`/evento/${evento.slug}`}
      className="group relative flex items-center gap-4 border-b border-noite-850 py-5 transition-colors hover:bg-noite-950/70 sm:gap-5"
    >
      {/* Filete vermelho que cresce no hover -- o unico enfeite da
          linha, e ele indica direcao. */}
      <span className="absolute left-0 top-0 h-full w-0.5 origin-top scale-y-0 bg-rubi-600 transition-transform duration-300 group-hover:scale-y-100" />

      <Flyer
        url={evento.flyerUrl}
        nome={evento.nome}
        inicio={evento.inicio}
        tamanho="linha"
        className="ml-3 w-16 sm:w-[72px]"
      />

      <div className="w-12 shrink-0 sm:w-14">
        <p className="display text-3xl leading-none text-noite-50 sm:text-4xl">
          {String(d.getDate()).padStart(2, "0")}
        </p>
        <p className="mt-0.5 text-[10px] font-bold tracking-[0.16em] text-rubi-500">
          {MESES[d.getMonth()]}
        </p>
        <p className="text-[10px] tracking-[0.16em] text-noite-600">
          {DIAS[d.getDay()]}
        </p>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="display truncate text-xl leading-tight text-noite-50 sm:text-2xl">
            {evento.nome}
          </h3>
          {evento.status === "remarcado" && (
            <span className="rounded-pill bg-ouro-900 px-2 py-0.5 text-[10px] font-bold tracking-wider text-ouro-300">
              NOVA DATA
            </span>
          )}
        </div>

        {evento.atracoes.length > 0 && (
          <p className="mt-1.5 truncate text-xs uppercase tracking-[0.14em] text-noite-500">
            {evento.atracoes.join("  ·  ")}
          </p>
        )}
      </div>

      <div className="shrink-0 text-right">
        {esgotado ? (
          <span className="text-xs font-bold tracking-wider text-noite-600">
            ESGOTADO
          </span>
        ) : menor !== null ? (
          <>
            <p className="display text-lg text-ouro-400 sm:text-xl">
              {reais(menor)}
            </p>
            {quaseAcabando && (
              <p className="mt-0.5 text-[10px] font-bold tracking-wider text-rubi-400">
                ÚLTIMOS
              </p>
            )}
          </>
        ) : (
          <span className="text-xs text-noite-600">em breve</span>
        )}
      </div>
    </Link>
  );
}
