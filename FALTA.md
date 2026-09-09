# O que falta para esse projeto ir para produção de verdade

Este arquivo é a lista honesta. O código está completo e testado; o que
falta é **credencial, conteúdo real e uma decisão comercial**.

Lendo de cima para baixo, dá para ir de "roda no notebook" até "vendendo
para 262 mil seguidores" sem descobrir surpresa no meio.

---

## Resumo em uma tabela

| Área | Situação |
|---|:---:|
| Venda: home, evento, setores, lotes automáticos | **pronto** |
| Reserva de 15 min antes de cobrar, com trava de concorrência | **pronto** |
| Teto da casa somando todos os setores | **pronto** |
| Checkout com CPF, 18+, aceite de termos e aniversariante | **pronto** |
| Mercado Pago Checkout Pro + webhook com assinatura validada | **pronto** |
| Emissão do ingresso e página do QR Code | **pronto** |
| PWA da portaria: PIN, câmera, validação offline, fila, sync | **pronto** |
| Busca manual por nome/CPF na porta | **pronto** |
| Painel: vendas, lotação, portaria ao vivo, incidentes | **pronto** |
| Promotor com link e comissão | **pronto** |
| Cortesia e aniversariante | **pronto** |
| Remarcação e cancelamento em massa | **pronto** |
| Driver Supabase + `schema.sql` | **pronto** |
| 35 testes automatizados verdes | **pronto** |
| **Credenciais (Supabase, Mercado Pago, e-mail, segredos)** | **pendente** |
| **E-mail de entrega do ingresso** | **pendente** |
| **Capacidade real da casa** | **pendente** |
| Flyers reais dos eventos | **na demo, sim** · trocar por upload da casa |
| **Cadastro de evento pelo painel** | **pendente** |
| **PINs reais dos operadores da portaria** | **pendente** |
| **Teste com os cartões de teste do Mercado Pago** | **pendente** |

---

## 1. Credenciais — sem isso não vende

O passo a passo com cada tela e cada botão está em
**[CONFIGURAR.md](CONFIGURAR.md)**. Aqui fica só o que é obrigatório e por quê.

| Variável | Onde consegue | Se faltar |
|---|---|---|
| `APP_SECRET` | você gera | **O app se recusa a subir em produção.** É ele que assina o cookie do painel, a sessão da portaria e — por derivação — o código de cada ingresso. Com o valor de desenvolvimento, qualquer pessoa que leu o código forja um ingresso válido e entra de graça. |
| `ADMIN_PASSWORD` | você escolhe | A senha do painel fica sendo `lounge`. |
| `NEXT_PUBLIC_SITE_URL` | domínio publicado | O Mercado Pago recusa o checkout inteiro se a URL de retorno não for `https` público, e os links do e-mail saem como `localhost`. |
| `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` | Supabase | Em hospedagem serverless o disco é somente-leitura: sem Supabase o site aparece, mas **o checkout recusa antes de cobrar** com mensagem clara. |
| `MP_ACCESS_TOKEN` | Mercado Pago | Sem ele o checkout entra em modo simulado — que é **bloqueado em produção**, então a venda para. |
| `MP_WEBHOOK_SECRET` | Mercado Pago | O webhook devolve 401 em tudo. Sem ele, qualquer pessoa mandaria um "pagamento aprovado" falso e receberia um ingresso válido. |
| `RESEND_API_KEY` | Resend | O ingresso não chega por e-mail (ver item 2). |

Gere o segredo assim:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Rode `supabase/schema.sql` uma vez** no SQL Editor do Supabase. É
> idempotente — pode rodar de novo depois de uma atualização sem perder dado.

---

## 2. E-mail de entrega — o único pedaço de código que falta

Hoje o ingresso é entregue pela **página** (`/ingresso/[id]`), que funciona e é
o que a pessoa usa na porta. O que não existe ainda é o **e-mail automático**
com esse link.

Por que importa: quem fecha a aba depois de pagar fica sem o link. A tela
manda guardar, e existe a busca por CPF + e-mail em `/meus-ingressos`, mas
e-mail é o que evita a mensagem no WhatsApp — que é justamente o problema
que o sistema veio resolver.

**O que fazer:** criar `src/lib/email.ts` com Resend e chamar em
`concluirVenda()` (`src/lib/emissao.ts`), dentro de um `try/catch` que
**nunca derruba a venda** — falha de e-mail não pode desfazer um pagamento
aprovado.

Estimativa: 2 a 3 horas.

---

## 3. Números e dados que só a casa tem

### Capacidade real
`src/lib/casa.ts` está com **800** — é estimativa minha, não veio deles.
Esse número é o teto que impede vender mais gente do que cabe dentro.
Chutado para mais, o sistema deixa vender demais; para menos, trava venda boa.

**Pergunte o número do alvará** e ajuste `CASA.capacidade` e o
`capacidadeCasa` de cada evento.

### Divisão dos setores
Está FRONT 650 + CAMAROTE 150. Precisa bater com a realidade da casa.

### PINs da portaria
`src/lib/db/seed.ts` traz `1234` e `5678` para demonstração. **Trocar antes
da primeira festa** — PIN de quatro dígitos com 10.000 combinações só é
seguro porque o limite por origem corta em 6 tentativas a cada 10 minutos,
mas `1234` está em qualquer lista.

### Flyers
As artes em `public/flyers/` foram **baixadas da página pública de ingressos
da própria casa** para a demonstração. Antes de ir ao ar, elas devem vir da
casa e entrar pelo painel (item 4) — inclusive porque as atuais trazem a
marca do Outgo no rodapé.

