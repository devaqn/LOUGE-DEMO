# Do notebook até vendendo de verdade

Este arquivo separa duas coisas que costumam se misturar:

- **O que já está testado** — rodei e conferi, está verde.
- **O que só você pode testar** — precisa de celular, câmera, conta bancária
  ou domínio publicado. Nenhuma dessas eu consigo fazer daqui.

No fim tem o passo a passo, em ordem, com o tempo de cada etapa.

---

## Parte 1 — O que já está verificado

### Automatizado (roda a qualquer momento)

```bash
npx tsc --noEmit     # tipos, modo estrito .......... sem erros
npx eslint .         # lint ......................... sem erros
npx vitest run       # 35 testes .................... todos passam
npm run build        # build de produção ............ 19 rotas
```

| Suíte | Testes | O que prova |
|---|:---:|---|
| `qr.test.ts` | 9 | Assinatura não pode ser forjada · chave de um evento não vale no outro · payload ≤ 50 caracteres · código nunca sequencial |
| `estoque.test.ts` | 9 | Disputa pelo último lugar dá 1 vencedor · compra de grupo falha inteira se não cabe · reserva vencida volta sozinha · teto da casa bloqueia cruzando setores |
| `checkin.test.ts` | 12 | Os 6 estados da porta · merge idempotente · relógio torto · leitura antiga chegando atrasada assume a primeira posição |
| `remarcacao.test.ts` | 5 | Transferência em massa · setor preservado · **o mesmo QR continua válido na data nova** |

### Fluxo completo, com o servidor no ar (24 verificações)

| | |
|---|---|
| Compra de 2 ingressos → emitidos | 200 |
| Página do QR responde e desenha 2 códigos | 200 |
| Menor de 18 anos | **403** |
| Sem aceitar os termos | **400** |
| CPF inválido · e-mail inválido | **400** · **400** |
| 6 pessoas no último camarote | **1 × 200, 5 × 409** |
| Lote esgotado | 409 informando o preço do lote seguinte |
| Login da portaria com PIN certo · errado | 200 · **401** |
| Roster baixado | 154 ingressos, **sem CPF e sem e-mail** |
| **QR real decodificado pelo `@zxing/browser`** | `LM1.…` · 45 caracteres |
| Primeira leitura · segunda leitura | liberado · **duplicado + incidente** |
| Mesma fila sincronizada 3× | 1 check-in, não 3 |
| **Remarcação pela interface** | 261 ingressos movidos, QR preservado |
| Página pública do evento remarcado | mostra a tarja com a data nova |
| 6 páginas públicas + 6 do painel | 200 |

### Segurança (36 verificações, nenhuma falhou)

| Categoria | O que foi testado |
|---|---|
| **Painel** | 6 rotas sem sessão → 307 · cookie forjado com outro segredo → recusado · cookie expirado → recusado · **cookie com validade esticada → recusado** (a expiração faz parte do que é assinado) |
| **Portaria** | roster, consulta e check-in sem sessão → 401 |
| **Escalada de privilégio** | sessão da **porta não abre o painel** · sessão do **painel não vale como operador de porta** |
| **Vazamento** | roster não traz CPF, e-mail, WhatsApp nem o segredo · página do ingresso não expõe e-mail do comprador · home não expõe nada |
| **Ingresso alheio** | id inventado → 404 (o id é UUID v4, 122 bits — não se chega nele por tentativa) |
| **Recuperação** | CPF certo + e-mail errado **não devolve nada** (exige os dois) |
| **Preço** | preço enviado pelo cliente é **ignorado** — cobrou R$ 40, o preço do lote, não o R$ 0,01 que mandei |
| **Quantidade** | negativa, zero e absurda → 400 · lote inexistente → 404 |
| **Forja de ingresso** | código inexistente **não vira entrada** |
| **Força bruta** | PIN da portaria bloqueia · varredura de ingressos bloqueia |
| **Webhook** | sem assinatura → 401 · assinatura inválida → 401 |

