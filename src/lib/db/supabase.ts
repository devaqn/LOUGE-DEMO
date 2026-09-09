import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { chaveDoEvento, novaRefEvento, novoCodigo } from "@/lib/qr";
import { segredoMestre } from "@/lib/segredo";
import type {
  Checkin,
  Evento,
  Ingresso,
  Lote,
  Operador,
  Pedido,
  Promoter,
  Roster,
  Setor,
  SetorAVenda,
  StatusIngresso,
} from "@/lib/types";
import { hashPin } from "./local";
import type {
  CheckinEnviado,
  Database,
  NovoEvento,
  NovoPedido,
  NovoSetor,
  ResultadoSync,
} from "./types";

/* ============================================================
   Driver de producao -- Postgres do Supabase.

   A diferenca que importa em relacao ao driver local: a trava de
   estoque nao e uma fila dentro do processo, e um lock de linha no
   banco (`reservar()` em supabase/schema.sql). E o que faz o
   sistema aguentar varias instancias servindo ao mesmo tempo
   quando o flyer sai no Instagram e 262 mil pessoas veem junto.
============================================================ */

let cache: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (cache) return cache;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase nao configurado.");
  cache = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cache;
}

function erro(contexto: string, e: { message: string } | null): void {
  if (e) throw new Error(`${contexto}: ${e.message}`);
}

const agora = () => new Date().toISOString();

function slugificar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ------------------------------------------------------------
// Linhas -> dominio
// ------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */

function paraEvento(r: any): Evento {
  return {
    id: r.id,
    ref: r.ref,
    slug: r.slug,
    nome: r.nome,
    subtitulo: r.subtitulo,
    flyerUrl: r.flyer_url,
    inicio: r.inicio,
    fim: r.fim,
    status: r.status,
    capacidadeCasa: r.capacidade_casa ?? null,
    atracoes: r.atracoes ?? [],
    descricao: r.descricao,
    eventoOrigemId: r.evento_origem_id ?? null,
    eventoDestinoId: r.evento_destino_id ?? null,
    criadoEm: r.criado_em,
  };
}

function paraSetor(r: any): Setor {
  return {
    id: r.id,
    eventoId: r.evento_id,
    nome: r.nome,
    descricao: r.descricao,
    capacidade: r.capacidade,
    ordem: r.ordem,
    exigeDocumento: r.exige_documento,
  };
}

function paraLote(r: any): Lote {
  return {
    id: r.id,
    setorId: r.setor_id,
    nome: r.nome,
    precoCentavos: r.preco_centavos,
    capacidade: r.capacidade,
    vendidos: r.vendidos,
    inicio: r.inicio,
    fim: r.fim,
    ordem: r.ordem,
  };
}

function paraPedido(r: any): Pedido {
  return {
    id: r.id,
    refExterna: r.ref_externa,
    eventoId: r.evento_id,
    setorId: r.setor_id,
    loteId: r.lote_id,
    quantidade: r.quantidade,
    aniversariante: r.aniversariante,
    comprador: {
      nome: r.comprador_nome,
      cpf: r.comprador_cpf,
      email: r.comprador_email,
      whatsapp: r.comprador_whatsapp,
      nascimento: r.comprador_nascimento,
    },
    promoterId: r.promoter_id ?? null,
    status: r.status,
    totalCentavos: r.total_centavos,
    mpPaymentId: r.mp_payment_id ?? null,
    mpPreferenceId: r.mp_preference_id ?? null,
    reservaId: r.reserva_id ?? null,
    termosAceitosEm: r.termos_aceitos_em,
    termosAceitosIp: r.termos_aceitos_ip,
    versaoTermos: r.versao_termos,
    criadoEm: r.criado_em,
    aprovadoEm: r.aprovado_em ?? null,
  };
}

