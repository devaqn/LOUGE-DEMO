import Image from "next/image";

/* ============================================================
   A arte do evento.

   Os flyers da casa sao todos quadrados (800x800) -- e como eles
   postam no Instagram. A moldura fixa a proporcao para que uma
   arte fora do padrao nao estique nem quebre a linha da agenda:
   `object-cover` corta, nunca deforma.

   Quando nao ha arte, o lugar vira um bloco de data. Um retangulo
   cinza escrito "sem imagem" seria pior que nao ter nada -- numa
   casa de show, o flyer E o produto.
============================================================ */

const MESES = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ",
];

export function Flyer({
  url,
  nome,
  inicio,
  tamanho,
  prioridade = false,
  className = "",
}: {
  url: string | null;
  nome: string;
  inicio: string;
  /** `capa` carrega em alta; `linha` e o quadradinho da agenda. */
  tamanho: "capa" | "pagina" | "linha";
  prioridade?: boolean;
  className?: string;
}) {
  const arredondamento = tamanho === "linha" ? "rounded-md" : "rounded-card";

  if (!url) {
    const d = new Date(inicio);
    return (
      <div
        className={`flex aspect-square shrink-0 flex-col items-center justify-center border border-noite-800 bg-noite-950 ${arredondamento} ${className}`}
      >
        <span
          className={`display leading-none text-noite-50 ${
            tamanho === "linha" ? "text-2xl" : "text-6xl"
          }`}
        >
          {String(d.getDate()).padStart(2, "0")}
        </span>
        <span className="mt-1 text-[10px] font-bold tracking-[0.2em] text-rubi-500">
          {MESES[d.getMonth()]}
        </span>
      </div>
    );
  }

  // `sizes` evita o Next servir a versao de 800px num quadradinho de
  // 64 -- numa lista de dez eventos isso e megabyte de diferenca no
  // 4G da pessoa.
  const sizes =
    tamanho === "linha"
      ? "72px"
      : tamanho === "capa"
        ? "(max-width: 640px) 100vw, 420px"
        : "(max-width: 640px) 100vw, 640px";

  return (
    <div
      className={`relative aspect-square shrink-0 overflow-hidden border border-noite-800 ${arredondamento} ${className}`}
    >
      <Image
        src={url}
        alt={`Flyer do evento ${nome}`}
        fill
        sizes={sizes}
        priority={prioridade}
        className="object-cover"
      />
    </div>
  );
}
