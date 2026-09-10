import { NextResponse } from "next/server";
import { z } from "zod";
import { entrarNaPorta } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { faltaConfigurar } from "@/lib/segredo";
import { limitar, origem } from "@/lib/rate-limit";

const schema = z.object({ pin: z.string().min(4).max(8) });

export async function POST(request: Request) {
  const pendente = faltaConfigurar();
  if (pendente) {
    return NextResponse.json({ erro: pendente }, { status: 503 });
  }

  // PIN de 4 digitos so tem 10.000 combinacoes: sem limite, um script
  // descobre qualquer um em segundos.
  const limite = limitar(`porta:${origem(request)}`, {
    limite: 6,
    janelaMs: 10 * 60 * 1000,
  });
  if (!limite.liberado) {
    return NextResponse.json(
      { erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": String(limite.tenteEm) } },
    );
  }

  const dados = schema.safeParse(await request.json().catch(() => null));
  if (!dados.success) {
    return NextResponse.json({ erro: "PIN inválido." }, { status: 400 });
  }

  const operador = await getDb().operadores.porPin(dados.data.pin);
  if (!operador) {
    return NextResponse.json({ erro: "PIN não confere." }, { status: 401 });
  }

  await entrarNaPorta(operador.id, operador.nome);
  return NextResponse.json({ ok: true, nome: operador.nome });
}
