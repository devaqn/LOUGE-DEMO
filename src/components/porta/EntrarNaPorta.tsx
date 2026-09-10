"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Wordmark } from "@/components/site/Wordmark";

/**
 * PIN, nao a senha do painel.
 *
 * Quem opera a porta e terceirizado e fica com o celular na rua a
 * noite inteira. Se ele carregasse a sessao do painel, quem pegasse
 * o aparelho veria o caixa da casa e poderia cancelar um evento.
 */
export function EntrarNaPorta() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(valor: string) {
    setEnviando(true);
    setErro(null);
    try {
      const r = await fetch("/api/porta/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: valor }),
      });
      const dados = await r.json();
      if (!r.ok) {
        setErro(dados.erro ?? "PIN não confere.");
        setPin("");
        return;
      }
      router.refresh();
    } catch {
      setErro("Sem conexão para entrar. Conecte uma vez e depois pode ficar offline.");
    } finally {
      setEnviando(false);
    }
  }

  function digitar(d: string) {
    if (pin.length >= 6) return;
    const novo = pin + d;
    setPin(novo);
    if (novo.length === 4) void entrar(novo);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xs flex-col items-center justify-center px-6">
      {/* A marca grande aqui nao e enfeite: o operador abre esta tela
          no escuro, no meio da fila, e precisa reconhecer num relance
          que e o app certo. */}
      <Image
        src="/logo-lounge.jpeg"
        alt="Lounge Music"
        width={72}
        height={72}
        priority
        className="size-18 rounded-full border border-noite-800 object-cover"
      />
      <div className="mt-4 flex flex-col items-center">
        <Wordmark tamanho="sm" />
        <p className="rotulo mt-2 text-[10px] text-noite-500">PORTARIA</p>
      </div>

      <div className="mt-10 flex gap-3" aria-label="PIN do operador">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`size-4 rounded-full border transition ${
              pin.length > i
                ? "border-ouro-500 bg-ouro-500"
                : "border-noite-600 bg-transparent"
            }`}
          />
        ))}
      </div>

      {erro && <p className="mt-5 text-center text-sm text-rubi-400">{erro}</p>}

      {/* Teclado proprio: numerico de verdade, com alvo grande. O
          teclado do sistema cobre metade da tela e some quando o
          navegador perde foco. */}
      <div className="mt-10 grid w-full grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Tecla key={d} onClick={() => digitar(d)} disabled={enviando}>
            {d}
          </Tecla>
        ))}
        <span />
        <Tecla onClick={() => digitar("0")} disabled={enviando}>
          0
        </Tecla>
        <Tecla onClick={() => setPin((p) => p.slice(0, -1))} disabled={enviando}>
          ←
        </Tecla>
      </div>
    </div>
  );
}

function Tecla({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="aspect-square rounded-card border border-noite-700 text-2xl font-semibold text-noite-100 transition active:bg-noite-800 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
