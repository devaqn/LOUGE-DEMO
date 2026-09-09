import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chaveDoEvento, novaRefEvento, novoCodigo } from "@/lib/qr";
import { segredoMestre } from "@/lib/segredo";
import type {
  Checkin,
  Evento,
  Ingresso,
  Lote,
  Operador,
  Pedido,
  Promoter,
  Roster,
  Setor,
  SetorAVenda,
  StatusIngresso,
} from "@/lib/types";
import { NOMES_DEMO, OPERADORES_SEMENTE, PROMOTORES_SEMENTE, SEMENTES } from "./seed";
import type {
  CheckinEnviado,
  Database,
  NovoEvento,
  NovoPedido,
  NovoSetor,
  ResultadoSync,
} from "./types";

/* ============================================================
   Driver local -- grava JSON em `.data/`.

   Existe para o sistema inteiro funcionar antes de qualquer
   credencial: da para vender, emitir QR, ler na porta e remarcar
   evento sem ter conta em lugar nenhum.

   Duas defesas que parecem exagero e nao sao:

   1. ESCRITA ATOMICA (temporario + rename). Sem isso, um processo
      morto no meio da gravacao deixa o arquivo pela metade -- e o
      catalogo inteiro some.
   2. FILA DE ESCRITA. Duas requisicoes simultaneas leem o mesmo
      JSON e a segunda grava por cima da primeira. Numa venda de
      ingresso isso significa vender duas vezes o mesmo lugar.
============================================================ */

/** `LOUNGE_DATA_DIR` existe para o teste automatizado rodar num
 *  diretorio proprio, em vez de mexer no banco de demonstracao que
 *  esta aberto na tela durante a apresentacao. */
const DATA_DIR = process.env.LOUNGE_DATA_DIR ?? join(process.cwd(), ".data");
const ARQUIVO = join(DATA_DIR, "banco.json");

const READ_ONLY =
  "Este servidor tem disco somente-leitura, entao nao da para gravar pedidos. " +
  "Configure o Supabase (veja CONFIGURAR.md) para vender em producao.";

interface Reserva {
  id: string;
  loteId: string;
  qtd: number;
  expiraEm: string;
}

interface Banco {
  eventos: Evento[];
  setores: Setor[];
  lotes: Lote[];
  reservas: Reserva[];
  pedidos: Pedido[];
  ingressos: Ingresso[];
  checkins: Checkin[];
  promotores: Promoter[];
  operadores: Operador[];
}

// ------------------------------------------------------------
// Disco
// ------------------------------------------------------------

let podeEscrever: boolean | null = null;

/** Sonda cacheada: hospedagem serverless tem disco somente-leitura.
 *  Descobrir isso na hora de gravar o pedido, DEPOIS de cobrar, seria
 *  o pior momento possivel. */
async function testarEscrita(): Promise<boolean> {
  if (podeEscrever !== null) return podeEscrever;
  try {
    await mkdir(DATA_DIR, { recursive: true });
    const sonda = join(DATA_DIR, `.sonda-${randomUUID()}`);
    await writeFile(sonda, "ok", "utf8");
    await unlink(sonda);
    podeEscrever = true;
  } catch {
    podeEscrever = false;
  }
  return podeEscrever;
}

async function exigirEscrita(): Promise<void> {
  if (!(await testarEscrita())) throw new Error(READ_ONLY);
}

/** Sufixo aleatorio, nao o PID: dois processos do mesmo servico
 *  (o `dev` e o `build` rodando juntos) colidiriam no mesmo
 *  temporario, e no Windows o `rename` falha com EPERM quando o
 *  destino esta travado pelo outro. */
