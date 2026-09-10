/* ============================================================
   Datas, sempre no fuso da casa.

   Este arquivo existe por causa de um erro que so aparece
   publicado: o servidor do Netlify roda em UTC, e a festa comeca
   as 22h de Recife -- que em UTC ja e 01h do DIA SEGUINTE.

   `new Date(iso).getDate()` usa o fuso de quem esta rodando. No
   notebook (horario de Brasilia) dava 19; no servidor dava 20. O
   flyer dizia "19 SET SAB" e o site dizia "20 SET DOM", na mesma
   tela.

   Nao existe formatacao de data solta no projeto: tudo passa por
   aqui, e aqui o fuso e sempre o da casa.
============================================================ */

/** Onde a casa fica. Nao muda com o servidor. */
export const FUSO_DA_CASA = "America/Recife";

const DIAS_CURTOS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
const DIAS_LONGOS = [
  "Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado",
];
const MESES_CURTOS = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];
const MESES_LONGOS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/**
 * Quebra a data nos numeros que a casa usa, ja no fuso dela.
 *
 * `Intl` e o unico jeito confiavel: ele sabe o deslocamento correto
 * para AQUELA data (inclusive horario de verao, se um dia voltar),
 * o que subtrair horas na mao nao faz.
 */
function partes(iso: string) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO_DA_CASA,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hour12: false,
  }).formatToParts(new Date(iso));

  const pegar = (tipo: string) => f.find((p) => p.type === tipo)?.value ?? "";
  const semana = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    pegar("weekday"),
  );

  return {
    dia: Number(pegar("day")),
    mes: Number(pegar("month")) - 1,
    ano: Number(pegar("year")),
    // `hour12: false` devolve 24 para meia-noite em alguns motores.
    hora: Number(pegar("hour")) % 24,
    minuto: Number(pegar("minute")),
    diaDaSemana: semana < 0 ? 0 : semana,
  };
}

/** "18" — com zero à esquerda, para o bloco grande de data. */
export function diaDoMes(iso: string): string {
  return String(partes(iso).dia).padStart(2, "0");
}

/** "SET" */
export function mesCurto(iso: string): string {
  return MESES_CURTOS[partes(iso).mes];
}

/** "SETEMBRO" */
export function mesLongo(iso: string): string {
  return MESES_LONGOS[partes(iso).mes].toUpperCase();
}

/** "SÁB" */
export function diaDaSemanaCurto(iso: string): string {
  return DIAS_CURTOS[partes(iso).diaDaSemana];
}

/** "SÁBADO" */
export function diaDaSemanaLongo(iso: string): string {
  return DIAS_LONGOS[partes(iso).diaDaSemana].toUpperCase();
}

/** "22:00" */
export function hora(iso: string): string {
  const p = partes(iso);
  return `${String(p.hora).padStart(2, "0")}:${String(p.minuto).padStart(2, "0")}`;
}

/** "22H" — para a linha da capa. */
export function horaCurta(iso: string): string {
  return `${partes(iso).hora}H`;
}

/** "Sábado, 19 de set" */
export function dataLonga(iso: string): string {
  const p = partes(iso);
  return `${DIAS_LONGOS[p.diaDaSemana]}, ${p.dia} de ${MESES_CURTOS[p.mes].toLowerCase()}`;
}

/** "Sábado, 19 de setembro · 22:00" — usado no e-mail. */
export function dataPorExtenso(iso: string): string {
  const p = partes(iso);
  return `${DIAS_LONGOS[p.diaDaSemana]}, ${p.dia} de ${MESES_LONGOS[p.mes]} · ${hora(iso)}`;
}

/** "19/09/2026" */
export function dataCurta(iso: string): string {
  const p = partes(iso);
  return `${String(p.dia).padStart(2, "0")}/${String(p.mes + 1).padStart(2, "0")}/${p.ano}`;
}

/**
 * O dia do calendario do evento, como "2026-09-19".
 *
 * Serve para contas que dependem da DATA e nao do instante: idade
 * minima e janela de aniversariante. Sem isso, uma festa de sabado
 * as 22h conta como domingo num servidor em UTC -- e alguem que faz
 * 18 anos no sabado seria barrado, ou aceito um dia antes.
 */
export function diaDoCalendario(iso: string): string {
  const p = partes(iso);
  return `${p.ano}-${String(p.mes + 1).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}
