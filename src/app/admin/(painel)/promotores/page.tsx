import { CASA } from "@/lib/casa";
import { getDb } from "@/lib/db";
import { reais } from "@/lib/utils";
import { NovoPromoter } from "@/components/admin/NovoPromoter";

export const dynamic = "force-dynamic";

export default async function Promotores() {
  const db = getDb();
  const promotores = await db.promotores.listar();

  const linhas = await Promise.all(
    promotores.map(async (p) => {
      const pedidos = (await db.pedidos.porPromoter(p.id)).filter(
        (x) => x.status === "aprovado",
      );
      const bruto = pedidos.reduce((s, x) => s + x.totalCentavos, 0);
      return {
        promoter: p,
        vendas: pedidos.length,
        bruto,
        comissao: Math.round((bruto * p.comissaoPct) / 100),
      };
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-2xl text-noite-50">Promotores</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-noite-400">
          Cada promoter ganha um link próprio. Quem comprar por ele fica
          carimbado no pedido — a conta do que ele vendeu e do que tem a receber
          sai sozinha, sem contar print no WhatsApp.
        </p>
      </div>

      <NovoPromoter />

      <div className="grid gap-3">
        {linhas.map(({ promoter, vendas, bruto, comissao }) => (
          <div key={promoter.id} className="cartao p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-noite-100">{promoter.nome}</h2>
                  {!promoter.ativo && (
                    <span className="rounded-pill bg-noite-800 px-2 py-0.5 text-[10px] font-bold text-noite-500">
                      INATIVO
                    </span>
                  )}
                </div>
                <p className="mt-1 break-all font-mono text-xs text-rubi-300">
                  {CASA.url}/p/{promoter.slug}
                </p>
              </div>

              <div className="text-right">
                <p className="display text-xl text-ouro-400">{reais(comissao)}</p>
                <p className="text-[11px] text-noite-500">
                  a receber · {promoter.comissaoPct}%
                </p>
              </div>
            </div>

            <p className="mt-3 border-t border-noite-850 pt-3 text-xs text-noite-500">
              {vendas} venda(s) · {reais(bruto)} em ingressos
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
