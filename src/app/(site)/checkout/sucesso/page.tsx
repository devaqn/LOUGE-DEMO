import { Aguardando } from "@/components/ingresso/Aguardando";

export const metadata = { title: "Pagamento confirmado", robots: { index: false } };

export default async function Sucesso({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  return <Aguardando ref={ref ?? null} tom="sucesso" />;
}
