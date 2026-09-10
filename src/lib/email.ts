import "server-only";
import { Resend } from "resend";
import { CASA } from "./casa";
import { codigoLegivel } from "./qr";
import { reais } from "./utils";
import type { Evento, Ingresso, Pedido } from "./types";

/* ============================================================
   O e-mail que entrega o ingresso.

   Duas regras que valem para tudo aqui:

   1. NUNCA DERRUBA A VENDA. Falha de e-mail e problema de entrega,
      nao de pagamento. Quem ja pagou tem o ingresso na pagina de
      qualquer jeito -- o e-mail e a copia de seguranca, nao o
      original.
   2. NUNCA MANDA O QR NO CORPO. O e-mail leva o LINK. Imagem
      embutida em e-mail cai em spam com facilidade, e a pagina
      precisa ser aberta mesmo: e ela que mostra "JA UTILIZADO"
      depois que a pessoa entra, e a data nova quando o evento e
      remarcado. Um QR congelado dentro do e-mail nao sabe de nada
      disso.
============================================================ */

export function emailConfigurado(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

function remetente(): string {
  return process.env.RESEND_FROM ?? `${CASA.nome} <onboarding@resend.dev>`;
}

export interface ResultadoEnvio {
  enviado: boolean;
  motivo?: string;
}

export async function enviarIngresso(
  pedido: Pedido,
  ingressos: Ingresso[],
  evento: Evento,
  setorNome: string,
): Promise<ResultadoEnvio> {
  if (!emailConfigurado()) {
    return { enviado: false, motivo: "RESEND_API_KEY nao configurada" };
  }
  if (ingressos.length === 0) {
    return { enviado: false, motivo: "pedido sem ingresso" };
  }

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? CASA.url).replace(/\/$/, "");
  const link = `${base}/ingresso/${pedido.id}`;

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: remetente(),
      to: pedido.comprador.email,
      subject: `Seu ingresso — ${evento.nome}`,
      html: corpoHtml({ pedido, ingressos, evento, setorNome, link }),
      text: corpoTexto({ pedido, ingressos, evento, setorNome, link }),
    });
    if (error) return { enviado: false, motivo: error.message };
    return { enviado: true };
  } catch (err) {
    return {
      enviado: false,
      motivo: err instanceof Error ? err.message : "falha no envio",
    };
  }
}

// ------------------------------------------------------------
// Conteudo
// ------------------------------------------------------------

interface Dados {
  pedido: Pedido;
  ingressos: Ingresso[];
  evento: Evento;
  setorNome: string;
  link: string;
}

const DIAS = [
  "Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado",
];
const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

