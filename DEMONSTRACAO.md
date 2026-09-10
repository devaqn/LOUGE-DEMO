# Roteiro da demonstração — 5 minutos

Para mostrar pro dono da casa. A ordem importa: começa pela dor que **eles
falaram no áudio** e termina no dinheiro.

**Antes de começar:**

```bash
npm run dev
```

Deixe três abas abertas: `/` , `/admin` (senha `lounge`) e `/porta` (PIN `1234`).

### Se for mostrar a portaria no celular dele

A câmera **só abre em `https://`**. No notebook, `localhost` já conta como
seguro; no celular pela rede local (`http://192.168...`) **a câmera não liga**.

```bash
npm run dev:demo
```

```bash
npx localtunnel --port 3000
```

O `dev:demo` liga a tarja "não é o site oficial" e bloqueia buscadores — o
site usa o nome, a logo e os flyers reais da casa, e um endereço público sem
aviso é indistinguível do site verdadeiro.

**Teste o túnel antes**, não na frente dele: na primeira vez o localtunnel
pede para confirmar um aviso na tela.

O ingresso que você comprar de teste sai com o selo **🎂 ANIVERSARIANTE** se
a data de nascimento que você digitar cair na semana do evento — vale mostrar.
Se puder, abra a `/porta` no **celular** — é o que ela é de verdade.

> Se o banco de demonstração já estiver bagunçado de testes anteriores:
> **pare o servidor primeiro** (`Ctrl+C`), apague a pasta `.data` e rode
> `npm run dev` de novo. Apagar com o servidor no ar não adianta — ele mantém
> os dados em memória de propósito, para o site não cair se o disco falhar.

---

## 0 · A abertura (30 segundos)

Não comece pelo sistema. Comece assim:

> *"Vi que o aniversário da 18K de 17 de setembro foi cancelado e vocês
> remarcaram pro dia 17 de outubro. Quem já tinha comprado, vocês estão
> resolvendo um por um no WhatsApp, né? Deixa eu te mostrar uma coisa."*

Isso muda a conversa de "mais um site" para "isso resolve o que eu estou
vivendo hoje".

---

## 1 · Remarcar o evento (60 segundos) — **o gancho**

Vá em **`/admin` → Remarcar**.

1. Escolha **ANIVERSÁRIO DA 18K — 17/09**.
2. Aponte para o quadro dourado: **"261 ingressos · R$ 16.340 já pagos"**.

   > *"Esse é o tamanho do problema de vocês agora. Aqui aparece antes de
   > você clicar em qualquer coisa."*

3. Em **Transferir para**, escolha **17/10**. Clique em **TRANSFERIR TODO MUNDO**.
4. Leia a resposta em voz alta: *"261 ingressos transferidos. Os QR Codes
   continuam os mesmos."*

   > *"Ninguém precisa comprar de novo, ninguém precisa te mandar mensagem.
   > Quem já salvou o print, o print dele continua valendo."*

5. Abra `/evento/aniversario-da-18k` numa aba: a página já mostra a tarja
   **"Evento remarcado"** com a data nova, sozinha.

**Se ele perguntar de cancelamento:** mostre a outra aba, com o campo que
exige escrever `CANCELAR` por extenso. Diga que ali o sistema dispara o
estorno no Mercado Pago em massa. *Não execute* — não tem desfazer.

---

## 2 · Comprar um ingresso (60 segundos)

Abra a home. Deixe ele ver o formato: **a próxima festa é a capa**, com o
flyer dela em tamanho grande, ao lado da data e do line-up.

> Os flyers são **os de verdade**, baixados da página pública de ingressos
> deles. Ele vai reconhecer na hora — é o que faz a demo parar de parecer
> maquete.

1. Clique em **MENO K NO LOUNGE** (a capa) → escolha **CAMAROTE OPEN BAR**.
2. Aponte o **"LOTE PROMO · restam 2"** — e no FRONT, o **2º LOTE por R$ 60**.

   > *"Repara: o camarote ainda está no lote promocional e a pista já
   > passou pro segundo lote, mais caro. Isso virou sozinho quando a
   > cota do primeiro acabou."*

   > *"Esses números são reais. Ninguém precisa lembrar de trocar preço
   > às 3 da manhã."*

3. Preencha os dados. Aceite os termos. **IR PARA O PAGAMENTO**.
4. O QR aparece na tela.

   > *"Do clique até o ingresso na mão: sem atendente. Isso funcionando de
   > madrugada, no domingo, enquanto vocês dormem."*