---

## Parte 2 — O que eu NÃO consigo testar

Cinco coisas. Todas dependem de hardware, dinheiro ou domínio real.

### 1. A câmera lendo um QR na tela de outro celular

**O que já está provado:** o `@zxing/browser` decodificou um QR **de verdade**,
gerado por este servidor, rasterizado num canvas — devolveu `LM1.…` correto.
E o `BarcodeDetector` nativo é a API padrão do Chrome no Android.

**O que falta:** apontar a câmera de um celular real para a tela de outro. As
variáveis que só aparecem aí: foco automático, brilho da tela do cliente,
reflexo, distância, e a mão tremendo na fila.

**Como testar (10 minutos):**
1. Abra `/porta` no celular (ver item 2 — precisa de HTTPS).
2. Abra `/ingresso/<id>` num segundo aparelho ou no notebook.
3. Aponte. Espera-se 🟢 em menos de um segundo.
4. Aponte de novo no mesmo → 🔴 **JÁ UTILIZADO**, com a hora.
5. Repita com o **brilho da tela no mínimo** e depois com a tela suja de
   digital — é a condição real da fila.

> Se demorar a ler, aumente `width` de 220 para 260 em
> `src/app/(site)/ingresso/[id]/page.tsx`. QR maior lê mais longe.

### 2. A portaria no celular — precisa de HTTPS

**Este é o item que mais provavelmente estraga a demonstração.**

O navegador **só libera a câmera** em `https://` ou em `localhost`. Se você
abrir `http://192.168.0.10:3000/porta` no celular pela rede local, a tela do
scanner sobe mas a **câmera não abre** — e a mensagem que aparece é
"permissão negada", que parece bug do sistema.

**Três saídas, da mais rápida para a mais definitiva:**

| Saída | Como | Quando usar |
|---|---|---|
| **Túnel** | `npx localtunnel --port 3000` ou `cloudflared tunnel --url http://localhost:3000` | Demonstração hoje. Dá uma URL `https://` que funciona no celular na hora. |
| **Publicar no Netlify** | Ver etapa 4 abaixo | Demonstração marcada, com um dia de antecedência |
| **Na própria máquina** | Abrir `/porta` no navegador do notebook, em `localhost` | Se não tiver internet no local. A webcam funciona; é menos convincente que o celular, mas não trava. |

> **Teste o túnel ANTES**, não na frente do cliente. A primeira vez que o
> `localtunnel` abre, ele pede para confirmar um aviso na tela.

### 3. Pagamento de verdade

Hoje roda em **modo simulado** — sem credencial do Mercado Pago, a compra
aprova na hora e emite o QR real. É o suficiente para demonstrar o fluxo, e é
**bloqueado em produção** de propósito.

**O que falta:** rodar com credencial `TEST-` e depois com a real.

| Teste | Esperado |
|---|---|
| Cartão de teste **aprovado** | Ingresso emitido, lote decrementado |
| Cartão de teste **recusado** | Pedido vira `recusado` e **os lugares voltam na hora** |
| Cartão de teste **pendente** | Fica `pendente`, só vira ingresso quando o webhook confirmar |
| **Pix real de R$ 1** | É como a maioria vai pagar — teste com dinheiro de verdade |

> O webhook precisa de URL pública. Não dá para testar em `localhost`: o
> Mercado Pago tem que conseguir chamar o seu servidor de fora.

### 4. Comportamento offline de verdade

**O que já está provado:** o IndexedDB guarda lista e fila, a sincronização é
idempotente (testado 3 reenvios → 1 registro), e o merge resolve relógio torto.

**O que falta:** modo avião num celular real, com o service worker instalado.

**Como testar (5 minutos):**
1. Abra `/porta`, faça login, baixe a lista.
2. **Ligue o modo avião.**
3. Leia 3 ou 4 ingressos → continuam validando.
4. Feche o navegador inteiro e abra de novo → a lista e a fila continuam lá.
5. Desligue o modo avião → o contador de pendentes zera sozinho.

