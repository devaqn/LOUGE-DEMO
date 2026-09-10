import { notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { CartaoIngresso } from "@/components/ingresso/CartaoIngresso";
import { EntradaDoIngresso } from "@/components/fx/EntradaDoIngresso";
import { dataLonga } from "@/components/evento/CartaoEvento";
import { CASA } from "@/lib/casa";
import { getDb } from "@/lib/db";
import { chaveDoEvento, montarPayload } from "@/lib/qr";
import { faltaConfigurar, segredoMestre } from "@/lib/segredo";

export const metadata = { title: "Seu ingresso", robots: { index: false } };

// O ingresso muda de estado quando a pessoa entra: nunca vem de
// cache.
export const dynamic = "force-dynamic";

export default async function PaginaDoIngresso({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Sem APP_SECRET nao da para derivar a chave que assina o codigo.
  // Um aviso e melhor que uma tela em branco com stack trace no log.
  const pendente = faltaConfigurar();
  if (pendente) {
    return <Aviso titulo="Loja não configurada">{pendente}</Aviso>;
  }

  const db = getDb();
  // O id do pedido e um UUID v4 -- 122 bits de entropia. Ninguem
  // chega nele por tentativa; e o que faz o link poder ser mandado
  // no WhatsApp sem senha.
  const pedido = await db.pedidos.porId(id);
  if (!pedido) notFound();

  const [ingressos, evento] = await Promise.all([
    db.ingressos.porPedido(pedido.id),
    db.eventos.porId(pedido.eventoId),
  ]);
  if (!evento) notFound();

  const [setores, destino] = await Promise.all([
    db.eventos.setores(evento.id),
    evento.eventoDestinoId ? db.eventos.porId(evento.eventoDestinoId) : null,
  ]);
  const nomeSetor = new Map(setores.map((s) => [s.id, s.nome]));

  if (pedido.status === "pendente") {
    return (
      <Aviso titulo="Pagamento em processamento">
        Assim que o pagamento for confirmado, seu ingresso aparece aqui. Se você
        pagou por Pix, costuma levar menos de um minuto — atualize a página.
      </Aviso>
    );
  }

  if (ingressos.length === 0) {
    return (
      <Aviso titulo="Nenhum ingresso neste pedido">
        Se você já pagou e está vendo isso, fale com a casa pelo WhatsApp{" "}
        {CASA.telefoneVisivel}.
      </Aviso>
    );
  }

  // A chave e derivada do evento: o QR de uma festa nao vale na
  // outra, mesmo com o mesmo codigo.
  const chave = await chaveDoEvento(segredoMestre(), evento.id);

  const cartoes = await Promise.all(
    ingressos.map(async (ingresso) => ({
      ingresso,
      svg: await QRCode.toString(await montarPayload(chave, ingresso.codigo, evento.ref), {
        type: "svg",
        // `margin: 1` porque a moldura branca do cartao ja da a
        // "zona calma" que o leitor precisa.
        margin: 1,
        width: 220,
        errorCorrectionLevel: "M",
      }),
    })),
  );

  return (
    <EntradaDoIngresso>
    <div className="mx-auto max-w-md px-5 py-10">
      <header data-cabecalho className="mb-8 text-center">
        <p className="rotulo text-ouro-500">Ingresso confirmado</p>
        <h1 className="display mt-2 text-2xl text-noite-50">{evento.nome}</h1>
        <p className="mt-1 text-sm text-noite-400">{dataLonga(evento.inicio)}</p>
      </header>

      {destino && (
        <div className="mb-6 rounded-card border border-ouro-700 bg-ouro-900/25 p-4 text-sm text-noite-200">
          <strong className="text-ouro-300">Evento remarcado.</strong> A nova data é{" "}
          {dataLonga(destino.inicio)}. Seu ingresso continua valendo e{" "}
          <strong>este mesmo QR Code funciona</strong> — não precisa fazer nada.
        </div>
      )}

      <div className="grid gap-5">
        {cartoes.map(({ ingresso, svg }, i) => (
          <CartaoIngresso
            key={ingresso.id}
            ingresso={ingresso}
            evento={evento}
            setorNome={nomeSetor.get(ingresso.setorId) ?? "—"}
            svgDoQr={svg}
            numero={i + 1}
            total={cartoes.length}
          />
        ))}
      </div>

      <div data-instrucoes className="mt-8 rounded-card border border-noite-800 bg-noite-950 p-5 text-sm text-noite-400">
        <p className="mb-3 font-semibold text-noite-200">Na entrada</p>
        <ul className="space-y-2">
          <li>· Mostre o QR Code na tela. Não precisa imprimir.</li>
          <li>· Leve documento com foto — a casa é {CASA.idadeMinima}+.</li>
          <li>
            · <strong className="text-noite-200">Cada código entra uma vez.</strong>{" "}
            Não mande print para outra pessoa: quem chegar depois fica de fora.
          </li>
        </ul>
      </div>

      <p className="mt-6 text-center text-xs text-noite-600">
        Guarde este link. Ele é o seu ingresso.
      </p>

      <div className="mt-4 text-center">
        <Link href="/" className="text-xs text-noite-500 underline hover:text-noite-300">
          voltar ao site
        </Link>
      </div>
    </div>
    </EntradaDoIngresso>
  );
}

function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="display text-2xl text-noite-100">{titulo}</h1>
      <p className="mt-3 text-sm leading-relaxed text-noite-400">{children}</p>
      <Link
        href="/"
        className="mt-8 inline-block text-sm font-semibold text-rubi-300 underline"
      >
        voltar ao site
      </Link>
    </div>
  );
}
