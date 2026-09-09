import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { segredoMestre, senhaDoPainel } from "./segredo";

/* ============================================================
   Duas sessoes diferentes, de proposito.

   PAINEL: quem mexe em preco, ve faturamento e remarca evento.
   PORTA:  quem so precisa liberar entrada.

   Separar nao e formalidade. O celular da portaria fica com um
   terceirizado, na rua, a noite inteira -- se ele carregasse a
   sessao do painel, quem pegasse o aparelho veria o caixa da casa
   e poderia cancelar um evento.
============================================================ */

const COOKIE_PAINEL = "lounge_admin";
const COOKIE_PORTA = "lounge_porta";

const HORAS_PAINEL = 12;
/** A porta dura uma noite: entra as 21h, fecha as 6h. */
const HORAS_PORTA = 10;

function assinar(payload: string): string {
  return createHmac("sha256", segredoMestre()).update(payload).digest("hex");
}

/**
 * Comparacao de tempo constante.
 *
 * `timingSafeEqual` exige buffers do mesmo tamanho -- passar dois de
 * tamanhos diferentes lanca excecao. Passar os dois por HMAC antes
 * iguala o comprimento sem revelar nada sobre o conteudo.
 */
function iguais(a: string, b: string): boolean {
  const ha = createHmac("sha256", segredoMestre()).update(a).digest();
  const hb = createHmac("sha256", segredoMestre()).update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** O valor do cookie e `<dados>.<expiracao>.<assinatura>`. A
 *  expiracao faz parte do que e assinado -- fora dela, qualquer um
 *  esticaria a propria sessao editando o cookie. */
function montarCookie(dados: string, horas: number): string {
  const expira = Date.now() + horas * 60 * 60 * 1000;
  const corpo = `${dados}.${expira}`;
  return `${corpo}.${assinar(corpo)}`;
}

function lerCookie(bruto: string | undefined): string | null {
  if (!bruto) return null;
  const partes = bruto.split(".");
  if (partes.length !== 3) return null;
  const [dados, expiraRaw, assinatura] = partes;
  const expira = Number(expiraRaw);
  if (!expira || Number.isNaN(expira) || expira < Date.now()) return null;
  if (!iguais(assinatura, assinar(`${dados}.${expira}`))) return null;
  return dados;
}

const opcoes = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

// ------------------------------------------------------------
// Painel
// ------------------------------------------------------------

export async function entrarNoPainel(senha: string): Promise<boolean> {
  if (!iguais(senha, senhaDoPainel())) return false;
  const jar = await cookies();
  jar.set(COOKIE_PAINEL, montarCookie("admin", HORAS_PAINEL), opcoes(HORAS_PAINEL * 3600));
  return true;
}

export async function sairDoPainel(): Promise<void> {
  (await cookies()).delete(COOKIE_PAINEL);
}

export async function autenticadoNoPainel(): Promise<boolean> {
  const jar = await cookies();
  return lerCookie(jar.get(COOKIE_PAINEL)?.value) === "admin";
}

// ------------------------------------------------------------
// Porta
// ------------------------------------------------------------

export async function entrarNaPorta(operadorId: string, nome: string): Promise<void> {
  const jar = await cookies();
  jar.set(
    COOKIE_PORTA,
    montarCookie(`${operadorId}|${encodeURIComponent(nome)}`, HORAS_PORTA),
    opcoes(HORAS_PORTA * 3600),
  );
}

export async function sairDaPorta(): Promise<void> {
  (await cookies()).delete(COOKIE_PORTA);
}

export async function operadorAtual(): Promise<{ id: string; nome: string } | null> {
  const jar = await cookies();
  const dados = lerCookie(jar.get(COOKIE_PORTA)?.value);
  if (!dados) return null;
  const [id, nome] = dados.split("|");
  return { id, nome: decodeURIComponent(nome ?? "") };
}
