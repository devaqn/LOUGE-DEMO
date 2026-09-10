import { Portaria } from "@/components/porta/Portaria";
import { EntrarNaPorta } from "@/components/porta/EntrarNaPorta";
import { operadorAtual } from "@/lib/auth";
import { relevanteParaPortaria } from "@/lib/agora";
import { getDb } from "@/lib/db";
import { faltaConfigurar } from "@/lib/segredo";

export const dynamic = "force-dynamic";

export default async function PaginaDaPorta() {
  const pendente = faltaConfigurar();
  if (pendente) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-xs flex-col justify-center px-6 text-center">
        <h1 className="display text-xl text-noite-100">Não configurado</h1>
        <p className="mt-3 text-sm leading-relaxed text-noite-400">{pendente}</p>
      </div>
    );
  }

  const operador = await operadorAtual();
  if (!operador) return <EntrarNaPorta />;

  const db = getDb();
  const todos = await db.eventos.listarPublicados();

  // So o que ainda vai acontecer, com folga para o evento que varou a
  // madrugada continuar na lista as 4 da manha -- ver `agora.ts`.
  const eventos = todos.filter((e) => relevanteParaPortaria(e.fim));

  return (
    <Portaria
      eventos={eventos}
      operador={operador.nome}
      dispositivo={operador.nome}
    />
  );
}
