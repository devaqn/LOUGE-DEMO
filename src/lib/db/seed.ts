import type { NovoEvento, NovoSetor } from "./types";

/* ============================================================
   Catalogo de demonstracao.

   Os eventos, precos e atracoes sao os REAIS da casa, colhidos da
   pagina publica de ingressos deles. A demo precisa bater de frente
   com a realidade -- mostrar "Evento Teste 1" com preco R$ 10 nao
   convence ninguem que ja vende ha dez anos.

   O 18K de 17/09 nasce PUBLICADO e com ingressos vendidos, nao
   cancelado. E de proposito: e assim que da para remarcar ele ao
   vivo na demonstracao e mostrar os ingressos migrando -- que e
   exatamente a confusao que eles descreveram no audio.
============================================================ */

const H22 = "T22:00:00-03:00";
const H0430 = "T04:30:00-03:00";

interface EventoSemente {
  evento: NovoEvento;
  /**
   * Arte real do evento, baixada da pagina publica de ingressos
   * deles. Quadrada (800x800), como todas as que a casa produz.
   *
   * A DATA DO SEED SEGUE O QUE A ARTE ANUNCIA, nunca o contrario.
   * O rotulo do Outgo mente em pelo menos um caso: a imagem que ele
   * lista como "18K 17/09" e na verdade o flyer do MENO K de 12/09
   * -- a casa trocou a arte quando remarcou. Num sistema de venda,
   * flyer dizendo uma data e site dizendo outra e a primeira coisa
   * que o comprador percebe, e a ultima que ele perdoa.
   *
   * `null` quando nao ha arte confiavel: entra o bloco de data.
   */
  flyer: string | null;
  setores: NovoSetor[];
  status: "publicado" | "finalizado";
  /** Quantos ingressos ja vendidos no seed, por setor. */
  vendidos?: { front: number; camarote: number };
}

/** FRONT e CAMAROTE OPEN BAR com os precos reais do 18K. */
function setoresPadrao(
  precoFront: number,
  precoCamarote: number,
  abre: string,
  fecha: string,
): NovoSetor[] {
  return [
    {
      nome: "FRONT",
      descricao: "Pista, em frente ao palco",
      capacidade: 650,
      exigeDocumento: false,
      lotes: [
        {
          nome: "LOTE PROMO",
          precoCentavos: precoFront,
          capacidade: 250,
          inicio: abre,
          fim: fecha,
        },
        {
          nome: "2º LOTE",
          precoCentavos: precoFront + 2000,
          capacidade: 400,
          inicio: abre,
          fim: fecha,
        },
      ],
    },
    {
      nome: "CAMAROTE OPEN BAR",
      descricao: "Camarote com open bar a noite inteira",
      capacidade: 150,
      // R$ 120 pede conferencia de documento na porta: e onde a
      // fraude de print compensa o esforco.
      exigeDocumento: true,
      lotes: [
        {
          nome: "LOTE PROMO",
          precoCentavos: precoCamarote,
          capacidade: 60,
          inicio: abre,
          fim: fecha,
        },
        {
          nome: "2º LOTE",
          precoCentavos: precoCamarote + 3000,
          capacidade: 90,
          inicio: abre,
          fim: fecha,
        },
      ],
    },
  ];
}

const ABRE = "2026-01-01T00:00:00-03:00";

