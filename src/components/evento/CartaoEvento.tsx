import Link from "next/link";
import { dataLonga, diaDoMes, hora, mesCurto } from "@/lib/data";
import { reais } from "@/lib/utils";
import type { Evento, SetorAVenda } from "@/lib/types";

// Formatacao de data vive em `lib/data.ts`, sempre no fuso da casa.
// Re-exportado daqui porque meia duzia de telas ja importavam por
// este caminho.
export { dataLonga, hora } from "@/lib/data";

export function CartaoEvento({
  evento,
  setores,
}: {
  evento: Evento;
  setores: SetorAVenda[];
}) {
  const comPreco = setores.filter((s) => s.lote);
  const menor = comPreco.length
    ? Math.min(...comPreco.map((s) => s.lote!.precoCentavos))
    : null;
  const tudoEsgotado = setores.length > 0 && setores.every((s) => s.esgotado);
  const remarcado = evento.status === "remarcado";

  return (
    <Link
      href={`/evento/${evento.slug}`}
      className="group cartao flex gap-5 p-5 transition hover:border-rubi-700/70"
    >
      {/* O bloco de data faz as vezes do flyer enquanto a arte real
          nao entra pelo painel. */}
      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-md border border-noite-800 bg-noite-1000 py-3">
        <span className="display text-3xl leading-none text-ouro-400">
          {diaDoMes(evento.inicio)}
        </span>
        <span className="rotulo mt-1 text-[10px] tracking-[0.2em] text-noite-400">
          {mesCurto(evento.inicio).toLowerCase()}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="display truncate text-xl text-noite-50">{evento.nome}</h3>
          {remarcado && (
            <span className="rounded-pill bg-ouro-900 px-2 py-0.5 text-[10px] font-bold tracking-wider text-ouro-300">
              REMARCADO
            </span>
          )}
        </div>

        <p className="mt-1 text-sm text-noite-400">
          {dataLonga(evento.inicio)} · {hora(evento.inicio)}
        </p>

        {evento.atracoes.length > 0 && (
          <p className="mt-2 truncate text-xs tracking-wide text-noite-500">
            {evento.atracoes.join(" · ")}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          {tudoEsgotado ? (
            <span className="rounded-pill border border-noite-700 px-3 py-1 text-xs font-bold text-noite-500">
              ESGOTADO
            </span>
          ) : menor !== null ? (
            <span className="text-sm text-noite-300">
              a partir de{" "}
              <strong className="text-ouro-400">{reais(menor)}</strong>
            </span>
          ) : (
            <span className="text-sm text-noite-500">vendas em breve</span>
          )}

          <span className="text-xs font-semibold text-noite-400 transition group-hover:text-rubi-300">
            ver ingressos →
          </span>
        </div>
      </div>
    </Link>
  );
}