### 5. Volume real

Os testes de concorrência rodaram com 6 requisições simultâneas. Numa
sexta-feira quando o flyer sai no Instagram, podem ser centenas por minuto.

**O que falta:** um teste de carga contra o Supabase de produção. A trava de
estoque é um lock de linha do Postgres, que é feito exatamente para isso —
mas medir é diferente de supor.

---

## Netlify — o que eu verifiquei, e o que confunde

Rodei o build **do próprio Netlify** aqui (`netlify build`, o mesmo pipeline
da produção). Resultado: **completa com sucesso**, empacota a função de
servidor e gera os 38 MB de saída. O projeto está correto.

### Se a interface disser que não reconheceu o framework

**Ignore.** A detecção automática do Netlify é um palpite para preencher os
campos na tela; quem manda é o `netlify.toml`, que já está no repositório com
comando, diretório de publicação e o runtime do Next declarados.

Ao conectar o repositório, se os campos vierem vazios, **deixe vazios** e
publique. O `netlify.toml` sobrescreve.

### O que faz o build falhar de verdade

| Sintoma no log | Causa |
|---|---|
| `publish directory does not contain expected Next.js build output` | Faltou `.next/standalone`. É o runtime do Next que gera, injetando `NEXT_PRIVATE_STANDALONE=true`. Se o plugin não rodou, o `netlify.toml` não foi lido — confira se está na **raiz** do repositório |
| `plugin-nextjs@5 requires Next.js version >=13.5.0` | Versão do Next. Aqui é 16.3.0, passa |
| 404 em todas as rotas | O `netlify.toml` não subiu, e o Netlify publicou `.next` como pasta estática |

### ⚠️ O ponto que pega todo mundo

**Publicar no Netlify sem credencial NÃO dá um site demonstrável.**

O sistema é feito para falhar em vez de fingir. Em produção:

| Sem | O que acontece |
|---|---|
| `APP_SECRET` | Home e páginas de evento abrem normalmente. Painel, portaria e página do ingresso mostram **"Loja não configurada"**, e comprar devolve **503** com o texto dizendo o que falta |
| `MP_ACCESS_TOKEN` | Comprar devolve **503 · "O pagamento ainda não foi configurado nesta loja."** O modo simulado é **bloqueado em produção** de propósito: venda falsa num site no ar seria pior que venda nenhuma |
| Supabase | O disco do Netlify é somente-leitura. O catálogo aparece (servido da memória), mas gravar pedido recusa antes de cobrar |

Verifiquei os três casos rodando o build de produção aqui.

**Conclusão prática:**

> **Netlify não é onde você demonstra — é onde entra no ar.**
> Para mostrar a compra e o QR funcionando, use `npm run dev` no notebook, ou
> `npm run dev:demo` mais um túnel se precisar do celular. Ali o modo simulado
> está liberado e o fluxo inteiro funciona sem credencial nenhuma.

### "Site not found" é outra coisa

Se a página do Netlify disser **"Site not found · Looks like you followed a
broken link"**, isso **não é erro de build**. É o Netlify dizendo que não
existe site nenhum naquele endereço — o deploy nunca foi criado, ou o site
tem outro nome.

Confira em **app.netlify.com** qual é o subdomínio real do seu site (Netlify
gera algo como `fanciful-cupcake-a1b2.netlify.app`) e mude em
**Site configuration → Change site name** para o nome que você quer.

---

## Deixar a demonstração no ar — 25 minutos

Este é o caminho para mandar um link que a casa abre do celular dela, sem
você estar junto.

### 1 · Supabase — obrigatório, mesmo para demonstração

O disco do Netlify é somente-leitura **e** cada requisição pode cair numa
instância diferente. Um pedido gravado na memória some antes de a pessoa
abrir o ingresso. Não tem como fugir: precisa de banco.

