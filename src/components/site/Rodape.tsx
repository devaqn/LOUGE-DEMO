import Image from "next/image";
import Link from "next/link";
import { CASA, linkWhatsApp } from "@/lib/casa";
import { Wordmark } from "./Wordmark";

export function Rodape() {
  return (
    <footer className="mt-24 border-t border-noite-800 bg-noite-950">
      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <Image
              src="/logo-lounge.jpeg"
              alt=""
              width={36}
              height={36}
              className="size-9 rounded-full border border-noite-800 object-cover"
            />
            <Wordmark tamanho="sm" />
          </div>
          <p className="mt-3 text-sm text-noite-400">{CASA.chamada}</p>
        </div>

        <div className="text-sm">
          <p className="rotulo mb-3">Onde</p>
          <a
            href={CASA.mapa}
            target="_blank"
            rel="noopener noreferrer"
            className="text-noite-300 transition hover:text-rubi-200"
          >
            {CASA.endereco}
            <br />
            {CASA.cidade}
          </a>
        </div>

        <div className="text-sm">
          <p className="rotulo mb-3">Falar com a casa</p>
          <a
            href={linkWhatsApp("Oi! Vim do site e queria informações.")}
            target="_blank"
            rel="noopener noreferrer"
            className="text-noite-300 transition hover:text-rubi-200"
          >
            {CASA.telefoneVisivel}
          </a>
          <br />
          <a
            href={CASA.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-noite-300 transition hover:text-rubi-200"
          >
            @{CASA.instagram}
          </a>
        </div>
      </div>

      <div className="border-t border-noite-800/70">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 py-5 text-xs text-noite-500 sm:flex-row sm:items-center sm:justify-between">
          <span>Proibida a entrada de menores de {CASA.idadeMinima} anos.</span>
          <Link href="/termos" className="transition hover:text-noite-300">
            Termos de compra
          </Link>
        </div>
      </div>
    </footer>
  );
}
