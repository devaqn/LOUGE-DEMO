import { NextResponse } from "next/server";
import { z } from "zod";
import { operadorAtual } from "@/lib/auth";
import { getDb } from "@/lib/db";

const schema = z.object({
  eventoId: z.string().min(1),
  leituras: z
    .array(
      z.object({
        // Gerado NO CELULAR: e o que torna o reenvio idempotente.
        id: z.uuid(),
        codigo: z.string().min(1),
        dispositivo: z.string().min(1),
        operador: z.string().min(1),
        lidoEmDispositivo: z.string().min(1),
        lidoEm: z.string().min(1),
        resultado: z.enum(["liberado", "duplicado", "fora_da_lista", "invalido"]),
      }),
    )
    .max(500),
});

export async function POST(request: Request) {
  if (!(await operadorAtual())) {
    return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });
  }

  const dados = schema.safeParse(await request.json().catch(() => null));
  if (!dados.success) {
    return NextResponse.json({ erro: "Fila inválida." }, { status: 400 });
  }

  const resultado = await getDb().checkins.sincronizar(
    dados.data.eventoId,
    dados.data.leituras,
  );
  return NextResponse.json(resultado);
}
