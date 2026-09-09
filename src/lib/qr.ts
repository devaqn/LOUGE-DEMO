/* ============================================================
   O codigo do ingresso: assinatura, formato e conferencia.

   Este arquivo roda NOS DOIS LADOS -- assina no servidor e
   confere no celular do segurança, offline, com o 4G caido.
   Por isso usa Web Crypto (`crypto.subtle`), que existe no
   Node 20+ e no navegador, em vez de `node:crypto`.

   E deliberado: se assinatura e conferencia fossem dois codigos
   diferentes, bastaria uma divergencia sutil entre eles para a
   porta recusar ingressos legitimos numa noite lotada -- o pior
   momento possivel para descobrir.
============================================================ */

/** Versao do formato. Se o payload mudar, isto muda junto e o
 *  scanner velho recusa em vez de interpretar errado. */
const PREFIXO = "LM1";

/** 16 bytes (128 bits). Sobra folga contra forca bruta e mantem o
 *  QR na versao 3-4, que a camera pega de primeira na fila. */
const BYTES_ASSINATURA = 16;

const enc = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(chave: string, mensagem: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(chave),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(mensagem));
  return new Uint8Array(sig);
}

/**
 * Chave derivada por evento -- nunca o segredo mestre.
 *
 * Validar offline obriga a chave a MORAR no celular do segurança.
 * Com a chave mestre la, um aparelho perdido comprometeria todos os
 * eventos futuros da casa. Com a derivada, o estrago para no evento
 * daquela noite, que amanha ja acabou.
 */
export async function chaveDoEvento(
  segredoMestre: string,
  eventoId: string,
): Promise<string> {
  return base64url(await hmac(segredoMestre, `evento:${eventoId}`));
}

async function assinar(chaveEvento: string, corpo: string): Promise<string> {
  const mac = await hmac(chaveEvento, corpo);
  return base64url(mac.slice(0, BYTES_ASSINATURA));
}

/**
 * Monta o conteudo do QR.
 *
 * Formato: LM1.<codigo>.<refEvento>.<assinatura>   (~46 caracteres)
 *
 * Nao existe campo de expiracao aqui de proposito. A validade JA e o
 * proprio evento, e carimbar uma data dentro do codigo quebraria
 * exatamente o caso que este sistema precisa resolver: remarcar a
 * festa de setembro para outubro venceria todo QR ja emitido, e
 * cada pessoa que salvou o print bateria na porta com um codigo
 * morto.
 */
export async function montarPayload(
  chaveEvento: string,
  codigo: string,
  refEvento: string,
): Promise<string> {
  const corpo = `${codigo}.${refEvento}`;
  return `${PREFIXO}.${corpo}.${await assinar(chaveEvento, corpo)}`;
}

export type LeituraQr =
  | { ok: true; codigo: string; refEvento: string }
  | { ok: false; motivo: "formato" | "assinatura" };

/**
 * Confere um QR lido. Roda no celular, sem rede.
 *
 * Devolve so se o codigo e AUTENTICO -- se ele ja foi usado, se e
 * deste evento ou se foi estornado e decisao de quem tem a lista
 * (ver `checkin.ts`). Aqui e uma pergunta so: esse codigo saiu
 * mesmo da nossa maquina?
 */
export async function conferirPayload(
  chaveEvento: string,
  bruto: string,
): Promise<LeituraQr> {
  const partes = bruto.trim().split(".");
  if (partes.length !== 4) return { ok: false, motivo: "formato" };

  const [prefixo, codigo, refEvento, assinatura] = partes;
  if (prefixo !== PREFIXO || !codigo || !refEvento || !assinatura) {
    return { ok: false, motivo: "formato" };
  }

  const esperada = await assinar(chaveEvento, `${codigo}.${refEvento}`);
  if (!igualEmTempoConstante(esperada, assinatura)) {
    return { ok: false, motivo: "assinatura" };
  }
  return { ok: true, codigo, refEvento };
}

/**
 * Comparacao de tempo constante.
 *
 * O LAGO tem um `verifySignedFile` que compara assinatura com `!==`;
 * aqui isso nao passa. Sair no primeiro caractere diferente vaza,
 * pelo tempo de resposta, quantos caracteres o atacante ja acertou --
 * e transforma adivinhar uma assinatura de 22 caracteres num
 * problema de 22 tentativas em vez de 2^128.
 */
function igualEmTempoConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Gera o codigo do ingresso: 8 bytes aleatorios em base64url.
 *
 * Opaco e sem ordem, nunca sequencial -- id em sequencia deixa
 * qualquer um somar 1 e adivinhar o ingresso do vizinho.
 */
export function novoCodigo(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return base64url(bytes);
}

/** Curto e opaco, para caber no QR e ser comparavel na porta. */
export function novaRefEvento(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return base64url(bytes).slice(0, 6);
}

/** Como o codigo aparece impresso, para busca manual quando o QR
 *  esta ilegivel ou o celular do cliente morreu. */
export function codigoLegivel(codigo: string): string {
  return codigo.replace(/(.{4})/g, "$1 ").trim().toUpperCase();
}
