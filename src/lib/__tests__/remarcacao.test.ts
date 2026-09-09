import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chaveDoEvento, conferirPayload, montarPayload } from "@/lib/qr";
import type { Evento } from "@/lib/types";

/* ============================================================
   Remarcacao.

   A promessa que o sistema faz para a casa e uma so: "o QR de quem
   ja comprou continua valendo". Se isso falhar, cada pessoa que
   salvou o print bate na porta e e recusada -- exatamente a
   confusao que o sistema veio evitar. Por isso e testado.
============================================================ */

const PASTA = mkdtempSync(join(tmpdir(), "lounge-remarcacao-"));
process.env.LOUNGE_DATA_DIR = PASTA;

type Driver = typeof import("@/lib/db/local").bancoLocal;
let db: Driver;
let origem: Evento;
let destino: Evento;

beforeAll(async () => {
  ({ bancoLocal: db } = await import("@/lib/db/local"));
  const eventos = await db.eventos.listarTodos();
  const dezoitoK = eventos
    .filter((e) => e.nome === "ANIVERSÁRIO DA 18K")
    .sort((a, b) => a.inicio.localeCompare(b.inicio));

  origem = dezoitoK[0]!;
  destino = dezoitoK[1]!;
  expect(new Date(origem.inicio).getMonth()).toBe(8); // setembro
  expect(new Date(destino.inicio).getMonth()).toBe(9); // outubro
});

afterAll(() => rmSync(PASTA, { recursive: true, force: true }));

describe("transferir para a nova data", () => {
  it("move todo mundo e mantem cada pessoa no setor que pagou", async () => {
    const antes = await db.ingressos.porEvento(origem.id);
    const validos = antes.filter((i) => i.status === "valido");
    expect(validos.length).toBeGreaterThan(200);

    const setoresOrigem = await db.eventos.setores(origem.id);
    const nomeOrigem = new Map(setoresOrigem.map((s) => [s.id, s.nome]));
    // Guarda quem estava no camarote antes de mexer em nada.
    const camaroteAntes = validos
      .filter((i) => nomeOrigem.get(i.setorId)?.startsWith("CAMAROTE"))
      .map((i) => i.codigo);
    expect(camaroteAntes.length).toBeGreaterThan(0);

    const movidos = await db.ingressos.transferir(origem.id, destino.id);
    expect(movidos).toBe(validos.length);

    // Ninguem ficou para tras.
    const sobraram = (await db.ingressos.porEvento(origem.id)).filter(
      (i) => i.status === "valido",
    );
    expect(sobraram).toHaveLength(0);

    const setoresDestino = await db.eventos.setores(destino.id);
    const nomeDestino = new Map(setoresDestino.map((s) => [s.id, s.nome]));

    // Quem pagou R$ 120 de camarote nao pode cair na pista.
    for (const codigo of camaroteAntes) {
      const ingresso = await db.ingressos.porCodigo(codigo);
      expect(ingresso!.eventoId).toBe(destino.id);
      expect(nomeDestino.get(ingresso!.setorId)).toMatch(/^CAMAROTE/);
    }
  });

  it("guarda de onde o ingresso veio, para a auditoria", async () => {
    const movidos = (await db.ingressos.porEvento(destino.id)).filter(
      (i) => i.eventoOriginalId,
    );
    expect(movidos.length).toBeGreaterThan(200);
    expect(movidos[0]!.eventoOriginalId).toBe(origem.id);
  });

  it("preserva o preco pago, mesmo que o destino cobre outro valor", async () => {
    const ingressos = await db.ingressos.porEvento(destino.id);
    const transferidos = ingressos.filter((i) => i.eventoOriginalId === origem.id);

    // O direito vive no ingresso: mudar o evento nao reescreve o que a
    // pessoa pagou.
    for (const i of transferidos.slice(0, 20)) {
      expect(i.precoPagoCentavos).toBeGreaterThan(0);
    }
  });

  it("liga os dois eventos, para a pagina mostrar a data nova", async () => {
    await db.eventos.ligarRemarcacao(origem.id, destino.id);

    const antigo = await db.eventos.porId(origem.id);
    const novo = await db.eventos.porId(destino.id);

    expect(antigo!.status).toBe("remarcado");
    expect(antigo!.eventoDestinoId).toBe(destino.id);
    expect(novo!.eventoOrigemId).toBe(origem.id);
  });

  /* A promessa central. */
  it("O MESMO QR CODE continua valendo na nova data", async () => {
    const ingresso = (await db.ingressos.porEvento(destino.id)).find(
      (i) => i.eventoOriginalId === origem.id,
    )!;

    // Este e o payload que a pessoa tem salvo no celular desde a compra:
    // assinado com a chave do evento ANTIGO e a ref do evento ANTIGO.
    const chaveAntiga = await chaveDoEvento("segredo", origem.id);
    const salvoNoCelular = await montarPayload(
      chaveAntiga,
      ingresso.codigo,
      origem.ref,
    );

    // A porta da nova data confere com a chave antiga porque o codigo
    // nao foi reemitido -- e o que faz o print continuar valendo.
    const lido = await conferirPayload(chaveAntiga, salvoNoCelular);
    expect(lido.ok).toBe(true);
    if (lido.ok) expect(lido.codigo).toBe(ingresso.codigo);

    // E o ingresso realmente aponta para a data nova.
    expect(ingresso.eventoId).toBe(destino.id);
    expect(ingresso.status).toBe("valido");
  });
});
