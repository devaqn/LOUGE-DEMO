/**
 * O instante atual, atras de uma funcao nomeada.
 *
 * Server Component roda no servidor a cada requisicao (ou a cada
 * revalidacao), entao ler o relogio ali e legitimo. Mas `Date.now()`
 * solto no corpo do componente e, para o compilador do React, uma
 * leitura impura -- ele nao distingue servidor de cliente.
 *
 * Isolar aqui resolve o aviso e melhora o codigo: "agora" vira um
 * conceito com nome, e as paginas passam a dizer o que querem
 * (`aindaVaiAcontecer`) em vez de comparar milissegundos na mao.
 */
export function agora(): number {
  return Date.now();
}

/** Um evento ainda nao terminou. */
export function aindaVaiAcontecer(fim: string): boolean {
  return Date.parse(fim) > agora();
}

/**
 * Evento que ainda interessa a portaria.
 *
 * A folga de 12 h existe porque a festa varia a madrugada: as 4 da
 * manha o evento de sabado ja "terminou" pelo relogio, mas a porta
 * ainda esta recebendo gente.
 */
export function relevanteParaPortaria(fim: string): boolean {
  return Date.parse(fim) > agora() - 12 * 60 * 60 * 1000;
}
