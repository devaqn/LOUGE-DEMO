import Link from "next/link";
import { StatusDoEvento } from "@/components/admin/StatusDoEvento";
import { Flyer } from "@/components/evento/Flyer";
import { dataLonga } from "@/components/evento/CartaoEvento";
import { getDb } from "@/lib/db";
import { reais } from "@/lib/utils";

export const dynamic = "force-dynamic";

const CORES: Record<string, string> = {
  publicado: "bg-porta-verde-fundo text-porta-verde",
  rascunho: "bg-noite-800 text-noite-400",
  cancelado: "bg-rubi-900 text-rubi-300",
  remarcado: "bg-ouro-900 text-ouro-300",
  finalizado: "bg-noite-850 text-noite-500",
};

export default async function Eventos() {
  const db = getDb();
  const eventos = await db.eventos.listarTodos();

  const linhas = await Promise.all(
    eventos.map(async (evento) => {
      const ingressos = await db.ingressos.porEvento(evento.id);
      const validos = ingressos.filter((i) => i.status !== "estornado");
      return {
        evento,
        vendidos: validos.length,
        entraram: validos.filter((i) => i.checkinEm).length,
        faturamento: validos.reduce((s, i) => s + i.precoPagoCentavos, 0),
      };
    }),
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="display text-2xl text-noite-50">Eventos</h1>
        <Link
          href="/admin/eventos/novo"
          className="rounded-card bg-rubi-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-rubi-500"
        >
          + NOVO EVENTO
        </Link>
      </div>

      <div className="grid gap-3">
        {linhas.map(({ evento, vendidos, entraram, faturamento }) => (
          <div key={evento.id} className="cartao flex items-center gap-4 p-4">
            <Flyer
              url={evento.flyerUrl}
              nome={evento.nome}
              inicio={evento.inicio}
              tamanho="linha"
              className="w-14"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate font-bold text-noite-100">{evento.nome}</h2>
                <span
                  className={`rounded-pill px-2 py-0.5 text-[10px] font-bold uppercase ${
                    CORES[evento.status] ?? CORES.rascunho
                  }`}
                >
                  {evento.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-noite-500">
                {dataLonga(evento.inicio)} · {vendidos} vendido(s) ·{" "}
                {reais(faturamento)}
                {entraram > 0 && ` · ${entraram} entraram`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusDoEvento
                eventoId={evento.id}
                status={evento.status}
                vendidos={vendidos}
              />
              <Link
                href={`/evento/${evento.slug}`}
                target="_blank"
                className="text-xs font-semibold text-rubi-300 underline"
              >
                ver página
              </Link>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-noite-500">
        Evento novo nasce como <strong className="text-noite-300">rascunho</strong>{" "}
        e só aparece no site depois de publicado. Os eventos desta demonstração
        vieram semeados com os dados reais da casa.
      </p>
    </div>
  );
}
