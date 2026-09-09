import { Aguardando } from "@/components/ingresso/Aguardando";

export const metadata = { title: "Pagamento em análise", robots: { index: false } };

export default async function Pendente({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  return <Aguardando ref={ref ?? null} tom="pendente" />;
}
