"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autenticadoNoPainel, entrarNoPainel, sairDoPainel } from "@/lib/auth";
import { dataCurta } from "@/lib/data";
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
// Cadastro de evento
// ------------------------------------------------------------

/** Um lote enviado pelo formulario, antes de virar dado. */
const loteSchema = z.object({
  nome: z.string().trim().min(1, "Todo lote precisa de nome."),
  preco: z.number().min(0, "Preço não pode ser negativo."),
  capacidade: z.number().int().min(1, "Capacidade do lote precisa ser ao menos 1."),
});

const setorSchema = z.object({
  nome: z.string().trim().min(1, "Todo setor precisa de nome."),
  capacidade: z.number().int().min(1),
  exigeDocumento: z.boolean(),
  lotes: z.array(loteSchema).min(1, "Cada setor precisa de ao menos um lote."),
});

const eventoSchema = z.object({
  nome: z.string().trim().min(3, "Informe o nome do evento."),
  subtitulo: z.string().trim().nullable(),
  inicio: z.string().min(10, "Informe a data e a hora de início."),
  fim: z.string().min(10, "Informe a data e a hora de término."),
  capacidadeCasa: z.number().int().min(1, "Informe a lotação da casa."),
  atracoes: z.array(z.string().trim().min(1)),
  descricao: z.string().trim().nullable(),
  setores: z.array(setorSchema).min(1, "Cadastre ao menos um setor."),
});

/** Cabe num flyer de casa de show com folga; acima disso a pagina do
 *  evento fica pesada no 4G de quem veio do Instagram. */
const LIMITE_FLYER = 4 * 1024 * 1024;

export async function criarEventoAction(
  _anterior: Resultado | null,
  dados: FormData,
): Promise<Resultado> {
  try {
    await exigirSessao();

    const bruto = String(dados.get("payload") ?? "");
    let json: unknown;
    try {
      json = JSON.parse(bruto);
    } catch {
      return { ok: false, erro: "Formulário inválido." };
    }

    const lido = eventoSchema.safeParse(json);
    if (!lido.success) {
      return { ok: false, erro: lido.error.issues[0]?.message ?? "Dados inválidos." };
    }
    const e = lido.data;

    if (Date.parse(e.fim) <= Date.parse(e.inicio)) {
      return { ok: false, erro: "O término precisa ser depois do início." };
    }

    // A soma dos setores pode passar da lotacao (e assim que pista e
    // camarote sao montados), mas nenhum setor sozinho pode passar --
    // isso seria erro de digitacao, nao decisao.
    for (const setor of e.setores) {
      if (setor.capacidade > e.capacidadeCasa) {
        return {
          ok: false,
          erro: `${setor.nome} tem capacidade maior que a casa inteira.`,
        };
      }
      const somaLotes = setor.lotes.reduce((s, l) => s + l.capacidade, 0);
      if (somaLotes > setor.capacidade) {
        return {
          ok: false,
          erro: `Os lotes de ${setor.nome} somam ${somaLotes}, mais que a capacidade do setor (${setor.capacidade}).`,
        };
      }
    }

    const db = getDb();

    // O flyer entra antes do evento: se o upload falhar, nao fica um
    // evento pela metade no banco esperando uma imagem que nunca veio.
    let flyerUrl: string | null = null;
    const arquivo = dados.get("flyer");
    if (arquivo instanceof File && arquivo.size > 0) {
      if (!arquivo.type.startsWith("image/")) {
        return { ok: false, erro: "O flyer precisa ser uma imagem." };
      }
      if (arquivo.size > LIMITE_FLYER) {
        return { ok: false, erro: "O flyer precisa ter menos de 4 MB." };
      }
      const chave = await db.arquivos.put(
        "flyers",
        arquivo.name,
        Buffer.from(await arquivo.arrayBuffer()),
      );
      flyerUrl = db.arquivos.publicUrl(chave);
    }

    // A venda abre agora e fecha quando a festa comeca. Lote com
    // janela propria e refinamento que a casa nao usa hoje -- o que
    // vira o lote e a cota esgotar.
    const abre = new Date().toISOString();

    const evento = await db.eventos.criar(
      {
        nome: e.nome,
        subtitulo: e.subtitulo || null,
        inicio: e.inicio,
        fim: e.fim,
        capacidadeCasa: e.capacidadeCasa,
        atracoes: e.atracoes,
        descricao: e.descricao || null,
        flyerUrl,
      },
      e.setores.map((setor) => ({
        nome: setor.nome,
        capacidade: setor.capacidade,
        exigeDocumento: setor.exigeDocumento,
        lotes: setor.lotes.map((l) => ({
          nome: l.nome,
          precoCentavos: Math.round(l.preco * 100),
          capacidade: l.capacidade,
          inicio: abre,
          fim: e.inicio,
        })),
      })),
    );

    revalidarTudo();
    return {
      ok: true,
      // Nasce como rascunho: publicar e um segundo clique, de
      // proposito. Evento novo aparecendo na home antes de a arte e o
      // preco estarem conferidos e o erro que nao da para desfazer.
      mensagem: `"${evento.nome}" criado como rascunho. Confira e publique.`,
    };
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

    const r = await remarcar(lido.data.origem, lido.data.destino);
    revalidarTudo();

    const data = dataCurta(r.destino.inicio);
    const aviso =
      r.avisados > 0
        ? ` ${r.avisados} pessoa(s) avisadas por e-mail.`
        : r.avisosFalharam > 0
          ? " Nenhum e-mail saiu — configure o RESEND_API_KEY e avise a mão."
          : "";

    return {
      ok: true,
      mensagem:
        `${r.movidos} ingresso(s) transferidos para ${data}. ` +
        `Os QR Codes continuam os mesmos.${aviso}`,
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
