import { cn } from "@/lib/utils";

/**
 * O wordmark da casa: serifada dourada sobre preto, como no perfil
 * deles. O degrade e pintado no texto com `background-clip`, e por
 * isso o `.display` reserva folga no topo -- sem ela o acento fica
 * ACIMA da caixa de fundo e sai sem tinta nenhuma.
 */
export function Wordmark({
  className,
  tamanho = "md",
}: {
  className?: string;
  tamanho?: "sm" | "md" | "lg";
}) {
  const escala = {
    sm: "text-lg tracking-[0.28em]",
    md: "text-2xl tracking-[0.3em]",
    lg: "text-4xl sm:text-6xl tracking-[0.24em]",
  }[tamanho];

  return (
    <span className={cn("display ouro-texto inline-block", escala, className)}>
      LOUNGE
    </span>
  );
}
