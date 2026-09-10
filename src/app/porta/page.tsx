import { Portaria } from "@/components/porta/Portaria";
import { EntrarNaPorta } from "@/components/porta/EntrarNaPorta";
import { operadorAtual } from "@/lib/auth";
import { relevanteParaPortaria } from "@/lib/agora";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PaginaDaPorta() {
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
