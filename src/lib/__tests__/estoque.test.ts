import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/* ============================================================
   A trava que impede vender o mesmo lugar duas vezes.

   O driver e importado SO DEPOIS de apontar o diretorio de dados
   para uma pasta temporaria -- ele resolve o caminho no momento em
   que o modulo carrega, e importar antes gravaria por cima do banco
   de demonstracao que esta aberto na tela.
============================================================ */

const PASTA = mkdtempSync(join(tmpdir(), "lounge-estoque-"));
process.env.LOUNGE_DATA_DIR = PASTA;

const ONTEM = new Date(Date.now() - 86_400_000).toISOString();
const DAQUI_A_UM_ANO = new Date(Date.now() + 365 * 86_400_000).toISOString();

type Driver = typeof import("@/lib/db/local").bancoLocal;
let db: Driver;
let loteFront: string;
let loteCamarote: string;
let eventoId: string;

beforeAll(async () => {
  ({ bancoLocal: db } = await import("@/lib/db/local"));

  const eventos = await db.eventos.listarPublicados();
  const evento = eventos.find((e) => e.nome === "ANIVERSÁRIO DA 18K")!;
  eventoId = evento.id;

  const aVenda = await db.eventos.aVenda(evento.id);
  loteFront = aVenda.find((s) => s.setor.nome === "FRONT")!.lote!.id;
  loteCamarote = aVenda.find((s) => s.setor.nome.startsWith("CAMAROTE"))!.lote!.id;
});

afterAll(() => rmSync(PASTA, { recursive: true, force: true }));

describe("reserva", () => {
  it("segura os lugares antes de qualquer cobranca", async () => {
    const antes = await db.estoque.disponiveis(loteFront);
    const reserva = await db.estoque.reservar(loteFront, 3, 15);

    expect(reserva).toBeTruthy();
    expect(await db.estoque.disponiveis(loteFront)).toBe(antes - 3);
  });

  it("devolve os lugares quando o pagamento nao acontece", async () => {
    const antes = await db.estoque.disponiveis(loteFront);
    const reserva = await db.estoque.reservar(loteFront, 2, 15);
    await db.estoque.liberar(reserva!);

    expect(await db.estoque.disponiveis(loteFront)).toBe(antes);
  });

  it("transforma reserva em venda ao confirmar", async () => {
    const antes = await db.estoque.disponiveis(loteFront);
    const reserva = await db.estoque.reservar(loteFront, 2, 15);

    expect(await db.estoque.confirmar(reserva!)).toBe(true);
    // Continua fora do estoque: virou venda, nao voltou para a
    // prateleira.
    expect(await db.estoque.disponiveis(loteFront)).toBe(antes - 2);
  });

  it("recusa confirmar duas vezes a mesma reserva", async () => {
    const reserva = await db.estoque.reservar(loteFront, 1, 15);
    expect(await db.estoque.confirmar(reserva!)).toBe(true);
    // Sem isso, um webhook reenviado pelo Mercado Pago somaria a
    // mesma venda de novo e o lote estouraria a capacidade.
    expect(await db.estoque.confirmar(reserva!)).toBe(false);
  });

  it("recusa quantidade fora do limite por compra", async () => {
    await expect(db.estoque.reservar(loteFront, 0, 15)).rejects.toThrow();
    await expect(db.estoque.reservar(loteFront, 99, 15)).rejects.toThrow();
  });
});

