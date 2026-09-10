import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { CASA } from "@/lib/casa";

/* ============================================================
   Link do promoter.

   E um Route Handler, nao uma pagina, por uma razao dura do Next:
   `cookies().set()` so vale em Server Action ou Route Handler.
   Como pagina, isto lancava "Cookies can only be modified in a
   Server Action or Route Handler" e o link do promoter devolvia
   500 -- justamente o link que ele espalha no story.

   Aqui o cookie vai na propria resposta do redirecionamento, que e
   o jeito certo e nao depende de contexto nenhum.
============================================================ */

const TRINTA_DIAS = 30 * 24 * 60 * 60;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin)
    .replace(/\/$/, "");

  const promoter = await getDb().promotores.porSlug(slug);

  // Link de promoter inativo ou inexistente ainda leva para a home:
  // quem clicou veio de um story e quer ver a festa, nao um 404.
  if (!promoter || !promoter.ativo) {
    return NextResponse.redirect(`${base}/`);
  }

  const resposta = NextResponse.redirect(`${base}/`);
  // Trinta dias porque quase ninguem compra no primeiro clique: ve o
  // flyer, abre, fecha, e volta dias depois pelo Instagram. Sem isso
  // o promoter perderia a comissao da venda que ele mesmo trouxe.
  resposta.cookies.set("lounge_promoter", promoter.slug, {
    maxAge: TRINTA_DIAS,
    sameSite: "lax",
    path: "/",
    httpOnly: false,
    secure: CASA.url.startsWith("https"),
  });
  return resposta;
}
