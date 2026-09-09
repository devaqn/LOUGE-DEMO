import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

/** A tela de retorno do Mercado Pago consulta aqui ate o webhook
 *  chegar -- o Pix aprova em segundos, mas nao instantaneamente. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ ref: string }> },
) {
  const { ref } = await params;
  const db = getDb();
  const pedido = await db.pedidos.porRef(ref);
  if (!pedido) {
    return NextResponse.json({ erro: "Pedido não encontrado." }, { status: 404 });
  }

  const ingressos = await db.ingressos.porPedido(pedido.id);
  return NextResponse.json({
    status: pedido.status,
    // O comprador so ve o proprio pedido, e so o que precisa dele.
    ingressos: ingressos.length,
    ref: pedido.refExterna,
    // So sai quando ha ingresso: e o link da pagina do QR.
    id: ingressos.length > 0 ? pedido.id : null,
  });
}
