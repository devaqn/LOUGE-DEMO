# Como ligar o sistema para vender de verdade

Passo a passo, tela por tela. Não precisa saber programar para seguir.

**Tempo estimado: 30 minutos.** Faça de uma vez só — parar no meio e voltar
depois costuma dar mais trabalho que fazer inteiro.

---

## Antes de começar: onde as chaves vão

> ### As chaves NÃO vão dentro do código.
>
> Elas são coladas num painel do site onde o projeto está hospedado. Quem
> pega o código não pega as chaves — e é isso que impede alguém de emitir
> ingresso de graça ou entrar no painel da casa.

Abra um bloco de notas e deixe assim. Você vai preenchendo conforme avança:

```
APP_SECRET=
ADMIN_PASSWORD=
NEXT_PUBLIC_SITE_URL=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

MP_ACCESS_TOKEN=
MP_WEBHOOK_SECRET=

RESEND_API_KEY=
```

### Comece pelas duas que você mesmo cria

**`APP_SECRET`** — cole isto no terminal e copie o resultado:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> Essa chave assina o cookie do painel, a sessão da portaria e o código de
> cada ingresso. **Sem ela, o sistema se recusa a subir em produção** — de
> propósito. Com a chave de desenvolvimento, qualquer pessoa que leu o
> código consegue gerar um QR válido e entrar de graça na festa.

**`ADMIN_PASSWORD`** — a senha do painel. Escolha uma de verdade; a padrão
é `lounge` e está escrita neste arquivo.

---

## Etapa 1 — Supabase (o banco de dados)

### 1.1 Criar o projeto

1. Entre em **supabase.com** → **Start your project** → entre com o GitHub.
2. **New project**.
3. Nome: `lounge-ingressos`.
4. **Database Password**: gere uma e guarde (você não vai usar agora, mas
   perder dá trabalho).
5. **Region**: `South America (São Paulo)` — é o mais perto, e a diferença
   aparece na hora que 300 pessoas abrem o site junto.
6. **Create new project** e espere uns 2 minutos.

### 1.2 Criar as tabelas

1. No menu da esquerda, **SQL Editor** → **New query**.
2. Abra o arquivo `supabase/schema.sql` deste projeto, copie **tudo**.
3. Cole na caixa e clique em **Run**.
4. Deve aparecer *Success. No rows returned*.

> Esse arquivo pode ser rodado de novo depois, sem perder dado. Se um dia
> sair uma atualização do sistema, é só rodar outra vez.

### 1.3 Conferir

Menu **Table Editor**. Devem existir: `eventos`, `setores`, `lotes`,
`reservas`, `pedidos`, `ingressos`, `checkins`, `promotores`, `operadores`
e `webhook_events`.

### 1.4 Copiar as três chaves

Menu **Project Settings** (engrenagem) → **API**.

| Na tela | Vai no bloco de notas |
|---|---|
| **Project URL** | `NEXT_PUBLIC_SUPABASE_URL` |
| **anon public** | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| **service_role** (clique em *Reveal*) | `SUPABASE_SERVICE_ROLE_KEY` |

> A **service_role** ignora todas as regras de segurança do banco. Ela só
> pode existir no servidor. Nunca mande por WhatsApp, nunca cole em
> mensagem, nunca coloque em arquivo que vá pro GitHub.

---

## Etapa 2 — Mercado Pago (o pagamento)

### 2.1 Credenciais de TESTE primeiro

1. Entre em **mercadopago.com.br/developers** com a conta **da casa**.
2. → **Suas integrações** → **Criar aplicação**.
3. Nome: `Lounge Ingressos`. Produto: **Pagamentos online**. Modelo:
   **CheckoutPro**.
4. Dentro da aplicação → **Credenciais de teste**.
5. Copie o **Access Token** (começa com `TEST-`) para `MP_ACCESS_TOKEN`.

> Comece pelo teste. Com a credencial de produção, cada tentativa cobra de
> verdade — e estornar cartão leva dias.

### 2.2 Configurar o webhook

Ainda dentro da aplicação → **Webhooks** → **Configurar notificações**.

1. **URL de produção:**
   `https://SEUDOMINIO.com.br/api/webhooks/mercadopago`
2. Em **Eventos**, marque só **Pagamentos**.
3. Salvar.
4. O Mercado Pago mostra uma **Chave secreta**. Copie para `MP_WEBHOOK_SECRET`.

> Essa chave é o que prova que a notificação veio mesmo do Mercado Pago.
> **Sem ela, qualquer pessoa mandaria um "pagamento aprovado" falso para o
> seu site e receberia um ingresso válido, sem pagar nada.** O sistema
> recusa toda notificação sem assinatura — então se ela faltar, nenhuma
> venda se conclui.

### 2.3 Depois de testar, trocar para produção

Quando os testes passarem: volte em **Credenciais de produção**, copie o
Access Token (começa com `APP_USR-`) e **troque no painel do Netlify**. A
chave do webhook de produção é outra — copie a nova também.

