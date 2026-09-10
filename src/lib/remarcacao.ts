import "server-only";
import { getDb } from "./db";
import { avisarRemarcacao } from "./email";
import { estornar } from "./mercadopago";
import type { Evento } from "./types";

/* ============================================================
   Remarcar e cancelar evento.

   E a dor que a casa esta vivendo agora: uma festa cancelada, com
   ingresso ja vendido, sendo resolvida uma pessoa por vez no
   WhatsApp.

   Nada aqui apaga registro. O evento cancelado continua no banco,
   com os pedidos -- e o que prova o que foi vendido e devolvido.
============================================================ */

export interface Impacto {
  ingressos: number;
  pessoas: number;
  valorCentavos: number;
  porSetor: { setor: string; quantidade: number }[];
}

/**
 * O que acontece se eu fizer isso? Sempre mostrado ANTES de
 * executar: remarcar 312 ingressos sem ver o numero primeiro e
 * como assinar sem ler.
 */
export async function calcularImpacto(eventoId: string): Promise<Impacto> {
  const db = getDb();
  const [ingressos, setores] = await Promise.all([
    db.ingressos.porEvento(eventoId),
    db.eventos.setores(eventoId),
  ]);
  const validos = ingressos.filter((i) => i.status === "valido");
  const nomeSetor = new Map(setores.map((s) => [s.id, s.nome]));

  const contagem = new Map<string, number>();
  for (const i of validos) {
    const nome = nomeSetor.get(i.setorId) ?? "?";
    contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
  }

  return {
    ingressos: validos.length,
    pessoas: new Set(validos.map((i) => i.pedidoId || i.id)).size,
    valorCentavos: validos.reduce((s, i) => s + i.precoPagoCentavos, 0),
    porSetor: [...contagem.entries()].map(([setor, quantidade]) => ({
      setor,
      quantidade,
    })),
  };
}

export interface ResultadoRemarcacao {
  movidos: number;
  destino: Evento;
  avisados: number;
  avisosFalharam: number;
}

/**
 * Transfere os ingressos validos para a nova data.
 *
 * O CODIGO DO QR NAO MUDA. Reemitir criaria um problema onde nao
 * havia: todo mundo que ja salvou o print bateria na porta com um
 * codigo morto, e a casa passaria a noite explicando na fila.
 */
export async function remarcar(
  origemId: string,
  destinoId: string,
): Promise<ResultadoRemarcacao> {
  const db = getDb();
  const [origem, destino] = await Promise.all([
    db.eventos.porId(origemId),
    db.eventos.porId(destinoId),
  ]);
  if (!origem || !destino) throw new Error("Evento nao encontrado.");
  if (origemId === destinoId) throw new Error("Escolha uma data diferente.");
  if (destino.status === "cancelado" || destino.status === "finalizado") {
    throw new Error("O evento de destino nao esta ativo.");
  }

  const movidos = await db.ingressos.transferir(origemId, destinoId);
  await db.eventos.ligarRemarcacao(origemId, destinoId);

  // O aviso e o ponto inteiro da funcionalidade: transferir sem
  // avisar so troca 261 mensagens no WhatsApp por 261 pessoas
  // chegando na data errada. Um e-mail por comprador, sem repetir
  // quem comprou duas vezes.
  const pedidos = await db.pedidos.listar({ eventoId: origemId, status: "aprovado" });
  const emails = [
    ...new Set(
      pedidos.map((p) => p.comprador.email.trim().toLowerCase()).filter(Boolean),
    ),
  ];
  const aviso = await avisarRemarcacao(emails, origem, destino).catch(() => ({
    enviados: 0,
    falharam: emails.length,
  }));

  return {
    movidos,
    destino,
    avisados: aviso.enviados,
    avisosFalharam: aviso.falharam,
  };
}

export interface ResultadoCancelamento {
  ingressos: number;
  estornados: number;
  falharam: number;
}

/**
 * Cancela e estorna. Os ingressos viram `estornado` mesmo que o
 * estorno no gateway falhe -- o ingresso NAO pode continuar valendo
 * na porta enquanto alguem resolve o dinheiro. As falhas voltam
 * numeradas para o painel mostrar quem precisa de tratamento manual.
 */
export async function cancelarEEstornar(
  eventoId: string,
): Promise<ResultadoCancelamento> {
  const db = getDb();
  const ingressos = (await db.ingressos.porEvento(eventoId)).filter(
    (i) => i.status === "valido",
  );

  await db.ingressos.definirStatus(
    ingressos.map((i) => i.id),
    "estornado",
  );
  await db.eventos.definirStatus(eventoId, "cancelado");

  const pedidos = await db.pedidos.listar({ eventoId, status: "aprovado" });
  let estornados = 0;
  let falharam = 0;

  for (const pedido of pedidos) {
    await db.pedidos.atualizar(pedido.id, { status: "estornado" });
    if (!pedido.mpPaymentId) continue;
    if (await estornar(pedido.mpPaymentId)) estornados++;
    else falharam++;
  }

  return { ingressos: ingressos.length, estornados, falharam };
}
