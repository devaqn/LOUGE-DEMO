import { BuscarIngressos } from "@/components/ingresso/BuscarIngressos";

export const metadata = {
  title: "Meus ingressos",
  robots: { index: false },
};

export default function MeusIngressos() {
  return <BuscarIngressos />;
}
