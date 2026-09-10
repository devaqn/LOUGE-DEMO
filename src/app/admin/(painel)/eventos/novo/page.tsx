import Link from "next/link";
import { NovoEvento } from "@/components/admin/NovoEvento";
import { CASA } from "@/lib/casa";

export const dynamic = "force-dynamic";

/**
 * Sabado que vem, 22h as 04h30 -- o padrao da casa.
 *
 * Calculado NO SERVIDOR, no fuso de Recife. Se fosse no navegador, o
 * valor renderizado no servidor (que costuma rodar em UTC) e o do
 * cliente seriam diferentes, e o React reclamaria de hidratacao com
 * a data errada no campo.
 */
function proximoSabado(): { inicio: string; fim: string } {
  const agoraEmRecife = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/Recife" }),
  );
  const inicio = new Date(agoraEmRecife);
  inicio.setDate(inicio.getDate() + ((6 - inicio.getDay() + 7) % 7 || 7));
  inicio.setHours(22, 0, 0, 0);

  const fim = new Date(inicio);
  fim.setDate(fim.getDate() + 1);
  fim.setHours(4, 30, 0, 0);

  // `datetime-local` nao aceita fuso: quer "AAAA-MM-DDTHH:MM" puro.
  const paraCampo = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-` +
    `${String(d.getDate()).padStart(2, "0")}T` +
    `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  return { inicio: paraCampo(inicio), fim: paraCampo(fim) };
}

export default function PaginaNovoEvento() {
  const padrao = proximoSabado();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/eventos"
          className="text-xs text-noite-500 underline transition hover:text-noite-300"
        >
          ← voltar para eventos
        </Link>
        <h1 className="display mt-2 text-2xl text-noite-50">Novo evento</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-noite-400">
          Setores e lotes já vêm no modelo da casa. Na maioria das semanas só
          muda nome, data, line-up e preço.
        </p>
      </div>

      <NovoEvento
        capacidadePadrao={CASA.capacidade}
        inicioPadrao={padrao.inicio}
        fimPadrao={padrao.fim}
      />
    </div>
  );
}
