import { CartaoEvento } from "@/components/evento/CartaoEvento";
import { Abertura, WordmarkAnimado } from "@/components/fx/Abertura";
import { Revelar, RevelarLista } from "@/components/fx/Revelar";
import { aindaVaiAcontecer } from "@/lib/agora";
import { CASA, linkWhatsApp } from "@/lib/casa";
import { getDb } from "@/lib/db";

// O flyer sai no Instagram e 262 mil pessoas veem junto. A pagina e
// estatica com revalidacao curta: aguenta o pico sem consultar o
// banco a cada visita, e o contador de restantes nunca fica mais de
// 30 s velho.
export const revalidate = 30;

export const metadata = { title: "Versão 1", robots: { index: false } };

/** Primeira versão da home, guardada para comparação. A que está no
 *  ar é a `(site)/page.tsx` — formato cartaz, com o evento no lugar
 *  do texto institucional. */
export default async function Versao1() {
  const db = getDb();
  const eventos = await db.eventos.listarPublicados();

  const proximos = eventos.filter((e) => aindaVaiAcontecer(e.fim));

  const comSetores = await Promise.all(
    proximos.map(async (evento) => ({
      evento,
      setores: await db.eventos.aVenda(evento.id),
    })),
  );

  return (
    <>
      <Abertura>
        <section className="relative overflow-hidden border-b border-noite-800">
          {/* O brilho vem dos flyers: vermelho profundo, bem contido.
              A identidade e preta -- a cor entra como luz, nao como
              fundo. */}
          <div
            aria-hidden
            data-fx="brilho"
            className="pointer-events-none absolute left-1/2 top-0 h-[440px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.22] blur-3xl will-change-transform"
            style={{
              background:
                "radial-gradient(circle, var(--color-rubi-600), transparent 68%)",
            }}
          />

          <div className="relative mx-auto max-w-5xl px-5 py-20 text-center sm:py-28">
            <p data-fx="rotulo" className="rotulo text-noite-500">
              Jaboatão dos Guararapes · PE
            </p>

            <h1 className="mt-6">
              <WordmarkAnimado />
            </h1>

            <p
              data-fx="chamada"
              className="display mt-4 text-lg text-noite-300 sm:text-xl"
            >
              {CASA.chamada}
            </p>

            <div data-fx="fio" className="fio-rubi mx-auto mt-10 max-w-xs" />

            <p
              data-fx="texto"
              className="mx-auto mt-8 max-w-md text-sm leading-relaxed text-noite-400"
            >
              Ingresso oficial, direto com a casa. Você paga no Pix e recebe o QR
              Code na hora — sem esperar atendente responder.
            </p>
          </div>
        </section>
      </Abertura>

      <section className="mx-auto max-w-5xl px-5 py-16">
        <Revelar>
          <div className="mb-8 flex items-baseline justify-between">
            <h2 className="display text-2xl text-noite-100">Próximos eventos</h2>
            <span className="rotulo">{comSetores.length} datas</span>
          </div>
        </Revelar>

        {comSetores.length === 0 ? (
          <Revelar>
            <div className="cartao p-10 text-center">
              <p className="text-noite-300">
                Nenhum evento com venda aberta agora.
              </p>
              <a
                href={linkWhatsApp("Oi! Quando abre a venda do próximo evento?")}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-block text-sm font-semibold text-rubi-300 hover:text-rubi-200"
              >
                Perguntar no WhatsApp →
              </a>
            </div>
          </Revelar>
        ) : (
          <RevelarLista className="grid gap-4">
            {comSetores.map(({ evento, setores }) => (
              <CartaoEvento key={evento.id} evento={evento} setores={setores} />
            ))}
          </RevelarLista>
        )}
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-8">
        <Revelar direcao="escala">
          <div className="cartao grid gap-6 p-8 sm:grid-cols-3">
            {[
              {
                titulo: "Sem taxa de plataforma",
                texto:
                  "A venda é direto com a casa. Nada de 10% em cima do seu ingresso.",
              },
              {
                titulo: "QR Code na hora",
                texto:
                  "Pagou, o ingresso aparece na tela e vai pro seu e-mail. Não precisa imprimir.",
              },
              {
                titulo: "Entrada rápida",
                texto:
                  "Na porta é só mostrar o código. A leitura funciona mesmo sem sinal.",
              },
            ].map((item) => (
              <div key={item.titulo}>
                <h3 className="text-sm font-bold text-rubi-300">{item.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-noite-400">
                  {item.texto}
                </p>
              </div>
            ))}
          </div>
        </Revelar>
      </section>
    </>
  );
}
