import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Link do promoter.
 *
 * Grava a origem num cookie de 30 dias e manda a pessoa para a home.
 * O cookie existe porque quase ninguem compra no primeiro clique:
 * ve o flyer, abre o link, fecha, e volta dois dias depois pelo
 * Instagram. Sem ele, o promoter perderia a comissao dessa venda --
 * que e exatamente a venda que ele trouxe.
 */
export default async function LinkDoPromoter({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const promoter = await getDb().promotores.porSlug(slug);
  if (!promoter || !promoter.ativo) notFound();

  const jar = await cookies();
  jar.set("lounge_promoter", promoter.slug, {
    maxAge: 30 * 24 * 60 * 60,
    sameSite: "lax",
    path: "/",
    httpOnly: false,
  });

  redirect("/");
}
