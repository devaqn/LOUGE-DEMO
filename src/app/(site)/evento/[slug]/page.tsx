import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Comprar } from "@/components/evento/Comprar";
import { Flyer } from "@/components/evento/Flyer";
import { dataLonga, hora } from "@/components/evento/CartaoEvento";
import { Revelar, RevelarLista } from "@/components/fx/Revelar";
import { CASA } from "@/lib/casa";
import { getDb } from "@/lib/db";

export const revalidate = 30;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const evento = await getDb().eventos.porSlug(slug);
  if (!evento) return { title: "Evento não encontrado" };

  const descricao =
    `${dataLonga(evento.inicio)} no ${CASA.nome}` +
    (evento.atracoes.length ? ` · ${evento.atracoes.join(", ")}` : "");

  // O link do evento vai circular no WhatsApp e no story do Instagram.
  // Sem imagem de preview ele chega como um retangulo cinza; com o
  // flyer, chega como o cartaz que a pessoa ja viu no feed. Para uma
  // casa de show, essa miniatura E a propaganda.
  const imagem = evento.flyerUrl ?? "/logo-lounge.jpeg";

  return {
    title: evento.nome,
    description: descricao,
    openGraph: {
      type: "website",
      title: `${evento.nome} — ${CASA.nome}`,
      description: descricao,
      images: [{ url: imagem, width: 800, height: 800, alt: `Flyer de ${evento.nome}` }],
      locale: "pt_BR",
    },
    twitter: {
      card: "summary_large_image",
      title: `${evento.nome} — ${CASA.nome}`,
      description: descricao,
      images: [imagem],
    },
  };
}

export default async function PaginaDoEvento({ params, searchParams }: Props) {
  const { slug } = await params;
  const { p } = await searchParams;

  // `?p=` na URL manda; o cookie do link do promoter e a rede de
  // baixo, para quem voltou dias depois pelo Instagram.
  const promoter = p ?? (await cookies()).get("lounge_promoter")?.value ?? null;

  const db = getDb();
  const evento = await db.eventos.porSlug(slug);
  if (!evento || evento.status === "rascunho") notFound();

  const [setores, destino] = await Promise.all([
    db.eventos.aVenda(evento.id),
    evento.eventoDestinoId ? db.eventos.porId(evento.eventoDestinoId) : null,
  ]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      {/* Quem chega num evento remarcado precisa ver a nova data
          ANTES de qualquer outra coisa. */}
      {destino && (
        <div className="mb-8 rounded-card border border-ouro-700 bg-ouro-900/25 p-5">
          <p className="rotulo text-ouro-400">Evento remarcado</p>
          <p className="mt-2 text-sm text-noite-200">
            Esta data foi transferida para{" "}
            <strong className="text-ouro-300">{dataLonga(destino.inicio)}</strong>.
            Se você já comprou, <strong>seu ingresso continua valendo</strong> — o
            mesmo QR Code funciona na nova data.
          </p>
          <Link
            href={`/evento/${destino.slug}`}
            className="mt-3 inline-block text-sm font-semibold text-rubi-300 underline"
          >
            Ver a nova data →
          </Link>
        </div>
      )}

      <Revelar>
      <header className="grid gap-7 md:grid-cols-[minmax(0,300px)_1fr] md:items-start">
        <Flyer
          url={evento.flyerUrl}
          nome={evento.nome}
          inicio={evento.inicio}
          tamanho="pagina"
          prioridade
          className="w-full max-w-[300px] justify-self-center shadow-xl shadow-black/50"
        />
        <div>
        <p className="rotulo text-noite-500">
          {dataLonga(evento.inicio)} · {hora(evento.inicio)} às {hora(evento.fim)}
        </p>

        <h1 className="display mt-3 text-4xl leading-tight text-noite-50 sm:text-5xl">
          {evento.nome}
        </h1>

        {evento.subtitulo && (
          <p className="mt-2 text-lg text-ouro-500">{evento.subtitulo}</p>
        )}

        {evento.atracoes.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {evento.atracoes.map((a) => (
              <span
                key={a}
                className="rounded-pill border border-noite-700 px-3 py-1 text-xs font-semibold tracking-wide text-noite-300"
              >
                {a}
              </span>
            ))}
          </div>
        )}
        </div>
      </header>
      </Revelar>

      <div className="fio-ouro my-9" />

      <Revelar direcao="escala">
        <Comprar evento={evento} setores={setores} promoter={promoter} />
      </Revelar>

      <RevelarLista className="mt-10 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="rotulo mb-2">Local</p>
          <a
            href={CASA.mapa}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-noite-300 transition hover:text-rubi-200"
          >
            {CASA.nome}
            <br />
            {CASA.endereco}
            <br />
            {CASA.cidade}
          </a>
        </div>

        <div>
          <p className="rotulo mb-2">Regras da casa</p>
          <ul className="space-y-1 text-sm text-noite-300">
            <li>Proibida a entrada de menores de {CASA.idadeMinima} anos.</li>
            <li>Documento com foto na entrada.</li>
            <li>Condições especiais para aniversariantes.</li>
          </ul>
        </div>
      </RevelarLista>

      {evento.descricao && (
        <p className="mt-8 whitespace-pre-line text-sm leading-relaxed text-noite-400">
          {evento.descricao}
        </p>
      )}
    </div>
  );
}
