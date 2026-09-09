/* ============================================================
   Modelo de dominio.

   Regra que sustenta a auditoria: O DIREITO VIVE NO INGRESSO,
   nao numa coluna do evento. Mudar o evento depois nao pode
   alterar o que alguem ja comprou -- por isso preco pago, versao
   dos termos e o aceite ficam carimbados no pedido, e nada que
   aconteca depois os reescreve.
============================================================ */

/** Incremente SEMPRE que o texto dos termos mudar. Sem isso, um
 *  comprovante antigo seria reemitido com termos que aquela
 *  pessoa nunca aceitou. */
export const VERSAO_TERMOS = 1;

export const IDADE_MINIMA = 18;

export type StatusEvento =
  | "rascunho"
  | "publicado"
  | "cancelado"
  | "remarcado"
  | "finalizado";

export type StatusPedido =
  | "pendente"
  | "aprovado"
  | "recusado"
  | "expirado"
  | "estornado";

export type StatusIngresso =
  | "valido"
  | "usado"
  | "transferido"
  | "estornado"
  | "cancelado";

export type OrigemIngresso = "venda" | "cortesia" | "aniversario";

/** O que o scanner respondeu. `fora_da_lista` e o amarelo: assinatura
 *  boa, mas o ingresso nao estava na lista baixada -- venda de ultima
 *  hora com o aparelho ja offline. */
export type ResultadoCheckin =
  | "liberado"
  | "duplicado"
  | "fora_da_lista"
  | "invalido";

export interface Evento {
  id: string;
  /** Curta e opaca. Vai dentro do QR para a porta saber, offline, se
   *  o ingresso e desta festa ou de outra data. */
  ref: string;
  slug: string;
  nome: string;
  subtitulo: string | null;
  flyerUrl: string | null;
  inicio: string;
  fim: string;
  status: StatusEvento;
  capacidadeCasa: number | null;
  atracoes: string[];
  descricao: string | null;
  /** Preenchido na remarcacao: aponta para o evento que foi movido. */
  eventoOrigemId: string | null;
  /** No evento antigo, aponta para o novo. E o que a pagina do
   *  ingresso usa para mostrar "REMARCADO PARA 17/10". */
  eventoDestinoId: string | null;
  criadoEm: string;
}

export interface Setor {
  id: string;
  eventoId: string;
  nome: string;
  descricao: string | null;
  capacidade: number;
  ordem: number;
  /** Camarote de R$120 pede conferencia de documento na porta. */
  exigeDocumento: boolean;
}

export interface Lote {
  id: string;
  setorId: string;
  nome: string;
  precoCentavos: number;
  capacidade: number;
  vendidos: number;
  inicio: string;
  fim: string;
  ordem: number;
}

/** O lote ativo ja resolvido, com o que a tela precisa mostrar. */
export interface SetorAVenda {
  setor: Setor;
  lote: Lote | null;
  disponiveis: number;
  esgotado: boolean;
  /** Nao ha lote na janela de data -- ainda nao abriu ou ja fechou. */
  foraDeJanela: boolean;
}

export interface Comprador {
  nome: string;
  cpf: string;
  email: string;
  whatsapp: string;
  nascimento: string;
}

export interface Pedido {
  id: string;
  refExterna: string;
  eventoId: string;
  /** O que emitir quando o pagamento aprovar. Fica gravado NO PEDIDO,
   *  nao numa variavel do processo: o webhook pode chegar horas depois,
   *  em outra instancia, com o servidor ja reiniciado. */
  setorId: string;
  loteId: string;
  quantidade: number;
  aniversariante: boolean;
  comprador: Comprador;
  promoterId: string | null;
  status: StatusPedido;
  totalCentavos: number;
  mpPaymentId: string | null;
  mpPreferenceId: string | null;
  reservaId: string | null;
  termosAceitosEm: string;
  termosAceitosIp: string;
  versaoTermos: number;
  criadoEm: string;
  aprovadoEm: string | null;
}

export interface Ingresso {
  id: string;
  pedidoId: string;
  eventoId: string;
  setorId: string;
  loteId: string;
  /** Aleatorio e opaco. Nunca sequencial -- id em ordem deixa
   *  qualquer um adivinhar o ingresso do vizinho. */
  codigo: string;
  titular: string;
  status: StatusIngresso;
  origem: OrigemIngresso;
  /** Carimbado na emissao e imutavel: e o que prova quanto foi pago,
   *  mesmo que o lote mude de preco depois. */
  precoPagoCentavos: number;
  aniversariante: boolean;
  checkinEm: string | null;
  checkinPorta: string | null;
  eventoOriginalId: string | null;
  criadoEm: string;
}

export interface Checkin {
  /** Gerado NO CELULAR no momento da leitura. E o que torna a
   *  sincronizacao idempotente: reenviar a fila dez vezes nao cria
   *  dez linhas. */
  id: string;
  ingressoId: string | null;
  codigo: string;
  eventoId: string;
  dispositivo: string;
  operador: string;
  resultado: ResultadoCheckin;
  /** Hora do relogio do aparelho, como veio. */
  lidoEmDispositivo: string;
  /** Hora corrigida pelo desvio medido contra o servidor. E esta que
   *  decide quem entrou primeiro. */
  lidoEm: string;
  sincronizadoEm: string | null;
}

export interface Promoter {
  id: string;
  nome: string;
  slug: string;
  comissaoPct: number;
  ativo: boolean;
}

export interface Operador {
  id: string;
  nome: string;
  pinHash: string;
  ativo: boolean;
}

/** O que o scanner baixa antes da festa. Sem CPF e sem e-mail: a
 *  lista vive no celular de um terceirizado, entao leva so o
 *  necessario para liberar a entrada. */
export interface RosterItem {
  codigo: string;
  titular: string;
  setor: string;
  status: StatusIngresso;
  aniversariante: boolean;
  exigeDocumento: boolean;
  checkinEm: string | null;
}

export interface Roster {
  eventoId: string;
  eventoRef: string;
  eventoNome: string;
  eventoInicio: string;
  /** Chave derivada SO deste evento. Aparelho perdido compromete a
   *  noite, nao o ano inteiro. */
  chaveEvento: string;
  geradoEm: string;
  /** Hora do servidor, para o celular medir o proprio desvio. */
  servidorEm: string;
  itens: RosterItem[];
}