**Cuidado que vale para sempre:** a data do evento no sistema tem que bater
com a data escrita na arte. Isso já quase deu errado aqui: a página do Outgo
lista uma imagem como *"18K 17/09"*, mas a arte é do **MENO K, 12 SET** — a
casa trocou o flyer quando remarcou. Flyer dizendo uma data e site dizendo
outra é a primeira coisa que o comprador percebe.

Dois eventos do seed estão **sem arte de propósito** (o 18K de 17/09 e o
DO ARROCHA AO BREGA), porque não existe flyer confiável para aquelas datas.
Eles caem no bloco de data — que é o comportamento certo para um evento
cadastrado antes da arte ficar pronta.

---

## 4. Cadastro de evento pelo painel

Hoje os eventos vêm semeados. Criar e editar evento pelo `/admin/eventos`
ainda não está implementado — a tela lista e mostra números, mas não cria.

Enquanto isso não existe, evento novo entra editando `src/lib/db/seed.ts`
(desenvolvimento) ou por SQL no Supabase (produção).

**O que falta:** formulário de evento com setores, lotes e upload de flyer,
chamando `db.eventos.criar()`, que já está pronto e funciona nos dois drivers.

Estimativa: 6 a 8 horas.

---

## 5. Testar o pagamento de verdade

Com credenciais `TEST-` do Mercado Pago e a URL já publicada (o webhook
precisa chegar de fora), rodar os três cartões de teste:

| Cartão | Esperado |
|---|---|
| Aprovado | Ingresso emitido, QR na tela, lote decrementado |
| Recusado | Pedido vira `recusado` e **os lugares voltam na hora** |
| Pendente | Pedido fica `pendente`, e só vira ingresso quando o webhook confirmar |

Testar também o **Pix real** com valor baixo: é como a maioria vai pagar.

---

## 6. O risco que fica — e que eu não escondo

**Print compartilhado com dois aparelhos offline ao mesmo tempo.**

O ingresso é de uso único e a primeira leitura vence. Mas se duas portas
estiverem **sem internet no mesmo instante** e a mesma foto for lida nas
duas, as duas liberam — porque nenhuma das duas sabe da outra.

O que o sistema faz hoje:

- sobe a fila no primeiro sinal que aparecer, o que encurta muito a janela;
- na sincronização, mantém a leitura mais antiga e **abre um incidente** no
  painel (`/admin/portaria`) mostrando o código e as portas envolvidas;
- mostra nome e setor na tela verde, para conferência por amostragem;
- marca o camarote como "conferir documento" — é onde a fraude compensa.

O que fecharia o furo de vez, em ordem de custo-benefício:

1. **Sincronizar os aparelhos entre si pela WiFi da casa** quando a internet
   cair, com um celular fazendo de coordenador. Resolve quase tudo, sem
   atrito na porta. É o próximo passo natural.
2. **QR rotativo** (código novo a cada 30 s). Fecha 100%, mas exige internet
   no celular **do cliente** na porta — justamente onde o sinal cai. Trocaria
   um problema raro por um problema constante.
3. Conferência de documento obrigatória em todos os setores. Zero custo de
   código, mas atrasa a fila.

**Recomendação:** ir para produção como está e implementar o item 1 depois da
primeira festa, com dados reais de quantos incidentes aconteceram de verdade.

---

## 7. Antes de publicar — checklist

- [ ] `APP_SECRET` e `ADMIN_PASSWORD` definidos no Netlify
- [ ] `NEXT_PUBLIC_SITE_URL` apontando para o domínio real
- [ ] `supabase/schema.sql` rodado uma vez
- [ ] Webhook do Mercado Pago apontando para `/api/webhooks/mercadopago`
- [ ] PINs da portaria trocados
- [ ] Capacidade real da casa preenchida
- [ ] Testado com cartão de teste **e** com um Pix real de valor baixo
- [ ] Testado o scanner **em modo avião**, num celular Android de verdade
- [ ] Página `/versao-1` removida (é a home antiga, guardada para comparação)

> **Enquanto for demonstração:** o projeto usa os dados reais da casa no seed.
> Se publicar em URL pública antes de fechar contrato, ponha uma tarja
> "demonstração — não é o site oficial" na home. O `robots.txt` já bloqueia
> painel, portaria, ingresso e checkout, mas não impede alguém de achar o link.

---

## O que já foi verificado com dados

Rodado de verdade, com o driver local e o checkout simulado:

| Teste | Resultado |
|---|---|
| Compra completa → QR emitido | 200 · 2 ingressos |
| Menor de 18 anos | **403** |
| Checkout sem aceitar os termos | **400** |
| CPF inválido (`111.111.111-11`) | **400** |
| 6 pessoas disputando o último camarote | **1 × 200, 5 × 409** |
| Lote promo esgotado | 409 com o preço do lote seguinte |
| Compra de 4 onde cabem 3 | **falha inteira**, e os 3 seguem à venda |
| Casa com teto de 12, setores somando 20 | bloqueia aos 12 |
| Reserva vencida | volta a valer sozinha, sem cron |
| Primeira leitura do QR na porta | 🟢 liberado |
| Segunda leitura do mesmo QR | 🔴 duplicado + **incidente no painel** |
| Mesma fila sincronizada 3 vezes | 1 check-in, não 3 |
| Leitura antiga chegando depois | assume a primeira posição |
| QR assinado com a chave de outro evento | recusado |
| QR com um caractere trocado | recusado |
| Remarcar o 18K de 17/09 para 17/10 | **261 ingressos movidos**, camarote continua camarote |
| QR salvo antes da remarcação | **continua válido** na data nova |
| Painel sem sessão | **307** → login |
| Rotas da portaria sem sessão | **401** |
| Webhook sem assinatura | **401** |
| Payload do QR | **45 caracteres** (lê de primeira na fila) |
| `npx tsc --noEmit` · `npx vitest run` | verdes · **35 testes** |
