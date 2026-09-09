import { NextResponse } from "next/server";
import { operadorAtual } from "@/lib/auth";
import { getDb } from "@/lib/db";

/**
 * Consulta ao vivo de um codigo.
 *
 * Serve o caso do amarelo: assinatura boa, mas o ingresso nao estava
 * na lista baixada -- venda de ultima hora. Se houver qualquer sinal,
 * o app pergunta aqui antes de mostrar o amarelo, e resolve para
 * verde ou vermelho.
 */
export async function GET(request: Request) {
  if (!(await operadorAtual())) {
    return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  }

  const codigo = new URL(request.url).searchParams.get("codigo");
  if (!codigo) return NextResponse.json({ erro: "Sem código." }, { status: 400 });

  const db = getDb();
  const ingresso = await db.ingressos.porCodigo(codigo);
  if (!ingresso) return NextResponse.json({ achado: false });

  const setores = await db.eventos.setores(ingresso.eventoId);
  const setor = setores.find((s) => s.id === ingresso.setorId);

  return NextResponse.json({
    achado: true,
    item: {
      codigo: ingresso.codigo,
      titular: ingresso.titular,
      setor: setor?.nome ?? "?",
      status: ingresso.status,
      aniversariante: ingresso.aniversariante,
      exigeDocumento: setor?.exigeDocumento ?? false,
      checkinEm: ingresso.checkinEm,
    },
  });
}
