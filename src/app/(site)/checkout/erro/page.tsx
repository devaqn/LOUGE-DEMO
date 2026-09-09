import Link from "next/link";
import { CASA, linkWhatsApp } from "@/lib/casa";

export const metadata = { title: "Pagamento não concluído", robots: { index: false } };

export default function Erro() {
  return (
    <div className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="display text-2xl text-rubi-400">Pagamento não concluído</h1>
      <p className="mt-3 text-sm leading-relaxed text-noite-400">
        Nada foi cobrado, e o lugar que estava separado voltou para a venda. Você
        pode tentar de novo.
      </p>
      <Link
        href="/"
        className="mt-8 inline-block rounded-card bg-rubi-600 px-6 py-3 font-bold text-white transition hover:bg-rubi-500"
      >
        Ver eventos
      </Link>
      <p className="mt-6 text-xs text-noite-500">
        Se o valor foi debitado, fale com a casa:{" "}
        <a
          href={linkWhatsApp("Oi! Meu pagamento deu erro mas o valor saiu.")}
          target="_blank"
          rel="noopener noreferrer"
          className="text-rubi-300 underline"
        >
          {CASA.telefoneVisivel}
        </a>
      </p>
    </div>
  );
}