**Deixe essa aba aberta com o QR na tela.** Você vai usar daqui a pouco.

---

## 3 · Ler na porta (90 segundos) — **o que fecha**

Abra `/porta` no celular. PIN `1234`. Escolha o evento — ele baixa a lista.

1. **Aponte a câmera para o QR que está na outra tela.**
   → 🟢 **PODE ENTRAR**, com o nome e o setor. Vibra.

2. **Leia o mesmo QR de novo.**
   → 🔴 **JÁ UTILIZADO às 23:42**

   > *"Se a pessoa mandar print pra cinco amigos, o primeiro entra e os
   > outros quatro ficam na porta. E o segurança vê a hora que o primeiro
   > entrou."*

3. **Agora o principal — ligue o modo avião no celular.**

   Leia mais ingressos. Continua funcionando.

   > *"Isso aqui é o que separa de tudo que já te ofereceram. Casa cheia, o
   > 4G cai. Se o sistema depender de internet, a fila trava na porta. Aqui
   > ele valida no próprio aparelho e sobe tudo quando o sinal voltar."*

4. Desligue o modo avião. O contador de pendentes zera sozinho.

5. Mostre a **busca por nome** — para celular sem bateria e QR riscado.

---

## 4 · O painel (45 segundos)

Volte em **`/admin`**.

- **Lotação da casa** com a barra de %  → *"quanto falta pra lotar, ao vivo"*
- **Faturamento** → *"sem contar comprovante no WhatsApp"*
- **Comissão a pagar** por promoter → *"o Júnior vendeu X, tem Y a receber.
  A conta sai sozinha."*
- **Portaria** → quem já entrou, por setor, e os **incidentes**.

---

## 5 · O número (30 segundos)

Só agora.

> *"Hoje vocês pagam **10% no Outgo** — R$ 5 em cada ingresso de R$ 50 — ou
> atendem no WhatsApp um por um pra fugir da taxa. Com isso aqui, a taxa do
> Pix é menos de 1%, e ninguém precisa atender ninguém."*

Se ele fizer as contas na hora, deixe. O número dele vai ser maior que o seu.

---

## Perguntas que ele vai fazer

**"E se alguém tirar print e mandar pros amigos?"**
> Primeira leitura vence, as outras batem no vermelho com a hora da primeira.
> Se duas portas estiverem sem internet no mesmo instante, as duas liberam —
> e o painel abre um incidente na hora que o sinal volta. É honesto: nenhum
> sistema offline resolve isso 100%, e o próximo passo é os aparelhos
> conversarem entre si pela WiFi da casa.

**"E se o celular do cliente morrer na fila?"**
> Busca por nome ou CPF na própria portaria.

**"Quem cadastra os eventos?"**
> Hoje eu cadastro. A tela de cadastro pelo painel é o próximo item — está
> escrito no FALTA.md, com estimativa.

**"E o dinheiro cai onde?"**
> Direto na conta do Mercado Pago de vocês. Eu não toco no dinheiro em
> momento nenhum.

**"Quanto tempo pra estar no ar?"**
> O sistema está pronto. Falta credencial e conteúdo real — uma semana,
> contando o tempo de vocês me passarem os acessos.

---

## O que NÃO fazer na demonstração

- **Não execute o cancelamento com estorno.** Não tem desfazer.
- **Não prometa "taxa zero".** Com Mercado Pago tem taxa (~1%). O argumento
  verdadeiro é 1% contra 10% — e ele é forte o bastante.
- **Não invente número de público.** Se ele perguntar quanto economiza,
  pergunte quantas pessoas entram por festa e faça a conta na frente dele.
- **Não deixe a `/versao-1` aparecer.** É a home antiga, guardada só para
  comparação.
- **Não abra um túnel público sem o `npm run dev:demo`.** Sem a tarja, o site
  fica indistinguível do oficial para quem chegar nele por fora.

---

## Se algo der errado no meio

| O que aconteceu | O que fazer na hora |
|---|---|
| A câmera não abre no celular | Está em `http`. Use o túnel, ou leia pela webcam do notebook em `localhost` |
| O QR demora a ler | Aumente o brilho da tela que mostra o ingresso |
| Os dados ficaram bagunçados dos testes | `Ctrl+C`, `npm run resetar`, `npm run dev` |
| Alguma tela ficou preta | Aguarde 3 segundos — a rede de segurança das animações revela sozinha |
| Deu erro no checkout | Confira se não passou de 8 compras em 10 min do mesmo IP (é o limite) |
