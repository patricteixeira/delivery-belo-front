"use client";

import { LinkCliente } from "@/dominios/clientes/link-cliente";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import {
  consultarHistorico,
  consultarPedidoHistorico,
  estadosHistorico,
  parametrosHistorico,
  validarFiltrosHistorico,
  type FiltrosHistorico,
} from "@/dominios/pedidos/api-historico";
import { useImpressaoPedidos } from "@/dominios/pedidos/usar-impressao-pedidos";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

import estilos from "./painel-historico.module.css";

const moeda = (valor: string) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataHora = (valor: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(valor));
interface Propriedades {
  filtros: FiltrosHistorico;
  pedidoId?: number;
}

export function PainelHistorico(propriedades: Propriedades) {
  const unidade = useUnidadeAtual();
  return (
    <ConsultaHistorico
      key={`${unidade.slug}-${JSON.stringify(propriedades)}`}
      {...propriedades}
    />
  );
}

function useRetornoSessao(erro: unknown, retorno: string) {
  const roteador = useRouter();
  const cliente = useQueryClient();
  const redirecionou = useRef(false);
  const expirou = erro instanceof ErroApi && erro.status === 401;
  useEffect(() => {
    if (expirou && !redirecionou.current) {
      redirecionou.current = true;
      cliente.clear();
      roteador.replace(
        `/administracao/entrar?retorno=${encodeURIComponent(retorno)}`,
      );
    }
  }, [cliente, expirou, retorno, roteador]);
  return expirou;
}

function ConsultaHistorico({ filtros, pedidoId }: Propriedades) {
  const unidade = useUnidadeAtual();
  const caminho = `/administracao/${unidade.slug}/historico`;
  const retorno = `${caminho}?${parametrosHistorico(filtros)}`;
  return (
    <div className={estilos.painel}>
      <header className={estilos.abertura}>
        <p className="rotulo-marco">Operação · 06</p>
        <h2>
          Histórico<span aria-hidden="true">.</span>
        </h2>
        <p>Cada pedido, do primeiro registro ao último movimento.</p>
      </header>
      {pedidoId === undefined ? (
        <ListaHistorico filtros={filtros} caminho={caminho} retorno={retorno} />
      ) : (
        <DetalheHistorico pedidoId={pedidoId} retorno={retorno} />
      )}
    </div>
  );
}

function FalhaConsulta({
  erro,
  detalhe,
  tentar,
}: {
  erro: unknown;
  detalhe?: boolean;
  tentar: () => void;
}) {
  const restrito = erro instanceof ErroApi && [403, 404].includes(erro.status);
  return (
    <section role="alert" className={estilos.aviso}>
      <h3>
        {restrito
          ? detalhe
            ? "Acesso ao pedido indisponível"
            : "Acesso ao histórico indisponível"
          : detalhe
            ? "Não foi possível consultar o pedido"
            : "Não foi possível consultar o histórico"}
      </h3>
      <p>
        {restrito
          ? "O pedido ou a permissão de acesso não está disponível nesta unidade."
          : "Confira o período e a página escolhida. Você pode tentar a consulta novamente."}
      </p>
      {!restrito ? (
        <button type="button" onClick={tentar}>
          Tentar novamente
        </button>
      ) : null}
    </section>
  );
}