- Criar projeto (região São Paulo) e rodar `supabase/schema.sql`
- Copiar as três chaves — [`CONFIGURAR.md`](CONFIGURAR.md), etapa 1

### 2 · Levar o catálogo para lá

O `schema.sql` cria as tabelas **vazias**. Sem este passo, o site sobe
dizendo "sem data marcada".

```bash
npm run dev
```

Abra `http://localhost:3000` uma vez (é o que semeia), pare o servidor, e:

```bash
npm run semear:supabase
```

Ele empurra o **mesmo** catálogo que você viu no notebook — não é uma
segunda semente que pode divergir.

### 3 · Variáveis no Netlify

```
APP_SECRET=<node -e "console.log(require('crypto').randomBytes(32).toString('hex'))">
ADMIN_PASSWORD=<uma senha de verdade>
NEXT_PUBLIC_SITE_URL=https://SEU-SITE.netlify.app
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
NEXT_PUBLIC_DEMO=1
```

`NEXT_PUBLIC_DEMO=1` é o que faz a demonstração funcionar publicada:

- liga a tarja **"não é o site oficial e nenhuma compra aqui é real"**
- bloqueia buscadores
- **libera o checkout simulado** — sem ele, comprar devolve 503, porque um
  site publicado sem a tarja nunca finge uma venda

### 4 · Publicar e conferir

- [ ] A home mostra os eventos com os flyers
- [ ] Comprar leva ao QR
- [ ] `/porta` pede PIN e a câmera abre (agora é https de verdade)
- [ ] `/admin` entra com a senha nova, sem o aviso amarelo

### Quando fechar contrato

Tire o `NEXT_PUBLIC_DEMO`, configure o Mercado Pago e o Resend. Aí a venda
passa a ser real e a tarja some.

---

### Ordem certa para publicar em produção

1. Conectar o repositório no Netlify (ignore a detecção)
2. **Antes do primeiro deploy**, colar as variáveis
3. Publicar
4. Conferir que o aviso amarelo de credenciais **sumiu** do `/admin`

Publicar primeiro e configurar depois funciona, mas o primeiro deploy vai
parecer quebrado — e é fácil confundir isso com erro de build.

---

## Parte 3 — O passo a passo

### Etapa 0 · Antes de falar com a casa · 30 min

- [ ] Rodar `npm run dev` e percorrer o [`DEMONSTRACAO.md`](DEMONSTRACAO.md) inteiro, sozinho
- [ ] Subir um túnel HTTPS e abrir `/porta` **no seu celular**
- [ ] Ler um QR de verdade com a câmera (item 1 e 2 acima)
- [ ] Testar o modo avião (item 4)
- [ ] Conferir que a `/versao-1` não vai aparecer sem querer

> Se algum desses falhar, você descobre agora e não na frente do dono.

### Etapa 1 · Perguntas para a casa · na reunião

Sem essas respostas o sistema não vai para produção:

| Pergunta | Onde entra |
|---|---|
| Qual a **capacidade do alvará**? | `src/lib/casa.ts` — hoje está 800, estimado por mim |
| Como divide **FRONT e CAMAROTE**? | Hoje 650 + 150, também estimado |
| Quantas pessoas entram **numa festa média**? | Define se o modelo por percentual faz sentido |
| Quem vai operar a **portaria**? Quantos celulares? | Um PIN por operador |
| Quem tem acesso ao **painel**? | Só o dono, ou o gerente também? |
| Tem **domínio**? Ou usa `algo.netlify.app`? | `NEXT_PUBLIC_SITE_URL` |
| A conta do **Mercado Pago** é da casa ou pessoal? | O dinheiro cai lá — tem que ser da casa |

### Etapa 2 · Contas · 40 min

Passo a passo com cada tela em [`CONFIGURAR.md`](CONFIGURAR.md).

