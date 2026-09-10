import { Remarcar } from "@/components/admin/Remarcar";
import { aindaVaiAcontecer } from "@/lib/agora";
import { getDb } from "@/lib/db";
import { calcularImpacto } from "@/lib/remarcacao";

export const dynamic = "force-dynamic";

export default async function PaginaRemarcar() {
  const db = getDb();
  const todos = await db.eventos.listarTodos();

  // Ordem cronologica, do mais proximo para o mais distante. Quem
  // remarca esta quase sempre resolvendo A PROXIMA festa -- deixar a
  // mais distante pre-selecionada faria a pessoa cacar na lista, com
  // o numero errado na tela enquanto procura.
  const candidatos = todos
    .filter((e) => e.status === "publicado" || e.status === "rascunho")
    .sort((a, b) => a.inicio.localeCompare(b.inicio));

  const comImpacto = await Promise.all(
    candidatos.map(async (evento) => {
      const impacto = await calcularImpacto(evento.id);
      return {
        evento,
        ingressos: impacto.ingressos,
        valorCentavos: impacto.valorCentavos,
      };
    }),
  );

  return (
    <Remarcar
      // So faz sentido remarcar o que tem gente dentro.
      eventos={comImpacto.filter((e) => e.ingressos > 0)}
      destinos={candidatos.filter((e) => aindaVaiAcontecer(e.fim))}
    />
  );
}
