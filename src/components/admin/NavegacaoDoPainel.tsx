"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sairAction } from "@/app/admin/actions";
import { Wordmark } from "@/components/site/Wordmark";

const ABAS = [
  { href: "/admin", rotulo: "Vendas", exato: true },
  { href: "/admin/eventos", rotulo: "Eventos" },
  { href: "/admin/portaria", rotulo: "Portaria" },
  { href: "/admin/promotores", rotulo: "Promotores" },
  { href: "/admin/cortesias", rotulo: "Cortesias" },
  { href: "/admin/remarcar", rotulo: "Remarcar" },
];

export function NavegacaoDoPainel() {
  const caminho = usePathname();

  return (
    <header className="border-b border-noite-800 pb-4">
      <div className="flex items-center justify-between">
        <Link href="/admin" className="flex flex-col leading-none">
          <Wordmark tamanho="sm" />
          <span className="rotulo mt-1 text-[9px] text-noite-600">PAINEL</span>
        </Link>
        <form action={sairAction}>
          <button className="text-xs text-noite-500 underline transition hover:text-noite-300">
            sair
          </button>
        </form>
      </div>

      <nav className="mt-4 flex gap-1 overflow-x-auto">
        {ABAS.map((aba) => {
          const ativo = aba.exato
            ? caminho === aba.href
            : caminho.startsWith(aba.href);
          return (
            <Link
              key={aba.href}
              href={aba.href}
              className={`shrink-0 rounded-pill px-4 py-2 text-sm font-semibold transition ${
                ativo
                  ? "bg-rubi-600 text-white"
                  : "text-noite-400 hover:bg-noite-850 hover:text-noite-200"
              }`}
            >
              {aba.rotulo}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
