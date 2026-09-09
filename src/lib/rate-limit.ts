/* ============================================================
   Limite por origem -- janela fixa, em memoria.

   Protege o checkout (alguem varrendo ingresso barato), o login do
   painel e o PIN da portaria, que so tem 4 digitos: sem limite,
   10.000 tentativas descobrem qualquer PIN em segundos.

   LIMITE CONHECIDO: o contador vive no processo. Em hospedagem
   serverless, cada instancia tem o seu, entao o teto real e
   `limite x instancias`. Para o volume desta casa isso e folgado;
   se um dia apertar, a migracao e trocar o corpo destas funcoes por
   Postgres ou Redis, mantendo a mesma assinatura.
============================================================ */

interface Balde {
  contagem: number;
  reiniciaEm: number;
}

const baldes = new Map<string, Balde>();

export interface ResultadoLimite {
  liberado: boolean;
  restantes: number;
  tenteEm: number;
}

/** Varredura preguicosa: so quando o mapa cresce, para nao pagar o
 *  custo em toda requisicao. */
function limpar(agora: number) {
  if (baldes.size < 500) return;
  for (const [chave, balde] of baldes) {
    if (balde.reiniciaEm <= agora) baldes.delete(chave);
  }
}

export function limitar(
  chave: string,
  { limite, janelaMs }: { limite: number; janelaMs: number },
): ResultadoLimite {
  const agora = Date.now();
  limpar(agora);

  const balde = baldes.get(chave);
  if (!balde || balde.reiniciaEm <= agora) {
    baldes.set(chave, { contagem: 1, reiniciaEm: agora + janelaMs });
    return { liberado: true, restantes: limite - 1, tenteEm: 0 };
  }

  balde.contagem += 1;
  if (balde.contagem > limite) {
    return {
      liberado: false,
      restantes: 0,
      tenteEm: Math.ceil((balde.reiniciaEm - agora) / 1000),
    };
  }
  return { liberado: true, restantes: limite - balde.contagem, tenteEm: 0 };
}

export function origem(request: Request): string {
  const encaminhado = request.headers.get("x-forwarded-for");
  if (encaminhado) return encaminhado.split(",")[0]!.trim();
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("cf-connecting-ip") ??
    "desconhecido"
  );
}
