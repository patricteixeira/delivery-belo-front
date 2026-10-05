import type {
  ComparativoFinanceiro,
  GrupoFinanceiro,
  RelatorioFinanceiro,
  ResumoFinanceiro,
} from "@/dominios/financeiro/api-financeiro";

import estilos from "./painel-financeiro.module.css";

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
// Conversão apenas para apresentação; totais e arredondamento vêm do backend.
function formatarMoeda(valor: string) {
  return moeda.format(Number(valor));
}
function formatarData(data: string) {
  return data.split("-").reverse().join("/");
}

export function ResumoDoFinanceiro({ resumo }: { resumo: ResumoFinanceiro }) {
  return (
    <section aria-label="Resumo financeiro" className={estilos.resumo}>
      <dl className={estilos.indicadores}>
        <div className={estilos.faturamento}>
          <dt>Faturamento confirmado</dt>
          <dd>{formatarMoeda(resumo.faturamento_confirmado)}</dd>
        </div>
        <div>
          <dt>Pedidos válidos</dt>
          <dd>{resumo.pedidos_validos}</dd>
        </div>
        <div>
          <dt>Ticket médio</dt>
          <dd>{formatarMoeda(resumo.ticket_medio)}</dd>
        </div>
        <div>
          <dt>Estornos destas vendas</dt>
          <dd>
            {formatarMoeda(resumo.valor_estornado)}
            <span className={estilos.contagemEstornos}>
              {resumo.pedidos_estornados} pedido(s) estornado(s)
            </span>
          </dd>
        </div>
      </dl>
      <dl
        className={estilos.composicao}
        aria-label="Composição do faturamento confirmado"
      >
        <div>
          <dt>Itens</dt>
          <dd>{formatarMoeda(resumo.subtotal_itens)}</dd>
        </div>
        <div>
          <dt>Descontos (−)</dt>
          <dd>{formatarMoeda(resumo.descontos)}</dd>
        </div>
        <div>
          <dt>Entrega (+)</dt>
          <dd>{formatarMoeda(resumo.taxas_entrega)}</dd>
        </div>
        <div>
          <dt>Devoluções parciais (−)</dt>
          <dd>{formatarMoeda(resumo.devolucoes_parciais)}</dd>
        </div>
      </dl>
    </section>
  );
}

function TabelaItens({
  titulo,
  grupos,
}: {
  titulo: string;
  grupos: GrupoFinanceiro[];
}) {
  return (
    <section className={estilos.secao}>
      <h3>{titulo}</h3>
      {grupos.length ? (
        <div
          className={estilos.rolagem}
          role="region"
          aria-label={titulo}
          tabIndex={0}
        >
          <table aria-label={titulo}>
            <thead>
              <tr>
                <th scope="col">Nome registrado</th>
                <th scope="col">Qtd.</th>
                <th scope="col">Valor dos itens</th>
              </tr>
            </thead>
            <tbody>
              {grupos.map((grupo) => (
                <tr key={grupo.nome}>
                  <th scope="row">{grupo.nome}</th>
                  <td>{grupo.quantidade}</td>
                  <td>{formatarMoeda(grupo.valor_itens)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Nenhum item vendido neste período.</p>
      )}
    </section>
  );
}

function EvolucaoDiaria({ dias }: { dias: RelatorioFinanceiro["dias"] }) {
  const maior = Math.max(
    1,
    ...dias.map((dia) => Number(dia.faturamento_confirmado)),
  );
  return (
    <section className={estilos.secao}>
      <div className={estilos.tituloSecao}>
        <h3>Evolução diária</h3>
        <p>Faturamento confirmado</p>
      </div>
      <figure
        className={estilos.grafico}
        aria-label="Evolução do faturamento por dia; valores disponíveis na tabela abaixo"
      >
        <div className={estilos.barras} aria-hidden="true">
          {dias.map((dia) => (
            <div
              key={dia.data}
              style={{
                height: `${(Number(dia.faturamento_confirmado) / maior) * 100}%`,
              }}
              title={`${formatarData(dia.data)}: ${formatarMoeda(dia.faturamento_confirmado)}`}
            />
          ))}
        </div>
        <figcaption>
          <span>{dias[0] ? formatarData(dias[0].data) : ""}</span>
          <span>{dias.at(-1) ? formatarData(dias.at(-1)!.data) : ""}</span>
        </figcaption>
      </figure>
      <details className={estilos.detalhes}>
        <summary>Ver valores por dia</summary>
        <div
          className={estilos.rolagem}
          role="region"
          aria-label="Valores diários"
          tabIndex={0}
        >
          <table aria-label="Vendas por dia">
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Pedidos válidos</th>
                <th scope="col">Confirmado</th>
                <th scope="col">Estornado</th>
              </tr>
            </thead>
            <tbody>
              {dias.map((dia) => (
                <tr key={dia.data}>
                  <th scope="row">{formatarData(dia.data)}</th>
                  <td>{dia.pedidos_validos}</td>
                  <td>{formatarMoeda(dia.faturamento_confirmado)}</td>
                  <td>{formatarMoeda(dia.valor_estornado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function DetalhesFinanceiros({
  dados,
}: {
  dados: RelatorioFinanceiro | ComparativoFinanceiro;
}) {
  if ("unidades" in dados) {
    return (
      <section className={estilos.secao}>
        <h3>Comparativo entre unidades</h3>
        <p>
          Somente unidades ativas em que você tem vínculo de administrador
          geral. Cada linha usa o fuso indicado.
        </p>
        <div
          className={estilos.rolagem}
          role="region"
          aria-label="Comparativo"
          tabIndex={0}
        >
          <table aria-label="Comparativo entre unidades">
            <thead>
              <tr>
                <th scope="col">Unidade</th>
                <th scope="col">Confirmado</th>
                <th scope="col">Pedidos válidos</th>
                <th scope="col">Ticket médio</th>
                <th scope="col">Estornado</th>
              </tr>
            </thead>
            <tbody>
              {dados.unidades.map((linha) => (
                <tr key={linha.unidade.slug}>
                  <th scope="row">
                    {linha.unidade.nome}
                    <small>{linha.fuso_horario}</small>
                  </th>
                  <td>{formatarMoeda(linha.resumo.faturamento_confirmado)}</td>
                  <td>{linha.resumo.pedidos_validos}</td>
                  <td>{formatarMoeda(linha.resumo.ticket_medio)}</td>
                  <td>{formatarMoeda(linha.resumo.valor_estornado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  return (
    <>
      <p className={estilos.fuso}>
        Fuso da unidade: {dados.periodo.fuso_horario}
      </p>
      <EvolucaoDiaria dias={dados.dias} />
      <p className={estilos.notaItens}>
        Quantidades de itens em vendas confirmadas. Valores incluem adicionais,
        antes de descontos e frete. Nomes e categorias são os registrados no
        pedido original, antes de trocas e devoluções parciais.
      </p>
      <div className={estilos.grupos}>
        <TabelaItens
          titulo="Produtos mais vendidos · até 20"
          grupos={dados.produtos}
        />
        <TabelaItens titulo="Vendas por categoria" grupos={dados.categorias} />
      </div>
    </>
  );
}