function dataPorExtenso(iso: string): string {
  const d = new Date(iso);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]} · ${hora}`;
}

/** Escapa o que veio do comprador. O nome dele entra no HTML do
 *  e-mail, e um `<` solto ali quebraria o layout no cliente de
 *  e-mail de quem recebe. */
function limpar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function corpoTexto({ pedido, ingressos, evento, setorNome, link }: Dados): string {
  return [
    `${evento.nome.toUpperCase()}`,
    dataPorExtenso(evento.inicio),
    `${CASA.nome} — ${CASA.endereco}, ${CASA.cidade}`,
    "",
    `${ingressos.length} ingresso(s) · ${setorNome}`,
    `Total: ${reais(pedido.totalCentavos)}`,
    "",
    "SEU INGRESSO ESTA AQUI:",
    link,
    "",
    "Na entrada, mostre o QR Code dessa pagina. Nao precisa imprimir.",
    `Leve documento com foto — a casa e ${CASA.idadeMinima}+.`,
    "Cada codigo entra uma vez: nao mande print para outra pessoa.",
    "",
    `Pedido ${pedido.refExterna}`,
    `Duvidas: ${CASA.telefoneVisivel}`,
  ].join("\n");
}

function corpoHtml({ pedido, ingressos, evento, setorNome, link }: Dados): string {
  const codigos = ingressos
    .map(
      (i) => `<tr>
        <td style="padding:6px 0;color:#cfcfd6;font-size:14px">${limpar(i.titular)}</td>
        <td style="padding:6px 0;color:#7e7e8c;font-size:13px;font-family:monospace;text-align:right">${codigoLegivel(i.codigo)}</td>
      </tr>`,
    )
    .join("");

  // Tabelas e estilo em linha, de proposito: cliente de e-mail nao
  // entende flexbox nem folha de estilo externa.
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:0;background:#050506;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050506;padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0e0e11;border:1px solid #1a1a1f;border-radius:10px;overflow:hidden">

  <tr><td style="padding:28px 28px 20px;border-bottom:1px solid #1a1a1f">
    <div style="font-size:11px;letter-spacing:.3em;color:#c8a24a;font-weight:700">INGRESSO CONFIRMADO</div>
    <div style="margin-top:10px;font-size:24px;line-height:1.2;color:#fafafa;font-weight:700">${limpar(evento.nome)}</div>
    <div style="margin-top:6px;font-size:14px;color:#a8a8b4">${dataPorExtenso(evento.inicio)}</div>
  </td></tr>

  <tr><td style="padding:24px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${codigos}</table>
    <div style="margin-top:14px;padding-top:14px;border-top:1px solid #1a1a1f;font-size:13px;color:#7e7e8c">
      ${ingressos.length} ingresso(s) · ${limpar(setorNome)} · ${reais(pedido.totalCentavos)}
    </div>
  </td></tr>

  <tr><td style="padding:0 28px 28px" align="center">
    <a href="${link}" style="display:block;background:#a11f21;color:#fff;text-decoration:none;padding:16px;border-radius:10px;font-weight:700;letter-spacing:.05em;text-align:center">
      ABRIR MEU INGRESSO
    </a>
    <div style="margin-top:12px;font-size:12px;color:#5a5a66">
      Guarde este link. Ele é o seu ingresso.
    </div>
  </td></tr>

  <tr><td style="padding:20px 28px;background:#08080a;border-top:1px solid #1a1a1f">
    <div style="font-size:13px;color:#a8a8b4;line-height:1.7">
      <strong style="color:#cfcfd6">Na entrada</strong><br>
      · Mostre o QR Code na tela. Não precisa imprimir.<br>
      · Leve documento com foto — a casa é ${CASA.idadeMinima}+.<br>
      · <strong style="color:#cfcfd6">Cada código entra uma vez.</strong> Não mande print para outra pessoa: quem chegar depois fica de fora.
    </div>
  </td></tr>

  <tr><td style="padding:18px 28px;background:#08080a;border-top:1px solid #1a1a1f">
    <div style="font-size:12px;color:#5a5a66;line-height:1.7">
      ${CASA.nome} — ${CASA.endereco}<br>
      ${CASA.cidade}<br>
      Dúvidas: ${CASA.telefoneVisivel}<br>
      <span style="color:#3a3a44">Pedido ${pedido.refExterna}</span>
    </div>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;
}

/* ============================================================
   Aviso de remarcacao e de cancelamento.

   Quando a casa remarca uma festa, o sistema resolve os ingressos
   em massa -- mas ninguem fica sabendo se nao for avisado. Este e
   o e-mail que substitui as 261 mensagens no WhatsApp.
============================================================ */

export async function avisarRemarcacao(
  emails: string[],
  eventoAntigo: Evento,
  eventoNovo: Evento,
): Promise<{ enviados: number; falharam: number }> {
  if (!emailConfigurado() || emails.length === 0) {
    return { enviados: 0, falharam: emails.length };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? CASA.url).replace(/\/$/, "");
  let enviados = 0;
  let falharam = 0;

  // Em lotes: o Resend limita quantos e-mails por segundo, e uma
  // rajada de 300 de uma vez volta com 429.
  for (const lote of emLotes(emails, 50)) {
    const resultados = await Promise.allSettled(
      lote.map((email) =>
        resend.emails.send({
          from: remetente(),
          to: email,
          subject: `${eventoAntigo.nome} tem nova data`,
          html: htmlRemarcacao(eventoAntigo, eventoNovo, base),
          text: [
            `${eventoAntigo.nome} foi remarcado.`,
            "",
            `Nova data: ${dataPorExtenso(eventoNovo.inicio)}`,
            "",
            "SEU INGRESSO CONTINUA VALENDO e o mesmo QR Code funciona.",
            "Voce nao precisa fazer nada.",
            "",
            `Se nao puder ir, fale com a casa: ${CASA.telefoneVisivel}`,
          ].join("\n"),
        }),
      ),
    );
    for (const r of resultados) {
      if (r.status === "fulfilled" && !r.value.error) enviados++;
      else falharam++;
    }
  }

  return { enviados, falharam };
}

function htmlRemarcacao(antigo: Evento, novo: Evento, base: string): string {
  return `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#050506;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050506;padding:32px 16px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0e0e11;border:1px solid #5c4718;border-radius:10px">
  <tr><td style="padding:28px">
    <div style="font-size:11px;letter-spacing:.3em;color:#c8a24a;font-weight:700">EVENTO REMARCADO</div>
    <div style="margin-top:10px;font-size:22px;color:#fafafa;font-weight:700">${limpar(antigo.nome)}</div>
    <div style="margin-top:16px;font-size:15px;color:#cfcfd6;line-height:1.7">
      A data mudou de <strong>${dataPorExtenso(antigo.inicio)}</strong>
      para <strong style="color:#e7ce8f">${dataPorExtenso(novo.inicio)}</strong>.
    </div>
    <div style="margin-top:18px;padding:16px;background:#08080a;border-radius:8px;font-size:15px;color:#cfcfd6;line-height:1.7">
      <strong style="color:#fafafa">Seu ingresso continua valendo.</strong><br>
      O mesmo QR Code funciona na data nova — você não precisa fazer nada,
      nem comprar de novo.
    </div>
    <a href="${base}/evento/${novo.slug}" style="display:block;margin-top:20px;background:#a11f21;color:#fff;text-decoration:none;padding:15px;border-radius:10px;font-weight:700;text-align:center">
      VER A NOVA DATA
    </a>
    <div style="margin-top:18px;font-size:13px;color:#7e7e8c;line-height:1.7">
      Se não puder ir na data nova, fale com a casa pelo WhatsApp
      <strong style="color:#cfcfd6">${CASA.telefoneVisivel}</strong> em até 7 dias.
    </div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function* emLotes<T>(itens: T[], tamanho: number): Generator<T[]> {
  for (let i = 0; i < itens.length; i += tamanho) {
    yield itens.slice(i, i + tamanho);
  }
}
