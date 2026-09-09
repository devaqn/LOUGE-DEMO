-- ============================================================
-- LOUNGE MUSIC PE -- esquema de producao
--
-- Rode uma vez no SQL Editor do Supabase. E idempotente: pode
-- rodar de novo depois de uma atualizacao sem perder dado.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Tabelas
-- ------------------------------------------------------------

create table if not exists public.eventos (
  id                 uuid primary key default gen_random_uuid(),
  ref                text unique not null,
  slug               text unique not null,
  nome               text not null,
  subtitulo          text,
  flyer_url          text,
  inicio             timestamptz not null,
  fim                timestamptz not null,
  status             text not null default 'rascunho'
                     check (status in ('rascunho','publicado','cancelado','remarcado','finalizado')),
  capacidade_casa    int,
  atracoes           text[] not null default '{}',
  descricao          text,
  evento_origem_id   uuid references public.eventos(id),
  evento_destino_id  uuid references public.eventos(id),
  criado_em          timestamptz not null default now()
);

create table if not exists public.setores (
  id               uuid primary key default gen_random_uuid(),
  evento_id        uuid not null references public.eventos(id) on delete cascade,
  nome             text not null,
  descricao        text,
  capacidade       int not null check (capacidade > 0),
  ordem            int not null default 0,
  exige_documento  boolean not null default false
);

create table if not exists public.lotes (
  id              uuid primary key default gen_random_uuid(),
  setor_id        uuid not null references public.setores(id) on delete cascade,
  nome            text not null,
  preco_centavos  int not null check (preco_centavos >= 0),
  capacidade      int not null check (capacidade > 0),
  vendidos        int not null default 0 check (vendidos >= 0),
  inicio          timestamptz not null,
  fim             timestamptz not null,
  ordem           int not null default 0,
  -- A ultima linha de defesa. Se um caminho novo esquecer de passar
  -- pela funcao de reserva, o banco ainda recusa vender alem da cota.
  constraint lotes_nao_estoura_capacidade check (vendidos <= capacidade)
);

-- O hold de 15 minutos. Reserva vencida deixa de contar NA LEITURA
-- (`expira_em > now()`), entao nao existe cron para alguem esquecer
-- de configurar.
create table if not exists public.reservas (
  id         uuid primary key default gen_random_uuid(),
  lote_id    uuid not null references public.lotes(id) on delete cascade,
  qtd        int not null check (qtd > 0),
  expira_em  timestamptz not null,
  criado_em  timestamptz not null default now()
);

create table if not exists public.promotores (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null,
  slug          text unique not null,
  comissao_pct  numeric(5,2) not null default 10,
  ativo         boolean not null default true
);

create table if not exists public.operadores (
  id        uuid primary key default gen_random_uuid(),
  nome      text not null,
  pin_hash  text not null,
  ativo     boolean not null default true
);

create table if not exists public.pedidos (
  id                  uuid primary key default gen_random_uuid(),
  ref_externa         text unique not null,
  evento_id           uuid not null references public.eventos(id),
  setor_id            uuid not null references public.setores(id),
  lote_id             uuid not null references public.lotes(id),
  quantidade          int not null check (quantidade between 1 and 10),
  aniversariante      boolean not null default false,
  comprador_nome      text not null,
  comprador_cpf       text not null,
  comprador_email     text not null,
  comprador_whatsapp  text not null,
  comprador_nascimento date not null,
  promoter_id         uuid references public.promotores(id),
  status              text not null default 'pendente'
                      check (status in ('pendente','aprovado','recusado','expirado','estornado')),
  total_centavos      int not null,
  mp_payment_id       text,
  mp_preference_id    text,
  reserva_id          uuid,
  -- Trilha de auditoria: o que PROVA a venda, nao so o que a executa.
  -- `versao_termos` existe para um comprovante antigo nunca ser
  -- reemitido com termos que aquela pessoa nunca aceitou.
  termos_aceitos_em   timestamptz not null default now(),
  termos_aceitos_ip   text not null,
  versao_termos       int not null default 1,
  criado_em           timestamptz not null default now(),
  aprovado_em         timestamptz
);

