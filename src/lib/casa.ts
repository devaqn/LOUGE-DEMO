/** Dados da casa. Vieram do Instagram, do linkbio e da pagina de
 *  eventos deles -- nada aqui e inventado. */
export const CASA = {
  nome: "Lounge Music",
  chamada: "A casinha mais amada do PE",
  instagram: "loungemusicpe",
  instagramUrl: "https://www.instagram.com/loungemusicpe",
  whatsapp: "5581985971267",
  telefoneVisivel: "(81) 98597-1267",
  endereco: "Rua Bernardo Vieira de Melo, 1300 — Piedade",
  cidade: "Jaboatão dos Guararapes, PE",
  cep: "54080-310",
  mapa: "https://maps.app.goo.gl/p3nt7yY34wCBekLe6",
  idadeMinima: 18,
  /** PENDENTE: numero real da casa. O que esta aqui e estimativa e
   *  precisa ser confirmado antes de vender de verdade -- e ele que
   *  impede vender mais gente do que cabe dentro. */
  capacidade: 800,
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

export function linkWhatsApp(texto: string): string {
  return `https://wa.me/${CASA.whatsapp}?text=${encodeURIComponent(texto)}`;
}
