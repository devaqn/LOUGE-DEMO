import { RedeDeSeguranca } from "@/components/fx/RedeDeSeguranca";
import { Cabecalho } from "@/components/site/Cabecalho";
import { TarjaDemonstracao } from "@/components/site/TarjaDemonstracao";
import { Rodape } from "@/components/site/Rodape";

export default function LayoutDoSite({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <RedeDeSeguranca />
      <TarjaDemonstracao />
      <Cabecalho />
      <main className="flex-1">{children}</main>
      <Rodape />
    </div>
  );
}
