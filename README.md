<div align="center">

<img src="public/logo-lounge.jpeg" alt="Lounge Music PE" width="88" height="88" style="border-radius:50%" />

# Lounge Music PE · Ingressos

**Bilheteria própria com QR Code e validação de entrada que funciona sem internet.**

Sistema completo de venda de ingressos para casa de show: catálogo, pagamento
por Pix, emissão automática de QR e leitura na portaria em modo offline.

[![Next.js](https://img.shields.io/badge/Next.js-16-000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-087ea4?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Mercado Pago](https://img.shields.io/badge/Mercado_Pago-Checkout_Pro-00b1ea?style=flat-square&logo=mercadopago&logoColor=white)](https://mercadopago.com.br)
![Testes](https://img.shields.io/badge/testes-35_passando-1F8A50?style=flat-square)
![Segurança](https://img.shields.io/badge/seguran%C3%A7a-36_verifica%C3%A7%C3%B5es-1F8A50?style=flat-square)
![Licença](https://img.shields.io/badge/licen%C3%A7a-privado-6b7280?style=flat-square)

</div>

---

## Índice

| | |
|---|---|
| [O problema](#o-problema) | Por que este sistema existe |
| [Como funciona](#como-funciona) | O fluxo, ponta a ponta |
| [Decisões de arquitetura](#decisões-de-arquitetura) | Concorrência, QR offline, estados da porta |
| [A portaria](#a-portaria) | Como a entrada se organiza |
| [Remarcação](#remarcação-e-cancelamento) | Transferir ou estornar em massa |
| [Stack](#stack) | Tecnologias e por quê |
| [Estrutura](#estrutura-do-projeto) | Mapa dos diretórios |
| [Rodando](#rodando-localmente) | Subir em 2 comandos |
| [Testes](#testes) | O que está coberto |
| [Produção](#levar-para-produção) | Credenciais e publicação |
| [Notas](#notas-de-implementação) | Armadilhas que custaram investigação |

---

## Estado do projeto

| | |
|---|---|
| **Código** | Completo e testado — venda, pagamento, QR, portaria offline, painel, remarcação |
| **Rodando** | `npm run dev` funciona sem nenhuma credencial (modo simulado) |
| **Produção** | Falta **só credencial** — e dois números que a casa precisa informar |
| **Detalhes** | [`FALTA.md`](FALTA.md) · [`PRODUCAO.md`](PRODUCAO.md) · [`CONFIGURAR.md`](CONFIGURAR.md) |

---

## O problema

O Lounge Music vende ingresso por **dois caminhos que brigam entre si**:

| Caminho | Como funciona | O custo |
|---|---|---|
| **Outgo** | Plataforma de terceiro | **10% de taxa** — R$ 5 no ingresso de R$ 50, R$ 12 no de R$ 120 |
| **WhatsApp** | Pix na mão, atendente responde um por um | É o que a própria página deles no Outgo anuncia: *"COMPRA DE INGRESSO SEM TAXA ATRAVÉS DO NOSSO WHATSAPP"* |

Para fugir dos 10%, eles empurram a venda para o WhatsApp. Aí um humano
precisa atender cada pessoa, mandar o Pix, conferir o comprovante e anotar
o nome numa lista. **Quem desiste de esperar resposta é venda perdida** — e
não aparece em relatório nenhum.

E tem a dor de agora: o **ANIVERSÁRIO DA 18K de 17/09 foi cancelado e
remarcado para 17/10**. Quem já pagou está sendo transferido ou estornado
uma pessoa por vez, no WhatsApp.

---

## Como funciona

```
   INSTAGRAM (262 mil)
          │
          ▼
   ┌─────────────┐   escolhe setor,     ┌──────────────┐
   │    SITE     │──  paga no Pix,   ──▶│  QR NA TELA  │
   └─────────────┘   sem atendente      └──────┬───────┘
                                               │
                                               ▼
   ┌─────────────┐                      ┌──────────────┐
   │   PAINEL    │◀── entra ao vivo ────│  PORTA (PWA) │
   │ vendas,     │                      │  lê o QR     │
   │ remarcação  │                      │  SEM 4G      │
   └─────────────┘                      └──────────────┘
```

| | |
|---|---|
| **Venda** | Setor, lote automático, reserva de 15 min antes de cobrar |
| **Pagamento** | Mercado Pago Checkout Pro — Pix e cartão |
| **Entrega** | QR na tela na hora, mais página própria por pedido |
| **Porta** | PWA no celular do segurança, valida **offline** |
| **Painel** | Lotação, faturamento, comissão de promoter, portaria ao vivo |
| **Remarcação** | Transfere ou estorna todo mundo de uma vez, e avisa por e-mail |
| **Cadastro** | Evento com setores, lotes e flyer, no modelo da casa |
| **E-mail** | Ingresso na compra · aviso automático quando a data muda |

---

## Decisões de arquitetura

### 1. Reservar antes de cobrar

Duas pessoas clicam em comprar o último camarote no mesmo segundo. Sem trava,
as duas pagam — e uma fica sem lugar, com o dinheiro já na conta da casa e
razão de sobra para reclamar.

A solução é segurar o lugar **antes** de criar a cobrança, com a decisão
inteira dentro de uma função no Postgres, sob lock de linha:

```sql
select l.*, s.evento_id into v_lote
  from lotes l join setores s on s.id = l.setor_id
 where l.id = p_lote_id
 for update of l;                       -- serializa as tentativas

-- O teto da casa cruza setores, entao a trava do lote NAO basta:
-- dois pedidos em setores diferentes travam linhas diferentes.
perform pg_advisory_xact_lock(hashtextextended(v_lote.evento_id::text, 0));
```

Três coisas que custaram investigação:

- **Trava de linha não basta quando existe teto da casa.** Dois pedidos em
  setores diferentes travam linhas diferentes e os dois passariam pela
  checagem de lotação. O lock por evento resolve em uma linha.
- **Comprar 4 é uma reserva só.** Reservar um por um deixaria alguém levar 3
  e travar no quarto, com 3 lugares presos e uma pessoa do grupo de fora.
- **Reserva vencida volta a valer na leitura** (`expira_em > now()`) — sem
  cron para alguém esquecer de configurar.

**Boleto fica fora dos meios de pagamento.** Ele compensa em dias e
sobreviveria ao hold de 15 minutos, segurando um lugar que ninguém pagou
enquanto a festa lota.

### 2. O QR precisa valer sem internet

Dentro de uma casa lotada o 4G cai. Um sistema que só valida online trava a
porta no pior momento — 300 pessoas na fila, meia-noite.

```
LM1.<codigo>.<refEvento>.<assinatura>        45 caracteres
```

- **Código aleatório e opaco**, nunca sequencial — id em ordem deixa qualquer
  um somar 1 e adivinhar o ingresso do vizinho.
- **HMAC truncado a 16 bytes.** Sobra folga contra força bruta e mantém o QR
  na versão 3–4, que a câmera pega de primeira.
- **Sem expiração dentro do código.** A validade já é o próprio evento, e
  carimbar data quebraria exatamente o caso do 18K: remarcar de setembro
  para outubro venceria todo QR já emitido.
- **Chave derivada por evento**, nunca o segredo mestre:
  `chave = HMAC(SEGREDO, "evento:" + id)`. Validar offline obriga a chave a
  morar no celular do segurança — com a mestre lá, um aparelho perdido
  comprometeria todos os eventos futuros. Com a derivada, o estrago para na
  noite daquele evento.

O mesmo arquivo (`src/lib/qr.ts`) assina no servidor e confere no celular,
usando Web Crypto. É deliberado: se fossem dois códigos, uma divergência
sutil entre eles apareceria numa noite lotada — o pior momento possível.

### 3. O amarelo

O scanner tem três respostas, não duas:

| | |
|---|---|
| 🟢 **PODE ENTRAR** | nome, setor, e 🎂 quando é aniversariante |
| 🔴 **JÁ UTILIZADO** | com a hora e a porta da primeira leitura |
| 🟡 **CONFERIR** | assinatura boa, mas fora da lista baixada |

O amarelo é o que faz o sistema funcionar na vida real. Gente compra ingresso
dentro do Uber a caminho da festa, com o scanner já offline há uma hora.
Aceitar calado seria abrir a porta para um código forjado; recusar seria
barrar quem acabou de pagar. Então: se houver qualquer sinal, o app consulta
o servidor e resolve; sem sinal, mostra amarelo com um botão de liberar e
marca para conferência depois. **A fila não trava.**

---

## A portaria

1. Operador entra com **PIN próprio** — não a senha do painel. Quem fica na
   porta é terceirizado e passa a noite na rua com o celular na mão; se ele
   carregasse a sessão do painel, quem pegasse o aparelho veria o caixa da
   casa e poderia cancelar um evento.
2. O app **baixa a lista assinada** para o IndexedDB e mostra o horário do
   snapshot — o operador precisa ver se está velha.
3. Cada leitura nasce com um **UUID gerado no celular**. É o que torna a
   sincronização idempotente: reenviar a fila dez vezes não cria dez linhas.
4. O servidor manda a **hora dele** junto com a lista, e o app carimba as
   leituras já corrigidas. Relógio de celular anda torto, e é o horário que
   decide quem entrou primeiro quando dois aparelhos leem o mesmo print.
5. Vence a leitura de **menor horário corrigido** — uma leitura antiga que
   chega atrasada ainda assume a primeira posição. As demais viram
   `duplicado` e sobem como **incidente** no painel.
6. **Busca manual por nome ou CPF**, para celular sem bateria e QR ilegível.
   Sem isso a fila trava e o sistema vira problema.

---

## Remarcação e cancelamento

```
evento:    rascunho → publicado → finalizado
                            ↘ cancelado
                            ↘ remarcado ──→ aponta pro evento novo
```

**O código do QR não muda na transferência.** Reemitir criaria um problema
onde não havia: todo mundo que já salvou o print bateria na porta e seria
recusado, e a casa passaria a noite explicando na fila.

As duas telas — remarcar e cancelar — mostram **quantas pessoas e quanto
dinheiro** estão em jogo antes de executar, e o cancelamento exige escrever
`CANCELAR` por extenso. Nenhuma das duas tem desfazer.

Nada é apagado: o evento cancelado continua no banco com os pedidos, porque
é o que prova o que foi vendido e devolvido. `preco_pago_centavos`,
`versao_termos` e o aceite ficam carimbados no pedido e nada que aconteça
depois os reescreve.

---

## Stack

| Camada | Escolha | Por quê |
|---|---|---|
| Framework | **Next.js 16** (App Router) + React 19 | Webhook, painel e site no mesmo projeto, sem back-end separado |
| Estilo | **Tailwind v4** | Tokens em `@theme`, sem arquivo de config |
| Animação | **GSAP 3 + ScrollTrigger** | Abertura em cartaz e entradas por rolagem — **não entra na portaria** |
| Validação | **zod 4** | Toda entrada de formulário e de API |
| Pagamento | **mercadopago 3.6** | `WebhookSignatureValidator` nativo, comparação em tempo constante |
| Banco | **Supabase** (produção) · disco (desenvolvimento) | Reserva atômica em SQL e RLS fechado por padrão |
| QR | `qrcode` (gera) · `BarcodeDetector` + `@zxing/browser` (lê) | O nativo é instantâneo; o zxing só entra quando não existe |
| Offline | Service Worker + `idb` | Lista e fila sobrevivem ao Android matar a aba |
| Testes | **Vitest** | 35 testes: concorrência, forja de QR, merge de check-in |

### Identidade visual

Tirada dos flyers deles, não de um tema pronto: **vermelho é ação**
(comprar, setor escolhido), **ouro é o precioso** (wordmark, preço, camarote,
aniversariante) e **esgotado é cinza**.

A última regra parece detalhe e não é: se indisponibilidade fosse vermelha,
o "ESGOTADO" de um setor competiria com o "COMPRAR" do outro, na mesma tela,
com a mesma cor.

Verde e vermelho plenos só existem na porta, onde são a resposta inteira —
lida de longe, com a fila andando.

---

## Estrutura do projeto

```
src/
├── app/
│   ├── (site)/         home (cartaz), evento, checkout, ingresso, /p/[slug]
│   ├── admin/
│   │   ├── login/      fora da guarda, de propósito
│   │   ├── (painel)/   vendas, eventos (com cadastro), portaria, promotores, cortesias, remarcar
│   │   └── actions.ts  cada ação revalida a sessão por dentro
│   ├── porta/          ⭐ PWA do scanner
│   └── api/            checkout, webhook, porta/{login,roster,checkin,consultar}
├── components/
│   ├── evento/  ingresso/  porta/  admin/  site/
│   └── fx/             GSAP — nunca importado pela portaria
└── lib/
    ├── db/             interface + drivers local e supabase
    ├── qr.ts           ⭐ assina e confere (roda nos dois lados)
    ├── checkin.ts      ⭐ a decisão da porta, função pura
    ├── remarcacao.ts   transferir e estornar em massa, com aviso
    ├── email.ts        entrega do ingresso e aviso de remarcação
    ├── emissao.ts      conclusão da venda, idempotente
    └── auth.ts         duas sessões: painel e porta
```

---

## Rodando localmente

```bash
npm install
npm run dev
```

Sobe em `http://localhost:3000` com os **eventos reais da casa** já semeados —
MENO K, DE FRENTE COM TAY, ANIVERSÁRIO DA 18K — com preços, line-up e **os
flyers de verdade**, baixados da página pública de ingressos deles.

A regra do seed: **a data segue o que a arte anuncia**, nunca o contrário. Dois
eventos ficam sem flyer de propósito, porque não existe arte confiável para
aquelas datas — e caem no bloco de data, que é o comportamento certo para um
evento cadastrado antes da arte ficar pronta.

**Sem nenhuma credencial:** o checkout entra em modo simulado (bloqueado em
produção), aprova na hora e emite o QR de verdade. Dá para percorrer o fluxo
inteiro — comprar, receber o QR, ler na porta, remarcar o evento — antes de
existir conta em lugar nenhum.

| | |
|---|---|
| Painel | `/admin` · senha padrão: `lounge` |
| Portaria | `/porta` · PIN padrão: `1234` |
| Home antiga | `/versao-1` (guardada para comparação) |

```bash
npx tsc --noEmit     # tipos
npx vitest run       # 35 testes
npm run build        # build de produção
```

---

## Testes

```bash
npx tsc --noEmit     # tipos, modo estrito
npx vitest run       # 35 testes
npm run build        # build de produção
```

O que a suíte cobre — escolhida pelo que **dói se quebrar**, não por
cobertura de linha:

| Arquivo | Testes | O que garante |
|---|:---:|---|
| `qr.test.ts` | 9 | Forja de assinatura, chave de outro evento, payload ≤ 50 caracteres, código nunca sequencial |
| `estoque.test.ts` | 9 | Disputa pelo último lugar, compra de grupo que não cabe, reserva vencida, teto da casa cruzando setores |
| `checkin.test.ts` | 12 | Os seis estados da porta, merge idempotente, relógio torto, leitura antiga chegando atrasada |
| `remarcacao.test.ts` | 5 | Transferência em massa, setor preservado, **o mesmo QR continuar válido na data nova** |

Verificações que exigem o sistema no ar (feitas com o servidor rodando):

| | |
|---|---|
| Compra completa → 2 ingressos emitidos | 200 |
| Menor de 18 · sem aceite · CPF inválido · e-mail inválido | 403 · 400 · 400 · 400 |
| 6 pessoas disputando o último camarote | 1 × 200, 5 × 409 |
| Lote esgotado | 409 informando o preço do lote seguinte |
| Roster da portaria | 154 ingressos, **sem CPF nem e-mail** |
| QR real decodificado pelo `@zxing/browser` | `LM1.…` · 45 caracteres |
| Primeira leitura · segunda leitura | liberado · duplicado + incidente |
| Remarcação pela interface | 261 ingressos transferidos, QR preservado |
| Portaria e webhook sem credencial | 401 · painel sem sessão → 307 |

E 36 verificações de controle de acesso — cookie forjado, validade esticada,
escalada entre as duas sessões, ingresso alheio, manipulação de preço, força
bruta no PIN. Nenhuma passou. A lista completa está em
[`PRODUCAO.md`](PRODUCAO.md).

---

## Levar para produção

O código está completo; falta configuração. Três documentos cobrem o caminho:

| Documento | Para quê |
|---|---|
| [`PRODUCAO.md`](PRODUCAO.md) | **O passo a passo completo**, do zero até vendendo |
| [`CONFIGURAR.md`](CONFIGURAR.md) | Cada credencial, tela por tela, escrito para quem não programa |
| [`FALTA.md`](FALTA.md) | O que ainda não existe, com estimativa, e o risco residual assumido |

**O código está completo.** O que falta para vender de verdade é
credencial — mais a lotação real da casa e os PINs dos operadores.

Resumo do que é obrigatório:

```bash
# 1. Gere o segredo que assina sessões e códigos de ingresso
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

```
APP_SECRET=<o valor gerado acima>
ADMIN_PASSWORD=<senha do painel>
NEXT_PUBLIC_SITE_URL=https://seu-dominio.com.br
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
MP_ACCESS_TOKEN=...
MP_WEBHOOK_SECRET=...
```

> **`APP_SECRET` é bloqueante.** O app se recusa a subir em produção sem ele —
> de propósito. Com o valor de desenvolvimento, qualquer pessoa que leu o
> código forja um ingresso válido e entra de graça.

Depois, rode `supabase/schema.sql` uma vez no SQL Editor. É idempotente.

---

## Notas de implementação

Coisas que custaram investigação e é bom não redescobrir:

**`auto_return` exige URL pública HTTPS.** O Mercado Pago responde
`invalid_auto_return` com 400 quando a `back_url.success` aponta para
`localhost` ou `http` — e isso derruba o checkout **inteiro**, não só o
retorno automático. Hoje o campo só é enviado quando a URL passa na checagem.

**Idempotência com chave composta.** A trava do webhook usa
`id do pagamento + status`, não só o id. Com apenas o id, um Pix que chega
primeiro como `pending` e depois como `approved` seria descartado no segundo
evento — e a venda nunca se concluiria.

**`insert` e captura do `23505`, nunca `select` depois `insert`.** Duas
entregas simultâneas passariam pelo `select` antes de qualquer uma gravar.

**GSAP e o relógio que não anda.** Toda entrada usa `gsap.from()`: o elemento
vem visível do servidor, o GSAP esconde e traz de volta. Se o JavaScript não
carregar, nada some. Mas existe um caso pior — o GSAP carregar e o
`requestAnimationFrame` **não rodar** (aba de fundo, economia de bateria,
webview embutida). Aí o `from()` já escreveu `opacity: 0` e nunca escreve o
resto: a página fica preta, sem erro no console. Numa página que existe para
vender ingresso, isso é venda perdida em silêncio. `RedeDeSeguranca.tsx`
confere, com `setTimeout`, se o relógio do GSAP andou; se não andou, limpa
tudo e o conteúdo aparece sem animação.

**O preço vem sempre do banco.** Aceitar o valor do corpo da requisição
deixaria qualquer um comprar o camarote de R$ 120 pagando R$ 1. E o lote
enviado precisa ser o **ativo agora** — senão alguém guardaria o id do lote
promo e continuaria comprando pelo preço antigo depois que o 2º entrou.

**A mensagem de esgotado importa.** Quando o promo acaba, o próximo lote
assume com outro preço. Dizer só "esgotou" faria a pessoa desistir de um
ingresso que ainda existe; dizer só "o preço mudou" quando a casa encheu
seria mentira. Os dois casos são separados, e o erro diz o preço novo.

**`useFormStatus` precisa morar num filho do `<form>`.** No mesmo componente
do formulário ele retorna sempre `pending: false`, e o botão nunca mostra
que está enviando.

**O que emitir fica gravado no pedido, não em memória.** Uma primeira versão
guardava lote e quantidade num `Map` do processo. O webhook do Mercado Pago
pode chegar horas depois, em outra instância, com o servidor já reiniciado —
e o pedido seria pago sem nunca virar ingresso.

**`server-only` quebra o Vitest.** Ele existe para o build do Next barrar um
módulo de servidor importado por um Client Component; nos testes tudo roda em
Node e o pacote lança ao carregar. Um alias para um módulo vazio resolve.

**Cortesia ocupa lugar.** Não ocupar seria vender de novo um espaço que a
casa já deu de graça.

**Cache de módulo em dev serve dado velho.** O driver local guardava o banco
numa variável de módulo e só relia se ela estivesse vazia. Só que o Next
constrói grafos de módulo separados para Route Handler e para Page — cada um
com a sua cópia do módulo, e do cache. Resultado: `/api/checkout` gravava a
venda e a página do ingresso continuava servindo o estado do arranque. **A
pessoa pagava e via 404 no próprio ingresso.** Hoje a leitura compara o
`mtime` do arquivo e recarrega quando mudou.

**O rótulo do fornecedor pode mentir.** A página de ingressos deles lista uma
imagem como *"18K 17/09"* e a arte é do **MENO K, 12 SET** — trocaram o flyer
ao remarcar. Conferir cada arte contra a data que ela anuncia não é preciosismo:
flyer dizendo uma data e site dizendo outra é a primeira coisa que o comprador
percebe.

---

<div align="center">
<sub>Feito para o Lounge Music PE · pagamento pelo Mercado Pago · entrada por QR Code</sub>
</div>