create table if not exists public.ingressos (
  id                  uuid primary key default gen_random_uuid(),
  pedido_id           uuid references public.pedidos(id),
  evento_id           uuid not null references public.eventos(id),
  setor_id            uuid not null references public.setores(id),
  lote_id             uuid not null references public.lotes(id),
  -- Aleatorio e opaco, nunca sequencial: id em ordem deixa qualquer
  -- um somar 1 e adivinhar o ingresso do vizinho.
  codigo              text unique not null,
  titular             text not null,
  status              text not null default 'valido'
                      check (status in ('valido','usado','transferido','estornado','cancelado')),
  origem              text not null default 'venda'
                      check (origem in ('venda','cortesia','aniversario')),
  -- Carimbado na emissao e imutavel: prova quanto foi pago mesmo que
  -- o lote mude de preco depois.
  preco_pago_centavos int not null default 0,
  aniversariante      boolean not null default false,
  checkin_em          timestamptz,
  checkin_porta       text,
  evento_original_id  uuid references public.eventos(id),
  criado_em           timestamptz not null default now()
);

create table if not exists public.checkins (
  -- Gerado NO CELULAR no momento da leitura. E o que torna a
  -- sincronizacao idempotente: reenviar a fila dez vezes nao cria
  -- dez linhas.
  id                   uuid primary key,
  ingresso_id          uuid references public.ingressos(id),
  codigo               text not null,
  evento_id            uuid not null references public.eventos(id),
  dispositivo          text not null,
  operador             text not null,
  resultado            text not null
                       check (resultado in ('liberado','duplicado','fora_da_lista','invalido')),
  lido_em_dispositivo  timestamptz not null,
  -- Hora corrigida pelo desvio do relogio do aparelho. E ESTA que
  -- decide quem entrou primeiro.
  lido_em              timestamptz not null,
  sincronizado_em      timestamptz not null default now()
);