---

## Etapa 3 — Resend (o e-mail do ingresso)

> Esta etapa é opcional para começar: o ingresso já aparece na tela e pode
> ser recuperado em `/meus-ingressos`. Mas o e-mail é o que evita mensagem
> no WhatsApp — que é o problema que o sistema veio resolver.

1. **resend.com** → criar conta.
2. **API Keys** → **Create API Key** → permissão *Sending access*.
3. Copie para `RESEND_API_KEY`.
4. Em **Domains**, adicione o domínio da casa e siga as instruções de DNS.

> Sem domínio verificado, o e-mail sai de um endereço genérico e cai em spam
> com facilidade. Vale fazer.

---

## Etapa 4 — Colar tudo no Netlify

1. Suba o projeto no GitHub (repositório **privado**).
2. **netlify.com** → **Add new site** → **Import an existing project** →
   escolha o repositório.
3. O `netlify.toml` já está no projeto: não mexa em comando de build.
4. Antes de publicar: **Site configuration** → **Environment variables** →
   **Add a variable** → **Import from a .env file**.
5. Cole o bloco de notas inteiro. Confira que não sobrou nenhum campo vazio.
6. Preencha `NEXT_PUBLIC_SITE_URL` com o endereço final do site, com
   `https://` e **sem barra no fim**.

> `NEXT_PUBLIC_SITE_URL` errado quebra o checkout **inteiro**: o Mercado Pago
> recusa a compra quando a URL de retorno não é um `https` público. Não é só
> o link do e-mail que sai errado — a venda não acontece.

### Publicar de novo

Toda vez que mudar uma variável, o site precisa ser publicado de novo:
**Deploys** → **Trigger deploy** → **Deploy site**.

---

## Etapa 5 — Conferir se está tudo de pé

| Onde | O que tem que acontecer |
|---|---|
| `/` | Os eventos aparecem |
| `/admin` | Pede senha, e a nova funciona |
| `/admin` | **Não** aparece o aviso amarelo de credenciais de desenvolvimento |
| `/porta` | Pede PIN |
| Comprar um ingresso de teste | Vai para o Mercado Pago de verdade |
| Pagar com cartão de teste aprovado | O QR aparece sozinho |
| Ler o QR na `/porta` | 🟢 verde |
| Ler o mesmo QR de novo | 🔴 já utilizado |

### Trocar os PINs da portaria

Os PINs `1234` e `5678` são de demonstração. No Supabase, **Table Editor** →
`operadores`. Para gerar o novo:

```bash
node -e "console.log(require('crypto').createHash('sha256').update('pin:9427').digest('hex'))"
```

Troque `9427` pelo PIN desejado e cole o resultado na coluna `pin_hash`.

### Preencher a capacidade da casa

**Table Editor** → `eventos` → coluna `capacidade_casa`. Coloque o número do
alvará. É ele que impede vender mais gente do que cabe dentro.

---

## E o tal do `.env.local`?

É só para rodar no seu computador. Copie `.env.example` para `.env.local` e
preencha. Esse arquivo **nunca** vai para o GitHub — o `.gitignore` já
bloqueia.

Para testar na sua máquina sem credencial nenhuma, não precisa de nada
disso: o sistema entra em modo simulado sozinho.

---

## Se der errado

| O que você vê | Causa provável |
|---|---|
| "O pagamento ainda não foi configurado nesta loja" | `MP_ACCESS_TOKEN` faltando em produção |
| Compra vai pro Mercado Pago mas o ingresso nunca chega | Webhook não configurado, ou `MP_WEBHOOK_SECRET` errado |
| Erro na hora de finalizar a compra | `NEXT_PUBLIC_SITE_URL` com `http`, com barra no fim, ou apontando pro lugar errado |
| "Este servidor tem disco somente-leitura" | Faltam as variáveis do Supabase |
| Painel avisa que está com credenciais de desenvolvimento | `APP_SECRET` ou `ADMIN_PASSWORD` não foram definidos |
| A portaria não abre a câmera | Só funciona em `https` (ou `localhost`). Em `http` o navegador bloqueia. |
| 404 em todas as páginas | O `netlify.toml` não subiu junto |

---

## Segurança — o que nunca fazer

- **Nunca** mande a `SUPABASE_SERVICE_ROLE_KEY` ou o `MP_ACCESS_TOKEN` por
  WhatsApp, e-mail ou mensagem. Se mandou, gere outra hoje.
- **Nunca** coloque chave dentro do código. Só no painel do Netlify.
- **Nunca** use o PIN `1234` numa festa de verdade.
- Se um celular da portaria for perdido, **troque o PIN daquele operador** no
  Supabase. A chave que fica no aparelho vale só para aquele evento — mas o
  PIN dá acesso à lista de todos.
- Se `APP_SECRET` vazar, gere outro. Os ingressos já emitidos param de
  validar, então faça isso entre eventos, nunca durante.