function paraIngresso(r: any): Ingresso {
  return {
    id: r.id,
    pedidoId: r.pedido_id ?? "",
    eventoId: r.evento_id,
    setorId: r.setor_id,
    loteId: r.lote_id,
    codigo: r.codigo,
    titular: r.titular,
    status: r.status,
    origem: r.origem,
    precoPagoCentavos: r.preco_pago_centavos,
    aniversariante: r.aniversariante,
    checkinEm: r.checkin_em ?? null,
    checkinPorta: r.checkin_porta ?? null,
    eventoOriginalId: r.evento_original_id ?? null,
    criadoEm: r.criado_em,
  };
}

function paraCheckin(r: any): Checkin {
  return {
    id: r.id,
    ingressoId: r.ingresso_id ?? null,
    codigo: r.codigo,
    eventoId: r.evento_id,
    dispositivo: r.dispositivo,
    operador: r.operador,
    resultado: r.resultado,
    lidoEmDispositivo: r.lido_em_dispositivo,
    lidoEm: r.lido_em,
    sincronizadoEm: r.sincronizado_em ?? null,
  };
}

// ------------------------------------------------------------
// Consultas de estoque
// ------------------------------------------------------------

async function reservasVivasPorLote(loteIds: string[]): Promise<Map<string, number>> {
  const mapa = new Map<string, number>();
  if (loteIds.length === 0) return mapa;
  const { data, error } = await db()
    .from("reservas")
    .select("lote_id, qtd")
    .in("lote_id", loteIds)
    .gt("expira_em", agora());
  erro("Falha ao ler reservas", error);
  for (const r of data ?? []) {
    mapa.set(r.lote_id, (mapa.get(r.lote_id) ?? 0) + r.qtd);
  }
  return mapa;
}

// ------------------------------------------------------------
// Driver
// ------------------------------------------------------------

