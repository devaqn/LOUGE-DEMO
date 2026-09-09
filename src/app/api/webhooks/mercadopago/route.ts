import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { concluirVenda, devolverPedido } from "@/lib/emissao";
import { conferirAssinatura, lerPagamento } from "@/lib/mercadopago";

/* ============================================================
   Webhook do Mercado Pago.

   Regra de codigo de resposta, deliberada:
     401  assinatura invalida    -> nao e o MP, recusa
     200  erro de logica nosso   -> nao adianta o MP reenviar
     500  falha na emissao       -> queremos que o MP REENVIE
============================================================ */

export async function POST(request: Request) {
  const url = new URL(request.url);
  // O `data.id` vem na query string; o corpo nem sempre e JSON (a
  // IPN antiga manda vazio), por isso o parse tolerante.
  const dataIdQuery = url.searchParams.get("data.id");
  const corpo = (await request.json().catch(() => ({}))) as {
    type?: string;
    topic?: string;
    data?: { id?: string };
    id?: string;
  };

  const paymentId = dataIdQuery ?? corpo.data?.id ?? corpo.id;

  const falha = conferirAssinatura({
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId: dataIdQuery ?? paymentId ?? null,
  });
  if (falha) {
    // Sem esta barreira, qualquer um mandaria um "pagamento aprovado"
    // falso e receberia um ingresso valido de graca.
    return NextResponse.json({ erro: falha }, { status: 401 });
  }

  const tipo = corpo.type ?? corpo.topic;
  if (tipo && tipo !== "payment") {
    return NextResponse.json({ ignorado: tipo }, { status: 200 });
  }
  if (!paymentId) {
    return NextResponse.json({ erro: "sem data.id" }, { status: 200 });
  }

  // O status vem da API, NUNCA do corpo da notificacao: o corpo pode
  // ser forjado ou estar velho.
  const pagamento = await lerPagamento(String(paymentId));
  if (!pagamento.refExterna) {
    return NextResponse.json({ erro: "sem external_reference" }, { status: 200 });
  }

  const db = getDb();
  const pedido = await db.pedidos.porRef(pagamento.refExterna);
  if (!pedido) {
    return NextResponse.json({ erro: "pedido desconhecido" }, { status: 200 });
  }

  // Idempotencia com chave COMPOSTA: `id do pagamento + status`.
  //
  // So com o id, um Pix que chega primeiro como `pending` e depois
  // como `approved` seria descartado no segundo evento -- e a venda
  // nunca se concluiria.
  const chave = `${pagamento.id}:${pagamento.status}`;
  if (!(await registrarEvento(chave, pagamento))) {
    return NextResponse.json({ duplicado: true }, { status: 200 });
  }

  await db.pedidos.atualizar(pedido.id, { mpPaymentId: pagamento.id });

  try {
    switch (pagamento.status) {
      case "approved":
        await concluirVenda(pedido.id);
        break;
      case "rejected":
      case "cancelled":
        await devolverPedido(pedido.id, "recusado");
        break;
      case "refunded":
      case "charged_back":
        await devolverPedido(pedido.id, "estornado");
        break;
      default:
        return NextResponse.json({ aguardando: pagamento.status }, { status: 200 });
    }
  } catch (err) {
    // 500 de proposito: e o unico jeito de pedir ao MP que tente de
    // novo. Uma falha na emissao nao pode terminar com o cliente
    // pago e sem ingresso.
    return NextResponse.json(
      { erro: err instanceof Error ? err.message : "falha" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}

/**
 * Insere e captura a violacao de unicidade -- nunca `select` depois
 * `insert`, que deixaria duas entregas simultaneas passarem pelo
 * teste antes de qualquer uma gravar.
 *
 * No driver local a idempotencia ja vive em `concluirVenda`, que
 * curto-circuita quando o pedido tem ingresso.
 */
async function registrarEvento(chave: string, payload: unknown): Promise<boolean> {
  const db = getDb();
  if (db.driver !== "supabase") return true;

  const { createClient } = await import("@supabase/supabase-js");
  const cliente = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { error } = await cliente
    .from("webhook_events")
    .insert({ id: chave, payload });

  if (error?.code === "23505") return false;
  if (error) throw new Error(`Falha ao registrar evento: ${error.message}`);
  return true;
}
