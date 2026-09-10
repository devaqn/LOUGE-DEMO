import { dataLonga } from "@/components/evento/CartaoEvento";
import { relevanteParaPortaria } from "@/lib/agora";
import { getDb } from "@/lib/db";
import { codigoLegivel } from "@/lib/qr";

// Painel de porta e tempo real: nunca vem de cache.
export const dynamic = "force-dynamic";

export default async function Portaria() {
  const db = getDb();
  const eventos = await db.eventos.listarPublicados();

  const evento =
    eventos
      .filter((e) => relevanteParaPortaria(e.fim))
      .sort((a, b) => a.inicio.localeCompare(b.inicio))[0] ?? null;

  if (!evento) return <p className="text-noite-400">Nenhum evento ativo.</p>;

  const [ingressos, setores, checkins, incidentes] = await Promise.all([
    db.ingressos.porEvento(evento.id),
    db.eventos.setores(evento.id),
    db.checkins.porEvento(evento.id),
    db.checkins.incidentes(evento.id),
  ]);

  const validos = ingressos.filter((i) => i.status !== "estornado");
  const entraram = validos.filter((i) => i.checkinEm);
  const nomeSetor = new Map(setores.map((s) => [s.id, s.nome]));

  const porSetor = setores.map((s) => ({
    nome: s.nome,
    dentro: entraram.filter((i) => i.setorId === s.id).length,
    total: validos.filter((i) => i.setorId === s.id).length,
  }));

  return (
    <div className="space-y-8">
      <div>
        <p className="rotulo text-noite-500">Portaria ao vivo</p>
        <h1 className="display mt-1 text-2xl text-noite-50">{evento.nome}</h1>
        <p className="text-sm text-noite-400">{dataLonga(evento.inicio)}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="cartao p-4">
          <p className="text-[11px] uppercase tracking-wider text-noite-500">
            Dentro da casa
          </p>
          <p className="display mt-1.5 text-3xl text-porta-verde">
            {entraram.length}
          </p>
        </div>
        <div className="cartao p-4">
          <p className="text-[11px] uppercase tracking-wider text-noite-500">
            Ainda não chegaram
          </p>
          <p className="display mt-1.5 text-3xl text-noite-300">
            {validos.length - entraram.length}
          </p>
        </div>
        <div
          className={`cartao p-4 ${incidentes.length > 0 ? "border-rubi-700" : ""}`}
        >
          <p className="text-[11px] uppercase tracking-wider text-noite-500">
            Incidentes
          </p>
          <p
            className={`display mt-1.5 text-3xl ${
              incidentes.length > 0 ? "text-rubi-400" : "text-noite-500"
            }`}
          >
            {incidentes.length}
          </p>
        </div>
      </div>

      <section className="cartao p-5">
        <h2 className="rotulo mb-4">Entrada por setor</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {porSetor.map((s) => (
            <div key={s.nome} className="rounded-md border border-noite-800 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-noite-100">
                  {s.nome}
                </span>
                <span className="text-xs text-noite-500">
                  {s.dentro}/{s.total}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-pill bg-noite-800">
                <div
                  className="h-full bg-porta-verde"
                  style={{ width: `${s.total ? (s.dentro / s.total) * 100 : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {incidentes.length > 0 && (
        <section className="cartao border-rubi-800 p-5">
          <h2 className="rotulo mb-2 text-rubi-300">
            Ingressos lidos mais de uma vez
          </h2>
          <p className="mb-4 text-xs leading-relaxed text-noite-400">
            Um mesmo código apareceu em leituras diferentes. Costuma ser print
            compartilhado — quando os dois aparelhos estavam sem sinal, os dois
            liberaram, e só aqui isso aparece.
          </p>
          <div className="space-y-3">
            {incidentes.map((inc) => (
              <div
                key={inc.codigo}
                className="rounded-md border border-noite-800 p-3"
              >
                <p className="font-mono text-sm text-noite-100">
                  {codigoLegivel(inc.codigo)}
                </p>
                <ul className="mt-2 space-y-1">
                  {inc.leituras.map((l) => (
                    <li key={l.id} className="text-xs text-noite-400">
                      {new Date(l.lidoEm).toLocaleTimeString("pt-BR")} ·{" "}
                      {l.dispositivo} ·{" "}
                      <span
                        className={
                          l.resultado === "liberado"
                            ? "text-porta-verde"
                            : "text-rubi-400"
                        }
                      >
                        {l.resultado}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="cartao p-5">
        <h2 className="rotulo mb-4">Últimas leituras</h2>
        {checkins.length === 0 ? (
          <p className="text-sm text-noite-500">Ninguém entrou ainda.</p>
        ) : (
          <div className="space-y-1">
            {checkins.slice(0, 25).map((c) => {
              const ing = ingressos.find((i) => i.codigo === c.codigo);
              return (
                <div
                  key={c.id}
                  className="flex items-center justify-between border-b border-noite-850 py-2 text-sm last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-noite-200">
                      {ing?.titular ?? codigoLegivel(c.codigo)}
                    </p>
                    <p className="text-xs text-noite-500">
                      {ing ? nomeSetor.get(ing.setorId) : "fora da lista"} ·{" "}
                      {c.dispositivo}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-noite-400">
                    {new Date(c.lidoEm).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
