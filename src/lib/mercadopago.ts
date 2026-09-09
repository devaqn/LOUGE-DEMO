import "server-only";
import {
  MercadoPagoConfig,
  Payment,
  Preference,
  WebhookSignatureValidator,
} from "mercadopago";
import { CASA } from "./casa";
import type { Evento, Pedido } from "./types";

/* ============================================================
   Mercado Pago -- Checkout Pro (Pix, cartao).

   Padroes trazidos do projeto irmao (LAGO), onde ja rodaram em
   producao. Vale nao redescobrir.
============================================================ */

export function mercadoPagoConfigurado(): boolean {
  return Boolean(process.env.MP_ACCESS_TOKEN);
}

function config(): MercadoPagoConfig {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) throw new Error("MP_ACCESS_TOKEN nao configurado.");
  return new MercadoPagoConfig({ accessToken, options: { timeout: 8000 } });
}

function base(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? CASA.url).replace(/\/$/, "");
}

/**
 * O Mercado Pago responde 400 `invalid_auto_return` quando a
 * `back_url.success` aponta para `localhost` ou `http` -- e isso
 * derruba o checkout INTEIRO, nao so o retorno automatico. Em
 * desenvolvimento era falha garantida; em producao, qualquer erro
 * em NEXT_PUBLIC_SITE_URL produziria o mesmo.
 */
function retornoAutomaticoPermitido(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(u.hostname);
  } catch {
    return false;
  }
}

export interface PreferenciaCriada {
  preferenceId: string;
  initPoint: string;
}

export async function criarPreferencia(
  pedido: Pedido,
  evento: Evento,
  setorNome: string,
  minutosDeReserva: number,
): Promise<PreferenciaCriada> {
  const url = base();
  const expiraEm = new Date(Date.now() + minutosDeReserva * 60_000);

  const preferencia = await new Preference(config()).create({
    body: {
      items: [
        {
          id: pedido.loteId,
          title: `${evento.nome} — ${setorNome}`,
          description: `${pedido.quantidade} ingresso(s) · ${CASA.nome}`,
          category_id: "tickets",
          quantity: pedido.quantidade,
          unit_price: pedido.totalCentavos / pedido.quantidade / 100,
          currency_id: "BRL",
        },
      ],
      payer: {
        name: pedido.comprador.nome,
        email: pedido.comprador.email,
      },
      back_urls: {
        success: `${url}/checkout/sucesso?ref=${pedido.refExterna}`,
        pending: `${url}/checkout/pendente?ref=${pedido.refExterna}`,
        failure: `${url}/checkout/erro?ref=${pedido.refExterna}`,
      },
      ...(retornoAutomaticoPermitido(url) ? { auto_return: "approved" as const } : {}),
      // Boleto fora, sempre. Ele compensa em ate 3 dias uteis e
      // sobreviveria ao hold de 15 minutos, segurando um lugar que
      // ninguem pagou enquanto a festa lota.
      payment_methods: { excluded_payment_types: [{ id: "ticket" }] },
      external_reference: pedido.refExterna,
      notification_url: `${url}/api/webhooks/mercadopago`,
      statement_descriptor: "LOUNGE MUSIC",
      expires: true,
      expiration_date_to: expiraEm.toISOString(),
    },
  });

  if (!preferencia.id || !preferencia.init_point) {
    throw new Error("O Mercado Pago nao devolveu link de pagamento.");
  }
  return { preferenceId: preferencia.id, initPoint: preferencia.init_point };
}

export interface PagamentoLido {
  id: string;
  status: string;
  refExterna: string | null;
  valorCentavos: number;
}

export async function lerPagamento(id: string): Promise<PagamentoLido> {
  const pagamento = await new Payment(config()).get({ id });
  return {
    id: String(pagamento.id ?? id),
    status: String(pagamento.status ?? "desconhecido"),
    refExterna: pagamento.external_reference ?? null,
    valorCentavos: Math.round((pagamento.transaction_amount ?? 0) * 100),
  };
}

/** Devolve `null` quando esta tudo certo, ou o motivo da recusa. */
export function conferirAssinatura(args: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): string | null {
  const secret = process.env.MP_WEBHOOK_SECRET;
  // Sem segredo o webhook fica aberto: qualquer um mandaria um
  // "pagamento aprovado" falso e receberia um ingresso valido.
  if (!secret) return "MP_WEBHOOK_SECRET nao configurado";
  try {
    WebhookSignatureValidator.validate({
      xSignature: args.xSignature,
      xRequestId: args.xRequestId,
      dataId: args.dataId,
      secret,
      toleranceSeconds: 300,
    });
    return null;
  } catch (err) {
    return err instanceof Error ? err.message : "assinatura invalida";
  }
}

/** Estorno em massa no cancelamento de evento. */
export async function estornar(paymentId: string): Promise<boolean> {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) return false;
  const resposta = await fetch(
    `https://api.mercadopago.com/v1/payments/${paymentId}/refunds`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        // Sem esta chave, uma repeticao da chamada estornaria duas
        // vezes o mesmo pagamento.
        "X-Idempotency-Key": `estorno-${paymentId}`,
      },
      body: JSON.stringify({}),
    },
  );
  return resposta.ok;
}

/** Traduz a falha do MP para algo acionavel, em vez de "erro 400". */
export function explicarFalha(err: unknown): string {
  const texto = err instanceof Error ? err.message : String(err);
  if (texto.includes("401") || texto.includes("invalid_token")) {
    return "Credencial do Mercado Pago invalida ou expirada. Confira MP_ACCESS_TOKEN.";
  }
  if (texto.includes("auto_return")) {
    return "NEXT_PUBLIC_SITE_URL precisa ser um endereco https publico para o Mercado Pago aceitar o retorno.";
  }
  if (texto.includes("403")) {
    return "A credencial do Mercado Pago nao tem permissao para criar pagamentos.";
  }
  return texto;
}
