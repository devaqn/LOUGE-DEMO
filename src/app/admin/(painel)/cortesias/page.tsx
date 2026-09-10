import { EmitirCortesia } from "@/components/admin/EmitirCortesia";
import { dataLonga } from "@/components/evento/CartaoEvento";
import { aindaVaiAcontecer } from "@/lib/agora";
import { getDb } from "@/lib/db";
import { codigoLegivel } from "@/lib/qr";

export const dynamic = "force-dynamic";

export default async function Cortesias() {
  const db = getDb();
  const eventos = (await db.eventos.listarPublicados()).filter(
    (e) => aindaVaiAcontecer(e.fim),
  );

  const opcoes = await Promise.all(
    eventos.map(async (evento) => ({
      evento,
      setores: (await db.eventos.aVenda(evento.id))
        .filter((s) => s.lote)
        .map((s) => ({ nome: s.setor.nome, loteId: s.lote!.id })),
    })),
  );

  // As cortesias ja emitidas, para a casa saber quanto deu de graca.
  const emitidas = (
    await Promise.all(
      eventos.map(async (evento) => {
        const ingressos = await db.ingressos.porEvento(evento.id);
        const setores = await db.eventos.setores(evento.id);
        const nome = new Map(setores.map((s) => [s.id, s.nome]));
        return ingressos
          .filter((i) => i.origem !== "venda")
          .map((i) => ({ ingresso: i, evento, setor: nome.get(i.setorId) ?? "—" }));
      }),
    )
  ).flat();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-2xl text-noite-50">Cortesias</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-noite-400">
          Gera um ingresso com QR igual ao pago, valor zero.{" "}
          <strong className="text-noite-200">A cortesia ocupa lugar</strong> — não
          ocupar seria vender de novo um espaço que a casa já deu.
        </p>
      </div>

      <EmitirCortesia opcoes={opcoes} />

      <section className="cartao p-5">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="rotulo">Já emitidas</h2>
          <span className="text-xs text-noite-500">{emitidas.length} no total</span>
        </div>

        {emitidas.length === 0 ? (
          <p className="text-sm text-noite-500">Nenhuma cortesia emitida.</p>
        ) : (
          <div className="space-y-1">
            {emitidas.map(({ ingresso, evento, setor }) => (
              <div
                key={ingresso.id}
                className="flex items-center justify-between border-b border-noite-850 py-2 text-sm last:border-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-noite-200">
                    {ingresso.titular}
                    {ingresso.aniversariante && " 🎂"}
                  </p>
                  <p className="text-xs text-noite-500">
                    {evento.nome} · {setor} · {dataLonga(evento.inicio)}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-noite-500">
                  {codigoLegivel(ingresso.codigo)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
