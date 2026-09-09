import type {
  Checkin,
  Evento,
  Ingresso,
  Lote,
  Operador,
  Pedido,
  Promoter,
  ResultadoCheckin,
  Roster,
  Setor,
  SetorAVenda,
  StatusIngresso,
} from "@/lib/types";

/* ============================================================
   A interface do banco.

   Existe por um motivo pratico: o painel e a venda inteira
   precisam funcionar ANTES de qualquer credencial existir. O
   driver local grava JSON em disco; o do Supabase entra quando
   as variaveis aparecem. NENHUMA TELA SABE QUAL ESTA ATIVO.
============================================================ */

export interface NovoEvento {
  nome: string;
  subtitulo?: string | null;
  inicio: string;
  fim: string;
  capacidadeCasa?: number | null;
  atracoes?: string[];
  descricao?: string | null;
  flyerUrl?: string | null;
}

export interface NovoSetor {
  nome: string;
  descricao?: string | null;
  capacidade: number;
  exigeDocumento?: boolean;
  lotes: NovoLote[];
}

export interface NovoLote {
  nome: string;
  precoCentavos: number;
  capacidade: number;
  inicio: string;
  fim: string;
}

export interface NovoPedido {
  eventoId: string;
  setorId: string;
  loteId: string;
  quantidade: number;
  reservaId: string;
  comprador: Pedido["comprador"];
  promoterId: string | null;
  totalCentavos: number;
  termosAceitosIp: string;
  aniversariante: boolean;
}

export interface CheckinEnviado {
  id: string;
  codigo: string;
  dispositivo: string;
  operador: string;
  lidoEmDispositivo: string;
  lidoEm: string;
  /** O que o aparelho decidiu offline. O servidor pode discordar --
   *  ele tem a lista inteira e as leituras dos outros aparelhos. */
  resultado: ResultadoCheckin;
}

export interface ResultadoSync {
  aceitos: number;
  duplicados: number;
  /** Ingressos que apareceram em mais de um aparelho. Sobem como
   *  incidente no painel da portaria. */
  incidentes: string[];
}

export interface EventoRepo {
  listarPublicados(): Promise<Evento[]>;
  listarTodos(): Promise<Evento[]>;
  porSlug(slug: string): Promise<Evento | null>;
  porId(id: string): Promise<Evento | null>;
  porRef(ref: string): Promise<Evento | null>;
  criar(dados: NovoEvento, setores: NovoSetor[]): Promise<Evento>;
  atualizar(id: string, dados: Partial<NovoEvento>): Promise<Evento>;
  definirStatus(id: string, status: Evento["status"]): Promise<void>;
  /** Liga os dois lados da remarcacao, para a pagina do ingresso
   *  saber mostrar "REMARCADO PARA 17/10". */
  ligarRemarcacao(origemId: string, destinoId: string): Promise<void>;
  setores(eventoId: string): Promise<Setor[]>;
  lotes(eventoId: string): Promise<Lote[]>;
  aVenda(eventoId: string): Promise<SetorAVenda[]>;
  /** Resolve um lote ate o evento dele numa consulta so. O checkout
   *  precisa disso porque O PRECO VEM SEMPRE DAQUI, nunca do corpo da
   *  requisicao -- aceitar o valor do cliente deixaria qualquer um
   *  levar o camarote de R$ 120 pagando R$ 1. */
  contextoDoLote(
    loteId: string,
  ): Promise<{ evento: Evento; setor: Setor; lote: Lote } | null>;
}

export interface EstoqueRepo {
  /**
   * Segura `qtd` lugares por `minutos`, ou devolve null se nao coube.
   *
   * Chamado ANTES de criar qualquer cobranca: sem isso, duas pessoas
   * compram o ultimo camarote no mesmo segundo, ambas pagam, e uma
   * fica sem lugar com o dinheiro ja na conta da casa.
   */
  reservar(loteId: string, qtd: number, minutos: number): Promise<string | null>;
  /** Pagamento aprovado: a reserva vira venda. */
  confirmar(reservaId: string): Promise<boolean>;
  /** Pagamento recusado ou expirado: os lugares voltam na hora. */
  liberar(reservaId: string): Promise<void>;
  disponiveis(loteId: string): Promise<number>;
}

export interface PedidoRepo {
  criar(dados: NovoPedido): Promise<Pedido>;
  porRef(ref: string): Promise<Pedido | null>;
  porId(id: string): Promise<Pedido | null>;
  atualizar(id: string, patch: Partial<Pedido>): Promise<Pedido>;
  listar(filtro?: { eventoId?: string; status?: Pedido["status"] }): Promise<Pedido[]>;
  porPromoter(promoterId: string): Promise<Pedido[]>;
}

export interface IngressoRepo {
  emitir(pedido: Pedido, quantidade: number, setorId: string, loteId: string): Promise<Ingresso[]>;
  emitirCortesia(dados: {
    eventoId: string;
    setorId: string;
    loteId: string;
    titular: string;
    aniversariante: boolean;
  }): Promise<Ingresso>;
  porCodigo(codigo: string): Promise<Ingresso | null>;
  porPedido(pedidoId: string): Promise<Ingresso[]>;
  porEvento(eventoId: string): Promise<Ingresso[]>;
  definirStatus(ids: string[], status: StatusIngresso): Promise<void>;
  /** Remarcacao: move os ingressos validos, guardando de onde vieram.
   *  O CODIGO CONTINUA O MESMO -- reemitir faria todo mundo que ja
   *  salvou o print bater na porta e ser recusado. */
  transferir(deEventoId: string, paraEventoId: string): Promise<number>;
  roster(eventoId: string): Promise<Roster>;
}

export interface CheckinRepo {
  sincronizar(eventoId: string, lote: CheckinEnviado[]): Promise<ResultadoSync>;
  porEvento(eventoId: string): Promise<Checkin[]>;
  incidentes(eventoId: string): Promise<{ codigo: string; leituras: Checkin[] }[]>;
}

export interface PromoterRepo {
  listar(): Promise<Promoter[]>;
  porSlug(slug: string): Promise<Promoter | null>;
  criar(dados: { nome: string; slug: string; comissaoPct: number }): Promise<Promoter>;
  definirAtivo(id: string, ativo: boolean): Promise<void>;
}

export interface OperadorRepo {
  listar(): Promise<Operador[]>;
  porPin(pin: string): Promise<Operador | null>;
  criar(dados: { nome: string; pin: string }): Promise<Operador>;
  definirAtivo(id: string, ativo: boolean): Promise<void>;
}

export interface FileStore {
  put(pasta: string, nome: string, dados: Buffer): Promise<string>;
  publicUrl(chave: string): string;
  remove(chave: string): Promise<void>;
}

export interface Database {
  /** O discriminante que deixa o webhook perguntar "estou em
   *  producao?" sem checar variavel de ambiente espalhada. */
  readonly driver: "local" | "supabase";
  eventos: EventoRepo;
  estoque: EstoqueRepo;
  pedidos: PedidoRepo;
  ingressos: IngressoRepo;
  checkins: CheckinRepo;
  promotores: PromoterRepo;
  operadores: OperadorRepo;
  arquivos: FileStore;
}
