import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { concluirVenda } from "@/lib/emissao";
import { criarPreferencia, explicarFalha, mercadoPagoConfigurado } from "@/lib/mercadopago";
import { modoDemonstracao } from "@/components/site/TarjaDemonstracao";
import { diaDoCalendario } from "@/lib/data";
import { faltaConfigurar } from "@/lib/segredo";
import { limitar, origem } from "@/lib/rate-limit";
import { cpfValido } from "@/lib/utils";
import { IDADE_MINIMA } from "@/lib/types";

/** O hold. Curto o bastante para nao segurar lugar a noite toda,
 *  longo o bastante para alguem abrir o app do banco e pagar o Pix. */
const MINUTOS_DE_RESERVA = 15;

const schema = z.object({
  loteId: z.string().min(1),
  quantidade: z.number().int().min(1).max(10),
  nome: z.string().trim().min(3, "Informe o nome completo."),
  cpf: z.string().refine(cpfValido, "CPF inválido."),
  email: z.email("E-mail inválido."),
  whatsapp: z.string().trim().min(10, "WhatsApp inválido."),
  nascimento: z.string().min(8, "Informe a data de nascimento."),
  promoter: z.string().nullable().optional(),
  // Sem aceite nao existe venda: e o que prova que a pessoa
  // concordou com a regra de meia-entrada, idade e reembolso.
  aceite: z.literal(true, "É preciso aceitar os termos."),
});

/**
 * Idade na data da festa.
 *
 * As duas datas entram como "AAAA-MM-DD" e sao comparadas como
 * numeros -- nada de `new Date`, que traria o fuso do servidor para
 * uma conta que e de calendario. Um dia de diferenca aqui barra
 * quem faz 18 anos no dia do evento.
 */
function idade(nascimento: string, diaDoEvento: string): number {
  const [aN, mN, dN] = nascimento.slice(0, 10).split("-").map(Number);
  const [aE, mE, dE] = diaDoEvento.split("-").map(Number);
  let anos = aE - aN;
  if (mE < mN || (mE === mN && dE < dN)) anos--;
  return anos;
}

