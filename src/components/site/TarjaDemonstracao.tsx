import { CASA } from "@/lib/casa";

/* ============================================================
   A tarja de demonstracao.

   Existe por um motivo especifico: para mostrar a portaria no
   celular, o site precisa estar em `https://` -- e a saida rapida
   e um tunel (`localtunnel`, `cloudflared`), que deixa o endereco
   PUBLICO enquanto estiver aberto.

   O site usa o nome, a logo e os flyers reais da casa. Publico e
   sem aviso, ele e indistinguivel do site oficial: alguem pode
   cair nele pelo Google, tentar comprar e achar que a casa levou
   o dinheiro. A tarja e o que impede isso de ser um problema.

   Liga com NEXT_PUBLIC_DEMO=1. Fica DESLIGADA por padrao, para nao
   aparecer no site de verdade depois.
============================================================ */

export function modoDemonstracao(): boolean {
  return process.env.NEXT_PUBLIC_DEMO === "1";
}

export function TarjaDemonstracao() {
  if (!modoDemonstracao()) return null;

  return (
    <div className="border-b border-ouro-700 bg-ouro-900/40 px-4 py-2.5 text-center">
      <p className="text-[11px] leading-relaxed text-ouro-200 sm:text-xs">
        <strong className="font-bold">DEMONSTRAÇÃO</strong> — este{" "}
        <strong>não</strong> é o site oficial do {CASA.nome} e nenhuma compra
        aqui é real. Ingressos oficiais pelo WhatsApp{" "}
        <a
          href={CASA.instagramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          @{CASA.instagram}
        </a>
        .
      </p>
    </div>
  );
}
