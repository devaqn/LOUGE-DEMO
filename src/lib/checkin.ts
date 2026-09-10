// A hora vem do fuso DA CASA, nao do relogio do aparelho: um
// celular de portaria configurado errado mostraria "entrou as 02:42"
// para quem entrou as 23:42, e o seguranca decidiria em cima disso.
import { hora } from "./data";
import { conferirPayload } from "./qr";
import type { ResultadoCheckin, RosterItem } from "./types";

/* ============================================================
   A decisao da porta.

   Funcao pura, sem rede e sem banco: roda no celular do seguranca
   com o 4G caido e roda igual no servidor. Um so lugar decide o
   que a tela mostra -- se a regra vivesse duplicada, uma noite
   lotada seria o pior momento para descobrir que as duas metades
   discordavam.
============================================================ */

export type Veredito =
  | "liberado"
  | "ja_usado"
  | "outro_evento"
  | "cancelado"
  | "nao_confere"
  | "fora_da_lista";

export interface Decisao {
  veredito: Veredito;
  /** O que aparece grande na tela. */
  titulo: string;
  detalhe: string;
  cor: "verde" | "vermelho" | "ambar";
  item: RosterItem | null;
  codigo: string | null;
  /** So o amarelo pergunta. Verde e vermelho sao definitivos. */
  permiteForcar: boolean;
  resultado: ResultadoCheckin;
}

/**
 * @param chaveEvento  chave derivada do evento, veio no roster
 * @param refEsperada  a ref do evento que a portaria selecionou
 * @param lista        indice codigo -> item, do roster baixado
 */
export async function decidir(
  bruto: string,
  chaveEvento: string,
  refEsperada: string,
  lista: Map<string, RosterItem>,
): Promise<Decisao> {
  const leitura = await conferirPayload(chaveEvento, bruto);

  if (!leitura.ok) {
    return {
      veredito: "nao_confere",
      titulo: "NÃO CONFERE",
      detalhe:
        leitura.motivo === "formato"
          ? "Esse QR não é um ingresso do Lounge."
          : "Assinatura inválida — ingresso não saiu do nosso sistema.",
      cor: "vermelho",
      item: null,
      codigo: null,
      permiteForcar: false,
      resultado: "invalido",
    };
  }

  // A assinatura e derivada do evento, entao um ingresso de outra
  // festa ja falharia acima. Este teste pega o caso em que a casa
  // reaproveita a chave e o cliente comprou para outra data.
  if (leitura.refEvento !== refEsperada) {
    return {
      veredito: "outro_evento",
      titulo: "OUTRO EVENTO",
      detalhe: "Esse ingresso é de outra data.",
      cor: "vermelho",
      item: null,
      codigo: leitura.codigo,
      permiteForcar: false,
      resultado: "invalido",
    };
  }

  const item = lista.get(leitura.codigo);

  /*
   * O amarelo e o estado que faz o sistema funcionar na vida real.
   *
   * Gente compra ingresso dentro do Uber a caminho da festa, com o
   * scanner ja offline ha uma hora. Aceitar calado seria abrir a
   * porta para um codigo forjado por quem roubou a chave do evento;
   * recusar seria barrar quem acabou de pagar.
   *
   * Entao: mostra amarelo, deixa o operador liberar, e marca a
   * leitura para conferencia depois. A fila nao trava.
   */
  if (!item) {
    return {
      veredito: "fora_da_lista",
      titulo: "CONFERIR",
      detalhe: "Ingresso não está na lista baixada. Pode ser venda de última hora.",
      cor: "ambar",
      item: null,
      codigo: leitura.codigo,
      permiteForcar: true,
      resultado: "fora_da_lista",
    };
  }

  if (item.status === "estornado" || item.status === "cancelado") {
    return {
      veredito: "cancelado",
      titulo: item.status === "estornado" ? "ESTORNADO" : "CANCELADO",
      detalhe: `${item.titular} — esse ingresso foi devolvido.`,
      cor: "vermelho",
      item,
      codigo: item.codigo,
      permiteForcar: false,
      resultado: "invalido",
    };
  }

  // Primeira leitura vence. A segunda mostra a hora e a porta da
  // primeira, para o seguranca ver na hora que e print repetido.
  if (item.checkinEm) {
    return {
      veredito: "ja_usado",
      titulo: "JÁ UTILIZADO",
      detalhe: `${item.titular} — entrou às ${hora(item.checkinEm)}.`,
      cor: "vermelho",
      item,
      codigo: item.codigo,
      permiteForcar: false,
      resultado: "duplicado",
    };
  }

  return {
    veredito: "liberado",
    titulo: "PODE ENTRAR",
    detalhe: item.titular,
    cor: "verde",
    item,
    codigo: item.codigo,
    permiteForcar: false,
    resultado: "liberado",
  };
}

/**
 * Desvio do relogio do aparelho contra o do servidor.
 *
 * Celular de portaria anda torto -- alguns minutos para frente ou
 * para tras. Como e o horario que decide QUEM ENTROU PRIMEIRO
 * quando dois aparelhos leem o mesmo print offline, carimbar a hora
 * crua do aparelho deixaria o relogio mais atrasado sempre "ganhar".
 */
export function desvioDoRelogio(servidorEm: string): number {
  return Date.parse(servidorEm) - Date.now();
}

export function agoraCorrigido(desvioMs: number): string {
  return new Date(Date.now() + desvioMs).toISOString();
}
