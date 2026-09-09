import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decidir } from "@/lib/checkin";
import { chaveDoEvento, montarPayload, novoCodigo } from "@/lib/qr";
import type { RosterItem } from "@/lib/types";

/* ============================================================
   A porta.

   Duas metades: a DECISAO (funcao pura, roda no celular sem rede)
   e o MERGE (o servidor juntando o que varios aparelhos leram).
============================================================ */

const PASTA = mkdtempSync(join(tmpdir(), "lounge-checkin-"));
process.env.LOUNGE_DATA_DIR = PASTA;

const MESTRE = "segredo-de-teste";
const REF = "AbC123";

function item(parcial: Partial<RosterItem> = {}): RosterItem {
  return {
    codigo: novoCodigo(),
    titular: "Ana Beatriz Silva",
    setor: "FRONT",
    status: "valido",
    aniversariante: false,
    exigeDocumento: false,
    checkinEm: null,
    ...parcial,
  };
}

afterAll(() => rmSync(PASTA, { recursive: true, force: true }));

describe("decisao na porta", () => {
  it("libera um ingresso valido que esta na lista", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    const i = item();
    const d = await decidir(
      await montarPayload(chave, i.codigo, REF),
      chave,
      REF,
      new Map([[i.codigo, i]]),
    );

    expect(d.veredito).toBe("liberado");
    expect(d.cor).toBe("verde");
    expect(d.detalhe).toContain("Ana Beatriz");
  });

  it("recusa a segunda leitura e mostra a hora da primeira", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    const i = item({ checkinEm: "2026-09-17T23:42:00-03:00" });
    const d = await decidir(
      await montarPayload(chave, i.codigo, REF),
      chave,
      REF,
      new Map([[i.codigo, i]]),
    );

    expect(d.veredito).toBe("ja_usado");
    expect(d.cor).toBe("vermelho");
    // O seguranca precisa VER a hora para saber que e print repetido.
    expect(d.detalhe).toContain("23:42");
    expect(d.permiteForcar).toBe(false);
  });

  it("recusa ingresso estornado", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    const i = item({ status: "estornado" });
    const d = await decidir(
      await montarPayload(chave, i.codigo, REF),
      chave,
      REF,
      new Map([[i.codigo, i]]),
    );

    expect(d.veredito).toBe("cancelado");
    expect(d.cor).toBe("vermelho");
  });

  it("recusa QR assinado com a chave de outro evento", async () => {
    const chaveA = await chaveDoEvento(MESTRE, "festa-a");
    const chaveB = await chaveDoEvento(MESTRE, "festa-b");
    const i = item();

    const d = await decidir(
      await montarPayload(chaveA, i.codigo, REF),
      chaveB,
      REF,
      new Map([[i.codigo, i]]),
    );

    expect(d.veredito).toBe("nao_confere");
    expect(d.permiteForcar).toBe(false);
  });

  it("recusa QR de qualquer outra origem", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    for (const bruto of ["", "https://outgo.com.br/x", "LM1.a.b.c"]) {
      const d = await decidir(bruto, chave, REF, new Map());
      expect(d.cor).toBe("vermelho");
      expect(d.permiteForcar).toBe(false);
    }
  });

  /* A venda de ultima hora: assinatura boa, mas o aparelho baixou a
     lista antes dessa compra existir. Nem verde nem vermelho. */
  it("marca para conferencia o ingresso fora da lista baixada", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    const d = await decidir(
      await montarPayload(chave, novoCodigo(), REF),
      chave,
      REF,
      new Map(),
    );

    expect(d.veredito).toBe("fora_da_lista");
    expect(d.cor).toBe("ambar");
    // Este e o unico estado que deixa o operador decidir -- e o que
    // impede a fila de travar para quem acabou de pagar.
    expect(d.permiteForcar).toBe(true);
  });

  it("avisa quando o setor exige documento", async () => {
    const chave = await chaveDoEvento(MESTRE, "e1");
    const i = item({ setor: "CAMAROTE OPEN BAR", exigeDocumento: true });
    const d = await decidir(
      await montarPayload(chave, i.codigo, REF),
      chave,
      REF,
      new Map([[i.codigo, i]]),
    );

    expect(d.veredito).toBe("liberado");
    expect(d.item?.exigeDocumento).toBe(true);
  });
});

