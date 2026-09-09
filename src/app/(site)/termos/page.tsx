import { CASA } from "@/lib/casa";
import { VERSAO_TERMOS } from "@/lib/types";

export const metadata = {
  title: "Termos de compra",
  description: "Regras de compra, entrada e reembolso do Lounge Music PE.",
};

export default function Termos() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <h1 className="display text-3xl text-noite-50">Termos de compra</h1>
      <p className="mt-2 text-xs text-noite-500">
        Versão {VERSAO_TERMOS} · a versão aceita fica registrada em cada pedido
      </p>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-noite-300">
        <Secao titulo="1. Idade mínima">
          A entrada é <strong>proibida para menores de {CASA.idadeMinima} anos</strong>,
          sem exceção. É obrigatório apresentar documento oficial com foto na
          portaria. Ingresso comprado por menor de idade não dá direito a entrada
          nem a reembolso.
        </Secao>

        <Secao titulo="2. O ingresso é de uso único">
          Cada QR Code permite <strong>uma única entrada</strong>. Ao ser lido na
          portaria, ele é marcado como utilizado na hora.
          <br />
          <br />
          Se você enviar uma foto do seu ingresso para outra pessoa, quem chegar
          primeiro entra e <strong>quem chegar depois fica de fora</strong> — não
          há reembolso nesse caso, para nenhum dos dois.
        </Secao>

        <Secao titulo="3. Conferência na portaria">
          A casa pode conferir se o nome do ingresso confere com o documento
          apresentado, principalmente nos setores de camarote. Divergência
          impede a entrada.
        </Secao>

        <Secao titulo="4. Preço e lotes">
          O preço mostrado no momento da compra é o preço cobrado. Os lotes viram
          por data ou por esgotamento da cota, e o lote seguinte tem preço
          diferente — comprar antes é mais barato, e o valor de um lote já
          encerrado não é aplicado depois.
        </Secao>

        <Secao titulo="5. Cancelamento do evento">
          Se a casa cancelar o evento, o valor pago é{" "}
          <strong>devolvido integralmente</strong> pelo mesmo meio de pagamento
          usado na compra. O prazo depende da operadora: Pix costuma voltar em
          poucos dias úteis; cartão pode levar até duas faturas.
        </Secao>

        <Secao titulo="6. Mudança de data">
          Se o evento for <strong>remarcado</strong> em vez de cancelado, seu
          ingresso continua valendo automaticamente na nova data, com{" "}
          <strong>o mesmo QR Code</strong> — você não precisa fazer nada. Se não
          puder ir na data nova, peça o reembolso pelo WhatsApp da casa em até 7
          dias a partir do aviso.
        </Secao>

        <Secao titulo="7. Desistência">
          Compras feitas com mais de 7 dias de antecedência podem ser canceladas
          pelo comprador em até 7 dias após a compra, conforme o Código de Defesa
          do Consumidor, desde que o evento ainda não tenha acontecido.
        </Secao>

        <Secao titulo="8. Aniversariantes">
          As condições especiais para aniversariantes valem para quem faz
          aniversário na semana do evento, mediante apresentação de documento na
          portaria. As regras de cada evento são divulgadas pela casa.
        </Secao>

        <Secao titulo="9. Dúvidas">
          Fale com a casa pelo WhatsApp <strong>{CASA.telefoneVisivel}</strong> ou
          pelo Instagram <strong>@{CASA.instagram}</strong>.
          <br />
          {CASA.nome} — {CASA.endereco}, {CASA.cidade}.
        </Secao>
      </div>
    </div>
  );
}

function Secao({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="display mb-2 text-lg text-noite-100">{titulo}</h2>
      <p>{children}</p>
    </section>
  );
}
