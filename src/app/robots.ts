import type { MetadataRoute } from "next";
import { modoDemonstracao } from "@/components/site/TarjaDemonstracao";

/**
 * Em demonstracao, NADA e indexavel.
 *
 * Um tunel publico com o nome e a logo da casa aparecendo no Google
 * seria pior que o problema que ele resolve: gente comprando num
 * site que nao e o oficial. Fora da demonstracao, painel, portaria,
 * ingresso e checkout continuam bloqueados -- sao telas internas ou
 * pessoais, que nao tem por que estar em busca.
 */
export default function robots(): MetadataRoute.Robots {
  if (modoDemonstracao()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/porta", "/admin", "/ingresso", "/checkout", "/api", "/versao-1"],
      },
    ],
  };
}