export async function POST(request: Request) {
  // Antes de qualquer coisa: sem APP_SECRET nao da para assinar o
  // codigo do ingresso, e a venda terminaria estourando no meio.
  // Melhor recusar com um texto que diz o que falta.
  const pendente = faltaConfigurar();
  if (pendente) {
    return NextResponse.json({ erro: pendente }, { status: 503 });
  }

  const limite = limitar(`checkout:${origem(request)}`, {
    limite: 8,
    janelaMs: 10 * 60 * 1000,
  });
  if (!limite.liberado) {
    return NextResponse.json(
      { erro: "Muitas tentativas seguidas. Aguarde um instante." },
      { status: 429, headers: { "Retry-After": String(limite.tenteEm) } },
    );
  }

  const corpo = await request.json().catch(() => null);
  const dados = schema.safeParse(corpo);
  if (!dados.success) {
    return NextResponse.json(
      { erro: dados.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }
  const entrada = dados.data;

  const db = getDb();

  // O lote manda em tudo: o setor, o evento e principalmente O PRECO.
  // Aceitar valor vindo do corpo da requisicao deixaria qualquer um
  // comprar o camarote de R$ 120 pagando R$ 1.
  const contexto = await db.eventos.contextoDoLote(entrada.loteId);
  if (!contexto) {
    return NextResponse.json(
      { erro: "Esse ingresso não está mais à venda." },
      { status: 404 },
    );
  }
  const { evento, setor, lote } = contexto;

  // O lote precisa ser o que esta ativo AGORA. Sem esta checagem,
  // alguem guardaria o id do lote promo e continuaria comprando pelo
  // preco antigo depois que o 2o lote entrou.
  //
  // A mensagem importa: quando o promo esgota, o proximo lote assume
  // com outro preco. Dizer so "esgotou" faria a pessoa desistir de um
  // ingresso que ainda existe; dizer so "o preco mudou" quando a casa
  // encheu seria mentira. Os dois casos sao separados aqui.
  const aVenda = await db.eventos.aVenda(evento.id);
  const doSetor = aVenda.find((s) => s.setor.id === setor.id);
  const ativo = doSetor?.lote;

  if (!ativo) {
    return NextResponse.json(
      {
        erro: doSetor?.esgotado
          ? `${setor.nome} esgotou.`
          : `${setor.nome} não está com venda aberta agora.`,
      },
      { status: 409 },
    );
  }
  if (ativo.id !== lote.id) {
    return NextResponse.json(
      {
        erro:
          `O ${lote.nome} de ${setor.nome} acabou. ` +
          `Agora vale o ${ativo.nome}, por ${(ativo.precoCentavos / 100).toLocaleString(
            "pt-BR",
            { style: "currency", currency: "BRL" },
          )}. Atualize a página.`,
      },
      { status: 409 },
    );
  }

  if (evento.status !== "publicado") {
    return NextResponse.json(
      { erro: "Esse evento não está com vendas abertas." },
      { status: 409 },
    );
  }

  // A casa e 18+. Barrar aqui evita a conversa constrangedora na
  // porta, com o ingresso ja pago.
  if (idade(entrada.nascimento, diaDoCalendario(evento.inicio)) < IDADE_MINIMA) {
    return NextResponse.json(
      { erro: `A entrada é proibida para menores de ${IDADE_MINIMA} anos.` },
      { status: 403 },
    );
  }

  // RESERVA ANTES DE COBRAR. Sem isso, duas pessoas compram o ultimo
  // camarote no mesmo segundo e uma fica sem lugar com o dinheiro ja
  // na conta da casa.
  const reservaId = await db.estoque.reservar(
    lote.id,
    entrada.quantidade,
    MINUTOS_DE_RESERVA,
  );
  if (!reservaId) {
    return NextResponse.json(
      {
        erro:
          entrada.quantidade > 1
            ? `Não há mais ${entrada.quantidade} ingressos nesse setor.`
            : "Esse ingresso acabou de esgotar.",
      },
      { status: 409 },
    );
  }

  const promoter = entrada.promoter
    ? await db.promotores.porSlug(entrada.promoter)
    : null;

  const aniversariante = ehAniversariante(entrada.nascimento, evento.inicio);

  const pedido = await db.pedidos.criar({
    eventoId: evento.id,
    setorId: setor.id,
    loteId: lote.id,
    quantidade: entrada.quantidade,
    reservaId,
    comprador: {
      nome: entrada.nome,
      cpf: entrada.cpf.replace(/\D/g, ""),
      email: entrada.email,
      whatsapp: entrada.whatsapp.replace(/\D/g, ""),
      nascimento: entrada.nascimento,
    },
    promoterId: promoter?.ativo ? promoter.id : null,
    totalCentavos: lote.precoCentavos * entrada.quantidade,
    termosAceitosIp: origem(request),
    aniversariante,
  });

  // MODO SIMULADO.
  //
  // Sem credencial do Mercado Pago, aprova na hora e emite o QR de
  // verdade. E o que permite demonstrar o fluxo inteiro (compra ->
  // ingresso -> porta) antes de existir conta em lugar nenhum.
  //
  // Fica liberado em desenvolvimento e no MODO DEMONSTRACAO. Um site
  // publicado sem a tarja nunca simula venda: aprovar uma compra que
  // nao existe, num endereco que parece o oficial, e pior que nao
  // vender -- a pessoa sai achando que tem ingresso.
  //
  // Com a tarja ligada o contrato e outro: a tela inteira diz que
  // nada ali e real, e simular e justamente o que se quer mostrar.
  if (!mercadoPagoConfigurado()) {
    if (process.env.NODE_ENV === "production" && !modoDemonstracao()) {
      await db.estoque.liberar(reservaId);
      return NextResponse.json(
        {
          erro:
            "O pagamento ainda não foi configurado nesta loja. " +
            "Se isto é uma demonstração, publique com NEXT_PUBLIC_DEMO=1.",
        },
        { status: 503 },
      );
    }
    await concluirVenda(pedido.id);
    return NextResponse.json({
      simulado: true,
      ref: pedido.refExterna,
      redirecionar: `/checkout/sucesso?ref=${pedido.refExterna}`,
    });
  }

  try {
    const preferencia = await criarPreferencia(
      pedido,
      evento,
      setor.nome,
      MINUTOS_DE_RESERVA,
    );
    await db.pedidos.atualizar(pedido.id, {
      mpPreferenceId: preferencia.preferenceId,
    });
    return NextResponse.json({
      ref: pedido.refExterna,
      redirecionar: preferencia.initPoint,
    });
  } catch (err) {
    // A cobranca nao nasceu: devolve o lugar imediatamente, em vez
    // de deixar 15 minutos de reserva presa por um erro nosso.
    await db.estoque.liberar(reservaId);
    await db.pedidos.atualizar(pedido.id, { status: "recusado" });
    return NextResponse.json({ erro: explicarFalha(err) }, { status: 502 });
  }
}

/** A casa anuncia "condicoes especiais para aniversariantes".
 *  Vale a semana do evento, para os dois lados. */
function ehAniversariante(nascimento: string, inicioEvento: string): boolean {
  const [, mN, dN] = nascimento.slice(0, 10).split("-").map(Number);
  const [aE, mE, dE] = diaDoCalendario(inicioEvento).split("-").map(Number);

  // Datas em UTC puro dos dois lados: aqui so interessa a distancia
  // em dias, e comparar sem fuso evita que o servidor entre na conta.
  const aniversario = Date.UTC(aE, mN - 1, dN);
  const festa = Date.UTC(aE, mE - 1, dE);
  const dias = Math.abs(festa - aniversario) / 86_400_000;

  // No fim de dezembro o aniversario cai no ano seguinte: 28/12 e
  // 02/01 sao seis dias, nao trezentos e sessenta.
  const virandoOAno = Math.min(dias, Math.abs(365 - dias));
  return virandoOAno <= 7;
}
