import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel",
  robots: { index: false, follow: false },
};

/** SEM guarda de sessao aqui, de proposito: a tela de login mora em
 *  `/admin/login` e precisa continuar acessivel. A guarda vive no
 *  grupo `(painel)`, que cobre todo o resto sem mudar as URLs. */
export default function LayoutDoAdmin({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-noite-1000">{children}</div>;
}