describe("merge das leituras no servidor", () => {
  type Driver = typeof import("@/lib/db/local").bancoLocal;
  let db: Driver;
  let eventoId: string;
  let codigos: string[];

  beforeAll(async () => {
    ({ bancoLocal: db } = await import("@/lib/db/local"));
    const evento = (await db.eventos.listarPublicados())[0]!;
    eventoId = evento.id;
    codigos = (await db.ingressos.porEvento(eventoId))
      .filter((i) => !i.checkinEm)
      .slice(0, 6)
      .map((i) => i.codigo);
    expect(codigos.length).toBeGreaterThanOrEqual(4);
  });

  const leitura = (codigo: string, quando: string, porta: string) => ({
    id: randomUUID(),
    codigo,
    dispositivo: porta,
    operador: "Portaria 1",
    lidoEmDispositivo: quando,
    lidoEm: quando,
    resultado: "liberado" as const,
  });

  it("aceita a primeira leitura e marca a segunda como duplicada", async () => {
    const codigo = codigos[0]!;
    const t1 = "2026-09-17T23:10:00.000Z";
    const t2 = "2026-09-17T23:40:00.000Z";

    const a = await db.checkins.sincronizar(eventoId, [
      leitura(codigo, t1, "Porta 1"),
    ]);
    expect(a).toMatchObject({ aceitos: 1, duplicados: 0 });

    const b = await db.checkins.sincronizar(eventoId, [
      leitura(codigo, t2, "Porta 2"),
    ]);
    expect(b.duplicados).toBe(1);
    // O painel precisa saber que aconteceu -- e o unico jeito de a
    // seguranca agir sobre print compartilhado.
    expect(b.incidentes).toContain(codigo);
  });

  it("reenviar a mesma fila nao cria leitura nova", async () => {
    const fila = [leitura(codigos[1]!, "2026-09-17T23:15:00.000Z", "Porta 1")];

    const primeira = await db.checkins.sincronizar(eventoId, fila);
    expect(primeira.aceitos).toBe(1);

    // A fila do celular so e limpa depois da resposta; se a rede cair
    // no meio, ela sobe de novo inteira.
    for (let i = 0; i < 3; i++) {
      const r = await db.checkins.sincronizar(eventoId, fila);
      expect(r).toMatchObject({ aceitos: 0, duplicados: 0 });
    }

    const todos = await db.checkins.porEvento(eventoId);
    expect(todos.filter((c) => c.codigo === codigos[1]!)).toHaveLength(1);
  });

  /* Relogio de celular anda torto. A leitura das 23:05 pode chegar
     DEPOIS da leitura das 23:20, vinda de outro aparelho. */
  it("a leitura mais antiga vence, mesmo chegando por ultimo", async () => {
    const codigo = codigos[2]!;
    const tarde = "2026-09-17T23:20:00.000Z";
    const cedo = "2026-09-17T23:05:00.000Z";

    await db.checkins.sincronizar(eventoId, [leitura(codigo, tarde, "Porta 2")]);
    await db.checkins.sincronizar(eventoId, [leitura(codigo, cedo, "Porta 1")]);

    const ingresso = await db.ingressos.porCodigo(codigo);
    expect(new Date(ingresso!.checkinEm!).toISOString()).toBe(cedo);
    expect(ingresso!.checkinPorta).toBe("Porta 1");
  });

  it("juntas na mesma fila, resolve pela hora e nao pela ordem", async () => {
    const codigo = codigos[3]!;
    const cedo = "2026-09-17T22:50:00.000Z";
    const tarde = "2026-09-17T23:50:00.000Z";

    // A mais TARDE vem primeiro no array, de proposito.
    const r = await db.checkins.sincronizar(eventoId, [
      leitura(codigo, tarde, "Porta 2"),
      leitura(codigo, cedo, "Porta 1"),
    ]);

    expect(r.aceitos).toBe(1);
    expect(r.duplicados).toBe(1);

    const ingresso = await db.ingressos.porCodigo(codigo);
    expect(new Date(ingresso!.checkinEm!).toISOString()).toBe(cedo);
  });

  it("um codigo que nao existe entra como invalido, nao como entrada", async () => {
    const r = await db.checkins.sincronizar(eventoId, [
      leitura("codigo-inventado", new Date().toISOString(), "Porta 1"),
    ]);

    expect(r.aceitos).toBe(0);
    const gravado = (await db.checkins.porEvento(eventoId)).find(
      (c) => c.codigo === "codigo-inventado",
    );
    expect(gravado?.resultado).toBe("invalido");
  });
});