describe("disputa pelo ultimo lugar", () => {
  it("so uma pessoa leva, mesmo com todas pedindo junto", async () => {
    // Esvazia o camarote ate sobrar exatamente 1. Em lotes de ate 10,
    // porque o proprio sistema recusa compra maior que isso -- limite
    // que existe para uma pessoa nao levar o setor inteiro e revender.
    let livres = await db.estoque.disponiveis(loteCamarote);
    while (livres > 1) {
      const passo = Math.min(10, livres - 1);
      const encher = await db.estoque.reservar(loteCamarote, passo, 15);
      await db.estoque.confirmar(encher!);
      livres = await db.estoque.disponiveis(loteCamarote);
    }
    expect(await db.estoque.disponiveis(loteCamarote)).toBe(1);

    // Seis pedidos no mesmo instante.
    const tentativas = await Promise.all(
      Array.from({ length: 6 }, () => db.estoque.reservar(loteCamarote, 1, 15)),
    );

    expect(tentativas.filter(Boolean)).toHaveLength(1);
    expect(tentativas.filter((t) => t === null)).toHaveLength(5);
    expect(await db.estoque.disponiveis(loteCamarote)).toBe(0);
  });

  it("compra de grupo falha inteira quando nao cabe todo mundo", async () => {
    // Um setor proprio com exatamente 3 lugares, para o caso ficar
    // exato em vez de depender do que sobrou de outro teste.
    const evento = await db.eventos.criar(
      { nome: "Teste Grupo", inicio: ONTEM, fim: DAQUI_A_UM_ANO },
      [
        {
          nome: "PISTA",
          capacidade: 3,
          lotes: [
            { nome: "UNICO", precoCentavos: 5000, capacidade: 3, inicio: ONTEM, fim: DAQUI_A_UM_ANO },
          ],
        },
      ],
    );
    const lote = (await db.eventos.lotes(evento.id))[0]!;

    // Pedir 4 onde cabem 3 falha INTEIRO. Entregar 3 de 4 deixaria
    // uma pessoa do grupo do lado de fora, com tudo ja pago.
    expect(await db.estoque.reservar(lote.id, 4, 15)).toBeNull();
    expect(await db.estoque.disponiveis(lote.id)).toBe(3);

    // Os 3 continuam podendo ser comprados juntos.
    expect(await db.estoque.reservar(lote.id, 3, 15)).toBeTruthy();
  });
});

describe("reserva vencida", () => {
  it("volta a valer como disponivel sozinha, sem faxina", async () => {
    const antes = await db.estoque.disponiveis(loteFront);
    // Zero minuto: nasce vencida.
    const reserva = await db.estoque.reservar(loteFront, 2, 0);

    expect(reserva).toBeTruthy();
    // A leitura ja desconta as vencidas -- por isso nao existe cron
    // para alguem esquecer de configurar.
    expect(await db.estoque.disponiveis(loteFront)).toBe(antes);
  });
});

describe("teto da casa", () => {
  it("bloqueia um setor mesmo com lote vago, quando a casa encheu", async () => {
    // Dois setores de 10 lugares cada, numa casa que so comporta 12.
    // A soma dos setores passa da lotacao de proposito -- e assim que
    // uma casa real monta pista e camarote.
    const evento = await db.eventos.criar(
      {
        nome: "Teste Lotacao",
        inicio: ONTEM,
        fim: DAQUI_A_UM_ANO,
        capacidadeCasa: 12,
      },
      ["PISTA", "CAMAROTE"].map((nome) => ({
        nome,
        capacidade: 10,
        lotes: [
          { nome: "UNICO", precoCentavos: 5000, capacidade: 10, inicio: ONTEM, fim: DAQUI_A_UM_ANO },
        ],
      })),
    );

    const lotes = await db.eventos.lotes(evento.id);
    const pista = lotes[0]!;
    const camarote = lotes[1]!;

    // 10 na pista: dentro do lote e dentro da casa.
    const a = await db.estoque.reservar(pista.id, 10, 15);
    expect(a).toBeTruthy();
    await db.estoque.confirmar(a!);

    // O camarote ainda tem 10 lugares livres NO LOTE, mas a casa so
    // aceita mais 2. Sem o teto, a venda passaria e a casa receberia
    // 20 pessoas num espaco de 12.
    expect(await db.estoque.disponiveis(camarote.id)).toBe(10);
    expect(await db.estoque.reservar(camarote.id, 3, 15)).toBeNull();

    // Os 2 que cabem continuam a venda.
    expect(await db.estoque.reservar(camarote.id, 2, 15)).toBeTruthy();
    // E agora a casa esta cheia.
    expect(await db.estoque.reservar(camarote.id, 1, 15)).toBeNull();
  });
});
