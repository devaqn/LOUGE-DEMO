import type { Metadata } from "next";
import { RegistrarSW } from "@/components/porta/RegistrarSW";
import { TarjaDemonstracao } from "@/components/site/TarjaDemonstracao";

export const metadata: Metadata = {
  title: "Portaria",
  // A portaria nunca deve aparecer em busca: e uma ferramenta
  // interna, e o endereco e a primeira coisa que um curioso tentaria.
  robots: { index: false, follow: false },
  manifest: "/manifest.json",
};

export default function LayoutDaPorta({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-noite-1000">
      <RegistrarSW />
      <TarjaDemonstracao />
      {children}
    </div>
  );
}
