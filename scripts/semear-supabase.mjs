/* ============================================================
   Leva o catálogo de demonstração para o Supabase.

   O `schema.sql` cria as tabelas e não insere nada — então um
   deploy no Netlify sobe com o banco vazio e a home diz "sem data
   marcada". Este script é a ponte.

   Ele NÃO reimplementa a semente: lê o `.data/banco.json` que o
   driver local já gerou e empurra exatamente aquilo. Assim o que
   está no ar é idêntico ao que você viu no notebook — sem uma
   segunda versão da verdade para divergir com o tempo.

   Uso:
     npm run dev                    (uma vez, para gerar .data)
     npm run semear:supabase

   Precisa de NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY
   no ambiente ou no .env.local.
============================================================ */

import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// ------------------------------------------------------------
// Ambiente
// ------------------------------------------------------------

function carregarEnvLocal() {
  if (!existsSync(".env.local")) return;
  for (const linha of readFileSync(".env.local", "utf8").split("\n")) {
    const m = linha.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const valor = m[2].replace(/^["']|["']$/g, "");
    if (valor && !process.env[m[1]]) process.env[m[1]] = valor;
  }
}
carregarEnvLocal();

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !CHAVE) {
  console.error(
    "\nFaltam as variáveis do Supabase.\n\n" +
      "  NEXT_PUBLIC_SUPABASE_URL\n" +
      "  SUPABASE_SERVICE_ROLE_KEY\n\n" +
      "Coloque no .env.local ou no ambiente. Veja CONFIGURAR.md, etapa 1.\n",
  );
  process.exit(1);
}

if (!existsSync(".data/banco.json")) {
  console.error(
    "\nNão achei o .data/banco.json.\n\n" +
      "Rode `npm run dev`, abra http://localhost:3000 uma vez para o\n" +
      "catálogo ser semeado, pare o servidor e rode este script de novo.\n",
  );
  process.exit(1);
}

const banco = JSON.parse(readFileSync(".data/banco.json", "utf8"));
const db = createClient(URL, CHAVE, { auth: { persistSession: false } });

// ------------------------------------------------------------
// Escrita
// ------------------------------------------------------------

async function inserir(tabela, linhas) {
  if (linhas.length === 0) {
    console.log(`  ${tabela.padEnd(12)} (vazio)`);
    return;
  }
  // Em blocos: o Supabase recusa payloads muito grandes, e o seed
  // do 18K sozinho tem centenas de ingressos.
  for (let i = 0; i < linhas.length; i += 400) {
    const { error } = await db.from(tabela).upsert(linhas.slice(i, i + 400));
    if (error) {
      console.error(`\n  ERRO em ${tabela}: ${error.message}\n`);
      process.exit(1);
    }
  }
  console.log(`  ${tabela.padEnd(12)} ${linhas.length}`);
}

console.log(`\nEnviando o catálogo para ${URL}\n`);

// A ordem importa: chave estrangeira exige o pai antes do filho.
await inserir(
  "eventos",
  banco.eventos.map((e) => ({
    id: e.id,
    ref: e.ref,
    slug: e.slug,
    nome: e.nome,
    subtitulo: e.subtitulo,
    flyer_url: e.flyerUrl,
    inicio: e.inicio,
    fim: e.fim,
    status: e.status,
    capacidade_casa: e.capacidadeCasa,
    atracoes: e.atracoes,
    descricao: e.descricao,
    criado_em: e.criadoEm,
  })),
);

// Os dois ponteiros da remarcação entram DEPOIS, num update: eles
// apontam de um evento para outro, e na inserção o destino ainda
// não existe.
for (const e of banco.eventos) {
  if (!e.eventoOrigemId && !e.eventoDestinoId) continue;
  await db
    .from("eventos")
    .update({
      evento_origem_id: e.eventoOrigemId,
      evento_destino_id: e.eventoDestinoId,
    })
    .eq("id", e.id);
}

await inserir(
  "setores",
  banco.setores.map((s) => ({
    id: s.id,
    evento_id: s.eventoId,
    nome: s.nome,
    descricao: s.descricao,
    capacidade: s.capacidade,
    ordem: s.ordem,
    exige_documento: s.exigeDocumento,
  })),
);

await inserir(
  "lotes",
  banco.lotes.map((l) => ({
    id: l.id,
    setor_id: l.setorId,
    nome: l.nome,
    preco_centavos: l.precoCentavos,
    capacidade: l.capacidade,
    vendidos: l.vendidos,
    inicio: l.inicio,
    fim: l.fim,
    ordem: l.ordem,
  })),
);

await inserir(
  "promotores",
  banco.promotores.map((p) => ({
    id: p.id,
    nome: p.nome,
    slug: p.slug,
    comissao_pct: p.comissaoPct,
    ativo: p.ativo,
  })),
);

await inserir(
  "operadores",
  banco.operadores.map((o) => ({
    id: o.id,
    nome: o.nome,
    pin_hash: o.pinHash,
    ativo: o.ativo,
  })),
);

await inserir(
  "pedidos",
  banco.pedidos.map((p) => ({
    id: p.id,
    ref_externa: p.refExterna,
    evento_id: p.eventoId,
    setor_id: p.setorId,
    lote_id: p.loteId,
    quantidade: p.quantidade,
    aniversariante: p.aniversariante,
    comprador_nome: p.comprador.nome,
    comprador_cpf: p.comprador.cpf,
    comprador_email: p.comprador.email,
    comprador_whatsapp: p.comprador.whatsapp,
    comprador_nascimento: p.comprador.nascimento,
    promoter_id: p.promoterId,
    status: p.status,
    total_centavos: p.totalCentavos,
    termos_aceitos_em: p.termosAceitosEm,
    termos_aceitos_ip: p.termosAceitosIp,
    versao_termos: p.versaoTermos,
    criado_em: p.criadoEm,
    aprovado_em: p.aprovadoEm,
  })),
);

await inserir(
  "ingressos",
  banco.ingressos.map((i) => ({
    id: i.id,
    pedido_id: i.pedidoId || null,
    evento_id: i.eventoId,
    setor_id: i.setorId,
    lote_id: i.loteId,
    codigo: i.codigo,
    titular: i.titular,
    status: i.status,
    origem: i.origem,
    preco_pago_centavos: i.precoPagoCentavos,
    aniversariante: i.aniversariante,
    checkin_em: i.checkinEm,
    checkin_porta: i.checkinPorta,
    evento_original_id: i.eventoOriginalId,
    criado_em: i.criadoEm,
  })),
);

console.log(
  "\nPronto. Confira a home do site publicado — os eventos devem aparecer.\n",
);
