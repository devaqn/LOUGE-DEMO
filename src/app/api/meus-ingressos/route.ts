import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { limitar, origem } from "@/lib/rate-limit";
import { cpfValido } from "@/lib/utils";

/* ============================================================
   Recuperar o ingresso perdido.

   Exige CPF **e** e-mail juntos. Só o CPF seria um buscador de
   ingressos alheios: qualquer pessoa com uma lista de CPFs
   levantaria os QR Codes da casa inteira e entraria de graça.

   Mesmo com os dois, o limite por origem impede varredura.
============================================================ */

const schema = z.object({
  cpf: z.string().refine(cpfValido, "CPF inválido."),
  email: z.email("E-mail inválido."),
});

export async function POST(request: Request) {
  const limite = limitar(`recuperar:${origem(request)}`, {
    limite: 6,
    janelaMs: 10 * 60 * 1000,
  });
  if (!limite.liberado) {
    return NextResponse.json(
      { erro: "Muitas buscas seguidas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": String(limite.tenteEm) } },
    );
  }

  const dados = schema.safeParse(await request.json().catch(() => null));
  if (!dados.success) {
    return NextResponse.json(
      { erro: dados.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }

  const cpf = dados.data.cpf.replace(/\D/g, "");
  const email = dados.data.email.trim().toLowerCase();

  const db = getDb();
  const pedidos = (await db.pedidos.listar({ status: "aprovado" })).filter(
    (p) =>
      p.comprador.cpf === cpf && p.comprador.email.trim().toLowerCase() === email,
  );

  const achados = await Promise.all(
    pedidos.map(async (p) => {
      const evento = await db.eventos.porId(p.eventoId);
      const ingressos = await db.ingressos.porPedido(p.id);
      return {
        id: p.id,
        evento: evento?.nome ?? "Evento",
        inicio: evento?.inicio ?? null,
        quantidade: ingressos.length,
      };
    }),
  );

  // Só pedidos que realmente têm ingresso emitido.
  return NextResponse.json({ pedidos: achados.filter((a) => a.quantidade > 0) });
}
