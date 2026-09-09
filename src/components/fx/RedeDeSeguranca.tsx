"use client";

import { useEffect } from "react";
import { gsap } from "./gsap";

/* ============================================================
   A rede de seguranca das animacoes.

   Toda entrada deste site usa `gsap.from()`: o elemento vem
   visivel do servidor, o GSAP o esconde e o traz de volta. Isso e
   bom -- se o JavaScript nao carregar, nada some.

   Mas existe um caso pior que JavaScript nao carregar: o GSAP
   carregar, ESCONDER, e nao trazer de volta. Acontece quando o
   `requestAnimationFrame` e congelado -- aba de fundo, modo de
   economia de bateria, webview embutida, aba que nunca pintou --
   ou quando o ScrollTrigger nao consegue recalcular posicoes. Aí o
   `from()` ja escreveu `opacity: 0` e nunca escreve o resto: a
   pagina fica preta, sem um erro sequer no console.

   Numa pagina que existe para vender ingresso, isso e venda
   perdida em silencio: a pessoa veio do Instagram, viu preto, e
   fechou.

   A regra aqui NAO e "o relogio do GSAP andou?" -- essa pergunta
   deixava passar o caso em que ele anda um pouco, a abertura
   completa, e as entradas por rolagem ficam paradas. A regra e
   direta: PASSADO O PRAZO, NADA QUE ESTEJA NA TELA PODE ESTAR
   INVISIVEL. O que ainda esta abaixo da dobra segue escondido, que
   e o comportamento desejado.

   `setTimeout` continua disparando exatamente nas situacoes em que
   o rAF nao dispara, e e isso que torna a checagem possivel.
============================================================ */

/** Duas passadas: a primeira pega o carregamento, a segunda pega o
 *  caso de a rede ter voltado e um segundo lote de animacoes ter
 *  ficado pelo caminho. */
const PRAZOS_MS = [3000, 7000];

function revelarOQueEstaNaTela() {
  const escondidos = document.querySelectorAll<HTMLElement>(
    "[style*='opacity: 0']",
  );

  for (const el of escondidos) {
    const caixa = el.getBoundingClientRect();

    // So continua escondido o que AINDA NAO CHEGOU na tela -- esse e
    // um reveal por rolagem que vai acontecer.
    //
    // O que ja passou por cima (`bottom < 0`) perdeu a vez: se ainda
    // esta invisivel, a entrada dele falhou e nao vai mais rodar. Foi
    // exatamente o caso que escapou da primeira versao desta rede.
    const aindaNaoChegou = caixa.top > window.innerHeight;
    if (aindaNaoChegou) continue;

    // O brilho decorativo nao volta: ele so faz sentido em
    // movimento, e parado no meio do caminho fica estranho.
    if (el.hasAttribute("data-brilho")) continue;

    gsap.killTweensOf(el);
    gsap.set(el, { clearProps: "all" });
  }
}

export function RedeDeSeguranca() {
  useEffect(() => {
    const temporizadores = PRAZOS_MS.map((prazo) =>
      setTimeout(revelarOQueEstaNaTela, prazo),
    );

    // Rolar e o momento em que uma entrada travada fica visivel para
    // o usuario. Conferir aqui tambem cobre a pagina que so falha
    // depois da primeira dobra.
    let agendado = 0;
    const aoRolar = () => {
      clearTimeout(agendado);
      agendado = window.setTimeout(revelarOQueEstaNaTela, 900);
    };
    window.addEventListener("scroll", aoRolar, { passive: true });

    return () => {
      temporizadores.forEach(clearTimeout);
      clearTimeout(agendado);
      window.removeEventListener("scroll", aoRolar);
    };
  }, []);

  return null;
}
