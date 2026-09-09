"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autenticadoNoPainel, entrarNoPainel, sairDoPainel } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { limitar } from "@/lib/rate-limit";
import { cancelarEEstornar, remarcar } from "@/lib/remarcacao";

/* ============================================================
   Acoes do painel.

   Toda acao revalida a sessao POR DENTRO. Um Server Action e um
   endpoint HTTP de verdade: quem descobrir o identificador dele
   consegue chama-lo direto, sem passar pela pagina que tem a
   guarda. Confiar so no layout deixaria o painel inteiro aberto.
============================================================ */

export type Resultado = { ok: boolean; erro?: string; mensagem?: string };

async function exigirSessao(): Promise<void> {
  if (!(await autenticadoNoPainel())) {
    throw new Error("Sessão expirada. Entre novamente.");
  }
}

async function ip(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconhecido";
}

function mensagemDe(err: unknown): string {
  return err instanceof Error ? err.message : "Não foi possível concluir.";
}

function revalidarTudo() {
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/eventos");
  revalidatePath("/admin/vendas");
  revalidatePath("/admin/portaria");
}

// ------------------------------------------------------------
// Sessao
// ------------------------------------------------------------

export async function entrarAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  const limite = limitar(`login:${await ip()}`, {
    limite: 5,
    janelaMs: 15 * 60 * 1000,
  });
  if (!limite.liberado) {
    return { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const senha = String(dados.get("senha") ?? "");
  if (!(await entrarNoPainel(senha))) {
    return { ok: false, erro: "Senha incorreta." };
  }
  redirect("/admin");
}

export async function sairAction(): Promise<void> {
  await sairDoPainel();
  redirect("/admin/login");
}

// ------------------------------------------------------------
// Eventos
// ------------------------------------------------------------

export async function definirStatusAction(
  eventoId: string,
  status: "rascunho" | "publicado" | "finalizado",
): Promise<Resultado> {
  try {
    await exigirSessao();
    await getDb().eventos.definirStatus(eventoId, status);
    revalidarTudo();
    return { ok: true, mensagem: "Status atualizado." };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}

// ------------------------------------------------------------
// Remarcacao e cancelamento -- a dor de hoje
// ------------------------------------------------------------

export async function remarcarAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    await exigirSessao();
    const schema = z.object({
      origem: z.string().min(1),
      destino: z.string().min(1),
    });
    const lido = schema.safeParse({
      origem: dados.get("origem"),
      destino: dados.get("destino"),
    });
    if (!lido.success) return { ok: false, erro: "Escolha as duas datas." };

    const { movidos, destino } = await remarcar(lido.data.origem, lido.data.destino);
    revalidarTudo();
    return {
      ok: true,
      mensagem: `${movidos} ingresso(s) transferidos para ${new Date(
        destino.inicio,
      ).toLocaleDateString("pt-BR")}. Os QR Codes continuam os mesmos.`,
    };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}

export async function cancelarAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    await exigirSessao();
    const eventoId = String(dados.get("evento") ?? "");
    // Confirmacao escrita: cancelar estorna dinheiro de centenas de
    // pessoas e nao tem desfazer. Um clique so nao pode bastar.
    if (String(dados.get("confirmacao") ?? "").trim().toUpperCase() !== "CANCELAR") {
      return { ok: false, erro: 'Escreva CANCELAR para confirmar.' };
    }

    const r = await cancelarEEstornar(eventoId);
    revalidarTudo();
    return {
      ok: true,
      mensagem:
        `${r.ingressos} ingresso(s) cancelados. ` +
        (r.falharam > 0
          ? `${r.estornados} estornos feitos, ${r.falharam} precisam de tratamento manual.`
          : `${r.estornados} estorno(s) enviados ao Mercado Pago.`),
    };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}

// ------------------------------------------------------------
// Cortesias
// ------------------------------------------------------------

export async function emitirCortesiaAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    await exigirSessao();
    const schema = z.object({
      loteId: z.string().min(1),
      titular: z.string().trim().min(3, "Informe o nome de quem vai entrar."),
      aniversariante: z.boolean(),
    });
    const lido = schema.safeParse({
      loteId: dados.get("lote"),
      titular: dados.get("titular"),
      aniversariante: dados.get("aniversariante") === "on",
    });
    if (!lido.success) {
      return { ok: false, erro: lido.error.issues[0]?.message ?? "Dados inválidos." };
    }

    const db = getDb();
    const contexto = await db.eventos.contextoDoLote(lido.data.loteId);
    if (!contexto) return { ok: false, erro: "Setor não encontrado." };

    const ingresso = await db.ingressos.emitirCortesia({
      eventoId: contexto.evento.id,
      setorId: contexto.setor.id,
      loteId: contexto.lote.id,
      titular: lido.data.titular,
      aniversariante: lido.data.aniversariante,
    });

    revalidarTudo();
    return {
      ok: true,
      mensagem: `Cortesia emitida para ${ingresso.titular}.`,
    };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}

// ------------------------------------------------------------
// Promotores
// ------------------------------------------------------------

export async function criarPromoterAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    await exigirSessao();
    const nome = String(dados.get("nome") ?? "").trim();
    const comissao = Number(dados.get("comissao") ?? 10);
    if (nome.length < 2) return { ok: false, erro: "Informe o nome." };
    if (!Number.isFinite(comissao) || comissao < 0 || comissao > 50) {
      return { ok: false, erro: "Comissão deve ficar entre 0 e 50%." };
    }

    const slug = nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    await getDb().promotores.criar({ nome, slug, comissaoPct: comissao });
    revalidatePath("/admin/promotores");
    return { ok: true, mensagem: `Link criado: /p/${slug}` };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}

export async function alternarPromoterAction(
  id: string,
  ativo: boolean,
): Promise<Resultado> {
  try {
    await exigirSessao();
    await getDb().promotores.definirAtivo(id, ativo);
    revalidatePath("/admin/promotores");
    return { ok: true };
  } catch (err) {
    return { ok: false, erro: mensagemDe(err) };
  }
}
