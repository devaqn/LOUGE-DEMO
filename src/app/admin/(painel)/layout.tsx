import { redirect } from "next/navigation";
import { NavegacaoDoPainel } from "@/components/admin/NavegacaoDoPainel";
import { autenticadoNoPainel } from "@/lib/auth";

/** A guarda, numa linha. Cobre `/admin`, `/admin/eventos`,
 *  `/admin/vendas` e todo o resto -- o grupo de rota nao aparece na
 *  URL, entao `/admin/login` fica de fora e continua alcancavel. */
export default async function LayoutDoPainel({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await autenticadoNoPainel())) redirect("/admin/login");

  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <NavegacaoDoPainel />
      <main className="mt-6">{children}</main>
    </div>
  );
}
