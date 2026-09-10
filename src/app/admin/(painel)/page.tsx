import Link from "next/link";
import { dataLonga } from "@/components/evento/CartaoEvento";
import { aindaVaiAcontecer } from "@/lib/agora";
import { CASA } from "@/lib/casa";
import { getDb } from "@/lib/db";
import { reais } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Vendas() {
  const db = getDb();
  const eventos = await db.eventos.listarTodos();

  const proximo =
    eventos
      .filter((e) => e.status === "publicado" && aindaVaiAcontecer(e.fim))
      .sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;

  if (!proximo) {
    return (
      <p className="text-noite-400">
        Nenhum evento publicado com data futura.{" "}
        <Link href="/admin/eventos" className="text-rubi-300 underline">
          Ver eventos
        </Link>
      </p>
    );
  }

  const [ingressos, setores, pedidos, promotores] = await Promise.all([
    db.ingressos.porEvento(proximo.id),
    db.eventos.setores(proximo.id),
    db.pedidos.listar({ eventoId: proximo.id, status: "aprovado" }),
    db.promotores.listar(),
  ]);

  const validos = ingressos.filter((i) => i.status !== "estornado");
  const faturamento = validos.reduce((s, i) => s + i.precoPagoCentavos, 0);
  const cortesias = validos.filter((i) => i.origem !== "venda").length;
  const entraram = validos.filter((i) => i.checkinEm).length;

  const capacidade = proximo.capacidadeCasa ?? CASA.capacidade;
  const ocupacao = Math.min(100, Math.round((validos.length / capacidade) * 100));

  const porSetor = setores.map((s) => ({
    nome: s.nome,
    vendidos: validos.filter((i) => i.setorId === s.id).length,
    capacidade: s.capacidade,
  }));

  // Comissao a pagar por promoter: e a pergunta que a casa faz na
  // segunda-feira, e hoje ela e respondida contando print no
  // WhatsApp.
  const porPromoter = promotores
    .map((p) => {
      const meus = pedidos.filter((x) => x.promoterId === p.id);
      const bruto = meus.reduce((s, x) => s + x.totalCentavos, 0);
      return {
        nome: p.nome,
        slug: p.slug,
        pedidos: meus.length,
        bruto,
        comissao: Math.round((bruto * p.comissaoPct) / 100),
      };
    })
    .filter((p) => p.pedidos > 0)
    .sort((a, b) => b.bruto - a.bruto);

  return (
    <div className="space-y-8">
      <div>
        <p className="rotulo text-noite-500">Próximo evento</p>
        <h1 className="display mt-1 text-2xl text-noite-50">{proximo.nome}</h1>
        <p className="text-sm text-noite-400">{dataLonga(proximo.inicio)}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Numero rotulo="Ingressos vendidos" valor={String(validos.length)} />
        <Numero rotulo="Faturamento" valor={reais(faturamento)} destaque />
        <Numero rotulo="Cortesias" valor={String(cortesias)} />
        <Numero rotulo="Já entraram" valor={String(entraram)} />
      </div>

      <section className="cartao p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="rotulo">Lotação da casa</h2>
          <span className="text-sm text-noite-400">
            {validos.length} de {capacidade} · <strong>{ocupacao}%</strong>
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-pill bg-noite-800">
          <div
            className="h-full rounded-pill bg-rubi-600 transition-all"
            style={{ width: `${ocupacao}%` }}
          />
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {porSetor.map((s) => (
            <div key={s.nome} className="rounded-md border border-noite-800 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-noite-100">{s.nome}</span>
                <span className="text-xs text-noite-500">
                  {s.vendidos}/{s.capacidade}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-noite-800">
                <div
                  className="h-full bg-ouro-500"
                  style={{
                    width: `${Math.min(100, (s.vendidos / s.capacidade) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {porPromoter.length > 0 && (
        <section className="cartao p-5">
          <h2 className="rotulo mb-4">Comissão a pagar</h2>
          <div className="space-y-2">
            {porPromoter.map((p) => (
              <div
                key={p.slug}
                className="flex items-center justify-between border-b border-noite-850 pb-2 last:border-0"
              >
                <div>
                  <p className="text-sm font-semibold text-noite-100">{p.nome}</p>
                  <p className="text-xs text-noite-500">
                    {p.pedidos} venda(s) · {reais(p.bruto)}
                  </p>
                </div>
                <span className="font-semibold text-ouro-400">
                  {reais(p.comissao)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="cartao p-5">
        <h2 className="rotulo mb-4">Últimas vendas</h2>
        {pedidos.length === 0 ? (
          <p className="text-sm text-noite-500">Nenhuma venda ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-noite-500">
                  <th className="pb-2 font-medium">Comprador</th>
                  <th className="pb-2 font-medium">Qtd</th>
                  <th className="pb-2 text-right font-medium">Valor</th>
                </tr>
              </thead>
              <tbody>
                {pedidos.slice(0, 15).map((p) => (
                  <tr key={p.id} className="border-t border-noite-850">
                    <td className="py-2 text-noite-200">{p.comprador.nome}</td>
                    <td className="py-2 text-noite-400">{p.quantidade}</td>
                    <td className="py-2 text-right text-noite-200">
                      {reais(p.totalCentavos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Numero({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string;
  valor: string;
  destaque?: boolean;
}) {
  return (
    <div className="cartao p-4">
      <p className="text-[11px] uppercase tracking-wider text-noite-500">{rotulo}</p>
      <p
        className={`display mt-1.5 text-2xl ${
          destaque ? "text-ouro-400" : "text-noite-50"
        }`}
      >
        {valor}
      </p>
    </div>
  );
}
