import { describe, expect, it } from "vitest";
import {
  chaveDoEvento,
  conferirPayload,
  montarPayload,
  novaRefEvento,
  novoCodigo,
} from "../qr";

const MESTRE = "segredo-de-teste-nao-use-em-producao";

describe("codigo do ingresso", () => {
  it("nao repete e nao e sequencial", () => {
    const codigos = new Set(Array.from({ length: 5000 }, () => novoCodigo()));
    expect(codigos.size).toBe(5000);
  });
});

describe("chave derivada por evento", () => {
  it("da chaves diferentes para eventos diferentes", async () => {
    const a = await chaveDoEvento(MESTRE, "evento-a");
    const b = await chaveDoEvento(MESTRE, "evento-b");
    expect(a).not.toBe(b);
  });

  it("e estavel para o mesmo evento", async () => {
    expect(await chaveDoEvento(MESTRE, "evento-a")).toBe(
      await chaveDoEvento(MESTRE, "evento-a"),
    );
  });

  // A razao de existir da chave derivada: aparelho perdido compromete
  // a noite, nao o ano inteiro.
  it("nao permite assinar para outro evento", async () => {
    const chaveA = await chaveDoEvento(MESTRE, "evento-a");
    const chaveB = await chaveDoEvento(MESTRE, "evento-b");
    const codigo = novoCodigo();
    const ref = novaRefEvento();

    const payload = await montarPayload(chaveA, codigo, ref);
    const lido = await conferirPayload(chaveB, payload);

    expect(lido.ok).toBe(false);
  });
});

describe("payload do QR", () => {
  it("volta a ler o que assinou", async () => {
    const chave = await chaveDoEvento(MESTRE, "18k-outubro");
    const codigo = novoCodigo();
    const ref = novaRefEvento();

    const lido = await conferirPayload(chave, await montarPayload(chave, codigo, ref));

    expect(lido).toEqual({ ok: true, codigo, refEvento: ref });
  });

  it("cabe em QR de baixa densidade", async () => {
    const chave = await chaveDoEvento(MESTRE, "18k-outubro");
    const payload = await montarPayload(chave, novoCodigo(), novaRefEvento());
    expect(payload.length).toBeLessThanOrEqual(50);
  });

  it("recusa um caractere trocado", async () => {
    const chave = await chaveDoEvento(MESTRE, "18k-outubro");
    const payload = await montarPayload(chave, novoCodigo(), novaRefEvento());
    const adulterado = payload.slice(0, -1) + (payload.at(-1) === "A" ? "B" : "A");

    expect(await conferirPayload(chave, adulterado)).toEqual({
      ok: false,
      motivo: "assinatura",
    });
  });

  it("recusa codigo trocado mantendo a assinatura", async () => {
    const chave = await chaveDoEvento(MESTRE, "18k-outubro");
    const ref = novaRefEvento();
    const payload = await montarPayload(chave, novoCodigo(), ref);
    const [prefixo, , refLida, assinatura] = payload.split(".");

    const forjado = [prefixo, novoCodigo(), refLida, assinatura].join(".");

    expect((await conferirPayload(chave, forjado)).ok).toBe(false);
  });

  it("recusa lixo e QR de terceiros", async () => {
    const chave = await chaveDoEvento(MESTRE, "18k-outubro");
    for (const bruto of ["", "abc", "https://outgo.com.br/x", "LM1.a.b", "LM2.a.b.c"]) {
      expect((await conferirPayload(chave, bruto)).ok).toBe(false);
    }
  });
});
