import "server-only";
import { getDb } from "./db";
import { enviarIngresso } from "./email";
import type { Ingresso, Pedido } from "./types";

/* ============================================================
   Conclusao da venda.

   Chamada pelo webhook do Mercado Pago quando o pagamento aprova,
   e pelo modo simulado em desenvolvimento. Precisa ser IDEMPOTENTE:
   o MP reenvia o mesmo evento quando nao recebe 200 rapido, e
   emitir duas vezes daria dois QR validos pelo preco de um.
============================================================ */

export interface Emissao {
  pedido: Pedido;
  ingressos: Ingresso[];
  jaEstavaFeito: boolean;
}

export async function concluirVenda(pedidoId: string): Promise<Emissao> {
  const db = getDb();
  const pedido = await db.pedidos.porId(pedidoId);
  if (!pedido) throw new Error("Pedido nao encontrado.");

  // Curto-circuito de idempotencia: se ja existem ingressos deste
  // pedido, a venda ja foi concluida e nada mais acontece.
  const existentes = await db.ingressos.porPedido(pedido.id);
  if (existentes.length > 0) {
    return { pedido, ingressos: existentes, jaEstavaFeito: true };
  }

  // A reserva vira venda. Se ela ja tiver vencido (o comprador levou
  // mais de 15 min), o lugar pode ter sido vendido para outra pessoa
  // -- mas o dinheiro ja entrou, entao emitir e o certo: a casa
  // resolve um overbooking de um lugar; nao entregar o ingresso de
  // quem pagou seria pior.
  if (pedido.reservaId) {
    await db.estoque.confirmar(pedido.reservaId).catch(() => false);
  }

  const ingressos = await db.ingressos.emitir(
    pedido,
    pedido.quantidade,
    pedido.setorId,
    pedido.loteId,
  );

  const atualizado = await db.pedidos.atualizar(pedido.id, {
    status: "aprovado",
    aprovadoEm: new Date().toISOString(),
    reservaId: null,
  });

  // O e-mail e a ULTIMA coisa, e nunca derruba a venda. Se o Resend
  // estiver fora do ar, a pessoa ja tem o ingresso na pagina -- e o
  // webhook do Mercado Pago nao pode receber 500 por causa disso,
  // senao ele reenvia o evento e tenta emitir de novo.
  try {
    const [evento, setores] = await Promise.all([
      db.eventos.porId(pedido.eventoId),
      db.eventos.setores(pedido.eventoId),
    ]);
    if (evento) {
      const setor = setores.find((s) => s.id === pedido.setorId);
      await enviarIngresso(atualizado, ingressos, evento, setor?.nome ?? "");
    }
  } catch {
    // Entrega falhou; a venda esta feita. A pagina do ingresso e a
    // busca por CPF continuam funcionando.
  }

  return { pedido: atualizado, ingressos, jaEstavaFeito: false };
}

/** Pagamento recusado, cancelado ou expirado: os lugares voltam na
 *  hora, sem esperar a reserva vencer. */
export async function devolverPedido(
  pedidoId: string,
  status: "recusado" | "expirado" | "estornado",
): Promise<void> {
  const db = getDb();
  const pedido = await db.pedidos.porId(pedidoId);
  if (!pedido) return;

  if (pedido.reservaId) await db.estoque.liberar(pedido.reservaId);

  // Um pedido ja aprovado nao volta a ser "recusado" por um evento
  // atrasado do gateway -- isso apagaria uma venda legitima.
  if (pedido.status === "aprovado" && status !== "estornado") return;

  await db.pedidos.atualizar(pedidoId, { status, reservaId: null });

  if (status === "estornado") {
    const ingressos = await db.ingressos.porPedido(pedidoId);
    await db.ingressos.definirStatus(
      ingressos.map((i) => i.id),
      "estornado",
    );
  }
}