- [ ] **Supabase** — criar projeto na região `South America (São Paulo)`
- [ ] Rodar `supabase/schema.sql` no SQL Editor (é idempotente)
- [ ] Copiar as três chaves
- [ ] **Mercado Pago** — criar aplicação, pegar credencial `TEST-`
- [ ] Configurar o webhook apontando para `/api/webhooks/mercadopago`
- [ ] **Resend** — chave de API e domínio verificado (para o e-mail)

### Etapa 3 · Código que falta · nenhum

Os dois itens que estavam aqui **já foram escritos**:

| O que | Situação |
|---|---|
| **E-mail de entrega + aviso de remarcação** | pronto · falta só `RESEND_API_KEY` |
| **Cadastro de evento com upload de flyer** | pronto · `/admin/eventos/novo` |

O que ainda não existe é **editar** um evento já criado — para corrigir preço
ou data de um evento no ar, é pelo banco. Não é bloqueante para a primeira
festa, mas é o próximo item.

### Etapa 4 · Publicar · 30 min

- [ ] Repositório **privado** no GitHub (o `PRECIFICACAO.md` já está no `.gitignore`)
- [ ] Netlify → importar o repositório
- [ ] Colar as variáveis de ambiente (**Import from a .env file**)
- [ ] Gerar o `APP_SECRET`:
      `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- [ ] `NEXT_PUBLIC_SITE_URL` com `https://` e **sem barra no fim**
- [ ] Publicar e conferir que o aviso amarelo de credenciais **sumiu** do painel

### Etapa 5 · Testar com dinheiro · 1 hora

- [ ] Três cartões de teste (aprovado, recusado, pendente)
- [ ] **Um Pix real de R$ 1** — e conferir se caiu na conta
- [ ] Ler o QR desse ingresso na porta, pelo celular
- [ ] Trocar para as credenciais de **produção** e repetir o Pix de R$ 1

### Etapa 6 · Antes da primeira festa · 30 min

- [ ] **Trocar os PINs** `1234` e `5678` (comando em `CONFIGURAR.md`)
- [ ] Preencher a **capacidade real** da casa
- [ ] Cadastrar o evento real com o **flyer que a casa mandar**
- [ ] Conferir que a data do sistema **bate com a data escrita na arte**
- [ ] Fazer um ensaio: comprar, ler na porta, ler de novo
- [ ] Deixar **dois celulares** carregados e com o app aberto
- [ ] Combinar o plano B: se a internet cair na casa, o app continua — mas
      alguém precisa saber disso antes, não durante

### Etapa 7 · Na primeira festa

- [ ] Baixar a lista **antes de abrir a porta**, com sinal bom
- [ ] Conferir o horário do snapshot na tela
- [ ] Ficar de olho nos **incidentes** em `/admin/portaria`
- [ ] Anotar quantos ingressos "fora da lista" apareceram — é o número que
      decide se vale implementar a sincronização entre aparelhos

---

## Riscos que ficam, e o que fazer com eles

| Risco | Chance | Se acontecer |
|---|---|---|
| **Print usado em duas portas offline ao mesmo tempo** | baixa | Os dois entram; o painel abre incidente quando o sinal volta. Ver `FALTA.md` item 6 |
| **Câmera não abre no celular** | média, se for `http` | É sempre HTTPS. Ver Parte 2, item 2 |
| **Webhook não chega** | média na estreia | O ingresso não é emitido. Reprocessar pelo painel do Mercado Pago |
| **Internet cai na casa inteira** | baixa | A porta continua. A venda online para — mas a essa hora já ninguém está comprando |
| **Capacidade errada no sistema** | alta se não perguntar | Vende mais gente do que cabe. **Pergunte o número do alvará** |

---

## Resumo em uma linha

O código está pronto e testado — **95 verificações automatizadas e manuais,
zero falhando**. Não falta código: falta **três contas, dois números que a
casa precisa informar (lotação e PINs) e um teste com dinheiro de verdade**.