export const SEMENTES: EventoSemente[] = [
  {
    status: "publicado",
    // A arte diz "12 SET · A PARTIR DAS 22H". Data e atracao saem da
    // propria imagem -- ver o comentario sobre flyer acima.
    flyer: "/flyers/meno-k.jpeg",
    evento: {
      nome: "MENO K NO LOUNGE",
      subtitulo: null,
      inicio: `2026-09-12${H22}`,
      fim: `2026-09-13${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["MENO K"],
      descricao:
        "Camarote open bar. Proibida a entrada de menores de 18 anos. Condições especiais para aniversariantes.",
    },
    setores: setoresPadrao(4000, 10000, ABRE, `2026-09-12${H22}`),
    vendidos: { front: 402, camarote: 58 },
  },
  {
    status: "publicado",
    // O evento da demonstracao de remarcacao. SEM ARTE de proposito:
    // a casa trocou o flyer desta data quando remarcou, e inventar
    // uma imagem aqui poria uma data errada na tela. O bloco de data
    // entra no lugar -- que e o comportamento real de um evento
    // cadastrado antes da arte ficar pronta.
    flyer: null,
    evento: {
      nome: "ANIVERSÁRIO DA 18K",
      subtitulo: "10 anos de Lounge",
      inicio: `2026-09-17${H22}`,
      fim: `2026-09-18${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["LELE JP"],
      descricao:
        "Aniversário da 18K no Lounge Music. Condições especiais para aniversariantes. Proibida a entrada de menores de 18 anos.",
    },
    setores: setoresPadrao(5000, 12000, ABRE, `2026-09-17${H22}`),
    vendidos: { front: 214, camarote: 47 },
  },
  {
    status: "publicado",
    // A arte diz "19 SET · SÁB · 22H".
    flyer: "/flyers/de-frente-com-tay.jpeg",
    evento: {
      nome: "DE FRENTE COM TAY",
      subtitulo: "uma noite para ficar na história",
      inicio: `2026-09-19${H22}`,
      fim: `2026-09-20${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["TAY"],
      descricao:
        "Camarote open bar premium. Proibida a entrada de menores de 18 anos.",
    },
    setores: setoresPadrao(4000, 10000, ABRE, `2026-09-19${H22}`),
    vendidos: { front: 128, camarote: 22 },
  },
  {
    status: "publicado",
    flyer: null,
    evento: {
      nome: "DO ARROCHA AO BREGA",
      subtitulo: null,
      inicio: `2026-09-26${H22}`,
      fim: `2026-09-27${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["JÚNIOR SANTOS", "TOCHA"],
      descricao:
        "Do arrocha ao brega, a noite inteira. Proibida a entrada de menores de 18 anos.",
    },
    setores: setoresPadrao(4000, 10000, ABRE, `2026-09-26${H22}`),
    vendidos: { front: 96, camarote: 12 },
  },
  {
    status: "publicado",
    // O destino da remarcacao. A arte diz "SÁB.17.OUT · A PARTIR DAS
    // 22H" e traz o 18K 10 ANOS -- confere com a data.
    flyer: "/flyers/18k-outubro.jpeg",
    evento: {
      nome: "ANIVERSÁRIO DA 18K",
      subtitulo: "nova data",
      inicio: `2026-10-17${H22}`,
      fim: `2026-10-18${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["LELE JP"],
      descricao:
        "Aniversário da 18K no Lounge Music. Camarote open bar premium. Condições especiais para aniversariantes. Proibida a entrada de menores de 18 anos.",
    },
    setores: setoresPadrao(5000, 12000, ABRE, `2026-10-17${H22}`),
    vendidos: { front: 38, camarote: 9 },
  },
  {
    status: "finalizado",
    // A arte diz "05 SET · SÁB".
    flyer: "/flyers/apaixona-lounge.jpeg",
    evento: {
      nome: "APAIXONA LOUNGE",
      subtitulo: null,
      inicio: `2026-09-05${H22}`,
      fim: `2026-09-06${H0430}`,
      capacidadeCasa: 800,
      atracoes: [
        "LUANNY VITAL",
        "ANDRIELLY SOUZA",
        "NANDO RAMOS",
        "THAYK",
        "LEKINHO CAMPOS",
      ],
      descricao: "Camarote open bar. Proibida a entrada de menores de 18 anos.",
    },
    setores: setoresPadrao(4000, 10000, ABRE, `2026-09-05${H22}`),
    vendidos: { front: 618, camarote: 141 },
  },
  {
    status: "finalizado",
    flyer: "/flyers/festival-remember.jpeg",
    evento: {
      nome: "FESTIVAL REMEMBER",
      subtitulo: null,
      inicio: `2026-07-25${H22}`,
      fim: `2026-07-26${H0430}`,
      capacidadeCasa: 800,
      atracoes: ["DJ RESIDENTE"],
      descricao: null,
    },
    setores: setoresPadrao(4000, 10000, ABRE, `2026-07-25${H22}`),
    vendidos: { front: 540, camarote: 120 },
  },
];

export const PROMOTORES_SEMENTE = [
  { nome: "Júnior Santos", slug: "junior-santos", comissaoPct: 10 },
  { nome: "Ziane", slug: "ziane", comissaoPct: 10 },
  { nome: "Lele JP", slug: "lele-jp", comissaoPct: 12 },
];

/** PINs de desenvolvimento. Trocar antes da primeira festa de
 *  verdade -- esta escrito no FALTA.md. */
export const OPERADORES_SEMENTE = [
  { nome: "Portaria 1", pin: "1234" },
  { nome: "Portaria 2", pin: "5678" },
];

/** Nomes para os ingressos semeados. Sao ficticios de proposito:
 *  dado real de cliente nao entra em repositorio. */
export const NOMES_DEMO = [
  "Ana Beatriz Silva", "Carlos Eduardo Lima", "Juliana Ferreira",
  "Rafael Monteiro", "Camila Souza", "Diego Albuquerque",
  "Larissa Cavalcanti", "Bruno Nascimento", "Patrícia Gomes",
  "Thiago Barbosa", "Amanda Rocha", "Felipe Andrade",
  "Mariana Costa", "Lucas Pereira", "Gabriela Ramos",
  "Vinícius Duarte", "Letícia Moura", "Rodrigo Farias",
  "Isabela Correia", "Matheus Vasconcelos",
];
