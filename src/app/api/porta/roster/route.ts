import { NextResponse } from "next/server";
import { operadorAtual } from "@/lib/auth";
import { faltaConfigurar } from "@/lib/segredo";
import { getDb } from "@/lib/db";

/**
 * A lista que o scanner baixa antes da festa.
 *
 * Snapshot inteiro, nao delta: uns 2.000 ingressos dao ~80 KB crus e
 * ~25 KB comprimidos pelo proprio HTTP. Nao vale a complexidade -- e
 * os bugs de merge -- de sincronizar diferenca.
 *
 * Vai junto a CHAVE DERIVADA DO EVENTO, para o celular conferir
 * assinatura sem rede, e a HORA DO SERVIDOR, para ele medir o proprio
 * desvio de relogio.
 */
export async function GET(request: Request) {
  const pendente = faltaConfigurar();
  if (pendente) {
    return NextResponse.json({ erro: pendente }, { status: 503 });
  }

  if (!(await operadorAtual())) {
    return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  }

  const eventoId = new URL(request.url).searchParams.get("evento");
  if (!eventoId) {
    return NextResponse.json({ erro: "Informe o evento." }, { status: 400 });
  }

  const db = getDb();
  const evento = await db.eventos.porId(eventoId);
  if (!evento) {
    return NextResponse.json({ erro: "Evento não encontrado." }, { status: 404 });
  }

  const roster = await db.ingressos.roster(eventoId);
  return NextResponse.json(roster, {
    // A lista muda a cada venda: nada de cache intermediario.
    headers: { "Cache-Control": "private, no-store" },
  });
}
