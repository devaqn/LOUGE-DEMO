import Link from "next/link";
import { Flyer } from "@/components/evento/Flyer";
import { LinhaDeEvento } from "@/components/evento/LinhaDeEvento";
import { Cartaz } from "@/components/fx/Cartaz";
import { RevelarLista } from "@/components/fx/Revelar";
import { Esteira } from "@/components/site/Esteira";
import { aindaVaiAcontecer } from "@/lib/agora";
import { CASA } from "@/lib/casa";
import { getDb } from "@/lib/db";
import { reais } from "@/lib/utils";

// O flyer sai no Instagram e 262 mil pessoas veem junto. A pagina e
// estatica com revalidacao curta: aguenta o pico sem consultar o
// banco a cada visita, e o contador de restantes nunca fica mais de
// 30 s velho.
export const revalidate = 30;

const DIAS = [
  "DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO",
];
const MESES = [
  "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
  "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
];

export default async function Home() {
  const db = getDb();
  const eventos = await db.eventos.listarPublicados();

  const proximos = eventos.filter((e) => aindaVaiAcontecer(e.fim));

  const comSetores = await Promise.all(
    proximos.map(async (evento) => ({
      evento,
      setores: await db.eventos.aVenda(evento.id),
    })),
  );

  // O primeiro evento NAO e um cartao a mais: ele e a capa. Uma casa
  // que faz festa toda semana vende a proxima, nao a marca.
  const [capa, ...resto] = comSetores;

  if (!capa) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-32 text-center">
        <p className="display text-3xl text-noite-200">Sem data marcada</p>
        <p className="mt-3 text-sm text-noite-500">
          Acompanhe o @{CASA.instagram} para saber do próximo.
        </p>
      </div>
    );
  }

  const d = new Date(capa.evento.inicio);
  const comPreco = capa.setores.filter((s) => s.lote);
  const menor = comPreco.length
    ? Math.min(...comPreco.map((s) => s.lote!.precoCentavos))
    : null;
  const esgotado = capa.setores.length > 0 && capa.setores.every((s) => s.esgotado);

  const atracoes = [
    ...new Set(comSetores.flatMap((c) => c.evento.atracoes)),
  ].slice(0, 14);

  return (
    <>
      {/* ---------------- CAPA: o proximo evento ---------------- */}
      <Cartaz>
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            data-cartaz="brilho"
            className="pointer-events-none absolute -left-40 top-0 h-[560px] w-[560px] rounded-full opacity-[0.28] blur-3xl will-change-transform"
            style={{
              background:
                "radial-gradient(circle, var(--color-rubi-700), transparent 70%)",
            }}
          />

          <div className="relative mx-auto grid max-w-5xl items-center gap-10 px-5 pb-14 pt-14 sm:pt-20 md:grid-cols-[minmax(0,380px)_1fr] md:gap-14">
            {/* A arte primeiro no HTML: no celular ela abre a pagina,
                que e como a pessoa reconhece a festa vinda do
                Instagram. No desktop vai para a esquerda. */}
            <Flyer
              url={capa.evento.flyerUrl}
              nome={capa.evento.nome}
              inicio={capa.evento.inicio}
              tamanho="capa"
              prioridade
              className="w-full max-w-[380px] justify-self-center shadow-2xl shadow-black/60"
            />

            <div>
            <p
              data-cartaz="etiqueta"
              className="text-[11px] font-bold tracking-[0.34em] text-rubi-400"
            >
              PRÓXIMA FESTA
            </p>

            {/* A data em corpo enorme, como num cartaz colado no
                poste: e a informacao que decide se a pessoa vai. */}
            <div
              data-cartaz="data"
              className="mt-5 flex items-end gap-4"
            >
              <span className="display text-[4.5rem] leading-[0.82] text-noite-50 sm:text-[6.5rem]">
                {String(d.getDate()).padStart(2, "0")}
              </span>
              <div className="pb-2 sm:pb-4">
                <p className="display text-2xl leading-none text-ouro-400 sm:text-3xl">
                  {MESES[d.getMonth()]}
                </p>
                <p className="mt-1.5 text-[11px] font-bold tracking-[0.28em] text-noite-400">
                  {DIAS[d.getDay()]} · {d.getHours()}H
                </p>
              </div>
            </div>

            <h1
              data-cartaz="nome"
              className="display mt-6 text-3xl leading-[1] text-noite-50 sm:text-5xl"
            >
              {capa.evento.nome}
            </h1>

            {capa.evento.atracoes.length > 0 && (
              <ul data-cartaz="lineup" className="mt-7 space-y-1">
                {capa.evento.atracoes.map((a) => (
                  <li
                    key={a}
                    className="display text-xl text-noite-300 sm:text-2xl"
                  >
                    {a}
                  </li>
                ))}
              </ul>
            )}

            <div
              data-cartaz="acao"
              className="mt-10 flex flex-wrap items-center gap-5"
            >
              {esgotado ? (
                <span className="rounded-card border border-noite-700 px-7 py-4 font-bold tracking-wider text-noite-500">
                  ESGOTADO
                </span>
              ) : (
                <>
                  <Link
                    href={`/evento/${capa.evento.slug}`}
                    className="rounded-card bg-rubi-600 px-9 py-4 font-bold tracking-wider text-white transition hover:bg-rubi-500"
                  >
                    GARANTIR INGRESSO
                  </Link>
                  {menor !== null && (
                    <span className="text-sm text-noite-400">
                      a partir de{" "}
                      <strong className="display text-lg text-ouro-400">
                        {reais(menor)}
                      </strong>
                      <span className="ml-2 text-noite-600">· sem taxa</span>
                    </span>
                  )}
                </>
              )}
            </div>
            </div>
          </div>
        </section>
      </Cartaz>

      <Esteira itens={atracoes} />

      {/* ---------------- AGENDA ---------------- */}
      {resto.length > 0 && (
        <section className="mx-auto max-w-5xl px-5 py-16">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="text-[11px] font-bold tracking-[0.3em] text-noite-500">
              AGENDA
            </h2>
            <span className="text-[11px] tracking-[0.2em] text-noite-600">
              {resto.length} DATAS
            </span>
          </div>

          <RevelarLista>
            {resto.map(({ evento, setores }) => (
              <LinhaDeEvento key={evento.id} evento={evento} setores={setores} />
            ))}
          </RevelarLista>
        </section>
      )}

      {/* ---------------- A CASA ---------------- */}
      <section className="mx-auto max-w-5xl px-5 pb-20">
        <div className="grid gap-10 border-t border-noite-850 pt-12 sm:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="display text-3xl leading-tight text-noite-100 sm:text-4xl">
              {CASA.chamada}.
            </p>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-noite-400">
              Ingresso comprado aqui é direto com a casa: você paga no Pix, o QR
              Code aparece na hora e a entrada é só mostrar a tela. Sem
              intermediário e sem taxa em cima.
            </p>
          </div>

          <div className="text-sm">
            <p className="text-[11px] font-bold tracking-[0.24em] text-noite-600">
              ONDE
            </p>
            <a
              href={CASA.mapa}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block text-noite-300 transition hover:text-rubi-200"
            >
              {CASA.endereco}
              <br />
              {CASA.cidade}
            </a>
            <p className="mt-5 text-xs text-noite-600">
              Proibida a entrada de menores de {CASA.idadeMinima} anos.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