-- Idempotencia do webhook. A chave e `payment_id:status`, nao so o
-- id: um Pix que chega primeiro como `pending` e depois como
-- `approved` seria descartado no segundo evento, e a venda nunca se
-- concluiria.
create table if not exists public.webhook_events (
  id         text primary key,
  payload    jsonb,
  criado_em  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Indices
-- ------------------------------------------------------------

create index if not exists eventos_status_idx    on public.eventos (status, inicio);
create index if not exists setores_evento_idx    on public.setores (evento_id, ordem);
create index if not exists lotes_setor_idx       on public.lotes (setor_id, ordem);
create index if not exists reservas_lote_idx     on public.reservas (lote_id, expira_em);
create index if not exists pedidos_evento_idx    on public.pedidos (evento_id, criado_em desc);
create index if not exists pedidos_ref_idx       on public.pedidos (ref_externa);
create index if not exists pedidos_promoter_idx  on public.pedidos (promoter_id);
create index if not exists ingressos_evento_idx  on public.ingressos (evento_id);
create index if not exists ingressos_codigo_idx  on public.ingressos (codigo);
create index if not exists ingressos_pedido_idx  on public.ingressos (pedido_id);
create index if not exists checkins_evento_idx   on public.checkins (evento_id, lido_em desc);
create index if not exists checkins_codigo_idx   on public.checkins (codigo);

-- ------------------------------------------------------------
-- RESERVA -- a trava que impede lotar duas vezes o mesmo lugar
--
-- Duas pessoas clicam em comprar o ultimo camarote no mesmo
-- segundo. Sem trava as duas pagam, e uma fica sem lugar com o
-- dinheiro ja na conta da casa.
--
-- Chamada ANTES de criar qualquer cobranca.
-- ------------------------------------------------------------
create or replace function public.reservar(
  p_lote_id uuid,
  p_qtd     int,
  p_minutos int default 15
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lote      record;
  v_ocupado   int;
  v_casa      int;
  v_total     int;
  v_reserva   uuid;
begin
  if p_qtd < 1 or p_qtd > 10 then
    raise exception 'Quantidade invalida: %', p_qtd;
  end if;

  -- Trava a linha do lote: serializa todas as tentativas neste lote.
  select l.*, s.evento_id as evento_id
    into v_lote
    from public.lotes l
    join public.setores s on s.id = l.setor_id
   where l.id = p_lote_id
   for update of l;

  if not found then return null; end if;
  if now() < v_lote.inicio or now() > v_lote.fim then return null; end if;

  -- O teto da casa cruza setores, entao a trava do lote NAO basta:
  -- dois pedidos em setores diferentes travam linhas diferentes e os
  -- dois passariam pela checagem de lotacao. Um lock por evento
  -- serializa FRONT e CAMAROTE entre si; solta sozinho no fim da
  -- transacao.
  perform pg_advisory_xact_lock(hashtextextended(v_lote.evento_id::text, 0));

  select coalesce(sum(qtd), 0)
    into v_ocupado
    from public.reservas
   where lote_id = p_lote_id
     and expira_em > now();

  if v_lote.vendidos + v_ocupado + p_qtd > v_lote.capacidade then
    return null;
  end if;

  select capacidade_casa into v_casa
    from public.eventos where id = v_lote.evento_id;

  if v_casa is not null then
    select coalesce(sum(l.vendidos), 0)
         + coalesce((
             select sum(r.qtd)
               from public.reservas r
               join public.lotes l2   on l2.id = r.lote_id
               join public.setores s2 on s2.id = l2.setor_id
              where s2.evento_id = v_lote.evento_id
                and r.expira_em > now()
           ), 0)
      into v_total
      from public.lotes l
      join public.setores s on s.id = l.setor_id
     where s.evento_id = v_lote.evento_id;

    if v_total + p_qtd > v_casa then return null; end if;
  end if;

  insert into public.reservas (lote_id, qtd, expira_em)
       values (p_lote_id, p_qtd, now() + make_interval(mins => p_minutos))
    returning id into v_reserva;

  return v_reserva;
end;
$$;

-- Pagamento aprovado: a reserva vira venda, numa transacao so.
create or replace function public.confirmar_reserva(p_reserva_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_reserva record;
begin
  delete from public.reservas
   where id = p_reserva_id
   returning * into v_reserva;

  if not found then return false; end if;

  update public.lotes
     set vendidos = vendidos + v_reserva.qtd
   where id = v_reserva.lote_id;

  return true;
end;
$$;

create or replace function public.liberar_reserva(p_reserva_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.reservas where id = p_reserva_id;
$$;

-- ------------------------------------------------------------
-- CHECK-IN -- primeira leitura vence, mesmo chegando atrasada
--
-- Os aparelhos sincronizam fora de ordem. Uma leitura das 23:14 que
-- so subiu as 23:50 ainda deve assumir a primeira posicao, e a que
-- estava la vira a duplicada.
-- ------------------------------------------------------------
create or replace function public.registrar_checkin(
  p_ingresso_id uuid,
  p_lido_em     timestamptz,
  p_porta       text
)
returns boolean            -- true = esta leitura e a primeira
language plpgsql
security definer
set search_path = public
as $$
declare v_rows int;
begin
  update public.ingressos
     set checkin_em    = p_lido_em,
         checkin_porta = p_porta,
         status        = 'usado'
   where id = p_ingresso_id
     and status in ('valido', 'usado')
     and (checkin_em is null or checkin_em > p_lido_em);

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

-- ------------------------------------------------------------
-- View publica
--
-- E a UNICA coisa que a chave anonima enxerga. Nome de comprador,
-- CPF, WhatsApp e codigo de ingresso nunca saem para o navegador.
-- ------------------------------------------------------------
create or replace view public.eventos_publicos as
select
  e.id, e.slug, e.nome, e.subtitulo, e.flyer_url,
  e.inicio, e.fim, e.status, e.atracoes, e.descricao,
  e.evento_destino_id
from public.eventos e
where e.status in ('publicado', 'remarcado');

-- ------------------------------------------------------------
-- RLS -- tudo fechado por padrao
--
-- Toda escrita passa pela service role no servidor, que ignora RLS
-- por natureza. O cliente nao escreve nada, em lugar nenhum.
-- ------------------------------------------------------------
alter table public.eventos        enable row level security;
alter table public.setores        enable row level security;
alter table public.lotes          enable row level security;
alter table public.reservas       enable row level security;
alter table public.pedidos        enable row level security;
alter table public.ingressos      enable row level security;
alter table public.checkins       enable row level security;
alter table public.promotores     enable row level security;
alter table public.operadores     enable row level security;
alter table public.webhook_events enable row level security;

drop policy if exists "eventos publicados sao legiveis" on public.eventos;
create policy "eventos publicados sao legiveis"
  on public.eventos for select to anon, authenticated
  using (status in ('publicado', 'remarcado'));

drop policy if exists "setores legiveis" on public.setores;
create policy "setores legiveis"
  on public.setores for select to anon, authenticated using (true);

drop policy if exists "lotes legiveis" on public.lotes;
create policy "lotes legiveis"
  on public.lotes for select to anon, authenticated using (true);

-- Sem policy de select em pedidos, ingressos, checkins, operadores e
-- webhook_events. Dado de comprador e codigo de ingresso legiveis
-- pelo navegador seriam entrada de graca para quem abrisse o
-- DevTools -- e o PIN da portaria de brinde.

grant select on public.eventos_publicos to anon, authenticated;

-- ------------------------------------------------------------
-- Storage: bucket publico para os flyers
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('flyers', 'flyers', true)
on conflict (id) do nothing;