async function gravar(valor: Banco): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${ARQUIVO}.${randomUUID()}.tmp`;
  try {
    await writeFile(tmp, JSON.stringify(valor, null, 2), "utf8");
    await rename(tmp, ARQUIVO);
    // Guarda a marca da PROPRIA escrita, para a releitura seguinte
    // nao achar que outra instancia mexeu no arquivo.
    marcaEmMemoria = await marcaDoArquivo();
  } catch (err) {
    await unlink(tmp).catch(() => undefined);
    throw err;
  }
}

let memoria: Banco | null = null;
/** Momento da ultima modificacao do arquivo que gerou `memoria`. */
let marcaEmMemoria = 0;

async function marcaDoArquivo(): Promise<number> {
  try {
    return (await stat(ARQUIVO)).mtimeMs;
  } catch {
    return 0;
  }
}

/**
 * Le o banco, recarregando quando o arquivo mudou por fora.
 *
 * O cache em memoria nao pode ser eterno. O Next constroi grafos de
 * modulo separados para Route Handler e para Page, e cada um recebe
 * a SUA copia deste modulo -- com o seu proprio `memoria`. Sem a
 * checagem de modificacao, o `/api/checkout` gravava a venda e a
 * pagina do ingresso continuava servindo o estado do arranque:
 * a pessoa pagava e via 404 no proprio ingresso.
 *
 * Um `stat` por leitura e barato perto disso.
 */
async function ler(): Promise<Banco> {
  if (memoria) {
    const marca = await marcaDoArquivo();
    if (marca === marcaEmMemoria) return memoria;
    try {
      memoria = JSON.parse(await readFile(ARQUIVO, "utf8")) as Banco;
      marcaEmMemoria = marca;
      return memoria;
    } catch {
      // Arquivo sumiu ou esta sendo trocado neste instante: segue com
      // o que ja se tem, em vez de derrubar a pagina.
      return memoria;
    }
  }

  try {
    memoria = JSON.parse(await readFile(ARQUIVO, "utf8")) as Banco;
    marcaEmMemoria = await marcaDoArquivo();
  } catch {
    memoria = await semear();
    // Semear nao pode derrubar a leitura: se o disco for somente-leitura
    // ou outro processo estiver gravando, o catalogo ainda serve da
    // memoria e o site publico funciona inteiro.
    if (await testarEscrita()) await gravar(memoria).catch(() => undefined);
  }
  return memoria;
}

let fila: Promise<unknown> = Promise.resolve();

/** Serializa as escritas dentro do processo. Faz o papel do lock de
 *  linha do Postgres: e o que impede vender o mesmo lugar duas vezes. */
function enfileirar<T>(tarefa: () => Promise<T>): Promise<T> {
  const proxima = fila.then(tarefa, tarefa);
  // Uma tarefa que falhou nao pode matar a fila inteira.
  fila = proxima.catch(() => undefined);
  return proxima;
}

async function mutar<T>(fn: (b: Banco) => T | Promise<T>): Promise<T> {
  return enfileirar(async () => {
    await exigirEscrita();
    const banco = await ler();
    const saida = await fn(banco);
    await gravar(banco);
    return saida;
  });
}

// ------------------------------------------------------------
// Semente
// ------------------------------------------------------------

const agora = () => new Date().toISOString();

function slugificar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function hashPin(pin: string): string {
  return createHash("sha256").update(`pin:${pin}`).digest("hex");
}

async function semear(): Promise<Banco> {
  const banco: Banco = {
    eventos: [],
    setores: [],
    lotes: [],
    reservas: [],
    pedidos: [],
    ingressos: [],
    checkins: [],
    promotores: [],
    operadores: [],
  };

  for (const p of PROMOTORES_SEMENTE) {
    banco.promotores.push({ id: randomUUID(), ativo: true, ...p });
  }
  for (const o of OPERADORES_SEMENTE) {
    banco.operadores.push({
      id: randomUUID(),
      nome: o.nome,
      pinHash: hashPin(o.pin),
      ativo: true,
    });
  }

  const usados = new Set<string>();
  for (const s of SEMENTES) {
    const base = slugificar(s.evento.nome);
    let slug = base;
    let n = 2;
    while (usados.has(slug)) slug = `${base}-${n++}`;
    usados.add(slug);

    const eventoId = randomUUID();
    banco.eventos.push({
      id: eventoId,
      ref: novaRefEvento(),
      slug,
      nome: s.evento.nome,
      subtitulo: s.evento.subtitulo ?? null,
      flyerUrl: s.flyer,
      inicio: s.evento.inicio,
      fim: s.evento.fim,
      status: s.status,
      capacidadeCasa: s.evento.capacidadeCasa ?? null,
      atracoes: s.evento.atracoes ?? [],
      descricao: s.evento.descricao ?? null,
      eventoOrigemId: null,
      eventoDestinoId: null,
      criadoEm: agora(),
    });

    s.setores.forEach((setor, i) => {
      const setorId = randomUUID();
      banco.setores.push({
        id: setorId,
        eventoId,
        nome: setor.nome,
        descricao: setor.descricao ?? null,
        capacidade: setor.capacidade,
        ordem: i,
        exigeDocumento: setor.exigeDocumento ?? false,
      });
      setor.lotes.forEach((lote, j) => {
        banco.lotes.push({
          id: randomUUID(),
          setorId,
          nome: lote.nome,
          precoCentavos: lote.precoCentavos,
          capacidade: lote.capacidade,
          vendidos: 0,
          inicio: lote.inicio,
          fim: lote.fim,
          ordem: j,
        });
      });
    });

    if (s.vendidos) {
      semearVendas(banco, eventoId, "FRONT", s.vendidos.front);
      semearVendas(banco, eventoId, "CAMAROTE OPEN BAR", s.vendidos.camarote);
    }
  }

  return banco;
}

/** Vendas de demonstracao: sem elas o painel abre vazio e nao da para
 *  mostrar faturamento, promoter nem remarcacao. */
function semearVendas(banco: Banco, eventoId: string, setorNome: string, qtd: number) {
  const setor = banco.setores.find((s) => s.eventoId === eventoId && s.nome === setorNome);
  if (!setor || qtd <= 0) return;

  const lotes = banco.lotes
    .filter((l) => l.setorId === setor.id)
    .sort((a, b) => a.ordem - b.ordem);

  let restante = qtd;
  for (const lote of lotes) {
    const nesteLote = Math.min(restante, lote.capacidade);
    if (nesteLote <= 0) continue;
    lote.vendidos += nesteLote;
    restante -= nesteLote;

    for (let i = 0; i < nesteLote; i++) {
      const nome = NOMES_DEMO[(i * 7 + lote.ordem * 3) % NOMES_DEMO.length];
      const pedidoId = randomUUID();
      const promoter = i % 3 === 0 ? banco.promotores[i % banco.promotores.length] : null;

      banco.pedidos.push({
        id: pedidoId,
        refExterna: `SEED-${randomUUID().slice(0, 8).toUpperCase()}`,
        eventoId,
        setorId: setor.id,
        loteId: lote.id,
        quantidade: 1,
        aniversariante: i % 17 === 0,
        comprador: {
          nome,
          cpf: "00000000000",
          email: `${slugificar(nome)}@exemplo.com`,
          whatsapp: "5581900000000",
          nascimento: "2000-01-01",
        },
        promoterId: promoter?.id ?? null,
        status: "aprovado",
        totalCentavos: lote.precoCentavos,
        mpPaymentId: null,
        mpPreferenceId: null,
        reservaId: null,
        termosAceitosEm: agora(),
        termosAceitosIp: "127.0.0.1",
        versaoTermos: 1,
        criadoEm: agora(),
        aprovadoEm: agora(),
      });

      banco.ingressos.push({
        id: randomUUID(),
        pedidoId,
        eventoId,
        setorId: setor.id,
        loteId: lote.id,
        codigo: novoCodigo(),
        titular: nome,
        status: "valido",
        origem: "venda",
        precoPagoCentavos: lote.precoCentavos,
        aniversariante: i % 17 === 0,
        checkinEm: null,
        checkinPorta: null,
        eventoOriginalId: null,
        criadoEm: agora(),
      });
    }
    if (restante <= 0) break;
  }
}

// ------------------------------------------------------------
// Consultas compartilhadas
// ------------------------------------------------------------

function reservasVivas(banco: Banco, loteId: string): number {
  const t = Date.now();
  return banco.reservas
    .filter((r) => r.loteId === loteId && Date.parse(r.expiraEm) > t)
    .reduce((soma, r) => soma + r.qtd, 0);
}

/** Reserva vencida volta a valer como disponivel NA LEITURA -- sem
 *  cron, sem job de limpeza para alguem esquecer de configurar. */
function disponiveisNoLote(banco: Banco, lote: Lote): number {
  return Math.max(0, lote.capacidade - lote.vendidos - reservasVivas(banco, lote.id));
}

function ocupacaoDaCasa(banco: Banco, eventoId: string): number {
  const setores = banco.setores.filter((s) => s.eventoId === eventoId).map((s) => s.id);
  return banco.lotes
    .filter((l) => setores.includes(l.setorId))
    .reduce((soma, l) => soma + l.vendidos + reservasVivas(banco, l.id), 0);
}

/** O lote ativo: o primeiro na janela de data que ainda nao esgotou.
 *  Vira sozinho -- ninguem precisa lembrar de trocar preco as 3h. */
function loteAtivo(banco: Banco, setorId: string): Lote | null {
  const t = Date.now();
  return (
    banco.lotes
      .filter((l) => l.setorId === setorId)
      .sort((a, b) => a.ordem - b.ordem)
      .find(
        (l) =>
          Date.parse(l.inicio) <= t &&
          t <= Date.parse(l.fim) &&
          disponiveisNoLote(banco, l) > 0,
      ) ?? null
  );
}

// ------------------------------------------------------------
// Driver
// ------------------------------------------------------------

export const bancoLocal: Database = {
  driver: "local",

  eventos: {
    async listarPublicados() {
      const b = await ler();
      return b.eventos
        .filter((e) => e.status === "publicado" || e.status === "remarcado")
        .sort((a, c) => a.inicio.localeCompare(c.inicio))
        ; 
    },
    async listarTodos() {
      const b = await ler();
      return [...b.eventos].sort((a, c) => c.inicio.localeCompare(a.inicio)); 
    },
    async porSlug(slug) {
      const e = (await ler()).eventos.find((x) => x.slug === slug);
      return e ? e : null;
    },
    async porId(id) {
      const e = (await ler()).eventos.find((x) => x.id === id);
      return e ? e : null;
    },
    async porRef(ref) {
      const e = (await ler()).eventos.find((x) => x.ref === ref);
      return e ? e : null;
    },
    async criar(dados: NovoEvento, setores: NovoSetor[]) {
      return mutar((b) => {
        const id = randomUUID();
        const base = slugificar(dados.nome);
        let slug = base;
        let n = 2;
        while (b.eventos.some((e) => e.slug === slug)) slug = `${base}-${n++}`;

        const evento: Evento = {
          id,
          ref: novaRefEvento(),
          slug,
          nome: dados.nome,
          subtitulo: dados.subtitulo ?? null,
          flyerUrl: dados.flyerUrl ?? null,
          inicio: dados.inicio,
          fim: dados.fim,
          status: "rascunho",
          capacidadeCasa: dados.capacidadeCasa ?? null,
          atracoes: dados.atracoes ?? [],
          descricao: dados.descricao ?? null,
          eventoOrigemId: null,
          eventoDestinoId: null,
          criadoEm: agora(),
        };
        b.eventos.push(evento);

        setores.forEach((setor, i) => {
          const setorId = randomUUID();
          b.setores.push({
            id: setorId,
            eventoId: id,
            nome: setor.nome,
            descricao: setor.descricao ?? null,
            capacidade: setor.capacidade,
            ordem: i,
            exigeDocumento: setor.exigeDocumento ?? false,
          });
          setor.lotes.forEach((lote, j) => {
            b.lotes.push({
              id: randomUUID(),
              setorId,
              nome: lote.nome,
              precoCentavos: lote.precoCentavos,
              capacidade: lote.capacidade,
              vendidos: 0,
              inicio: lote.inicio,
              fim: lote.fim,
              ordem: j,
            });
          });
        });
        return evento;
      });
    },
    async atualizar(id, dados) {
      return mutar((b) => {
        const e = b.eventos.find((x) => x.id === id);
        if (!e) throw new Error("Evento não encontrado.");
        Object.assign(e, dados);
        return e;
      });
    },
    async definirStatus(id, status) {
      await mutar((b) => {
        const e = b.eventos.find((x) => x.id === id);
        if (!e) throw new Error("Evento não encontrado.");
        e.status = status;
      });
    },
    async ligarRemarcacao(origemId, destinoId) {
      await mutar((b) => {
        const origem = b.eventos.find((x) => x.id === origemId);
        const destino = b.eventos.find((x) => x.id === destinoId);
        if (!origem || !destino) throw new Error("Evento não encontrado.");
        origem.eventoDestinoId = destinoId;
        origem.status = "remarcado";
        destino.eventoOrigemId = origemId;
      });
    },
    async setores(eventoId) {
      const b = await ler();
      return b.setores
        .filter((s) => s.eventoId === eventoId)
        .sort((a, c) => a.ordem - c.ordem);
    },
    async lotes(eventoId) {
      const b = await ler();
      const setores = b.setores.filter((s) => s.eventoId === eventoId).map((s) => s.id);
      return b.lotes.filter((l) => setores.includes(l.setorId));
    },
    async aVenda(eventoId): Promise<SetorAVenda[]> {
      const b = await ler();
      return b.setores
        .filter((s) => s.eventoId === eventoId)
        .sort((a, c) => a.ordem - c.ordem)
        .map((setor) => {
          const lote = loteAtivo(b, setor.id);
          const todos = b.lotes.filter((l) => l.setorId === setor.id);
          const capacidade = Math.min(
            todos.reduce((s, l) => s + l.capacidade, 0),
            setor.capacidade,
          );
          const ocupado = todos.reduce(
            (s, l) => s + l.vendidos + reservasVivas(b, l.id),
            0,
          );
          const esgotado = ocupado >= capacidade;
          return {
            setor,
            lote,
            disponiveis: lote ? disponiveisNoLote(b, lote) : 0,
            esgotado,
            foraDeJanela: !lote && !esgotado,
          };
        });
    },
    async contextoDoLote(loteId) {
      const b = await ler();
      const lote = b.lotes.find((l) => l.id === loteId);
      if (!lote) return null;
      const setor = b.setores.find((s) => s.id === lote.setorId);
      if (!setor) return null;
      const evento = b.eventos.find((e) => e.id === setor.eventoId);
      if (!evento) return null;
      return { evento, setor, lote };
    },
  },

  estoque: {
    /**
     * Reserva ANTES de cobrar. A fila de escrita serializa as
     * tentativas, entao a checagem e a gravacao acontecem sem que
     * outra requisicao entre no meio -- e o papel que o lock de linha
     * do Postgres faz no driver de producao.
     */
    async reservar(loteId, qtd, minutos) {
      if (qtd < 1 || qtd > 10) throw new Error("Quantidade inválida.");
      return mutar((b) => {
        const lote = b.lotes.find((l) => l.id === loteId);
        if (!lote) return null;

        const t = Date.now();
        if (Date.parse(lote.inicio) > t || t > Date.parse(lote.fim)) return null;
        if (disponiveisNoLote(b, lote) < qtd) return null;

        // Teto da casa: um lote pode ter vaga e a casa ja estar cheia
        // somando os outros setores.
        const setor = b.setores.find((s) => s.id === lote.setorId);
        const evento = setor ? b.eventos.find((e) => e.id === setor.eventoId) : undefined;
        if (evento?.capacidadeCasa != null) {
          if (ocupacaoDaCasa(b, evento.id) + qtd > evento.capacidadeCasa) return null;
        }

        const reserva: Reserva = {
          id: randomUUID(),
          loteId,
          qtd,
          expiraEm: new Date(t + minutos * 60_000).toISOString(),
        };
        b.reservas.push(reserva);
        return reserva.id;
      });
    },
    async confirmar(reservaId) {
      return mutar((b) => {
        const i = b.reservas.findIndex((r) => r.id === reservaId);
        if (i === -1) return false;
        const reserva = b.reservas[i];
        const lote = b.lotes.find((l) => l.id === reserva.loteId);
        if (!lote) return false;
        lote.vendidos += reserva.qtd;
        b.reservas.splice(i, 1);
        return true;
      });
    },
    async liberar(reservaId) {
      await mutar((b) => {
        const i = b.reservas.findIndex((r) => r.id === reservaId);
        if (i !== -1) b.reservas.splice(i, 1);
      });
    },
    async disponiveis(loteId) {
      const b = await ler();
      const lote = b.lotes.find((l) => l.id === loteId);
      return lote ? disponiveisNoLote(b, lote) : 0;
    },
  },

  pedidos: {
    async criar(dados: NovoPedido) {
      return mutar((b) => {
        const pedido: Pedido = {
          id: randomUUID(),
          refExterna: `LM-${Date.now().toString(36).toUpperCase()}-${randomUUID()
            .slice(0, 6)
            .toUpperCase()}`,
          eventoId: dados.eventoId,
          setorId: dados.setorId,
          loteId: dados.loteId,
          quantidade: dados.quantidade,
          aniversariante: dados.aniversariante,
          comprador: dados.comprador,
          promoterId: dados.promoterId,
          status: "pendente",
          totalCentavos: dados.totalCentavos,
          mpPaymentId: null,
          mpPreferenceId: null,
          reservaId: dados.reservaId,
          termosAceitosEm: agora(),
          termosAceitosIp: dados.termosAceitosIp,
          versaoTermos: 1,
          criadoEm: agora(),
          aprovadoEm: null,
        };
        b.pedidos.push(pedido);
        return pedido;
      });
    },
    async porRef(ref) {
      return (await ler()).pedidos.find((p) => p.refExterna === ref) ?? null;
    },
    async porId(id) {
      return (await ler()).pedidos.find((p) => p.id === id) ?? null;
    },
    async atualizar(id, patch) {
      return mutar((b) => {
        const p = b.pedidos.find((x) => x.id === id);
        if (!p) throw new Error("Pedido não encontrado.");
        Object.assign(p, patch);
        return p;
      });
    },
    async listar(filtro) {
      const b = await ler();
      return b.pedidos
        .filter((p) => !filtro?.eventoId || p.eventoId === filtro.eventoId)
        .filter((p) => !filtro?.status || p.status === filtro.status)
        .sort((a, c) => c.criadoEm.localeCompare(a.criadoEm));
    },
    async porPromoter(promoterId) {
      return (await ler()).pedidos.filter((p) => p.promoterId === promoterId);
    },
  },

  ingressos: {
    async emitir(pedido, quantidade, setorId, loteId) {
      return mutar((b) => {
        const lote = b.lotes.find((l) => l.id === loteId);
        const emitidos: Ingresso[] = [];
        for (let i = 0; i < quantidade; i++) {
          const ingresso: Ingresso = {
            id: randomUUID(),
            pedidoId: pedido.id,
            eventoId: pedido.eventoId,
            setorId,
            loteId,
            codigo: novoCodigo(),
            titular: pedido.comprador.nome,
            status: "valido",
            origem: "venda",
            // Carimbado agora e imutavel: prova quanto foi pago mesmo
            // que o lote mude de preco amanha.
            precoPagoCentavos: lote?.precoCentavos ?? 0,
            aniversariante: pedido.aniversariante,
            checkinEm: null,
            checkinPorta: null,
            eventoOriginalId: null,
            criadoEm: agora(),
          };
          b.ingressos.push(ingresso);
          emitidos.push(ingresso);
        }
        return emitidos;
      });
    },
    async emitirCortesia(dados) {
      return mutar((b) => {
        const ingresso: Ingresso = {
          id: randomUUID(),
          pedidoId: "",
          eventoId: dados.eventoId,
          setorId: dados.setorId,
          loteId: dados.loteId,
          codigo: novoCodigo(),
          titular: dados.titular,
          status: "valido",
          origem: dados.aniversariante ? "aniversario" : "cortesia",
          precoPagoCentavos: 0,
          aniversariante: dados.aniversariante,
          checkinEm: null,
          checkinPorta: null,
          eventoOriginalId: null,
          criadoEm: agora(),
        };
        b.ingressos.push(ingresso);
        // Cortesia ocupa lugar: nao ocupar seria vender um espaco que
        // a casa ja deu de graca.
        const lote = b.lotes.find((l) => l.id === dados.loteId);
        if (lote) lote.vendidos += 1;
        return ingresso;
      });
    },
    async porCodigo(codigo) {
      return (await ler()).ingressos.find((i) => i.codigo === codigo) ?? null;
    },
    async porPedido(pedidoId) {
      return (await ler()).ingressos.filter((i) => i.pedidoId === pedidoId);
    },
    async porEvento(eventoId) {
      return (await ler()).ingressos.filter((i) => i.eventoId === eventoId);
    },
    async definirStatus(ids, status: StatusIngresso) {
      await mutar((b) => {
        for (const i of b.ingressos) if (ids.includes(i.id)) i.status = status;
      });
    },
    async transferir(deEventoId, paraEventoId) {
      return mutar((b) => {
        const origemSetores = b.setores.filter((s) => s.eventoId === deEventoId);
        const destinoSetores = b.setores.filter((s) => s.eventoId === paraEventoId);
        let movidos = 0;

        for (const ingresso of b.ingressos) {
          if (ingresso.eventoId !== deEventoId || ingresso.status !== "valido") continue;

          // Casa o setor pelo NOME: FRONT vira FRONT, camarote vira
          // camarote. Sem isso quem pagou R$ 120 cairia na pista.
          const origem = origemSetores.find((s) => s.id === ingresso.setorId);
          const destino =
            destinoSetores.find((s) => s.nome === origem?.nome) ?? destinoSetores[0];
          if (!destino) continue;

          const loteDestino = b.lotes
            .filter((l) => l.setorId === destino.id)
            .sort((a, c) => a.ordem - c.ordem)[0];
          if (!loteDestino) continue;

          ingresso.eventoOriginalId = ingresso.eventoOriginalId ?? deEventoId;
          ingresso.eventoId = paraEventoId;
          ingresso.setorId = destino.id;
          ingresso.loteId = loteDestino.id;
          // O CODIGO NAO MUDA. Reemitir faria cada pessoa que ja salvou
          // o print bater na porta e ser recusada.
          loteDestino.vendidos += 1;
          movidos++;
        }
        return movidos;
      });
    },
    async roster(eventoId): Promise<Roster> {
      const b = await ler();
      const evento = b.eventos.find((e) => e.id === eventoId);
      if (!evento) throw new Error("Evento não encontrado.");
      const setores = new Map(b.setores.map((s) => [s.id, s]));
      const instante = agora();

      return {
        eventoId,
        eventoRef: evento.ref,
        eventoNome: evento.nome,
        eventoInicio: evento.inicio,
        chaveEvento: await chaveDoEvento(segredoMestre(), eventoId),
        geradoEm: instante,
        servidorEm: instante,
        itens: b.ingressos
          .filter((i) => i.eventoId === eventoId)
          .map((i) => ({
            codigo: i.codigo,
            titular: i.titular,
            setor: setores.get(i.setorId)?.nome ?? "?",
            status: i.status,
            aniversariante: i.aniversariante,
            exigeDocumento: setores.get(i.setorId)?.exigeDocumento ?? false,
            checkinEm: i.checkinEm,
          })),
      };
    },
  },

  checkins: {
    async sincronizar(eventoId, lote: CheckinEnviado[]): Promise<ResultadoSync> {
      return mutar((b) => {
        let aceitos = 0;
        let duplicados = 0;
        const incidentes = new Set<string>();

        // Ordena por horario corrigido: assim a leitura mais antiga
        // decide, mesmo que tenha chegado por ultimo na sincronizacao.
        const ordenado = [...lote].sort((a, c) => a.lidoEm.localeCompare(c.lidoEm));

        for (const enviado of ordenado) {
          // Idempotencia pelo id gerado NO CELULAR: reenviar a fila dez
          // vezes nao cria dez linhas.
          if (b.checkins.some((c) => c.id === enviado.id)) continue;

          const ingresso = b.ingressos.find((i) => i.codigo === enviado.codigo);
          let resultado = enviado.resultado;

          if (!ingresso) {
            resultado = "invalido";
          } else if (ingresso.status === "estornado" || ingresso.status === "cancelado") {
            resultado = "invalido";
          } else if (!ingresso.checkinEm) {
            ingresso.checkinEm = enviado.lidoEm;
            ingresso.checkinPorta = enviado.dispositivo;
            ingresso.status = "usado";
            resultado = "liberado";
            aceitos++;
          } else if (Date.parse(enviado.lidoEm) < Date.parse(ingresso.checkinEm)) {
            // Chegou atrasada mas e mais antiga: assume a primeira
            // posicao. A que estava la vira a duplicada.
            ingresso.checkinEm = enviado.lidoEm;
            ingresso.checkinPorta = enviado.dispositivo;
            resultado = "liberado";
            aceitos++;
            duplicados++;
            incidentes.add(enviado.codigo);
          } else {
            // Segunda pessoa com o mesmo print.
            resultado = "duplicado";
            duplicados++;
            incidentes.add(enviado.codigo);
          }

          b.checkins.push({
            id: enviado.id,
            ingressoId: ingresso?.id ?? null,
            codigo: enviado.codigo,
            eventoId,
            dispositivo: enviado.dispositivo,
            operador: enviado.operador,
            resultado,
            lidoEmDispositivo: enviado.lidoEmDispositivo,
            lidoEm: enviado.lidoEm,
            sincronizadoEm: agora(),
          });
        }

        return { aceitos, duplicados, incidentes: [...incidentes] };
      });
    },
    async porEvento(eventoId) {
      const b = await ler();
      return b.checkins
        .filter((c) => c.eventoId === eventoId)
        .sort((a, c) => c.lidoEm.localeCompare(a.lidoEm));
    },
    async incidentes(eventoId) {
      const b = await ler();
      const porCodigo = new Map<string, Checkin[]>();
      for (const c of b.checkins.filter((x) => x.eventoId === eventoId)) {
        porCodigo.set(c.codigo, [...(porCodigo.get(c.codigo) ?? []), c]);
      }
      return [...porCodigo.entries()]
        .filter(([, leituras]) => leituras.length > 1)
        .map(([codigo, leituras]) => ({ codigo, leituras }));
    },
  },

  promotores: {
    async listar() {
      return (await ler()).promotores;
    },
    async porSlug(slug) {
      return (await ler()).promotores.find((p) => p.slug === slug) ?? null;
    },
    async criar(dados) {
      return mutar((b) => {
        const p: Promoter = { id: randomUUID(), ativo: true, ...dados };
        b.promotores.push(p);
        return p;
      });
    },
    async definirAtivo(id, ativo) {
      await mutar((b) => {
        const p = b.promotores.find((x) => x.id === id);
        if (p) p.ativo = ativo;
      });
    },
  },

  operadores: {
    async listar() {
      return (await ler()).operadores;
    },
    async porPin(pin) {
      const b = await ler();
      const hash = hashPin(pin);
      return b.operadores.find((o) => o.ativo && o.pinHash === hash) ?? null;
    },
    async criar(dados) {
      return mutar((b) => {
        const o: Operador = {
          id: randomUUID(),
          nome: dados.nome,
          pinHash: hashPin(dados.pin),
          ativo: true,
        };
        b.operadores.push(o);
        return o;
      });
    },
    async definirAtivo(id, ativo) {
      await mutar((b) => {
        const o = b.operadores.find((x) => x.id === id);
        if (o) o.ativo = ativo;
      });
    },
  },

  arquivos: {
    async put(pasta, nome, dados) {
      await exigirEscrita();
      const seguro = nome.replace(/[^a-zA-Z0-9._-]/g, "_");
      const chave = `${pasta}/${Date.now()}-${seguro}`;
      const destino = join(process.cwd(), "public", "uploads", chave);
      await mkdir(join(process.cwd(), "public", "uploads", pasta), { recursive: true });
      await writeFile(destino, dados);
      return chave;
    },
    publicUrl(chave) {
      return `/uploads/${chave}`;
    },
    async remove(chave) {
      await unlink(join(process.cwd(), "public", "uploads", chave)).catch(
        () => undefined,
      );
    },
  },
};

export async function estadoDoDisco() {
  return { gravavel: await testarEscrita(), mensagem: READ_ONLY };
}
