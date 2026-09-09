import "server-only";

/* ============================================================
   O segredo mestre.

   Assina tres coisas: o cookie de sessao do painel, a sessao do
   operador da portaria e -- por derivacao -- o codigo de cada
   ingresso.

   Nunca sai daqui inteiro. O que vai para o celular do seguranca
   e a chave derivada do evento (`chaveDoEvento` em `qr.ts`), para
   um aparelho perdido comprometer uma noite e nao o ano inteiro.
============================================================ */

const PADRAO_DEV = "lounge-dev-nao-use-em-producao";

export function segredoMestre(): string {
  const valor = process.env.APP_SECRET;
  if (valor && valor.length >= 16) return valor;

  if (process.env.NODE_ENV === "production") {
    // Em producao isto e fatal de proposito. Rodar com o segredo do
    // repositorio significa que qualquer pessoa que leu o codigo
    // consegue forjar um ingresso valido e entrar de graca -- e
    // assinar um cookie de admin.
    throw new Error(
      "APP_SECRET nao configurado. Gere um com: " +
        `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`,
    );
  }
  return PADRAO_DEV;
}

/** O painel avisa em tela quando esta rodando com o segredo de
 *  desenvolvimento, para ninguem publicar sem perceber. */
export function usandoSegredoDeDesenvolvimento(): boolean {
  return segredoMestre() === PADRAO_DEV;
}

export function senhaDoPainel(): string {
  return process.env.ADMIN_PASSWORD ?? "lounge";
}

export function usandoSenhaPadrao(): boolean {
  return !process.env.ADMIN_PASSWORD;
}
