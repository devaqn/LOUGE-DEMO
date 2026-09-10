import { describe, expect, it } from "vitest";
import {
  dataCurta,
  dataLonga,
  dataPorExtenso,
  diaDaSemanaCurto,
  diaDaSemanaLongo,
  diaDoMes,
  hora,
  horaCurta,
  mesCurto,
  mesLongo,
} from "../data";

/* ============================================================
   O bug que so aparecia publicado.

   O servidor do Netlify roda em UTC. A festa comeca as 22h de
   Recife, que em UTC ja e 01h do DIA SEGUINTE -- entao
   `new Date(iso).getDate()` devolvia 20 onde o flyer dizia 19, e
   "DOM" onde o cartaz dizia "SAB".

   O `TZ` do processo de teste e o do CI podem ser qualquer coisa.
   Estas asserçoes so passam se a formatacao ignorar o relogio da
   maquina e usar sempre o fuso da casa.
============================================================ */

// Sabado, 19/09/2026, 22h em Recife (UTC-3).
// Em UTC isto e 2026-09-20T01:00Z -- dia e dia-da-semana diferentes.
const SABADO_22H = "2026-09-19T22:00:00-03:00";

// A mesma festa, escrita em UTC. Tem que dar exatamente o mesmo.
const MESMO_INSTANTE_EM_UTC = "2026-09-20T01:00:00.000Z";

describe("a data e sempre a da casa, nao a do servidor", () => {
  it("o dia do mes nao anda quando o servidor esta em UTC", () => {
    expect(diaDoMes(SABADO_22H)).toBe("19");
    expect(diaDoMes(MESMO_INSTANTE_EM_UTC)).toBe("19");
  });

  it("o dia da semana bate com o que esta escrito no flyer", () => {
    expect(diaDaSemanaCurto(SABADO_22H)).toBe("SÁB");
    expect(diaDaSemanaLongo(SABADO_22H)).toBe("SÁBADO");
    expect(diaDaSemanaCurto(MESMO_INSTANTE_EM_UTC)).toBe("SÁB");
  });

  it("o mes nao vira no fim de mes", () => {
    // 30/09 as 22h em Recife = 01/10 em UTC. Aqui e setembro.
    const ultimoDia = "2026-09-30T22:00:00-03:00";
    expect(diaDoMes(ultimoDia)).toBe("30");
    expect(mesCurto(ultimoDia)).toBe("SET");
    expect(mesLongo(ultimoDia)).toBe("SETEMBRO");
  });

  it("o ano nao vira no reveillon", () => {
    // 31/12 as 22h em Recife = 01/01 do ano seguinte em UTC.
    const reveillon = "2026-12-31T22:00:00-03:00";
    expect(dataCurta(reveillon)).toBe("31/12/2026");
  });

  it("a hora e a que a casa abre, nao a do relogio do servidor", () => {
    expect(hora(SABADO_22H)).toBe("22:00");
    expect(hora(MESMO_INSTANTE_EM_UTC)).toBe("22:00");
    expect(horaCurta(SABADO_22H)).toBe("22H");
  });

  it("a madrugada do fim da festa continua sendo do dia seguinte", () => {
    // A festa vara ate as 04h30 de domingo.
    const fim = "2026-09-20T04:30:00-03:00";
    expect(diaDoMes(fim)).toBe("20");
    expect(diaDaSemanaCurto(fim)).toBe("DOM");
    expect(hora(fim)).toBe("04:30");
  });

  it("meia-noite nao vira 24:00", () => {
    const meiaNoite = "2026-09-20T00:00:00-03:00";
    expect(hora(meiaNoite)).toBe("00:00");
    expect(diaDoMes(meiaNoite)).toBe("20");
  });
});

describe("textos prontos", () => {
  it("monta a linha da agenda", () => {
    expect(dataLonga(SABADO_22H)).toBe("Sábado, 19 de set");
  });

  it("monta a linha do e-mail", () => {
    expect(dataPorExtenso(SABADO_22H)).toBe("Sábado, 19 de setembro · 22:00");
  });
});