function ListaHistorico({
  filtros,
  caminho,
  retorno,
}: {
  filtros: FiltrosHistorico;
  caminho: string;
  retorno: string;
}) {
  const unidade = useUnidadeAtual();
  const roteador = useRouter();
  const [rascunho, definirRascunho] = useState(filtros);
  const [erro, definirErro] = useState("");
  const [aplicando, iniciarAplicacao] = useTransition();
  const valido = validarFiltrosHistorico(filtros);
  const consulta = useQuery({
    queryKey: ["historico", unidade.slug, filtros],
    queryFn: ({ signal }) => consultarHistorico(unidade.slug, filtros, signal),
    enabled: valido,
    gcTime: 0,
    refetchInterval: false,
  });
  const expirou = useRetornoSessao(consulta.error, retorno);
  const resultado = !consulta.error && !expirou ? consulta.data : undefined;
  function aplicar(evento: React.FormEvent) {
    evento.preventDefault();
    const novosFiltros = { ...rascunho, pagina: 1 };
    if (!validarFiltrosHistorico(novosFiltros)) {
      definirErro(
        "Informe um período de 1 a 366 dias e um número de pedido com até 32 caracteres.",
      );
      return;
    }
    definirErro("");
    iniciarAplicacao(() =>
      roteador.replace(`${caminho}?${parametrosHistorico(novosFiltros)}`, {
        scroll: false,
      }),
    );
  }
  return (
    <>
      <form
        aria-label="Filtros do histórico"
        className={estilos.filtros}
        onSubmit={aplicar}
        noValidate
      >
        <label>
          De
          <input
            type="date"
            value={rascunho.inicio}
            disabled={aplicando}
            onChange={(evento) =>
              definirRascunho({ ...rascunho, inicio: evento.target.value })
            }
          />
        </label>
        <label>
          Até
          <input
            type="date"
            value={rascunho.fim}
            disabled={aplicando}
            onChange={(evento) =>
              definirRascunho({ ...rascunho, fim: evento.target.value })
            }
          />
        </label>
        <label>
          Estado
          <select
            value={rascunho.estado}
            disabled={aplicando}
            onChange={(evento) =>
              definirRascunho({
                ...rascunho,
                estado: evento.target.value as FiltrosHistorico["estado"],
              })
            }
          >
            <option value="">Todos os estados</option>
            {Object.entries(estadosHistorico).map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Número do pedido
          <input
            type="search"
            value={rascunho.numero}
            maxLength={32}
            placeholder="Ex.: BH-042"
            disabled={aplicando}
            onChange={(evento) =>
              definirRascunho({ ...rascunho, numero: evento.target.value })
            }
          />
        </label>
        <button type="submit" disabled={aplicando}>
          Aplicar filtros
        </button>
      </form>
      <p className={estilos.nota}>
        Pela data de criação, incluindo as duas datas. Horário de Brasília. O
        número pode se repetir em dias diferentes.
      </p>
      {erro || !valido ? (
        <p role="alert">
          {erro ||
            "Os filtros da URL são inválidos. Escolha um período de 1 a 366 dias e aplique novamente."}
        </p>
      ) : null}
      {aplicando || (valido && consulta.isPending) || expirou ? (
        <p role="status">Consultando o histórico…</p>
      ) : null}
      {consulta.error && !expirou ? (
        <>
          <FalhaConsulta
            erro={consulta.error}
            tentar={() => void consulta.refetch()}
          />
          <Link
            href={`${caminho}?${parametrosHistorico({ ...filtros, pagina: 1 })}`}
          >
            Voltar à primeira página
          </Link>
        </>
      ) : null}
      {resultado ? (
        <>
          <div className={estilos.resumo}>
            <p role="status">
              <strong>{resultado.paginacao.total}</strong>{" "}
              {resultado.paginacao.total === 1
                ? "pedido encontrado"
                : "pedidos encontrados"}
            </p>
            <button
              type="button"
              disabled={consulta.isFetching}
              onClick={() => void consulta.refetch()}
            >
              {consulta.isFetching ? "Atualizando…" : "Atualizar histórico"}
            </button>
          </div>
          {!resultado.pedidos.length ? (
            <p className={estilos.vazio}>
              Nenhum pedido neste período com os filtros escolhidos.
            </p>
          ) : (
            <ol className={estilos.lista} aria-label="Pedidos encontrados">
              {resultado.pedidos.map((pedido) => (
                <li key={pedido.id}>
                  <article
                    className={estilos.pedido}
                    aria-labelledby={`pedido-${pedido.id}`}
                  >
                    <div>
                      <h3 id={`pedido-${pedido.id}`}>{pedido.numero}</h3>
                      <time dateTime={pedido.criado_em}>
                        {dataHora(pedido.criado_em)}
                      </time>
                    </div>
                    <div>
                      <p>{pedido.cliente_nome}</p>
                      <p className={estilos.nota}>
                        {pedido.tipo_entrega === "entrega"
                          ? "Entrega"
                          : "Retirada"}
                      </p>
                    </div>
                    <p className={estilos.estado}>
                      {estadosHistorico[pedido.estado]}
                    </p>
                    <strong className={estilos.valor}>
                      {moeda(pedido.total)}
                    </strong>
                    <Link
                      href={`${retorno}&pedido=${pedido.id}`}
                      scroll={false}
                    >
                      Ver pedido {pedido.numero}
                    </Link>
                  </article>
                </li>
              ))}
            </ol>
          )}
          <nav className={estilos.paginacao} aria-label="Páginas do histórico">
            {resultado.paginacao.pagina > 1 ? (
              <Link
                href={`${caminho}?${parametrosHistorico({ ...filtros, pagina: resultado.paginacao.pagina - 1 })}`}
                scroll={false}
              >
                Página anterior
              </Link>
            ) : (
              <span />
            )}
            <p>
              Página {resultado.paginacao.pagina} de{" "}
              {resultado.paginacao.paginas}
            </p>
            {resultado.paginacao.pagina < resultado.paginacao.paginas ? (
              <Link
                href={`${caminho}?${parametrosHistorico({ ...filtros, pagina: resultado.paginacao.pagina + 1 })}`}
                scroll={false}
              >
                Próxima página
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </>
      ) : null}
    </>
  );
}

function DetalheHistorico({
  pedidoId,
  retorno,
}: {
  pedidoId: number;
  retorno: string;
}) {
  const unidade = useUnidadeAtual();
  const titulo = useRef<HTMLHeadingElement>(null);
  const bloqueioImpressao = useRef(false);
  const impressao = useImpressaoPedidos(unidade.nome);
  const { cancelarPendentes } = impressao;
  const [online, definirOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine,
  );
  useEffect(() => {
    const atualizar = () => definirOnline(navigator.onLine);
    window.addEventListener("online", atualizar);
    window.addEventListener("offline", atualizar);
    return () => {
      window.removeEventListener("online", atualizar);
      window.removeEventListener("offline", atualizar);
    };
  }, []);
  const valido = Number.isSafeInteger(pedidoId) && pedidoId > 0;
  const consulta = useQuery({
    queryKey: ["historico-pedido", unidade.slug, pedidoId],
    queryFn: ({ signal }) =>
      consultarPedidoHistorico(unidade.slug, pedidoId, signal),
    enabled: valido,
    gcTime: 0,
    refetchInterval: false,
  });
  const expirou = useRetornoSessao(
    consulta.error,
    `${retorno}&pedido=${pedidoId}`,
  );
  const pedido = !consulta.error && !expirou ? consulta.data : undefined;
  const idPedidoCarregado = pedido?.id;
  useEffect(() => {
    if (idPedidoCarregado) titulo.current?.focus();
  }, [idPedidoCarregado]);
  useEffect(() => {
    if (consulta.isError || !online) cancelarPendentes();
  }, [consulta.isError, online, cancelarPendentes]);
  async function reimprimir() {
    if (!online || bloqueioImpressao.current || impressao.emAndamento) return;
    bloqueioImpressao.current = true;
    try {
      const atual = await consulta.refetch();
      if (atual.data && !atual.error && navigator.onLine)
        impressao.solicitar(atual.data, true);
    } finally {
      bloqueioImpressao.current = false;
    }
  }
  return (
    <>
      <Link className={estilos.voltar} href={retorno} scroll={false}>
        Voltar à lista
      </Link>
      {!valido ? (
        <p role="alert">O identificador do pedido é inválido.</p>
      ) : null}
      {valido && (consulta.isPending || expirou) ? (
        <p role="status">Consultando o pedido…</p>
      ) : null}
      {consulta.error && !expirou ? (
        <FalhaConsulta
          detalhe
          erro={consulta.error}
          tentar={() => void consulta.refetch()}
        />
      ) : null}
      {!online ? (
        <p role="status">
          Sem conexão. Reconecte para conferir os dados antes de reimprimir.
        </p>
      ) : null}
      {pedido ? (
        <section aria-label={`Detalhes do pedido ${pedido.numero}`}>
          <header className={estilos.cabecalhoPedido}>
            <div>
              <p className={estilos.estado}>
                {estadosHistorico[pedido.estado]}
              </p>
              <h3 ref={titulo} tabIndex={-1}>
                Pedido {pedido.numero}
              </h3>
              <p>
                Criado em {dataHora(pedido.criado_em)} · Horário de Brasília
              </p>
            </div>
            <button
              type="button"
              disabled={!online || consulta.isFetching || impressao.emAndamento}
              onClick={() => void reimprimir()}
            >
              Reimprimir comanda
            </button>
          </header>
          <p className={estilos.nota}>
            A segunda via é identificada como cópia do histórico. Confira o
            papel na Epson.
          </p>
          {impressao.erro ? <p role="alert">{impressao.erro}</p> : null}
          {impressao.comanda}
          {unidade.slug === "bh" &&
          (unidade.papel === "admin_geral" || unidade.papel === "gerente_unidade") &&
          ["confirmado", "em_preparo", "pronto", "saiu_para_entrega", "concluido"].includes(pedido.estado) ? (
            <LinkCliente key={pedido.id} pedidoId={pedido.id} telefone={pedido.cliente.telefone} />
          ) : null}
          <div className={estilos.dadosPedido}>
            <section>
              <h4>Cliente e atendimento</h4>
              <p>{pedido.cliente.nome}</p>
              <p>{pedido.cliente.telefone}</p>
              <p>
                {pedido.tipo_entrega === "entrega"
                  ? "Entrega"
                  : "Retirada na unidade"}
              </p>
              {pedido.tipo_entrega === "entrega" ? (
                <address>
                  <p>
                    {[
                      pedido.endereco?.logradouro,
                      pedido.endereco?.numero,
                      pedido.endereco?.complemento,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                  <p>
                    {[
                      pedido.endereco?.bairro,
                      pedido.endereco?.cidade,
                      pedido.endereco?.cep,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </address>
              ) : null}
            </section>
            <section>
              <h4>Valores registrados</h4>
              <dl className={estilos.valores}>
                {(
                  [
                    ["Subtotal", pedido.valores.subtotal],
                    ["Desconto", pedido.valores.desconto],
                    ["Entrega", pedido.valores.taxa_entrega],
                    ["Total", pedido.valores.total],
                  ] as const
                ).map(([nome, valor]) => (
                  <div key={nome}>
                    <dt>{nome}</dt>
                    <dd>{moeda(valor)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
          <section className={estilos.secao}>
            <h4>Itens do pedido</h4>
            <ul className={estilos.itens}>
              {pedido.itens.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>
                      {item.quantidade} × <span>{item.nome}</span>
                    </strong>
                    <span>{moeda(item.preco_unitario)} por unidade</span>
                  </div>
                  {item.ajuste ? <>
                    <p>{item.ajuste.tipo === "troca" ? `Substitui ${item.ajuste.nome_original}` : "Retirado do preparo · devolução solicitada"}</p>
                    <p>{item.ajuste.motivo}</p>
                  </> : null}
                  {item.adicionais.length ? (
                    <ul>
                      {item.adicionais.map((adicional) => (
                        <li key={adicional.id}>
                          {adicional.nome} (+ {moeda(adicional.acrescimo_preco)}{" "}
                          por unidade)
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {item.observacao ? (
                    <p>Observação: {item.observacao}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
          {pedido.devolucoes?.length ? <section className={estilos.secao} aria-label="Devoluções Pix">
            <h4>Devoluções Pix</h4>
            {pedido.devolucoes.map(devolucao => <p key={devolucao.id}>Devolução de {moeda(devolucao.valor)}: {devolucao.estado === "concluida" ? "confirmada pelo provedor" : "aguardando o provedor"}{devolucao.dados_simulados ? " · simulação, sem transferência real" : ""}.</p>)}
          </section> : null}
          {pedido.observacoes ? (
            <section className={estilos.secao}>
              <h4>Observações do pedido</h4>
              <p>{pedido.observacoes}</p>
            </section>
          ) : null}
          <section className={estilos.secao}>
            <h4>Registros do pedido</h4>
            {!pedido.eventos.length ? (
              <p>Nenhum registro de alteração disponível.</p>
            ) : (
              <ol className={estilos.eventos}>
                {pedido.eventos.map((evento) => (
                  <li key={evento.id}>
                    <time dateTime={evento.criado_em}>
                      {dataHora(evento.criado_em)}
                    </time>
                    <p>
                      {evento.tipo === "impressao_solicitada" ? "Impressão da comanda solicitada"
                        : evento.tipo === "impressao_disparada" ? "Impressão da comanda disparada"
                        : evento.tipo === "impressao_reagendada" ? "Reenvio da comanda autorizado pela gestão"
                        : evento.tipo === "preparo_iniciado" ? "Preparo iniciado"
                        : evento.tipo === "aceite_automatico" ? "Pedido aceito automaticamente"
                        : evento.tipo === "aceite_manual" ? "Pedido aceito pela equipe"
                        : evento.tipo === "item_trocado" ? "Item trocado com autorização do cliente"
                        : evento.tipo === "devolucao_pix_solicitada" ? "Devolução solicitada"
                        : evento.tipo === "devolucao_pix_realizada" ? "Devolução confirmada pelo provedor"
                        : evento.tipo === "preparo_reaberto_por_troca" ? "Preparo reaberto após a troca"
                        : evento.tipo === "pedido_cancelado_por_indisponibilidade" ? "Pedido cancelado por falta de itens" : <>
                        {evento.tipo === "aceite_automatico"
                          ? "Aceite automático → "
                          : evento.de_estado ? `${estadosHistorico[evento.de_estado]} → ` : ""}
                        {evento.para_estado
                          ? estadosHistorico[evento.para_estado]
                          : "Registro do pedido"}
                      </>}
                    </p>
                    {evento.motivo ? <p>{evento.motivo}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </section>
      ) : null}
    </>
  );
}
