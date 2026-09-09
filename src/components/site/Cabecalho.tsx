import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "./Wordmark";

export function Cabecalho() {
  return (
    <header className="sticky top-0 z-40 border-b border-noite-800/80 bg-noite-1000/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Link href="/" className="flex items-center gap-3">
          {/* A marca real da casa, a mesma que esta em todo flyer
              deles. Reconhecimento imediato para quem veio do
              Instagram. */}
          <Image
            src="/logo-lounge.jpeg"
            alt="Lounge Music"
            width={40}
            height={40}
            priority
            className="size-10 rounded-full border border-noite-800 object-cover"
          />
          <span className="flex flex-col leading-none">
            <Wordmark tamanho="sm" />
            <span className="rotulo mt-1 text-[9px] tracking-[0.34em] text-noite-500">
              MUSIC PE
            </span>
          </span>
        </Link>
        <Link
          href="/meus-ingressos"
          className="rounded-pill border border-noite-700 px-4 py-2 text-xs font-semibold text-noite-200 transition hover:border-rubi-600 hover:text-rubi-200"
        >
          Meus ingressos
        </Link>
      </div>
    </header>
  );
}
