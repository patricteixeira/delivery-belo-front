import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

function totalItem(item: PedidoAdministrativo["itens"][number]) {
  const centavos = (valor: string) => Math.round(Number(valor) * 100);
  const unitario = centavos(item.preco_unitario) + item.adicionais.reduce(
    (total, adicional) => total + centavos(adicional.acrescimo_preco), 0,
  );
  return moeda.format(unitario * item.quantidade / 100);
}

export function ComandaTermica({ pedido, nomeUnidade, segundaVia = false }: {
  pedido: PedidoAdministrativo;
  nomeUnidade: string;
  segundaVia?: boolean;
}) {
  const endereco = pedido.endereco;
  return (
    <article className="comanda-termica" aria-label={`Comanda ${pedido.numero}`}>
      <header>
        <p>{nomeUnidade}</p>
        <h1>{pedido.numero}</h1>
        {(pedido.revisao_comanda ?? 1) > 1 ? <p><strong>ATUALIZAÇÃO DO PEDIDO · REVISÃO {pedido.revisao_comanda}</strong></p> : null}
        {pedido.estado === "cancelado" && !segundaVia ? <p><strong>CANCELADO · NÃO PREPARAR</strong></p> : null}
        {segundaVia ? <>
          <p><strong>SEGUNDA VIA · HISTÓRICO</strong></p>
          <p>Estado: {({ criado: "Criado", confirmado: "Confirmado", em_preparo: "Em preparo", pronto: "Pronto", saiu_para_entrega: "Saiu para entrega", concluido: "Concluído", cancelado: "Cancelado" })[pedido.estado]}</p>
          <p><strong>NÃO INICIAR PREPARO</strong></p>
        </> : null}
        <p>{pedido.tipo_entrega === "entrega" ? "ENTREGA" : "RETIRADA"}</p>
        <p>Pedido em {dataHora.format(new Date(pedido.criado_em))}</p>
        <p>Horário de Brasília</p>
      </header>
      <section>
        <h2>Cliente</h2>
        <p>{pedido.cliente.nome}</p>
        <p>{pedido.cliente.telefone}</p>
        {pedido.tipo_entrega === "retirada" ? <p>Retirada na unidade</p> : (
          <address>
            <p>{[endereco?.logradouro, endereco?.numero].filter(Boolean).join(", ")}</p>
            {endereco?.complemento ? <p>{endereco.complemento}</p> : null}
            <p>{[endereco?.bairro, endereco?.cidade].filter(Boolean).join(" — ")}</p>
            {endereco?.cep ? <p>CEP {endereco.cep}</p> : null}
          </address>
        )}
      </section>
      <section>
        <h2>Itens</h2>
        {pedido.estado !== "cancelado" || segundaVia ? pedido.itens.filter(item => item.ajuste?.tipo !== "devolucao").map((item) => (
          <div className="item-comanda" key={item.id}>
            <h3><span className="valor-item-comanda">{totalItem(item)}</span>{" "}{item.quantidade} × {item.nome}</h3>
            {item.ajuste?.tipo === "troca" ? <p><strong>SUBSTITUI {item.ajuste.nome_original}</strong> · {item.ajuste.motivo}</p> : null}
            <p>{moeda.format(Number(item.preco_unitario))} por unidade</p>
            {item.adicionais.length ? <ul>
              {item.adicionais.map((adicional) => (
                <li key={adicional.id}>{adicional.nome} (+ {moeda.format(Number(adicional.acrescimo_preco))} por unidade)</li>
              ))}
            </ul> : null}
            {item.observacao ? <p className="observacao-comanda"><strong>Observação: </strong>{item.observacao}</p> : null}
          </div>
        )) : null}
        {pedido.itens.filter(item => item.ajuste?.tipo === "devolucao").map(item => <p className="observacao-comanda" key={item.id}><strong>NÃO PREPARAR: {item.quantidade} × {item.nome}</strong> · Devolução Pix solicitada.</p>)}
      </section>
      {pedido.observacoes ? <section>
        <h2>Observações do pedido</h2>
        <p className="observacao-comanda">{pedido.observacoes}</p>
      </section> : null}
      <dl>
        <div><dt>Subtotal</dt><dd>{moeda.format(Number(pedido.valores.subtotal))}</dd></div>
        <div><dt>Desconto</dt><dd>{moeda.format(Number(pedido.valores.desconto))}</dd></div>
        <div><dt>Entrega</dt><dd>{moeda.format(Number(pedido.valores.taxa_entrega))}</dd></div>
        <div className="total-comanda"><dt>Total</dt><dd>{moeda.format(Number(pedido.valores.total))}</dd></div>
      </dl>
      <footer>Documento não fiscal</footer>
    </article>
  );
}