export const bancoSupabase: Database = {
  driver: "supabase",

  eventos: {
    async listarPublicados() {
      const { data, error } = await db()
        .from("eventos")
        .select("*")
        .in("status", ["publicado", "remarcado"])
        .order("inicio", { ascending: true });
      erro("Falha ao listar eventos", error);
      return (data ?? []).map(paraEvento);
    },
    async listarTodos() {
      const { data, error } = await db()
        .from("eventos")
        .select("*")
        .order("inicio", { ascending: false });
      erro("Falha ao listar eventos", error);
      return (data ?? []).map(paraEvento);
    },
    async porSlug(slug) {
      const { data } = await db().from("eventos").select("*").eq("slug", slug).maybeSingle();
      return data ? paraEvento(data) : null;
    },
    async porId(id) {
      const { data } = await db().from("eventos").select("*").eq("id", id).maybeSingle();
      return data ? paraEvento(data) : null;
    },
    async porRef(ref) {
      const { data } = await db().from("eventos").select("*").eq("ref", ref).maybeSingle();
      return data ? paraEvento(data) : null;
    },
    async criar(dados: NovoEvento, setores: NovoSetor[]) {
      const { data, error } = await db()
        .from("eventos")
        .insert({
          ref: novaRefEvento(),
          slug: `${slugificar(dados.nome)}-${Date.now().toString(36)}`,
          nome: dados.nome,
          subtitulo: dados.subtitulo ?? null,
          flyer_url: dados.flyerUrl ?? null,
          inicio: dados.inicio,
          fim: dados.fim,
          capacidade_casa: dados.capacidadeCasa ?? null,
          atracoes: dados.atracoes ?? [],
          descricao: dados.descricao ?? null,
        })
        .select()
        .single();
      erro("Falha ao criar evento", error);

      for (const [i, setor] of setores.entries()) {
        const { data: s, error: eSetor } = await db()
          .from("setores")
          .insert({
            evento_id: data!.id,
            nome: setor.nome,
            descricao: setor.descricao ?? null,
            capacidade: setor.capacidade,
            ordem: i,
            exige_documento: setor.exigeDocumento ?? false,
          })
          .select()
          .single();
        erro("Falha ao criar setor", eSetor);

        const { error: eLotes } = await db().from("lotes").insert(
          setor.lotes.map((l, j) => ({
            setor_id: s!.id,
            nome: l.nome,
            preco_centavos: l.precoCentavos,
            capacidade: l.capacidade,
            inicio: l.inicio,
            fim: l.fim,
            ordem: j,
          })),
        );
        erro("Falha ao criar lotes", eLotes);
      }
      return paraEvento(data);
    },
    async atualizar(id, dados) {
      const patch: Record<string, unknown> = {};
      if (dados.nome !== undefined) patch.nome = dados.nome;
      if (dados.subtitulo !== undefined) patch.subtitulo = dados.subtitulo;
      if (dados.inicio !== undefined) patch.inicio = dados.inicio;
      if (dados.fim !== undefined) patch.fim = dados.fim;
      if (dados.capacidadeCasa !== undefined) patch.capacidade_casa = dados.capacidadeCasa;
      if (dados.atracoes !== undefined) patch.atracoes = dados.atracoes;
      if (dados.descricao !== undefined) patch.descricao = dados.descricao;
      if (dados.flyerUrl !== undefined) patch.flyer_url = dados.flyerUrl;

      const { data, error } = await db()
        .from("eventos")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      erro("Falha ao atualizar evento", error);
      return paraEvento(data);
    },
    async definirStatus(id, status) {
      const { error } = await db().from("eventos").update({ status }).eq("id", id);
      erro("Falha ao mudar status", error);
    },
    async ligarRemarcacao(origemId, destinoId) {
      const { error: e1 } = await db()
        .from("eventos")
        .update({ evento_destino_id: destinoId, status: "remarcado" })
        .eq("id", origemId);
      erro("Falha ao remarcar", e1);
      const { error: e2 } = await db()
        .from("eventos")
        .update({ evento_origem_id: origemId })
        .eq("id", destinoId);
      erro("Falha ao remarcar", e2);
    },
    async setores(eventoId) {
      const { data, error } = await db()
        .from("setores")
        .select("*")
        .eq("evento_id", eventoId)
        .order("ordem");
      erro("Falha ao ler setores", error);
      return (data ?? []).map(paraSetor);
    },
    async lotes(eventoId) {
      const setores = await bancoSupabase.eventos.setores(eventoId);
      if (setores.length === 0) return [];
      const { data, error } = await db()
        .from("lotes")
        .select("*")
        .in("setor_id", setores.map((s) => s.id))
        .order("ordem");
      erro("Falha ao ler lotes", error);
      return (data ?? []).map(paraLote);
    },
    async aVenda(eventoId): Promise<SetorAVenda[]> {
      const setores = await bancoSupabase.eventos.setores(eventoId);
      const lotes = await bancoSupabase.eventos.lotes(eventoId);
      const reservas = await reservasVivasPorLote(lotes.map((l) => l.id));
      const t = Date.now();

      const livres = (l: Lote) =>
        Math.max(0, l.capacidade - l.vendidos - (reservas.get(l.id) ?? 0));

      return setores.map((setor) => {
        const doSetor = lotes
          .filter((l) => l.setorId === setor.id)
          .sort((a, b) => a.ordem - b.ordem);

        // O lote ativo: primeiro na janela de data que ainda nao
        // esgotou. Vira sozinho, sem ninguem trocar preco as 3h.
        const lote =
          doSetor.find(
            (l) =>
              Date.parse(l.inicio) <= t && t <= Date.parse(l.fim) && livres(l) > 0,
          ) ?? null;

        const capacidade = Math.min(
          doSetor.reduce((s, l) => s + l.capacidade, 0),
          setor.capacidade,
        );
        const ocupado = doSetor.reduce(
          (s, l) => s + l.vendidos + (reservas.get(l.id) ?? 0),
          0,
        );
        const esgotado = ocupado >= capacidade;

        return {
          setor,
          lote,
          disponiveis: lote ? livres(lote) : 0,
          esgotado,
          foraDeJanela: !lote && !esgotado,
        };
      });
    },
    async contextoDoLote(loteId) {
      const { data: lote } = await db()
        .from("lotes")
        .select("*")
        .eq("id", loteId)
        .maybeSingle();
      if (!lote) return null;
      const { data: setor } = await db()
        .from("setores")
        .select("*")
        .eq("id", lote.setor_id)
        .maybeSingle();
      if (!setor) return null;
      const evento = await bancoSupabase.eventos.porId(setor.evento_id);
      if (!evento) return null;
      return { evento, setor: paraSetor(setor), lote: paraLote(lote) };
    },
  },

  estoque: {
    async reservar(loteId, qtd, minutos) {
      // Toda a decisao acontece dentro da funcao no Postgres, sob lock
      // de linha. Ver o porque em supabase/schema.sql.
      const { data, error } = await db().rpc("reservar", {
        p_lote_id: loteId,
        p_qtd: qtd,
        p_minutos: minutos,
      });
      erro("Falha ao reservar", error);
      return (data as string | null) ?? null;
    },
    async confirmar(reservaId) {
      const { data, error } = await db().rpc("confirmar_reserva", {
        p_reserva_id: reservaId,
      });
      erro("Falha ao confirmar reserva", error);
      return data === true;
    },
    async liberar(reservaId) {
      const { error } = await db().rpc("liberar_reserva", { p_reserva_id: reservaId });
      erro("Falha ao liberar reserva", error);
    },
    async disponiveis(loteId) {
      const { data } = await db().from("lotes").select("*").eq("id", loteId).maybeSingle();
      if (!data) return 0;
      const reservas = await reservasVivasPorLote([loteId]);
      return Math.max(0, data.capacidade - data.vendidos - (reservas.get(loteId) ?? 0));
    },
  },

  pedidos: {
    async criar(dados: NovoPedido) {
      const ref = `LM-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomUUID()
        .slice(0, 6)
        .toUpperCase()}`;
      const { data, error } = await db()
        .from("pedidos")
        .insert({
          ref_externa: ref,
          evento_id: dados.eventoId,
          setor_id: dados.setorId,
          lote_id: dados.loteId,
          quantidade: dados.quantidade,
          aniversariante: dados.aniversariante,
          comprador_nome: dados.comprador.nome,
          comprador_cpf: dados.comprador.cpf,
          comprador_email: dados.comprador.email,
          comprador_whatsapp: dados.comprador.whatsapp,
          comprador_nascimento: dados.comprador.nascimento,
          promoter_id: dados.promoterId,
          total_centavos: dados.totalCentavos,
          reserva_id: dados.reservaId,
          termos_aceitos_ip: dados.termosAceitosIp,
        })
        .select()
        .single();
      erro("Falha ao criar pedido", error);
      return paraPedido(data);
    },
    async porRef(ref) {
      const { data } = await db()
        .from("pedidos")
        .select("*")
        .eq("ref_externa", ref)
        .maybeSingle();
      return data ? paraPedido(data) : null;
    },
    async porId(id) {
      const { data } = await db().from("pedidos").select("*").eq("id", id).maybeSingle();
      return data ? paraPedido(data) : null;
    },
    async atualizar(id, patch) {
      const linha: Record<string, unknown> = {};
      if (patch.status !== undefined) linha.status = patch.status;
      if (patch.mpPaymentId !== undefined) linha.mp_payment_id = patch.mpPaymentId;
      if (patch.mpPreferenceId !== undefined) linha.mp_preference_id = patch.mpPreferenceId;
      if (patch.aprovadoEm !== undefined) linha.aprovado_em = patch.aprovadoEm;
      if (patch.reservaId !== undefined) linha.reserva_id = patch.reservaId;

      const { data, error } = await db()
        .from("pedidos")
        .update(linha)
        .eq("id", id)
        .select()
        .single();
      erro("Falha ao atualizar pedido", error);
      return paraPedido(data);
    },
    async listar(filtro) {
      let q = db().from("pedidos").select("*").order("criado_em", { ascending: false });
      if (filtro?.eventoId) q = q.eq("evento_id", filtro.eventoId);
      if (filtro?.status) q = q.eq("status", filtro.status);
      const { data, error } = await q;
      erro("Falha ao listar pedidos", error);
      return (data ?? []).map(paraPedido);
    },
    async porPromoter(promoterId) {
      const { data, error } = await db()
        .from("pedidos")
        .select("*")
        .eq("promoter_id", promoterId);
      erro("Falha ao listar pedidos do promoter", error);
      return (data ?? []).map(paraPedido);
    },
  },

  ingressos: {
    async emitir(pedido, quantidade, setorId, loteId) {
      const { data: lote } = await db()
        .from("lotes")
        .select("preco_centavos")
        .eq("id", loteId)
        .maybeSingle();

      const linhas = Array.from({ length: quantidade }, () => ({
        pedido_id: pedido.id,
        evento_id: pedido.eventoId,
        setor_id: setorId,
        lote_id: loteId,
        codigo: novoCodigo(),
        titular: pedido.comprador.nome,
        origem: "venda",
        preco_pago_centavos: lote?.preco_centavos ?? 0,
        aniversariante: pedido.aniversariante,
      }));

      const { data, error } = await db().from("ingressos").insert(linhas).select();
      erro("Falha ao emitir ingressos", error);
      return (data ?? []).map(paraIngresso);
    },
    async emitirCortesia(dados) {
      const { data, error } = await db()
        .from("ingressos")
        .insert({
          evento_id: dados.eventoId,
          setor_id: dados.setorId,
          lote_id: dados.loteId,
          codigo: novoCodigo(),
          titular: dados.titular,
          origem: dados.aniversariante ? "aniversario" : "cortesia",
          preco_pago_centavos: 0,
          aniversariante: dados.aniversariante,
        })
        .select()
        .single();
      erro("Falha ao emitir cortesia", error);

      // Cortesia ocupa lugar: nao ocupar seria vender um espaco que a
      // casa ja deu de graca.
      const { data: lote } = await db()
        .from("lotes")
        .select("vendidos")
        .eq("id", dados.loteId)
        .maybeSingle();
      if (lote) {
        await db()
          .from("lotes")
          .update({ vendidos: lote.vendidos + 1 })
          .eq("id", dados.loteId);
      }
      return paraIngresso(data);
    },
    async porCodigo(codigo) {
      const { data } = await db()
        .from("ingressos")
        .select("*")
        .eq("codigo", codigo)
        .maybeSingle();
      return data ? paraIngresso(data) : null;
    },
    async porPedido(pedidoId) {
      const { data, error } = await db()
        .from("ingressos")
        .select("*")
        .eq("pedido_id", pedidoId);
      erro("Falha ao ler ingressos", error);
      return (data ?? []).map(paraIngresso);
    },
    async porEvento(eventoId) {
      const { data, error } = await db()
        .from("ingressos")
        .select("*")
        .eq("evento_id", eventoId);
      erro("Falha ao ler ingressos", error);
      return (data ?? []).map(paraIngresso);
    },
    async definirStatus(ids, status: StatusIngresso) {
      if (ids.length === 0) return;
      const { error } = await db().from("ingressos").update({ status }).in("id", ids);
      erro("Falha ao mudar status dos ingressos", error);
    },
    async transferir(deEventoId, paraEventoId) {
      const origem = await bancoSupabase.eventos.setores(deEventoId);
      const destino = await bancoSupabase.eventos.setores(paraEventoId);
      const lotesDestino = await bancoSupabase.eventos.lotes(paraEventoId);
      const ingressos = (await bancoSupabase.ingressos.porEvento(deEventoId)).filter(
        (i) => i.status === "valido",
      );

      let movidos = 0;
      for (const ingresso of ingressos) {
        // Casa o setor pelo NOME: quem pagou camarote nao cai na pista.
        const nome = origem.find((s) => s.id === ingresso.setorId)?.nome;
        const alvo = destino.find((s) => s.nome === nome) ?? destino[0];
        if (!alvo) continue;
        const lote = lotesDestino
          .filter((l) => l.setorId === alvo.id)
          .sort((a, b) => a.ordem - b.ordem)[0];
        if (!lote) continue;

        // O CODIGO NAO MUDA -- quem ja salvou o print nao precisa
        // fazer nada.
        const { error } = await db()
          .from("ingressos")
          .update({
            evento_id: paraEventoId,
            setor_id: alvo.id,
            lote_id: lote.id,
            evento_original_id: ingresso.eventoOriginalId ?? deEventoId,
          })
          .eq("id", ingresso.id);
        erro("Falha ao transferir ingresso", error);
        movidos++;
      }

      // Recontagem dos lotes de destino, uma vez, no fim.
      for (const lote of lotesDestino) {
        const { count } = await db()
          .from("ingressos")
          .select("id", { count: "exact", head: true })
          .eq("lote_id", lote.id);
        await db().from("lotes").update({ vendidos: count ?? 0 }).eq("id", lote.id);
      }
      return movidos;
    },
    async roster(eventoId): Promise<Roster> {
      const evento = await bancoSupabase.eventos.porId(eventoId);
      if (!evento) throw new Error("Evento nao encontrado.");
      const setores = await bancoSupabase.eventos.setores(eventoId);
      const porId = new Map(setores.map((s) => [s.id, s]));
      const ingressos = await bancoSupabase.ingressos.porEvento(eventoId);
      const instante = agora();

      return {
        eventoId,
        eventoRef: evento.ref,
        eventoNome: evento.nome,
        eventoInicio: evento.inicio,
        chaveEvento: await chaveDoEvento(segredoMestre(), eventoId),
        geradoEm: instante,
        servidorEm: instante,
        itens: ingressos.map((i) => ({
          codigo: i.codigo,
          titular: i.titular,
          setor: porId.get(i.setorId)?.nome ?? "?",
          status: i.status,
          aniversariante: i.aniversariante,
          exigeDocumento: porId.get(i.setorId)?.exigeDocumento ?? false,
          checkinEm: i.checkinEm,
        })),
      };
    },
  },

  checkins: {
    async sincronizar(eventoId, lote: CheckinEnviado[]): Promise<ResultadoSync> {
      let aceitos = 0;
      let duplicados = 0;
      const incidentes = new Set<string>();

      // Ordena por horario corrigido: a leitura mais antiga decide,
      // mesmo tendo chegado por ultimo na sincronizacao.
      const ordenado = [...lote].sort((a, c) => a.lidoEm.localeCompare(c.lidoEm));

      for (const enviado of ordenado) {
        const ingresso = await bancoSupabase.ingressos.porCodigo(enviado.codigo);
        let resultado = enviado.resultado;

        if (!ingresso) {
          resultado = "invalido";
        } else if (ingresso.status === "estornado" || ingresso.status === "cancelado") {
          resultado = "invalido";
        } else {
          const jaTinha = ingresso.checkinEm !== null;
          const { data: primeira } = await db().rpc("registrar_checkin", {
            p_ingresso_id: ingresso.id,
            p_lido_em: enviado.lidoEm,
            p_porta: enviado.dispositivo,
          });
          if (primeira === true) {
            resultado = "liberado";
            aceitos++;
            if (jaTinha) {
              duplicados++;
              incidentes.add(enviado.codigo);
            }
          } else {
            resultado = "duplicado";
            duplicados++;
            incidentes.add(enviado.codigo);
          }
        }

        // Idempotencia pelo id gerado no celular: `upsert` com
        // `ignoreDuplicates` faz reenviar a fila dez vezes nao criar
        // dez linhas.
        const { error } = await db()
          .from("checkins")
          .upsert(
            {
              id: enviado.id,
              ingresso_id: ingresso?.id ?? null,
              codigo: enviado.codigo,
              evento_id: eventoId,
              dispositivo: enviado.dispositivo,
              operador: enviado.operador,
              resultado,
              lido_em_dispositivo: enviado.lidoEmDispositivo,
              lido_em: enviado.lidoEm,
            },
            { onConflict: "id", ignoreDuplicates: true },
          );
        erro("Falha ao gravar check-in", error);
      }

      return { aceitos, duplicados, incidentes: [...incidentes] };
    },
    async porEvento(eventoId) {
      const { data, error } = await db()
        .from("checkins")
        .select("*")
        .eq("evento_id", eventoId)
        .order("lido_em", { ascending: false });
      erro("Falha ao ler check-ins", error);
      return (data ?? []).map(paraCheckin);
    },
    async incidentes(eventoId) {
      const leituras = await bancoSupabase.checkins.porEvento(eventoId);
      const porCodigo = new Map<string, Checkin[]>();
      for (const c of leituras) {
        porCodigo.set(c.codigo, [...(porCodigo.get(c.codigo) ?? []), c]);
      }
      return [...porCodigo.entries()]
        .filter(([, l]) => l.length > 1)
        .map(([codigo, l]) => ({ codigo, leituras: l }));
    },
  },

  promotores: {
    async listar() {
      const { data, error } = await db().from("promotores").select("*").order("nome");
      erro("Falha ao listar promotores", error);
      return (data ?? []).map(
        (r): Promoter => ({
          id: r.id,
          nome: r.nome,
          slug: r.slug,
          comissaoPct: Number(r.comissao_pct),
          ativo: r.ativo,
        }),
      );
    },
    async porSlug(slug) {
      const todos = await bancoSupabase.promotores.listar();
      return todos.find((p) => p.slug === slug) ?? null;
    },
    async criar(dados) {
      const { data, error } = await db()
        .from("promotores")
        .insert({ nome: dados.nome, slug: dados.slug, comissao_pct: dados.comissaoPct })
        .select()
        .single();
      erro("Falha ao criar promoter", error);
      return {
        id: data.id,
        nome: data.nome,
        slug: data.slug,
        comissaoPct: Number(data.comissao_pct),
        ativo: data.ativo,
      };
    },
    async definirAtivo(id, ativo) {
      const { error } = await db().from("promotores").update({ ativo }).eq("id", id);
      erro("Falha ao alterar promoter", error);
    },
  },

  operadores: {
    async listar() {
      const { data, error } = await db().from("operadores").select("*").order("nome");
      erro("Falha ao listar operadores", error);
      return (data ?? []).map(
        (r): Operador => ({ id: r.id, nome: r.nome, pinHash: r.pin_hash, ativo: r.ativo }),
      );
    },
    async porPin(pin) {
      const { data } = await db()
        .from("operadores")
        .select("*")
        .eq("pin_hash", hashPin(pin))
        .eq("ativo", true)
        .maybeSingle();
      return data
        ? { id: data.id, nome: data.nome, pinHash: data.pin_hash, ativo: data.ativo }
        : null;
    },
    async criar(dados) {
      const { data, error } = await db()
        .from("operadores")
        .insert({ nome: dados.nome, pin_hash: hashPin(dados.pin) })
        .select()
        .single();
      erro("Falha ao criar operador", error);
      return { id: data.id, nome: data.nome, pinHash: data.pin_hash, ativo: data.ativo };
    },
    async definirAtivo(id, ativo) {
      const { error } = await db().from("operadores").update({ ativo }).eq("id", id);
      erro("Falha ao alterar operador", error);
    },
  },

  arquivos: {
    async put(pasta, nome, dados) {
      const chave = `${pasta}/${Date.now()}-${nome.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await db().storage.from("flyers").upload(chave, dados, {
        upsert: true,
      });
      erro("Falha ao enviar arquivo", error);
      return chave;
    },
    publicUrl(chave) {
      return db().storage.from("flyers").getPublicUrl(chave).data.publicUrl;
    },
    async remove(chave) {
      await db().storage.from("flyers").remove([chave]);
    },
  },
};
