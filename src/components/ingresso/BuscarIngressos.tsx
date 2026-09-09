"use client";

import { useState } from "react";
import Link from "next/link";
import { CASA, linkWhatsApp } from "@/lib/casa";
import { cpfMascara } from "@/lib/utils";

interface Achado {
  id: string;
  evento: string;
  inicio: string | null;
  quantidade: number;
}

export function BuscarIngressos() {
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [achados, setAchados] = useState<Achado[] | null>(null);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setBuscando(true);
    setErro(null);
    try {
      const r = await fetch("/api/meus-ingressos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: cpf.replace(/\D/g, ""), email }),
      });
      const dados = await r.json();
      if (!r.ok) {
        setErro(dados.erro ?? "Não foi possível buscar.");
        return;
      }
      setAchados(dados.pedidos);
    } catch {
      setErro("Falha de conexão. Tente de novo.");
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <h1 className="display text-2xl text-noite-50">Meus ingressos</h1>
      <p className="mt-2 text-sm leading-relaxed text-noite-400">
        Perdeu o link? Informe os mesmos CPF e e-mail usados na compra.
      </p>

      <form onSubmit={buscar} className="mt-8 space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            CPF
          </span>
          <input
            value={cpf}
            onChange={(e) => setCpf(cpfMascara(e.target.value))}
            inputMode="numeric"
            required
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none focus:border-rubi-600"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-noite-400">
            E-mail
          </span>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            required
            className="w-full rounded-md border border-noite-700 bg-noite-1000 px-3 py-3 text-noite-50 outline-none focus:border-rubi-600"
          />
        </label>

        {erro && <p className="text-sm text-rubi-400">{erro}</p>}

        <button
          type="submit"
          disabled={buscando}
          className="w-full rounded-card bg-rubi-600 py-3.5 font-bold text-white transition hover:bg-rubi-500 disabled:opacity-50"
        >
          {buscando ? "BUSCANDO…" : "BUSCAR"}
        </button>
      </form>

      {achados && (
        <div className="mt-8">
          {achados.length === 0 ? (
            <div className="cartao p-5 text-center text-sm text-noite-400">
              <p>Nenhum ingresso encontrado com esses dados.</p>
              <a
                href={linkWhatsApp("Oi! Comprei ingresso e não acho o link.")}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block font-semibold text-rubi-300 underline"
              >
                Falar com a casa · {CASA.telefoneVisivel}
              </a>
            </div>
          ) : (
            <div className="grid gap-3">
              {achados.map((a) => (
                <Link
                  key={a.id}
                  href={`/ingresso/${a.id}`}
                  className="cartao flex items-center justify-between p-4 transition hover:border-rubi-700"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-noite-100">{a.evento}</p>
                    <p className="text-xs text-noite-500">
                      {a.inicio &&
                        new Date(a.inicio).toLocaleDateString("pt-BR", {
                          day: "2-digit",
                          month: "long",
                        })}{" "}
                      · {a.quantidade} ingresso(s)
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-rubi-300">
                    abrir →
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
