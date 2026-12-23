"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import {
  alterarEstadoPedido,
  consultarFilaPedidos,
  desfazerTransicao,
} from "@/dominios/pedidos/api-pedidos";
import { CartaoPedido } from "@/dominios/pedidos/cartao-pedido";
import { OperacoesIfood } from "./operacoes-ifood";
import { AjustesPedidoPago } from "@/dominios/pedidos/ajustes-pedido-pago";
import { AvisoSonoroPedidos } from "@/dominios/pedidos/aviso-sonoro-pedidos";
import { useImpressaoPedidos } from "@/dominios/pedidos/usar-impressao-pedidos";
import { ConfiguracaoProducaoCozinha, useConfiguracaoProducao } from "@/dominios/pedidos/configuracao-producao";
import { aceitarPedido, reenviarComanda } from "@/dominios/pedidos/api-producao";
import { ControlePausaCardapio } from "@/dominios/pedidos/pausa-cardapio";
import { RecepcaoComandas } from "@/dominios/pedidos/recepcao-comandas";
import {
  agruparFilaOperacional,
  substituirPedidoPreservandoFila,
} from "@/dominios/pedidos/regras-fila";
import type {
  AlteracaoEstadoPedido,
  EstadoFila,
  PedidoAdministrativo,
  RespostaFilaPedidos,
} from "@/dominios/pedidos/tipos";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

export const INTERVALO_ATUALIZACAO_FILA_MS = 10_000;

export function obterIntervaloAtualizacaoFila(visivel: boolean, online: boolean) {
  return visivel && online ? INTERVALO_ATUALIZACAO_FILA_MS : false;
}

function useEstadoConexao() {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const marcarOnline = () => setOnline(true);
    const marcarOffline = () => setOnline(false);
    window.addEventListener("online", marcarOnline);
    window.addEventListener("offline", marcarOffline);
    return () => {
      window.removeEventListener("online", marcarOnline);
      window.removeEventListener("offline", marcarOffline);
    };
  }, []);

  return online;
}

function chaveFila(slugUnidade: string, estado?: EstadoFila) {
  return ["pedidos", slugUnidade, { estado: estado ?? null }] as const;
}

function nomeEstado(estado: PedidoAdministrativo["estado"]) {
  const nomes: Record<PedidoAdministrativo["estado"], string> = {
    criado: "Criado",
    confirmado: "Confirmados",
    em_preparo: "Em preparo",
    pronto: "Prontos",
    saiu_para_entrega: "Saíram para entrega",
    concluido: "Concluído",
    cancelado: "Cancelado",
  };
  return nomes[estado];
}

interface VariaveisAlteracao {
  pedido: PedidoAdministrativo;
  alteracao: AlteracaoEstadoPedido;
  recuperarImpressao?: boolean;
}

interface PropriedadesRaia {
  titulo: string;
  nomeAcessivel: string;
  pedidos: PedidoAdministrativo[];
  carregando: boolean;
  renderizarPedido: (pedido: PedidoAdministrativo) => React.ReactNode;
}

function RaiaPedidos({
  titulo,
  nomeAcessivel,
  pedidos,
  carregando,
  renderizarPedido,
}: PropriedadesRaia) {
  return (
    <section className="raia-pedidos" aria-label={nomeAcessivel}>
      <header>
        <h3>{titulo}</h3>
        <span aria-label={`${pedidos.length} ${pedidos.length === 1 ? "pedido" : "pedidos"}`}>
          {String(pedidos.length).padStart(2, "0")}
        </span>
      </header>
      <div className="corpo-raia-pedidos">
        {carregando ? <div className="esqueleto-pedido" aria-hidden="true" /> : null}
        {!carregando && !pedidos.length ? <p className="raia-vazia">Nenhum nesta etapa</p> : null}
        {pedidos.map(renderizarPedido)}
      </div>
    </section>
  );
}

export function QuadroPedidos({ estacaoCozinha = false }: { estacaoCozinha?: boolean } = {}) {
  const unidade = useUnidadeAtual();
  const configuracaoProducao = useConfiguracaoProducao(unidade.slug);
  const impressaoAutomatica = configuracaoProducao.data?.impressao_automatica !== false;
  const caminhoPainel = `/administracao/${unidade.slug}/${estacaoCozinha ? "cozinha" : "pedidos"}`;
  const impressao = useImpressaoPedidos(unidade.nome);
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const online = useEstadoConexao();
  const [estadoFiltrado, setEstadoFiltrado] = useState<"criado" | undefined>();
  const [mensagem, setMensagem] = useState<
    { tipo: "sucesso" | "erro"; texto: string } | undefined
  >();
  const chaveConsulta = chaveFila(unidade.slug, estadoFiltrado);
  const consultaOperacional = useQuery({
    queryKey: chaveFila(unidade.slug),
    queryFn: () => consultarFilaPedidos(unidade.slug),
    enabled: estacaoCozinha || !estadoFiltrado,
    refetchInterval: () =>
      obterIntervaloAtualizacaoFila(
        estacaoCozinha || document.visibilityState === "visible",
        navigator.onLine,
      ),
    refetchIntervalInBackground: estacaoCozinha,
  });
  const consultaCriados = useQuery({
    queryKey: chaveFila(unidade.slug, "criado"),
    queryFn: () => consultarFilaPedidos(unidade.slug, "criado"),
    enabled: estadoFiltrado === "criado",
    refetchInterval: () =>
      obterIntervaloAtualizacaoFila(
        document.visibilityState === "visible",
        navigator.onLine,
      ),
    refetchIntervalInBackground: false,
  });
  const consulta = estadoFiltrado ? consultaCriados : consultaOperacional;
  const sessaoExpirada = [consulta.error, estacaoCozinha ? consultaOperacional.error : null]
    .some((erro) => erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO");
  const { cancelarPendentes } = impressao;

  useEffect(() => {
    if (consulta.isError) cancelarPendentes();
  }, [consulta.isError, cancelarPendentes]);

  const mutacao = useMutation({
    mutationFn: ({ pedido, alteracao, recuperarImpressao }: VariaveisAlteracao) =>
      recuperarImpressao ? reenviarComanda(unidade.slug, pedido.id)
      : pedido.estado === "confirmado" && alteracao.estado === "em_preparo" && impressaoAutomatica
        ? aceitarPedido(unidade.slug, pedido.id)
        : alterarEstadoPedido(unidade.slug, pedido.id, alteracao),
    onSuccess: (pedidoAtualizado, variaveis) => {
      clienteConsultas.setQueryData<RespostaFilaPedidos>(
        chaveConsulta,
        (respostaAtual) => {
          if (!respostaAtual) {
            return respostaAtual;
          }

          const permaneceNaVisao = estadoFiltrado === "criado"
            ? pedidoAtualizado.estado === "criado"
            : ["confirmado", "em_preparo", "pronto", "saiu_para_entrega"].includes(
                pedidoAtualizado.estado,
              );
          return {
            ...respostaAtual,
            pedidos: permaneceNaVisao
              ? substituirPedidoPreservandoFila(
                  respostaAtual.pedidos,
                  pedidoAtualizado,
                )
              : respostaAtual.pedidos.filter(
                  (pedido) => pedido.id !== pedidoAtualizado.id,
                ),
          };
        },
      );
      setMensagem({
        tipo: "sucesso",
        texto:
          pedidoAtualizado.estado === "confirmado" && pedidoAtualizado.aceito_em
            ? `${variaveis.pedido.numero} foi aceito e aguarda impressão da comanda.`
            : pedidoAtualizado.estado === "cancelado"
            ? `${variaveis.pedido.numero} foi cancelado.`
            : pedidoAtualizado.estado === "saiu_para_entrega"
            ? `${variaveis.pedido.numero} saiu para entrega.`
            : pedidoAtualizado.estado === "concluido"
              ? `${variaveis.pedido.numero} foi concluído e saiu da fila.`
              : `${variaveis.pedido.numero} avançou para ${nomeEstado(pedidoAtualizado.estado)}.`,
      });
      void clienteConsultas.invalidateQueries({
        queryKey: ["pedidos", unidade.slug],
      });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "IMPRESSAO_INDISPONIVEL") {
        setMensagem({ tipo: "erro", texto: erro.mensagem });
        return;
      }
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") {
        clienteConsultas.clear();
        roteador.replace(
          `/administracao/entrar?retorno=${encodeURIComponent(caminhoPainel)}`,
        );
        return;
      }

      if (erro instanceof ErroApi && erro.codigo === "TRANSICAO_INVALIDA") {
        setMensagem({
          tipo: "erro",
          texto: "O pedido mudou em outro atendimento. A fila foi atualizada.",
        });
        void consulta.refetch();
        return;
      }

      setMensagem({
        tipo: "erro",
        texto:
          erro instanceof ErroApi && erro.codigo === "SEM_PERMISSAO"
            ? "Seu vínculo não permite esta ação. A sessão continua ativa."
            : "Não foi possível atualizar o pedido. O cartão foi preservado.",
      });
    },
  });

  useEffect(() => {
    if (sessaoExpirada) {
      clienteConsultas.clear();
      roteador.replace(
        `/administracao/entrar?retorno=${encodeURIComponent(caminhoPainel)}`,
      );
    }
  }, [clienteConsultas, roteador, sessaoExpirada, caminhoPainel]);

  const mutacaoDesfazer = useMutation({
    mutationFn: ({ pedido, eventoId }: { pedido: PedidoAdministrativo; eventoId: number }) =>
      desfazerTransicao(unidade.slug, pedido.id, eventoId),
    onSuccess: (pedidoAtualizado, variaveis) => {
      clienteConsultas.setQueryData<RespostaFilaPedidos>(chaveConsulta, (anterior) =>
        anterior
          ? { ...anterior, pedidos: substituirPedidoPreservandoFila(anterior.pedidos, pedidoAtualizado) }
          : anterior,
      );
      setMensagem({
        tipo: "sucesso",
        texto: `${variaveis.pedido.numero} voltou para a etapa anterior. Nenhum aviso foi enviado.`,
      });
      void clienteConsultas.invalidateQueries({ queryKey: ["pedidos", unidade.slug] });
    },
    onError: (erro) => {
      setMensagem({
        tipo: "erro",
        texto:
          erro instanceof ErroApi && erro.codigo === "TRANSICAO_INVALIDA"
            ? "O prazo para desfazer terminou. A fila foi atualizada."
            : "Não foi possível desfazer. O cartão foi preservado.",
      });
      void consulta.refetch();
    },
  });

  const pedidos = useMemo(() => consulta.data?.pedidos ?? [], [consulta.data]);
  const raias = useMemo(() => agruparFilaOperacional(pedidos), [pedidos]);
  const emMutacao = mutacao.isPending ? mutacao.variables.pedido.id : undefined;
  const ultimaAtualizacao = consulta.dataUpdatedAt
    ? new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(consulta.dataUpdatedAt))
    : "—";

  function alterarPedido(
    pedido: PedidoAdministrativo,
    alteracao: AlteracaoEstadoPedido,
  ) {
    setMensagem(undefined);
    mutacao.mutate({ pedido, alteracao });
  }

  function desfazerPedido(pedido: PedidoAdministrativo) {
    if (!pedido.transicao_desfazivel) return;
    setMensagem(undefined);
    mutacaoDesfazer.mutate({
      pedido,
      eventoId: pedido.transicao_desfazivel.evento_id,
    });
  }

  function renderizarPedido(pedido: PedidoAdministrativo) {
    return (
      <CartaoPedido
        key={pedido.id}
        pedido={pedido}
        papel={unidade.papel}
        online={online}
        emMutacao={emMutacao === pedido.id}
        alterarEstado={(alteracao) => alterarPedido(pedido, alteracao)}
        imprimir={() => impressao.solicitar(pedido)}
        imprimindo={impressao.emAndamento}
        impressaoAutomatica={impressaoAutomatica}
        reenviarComanda={() => mutacao.mutate({ pedido, alteracao: { estado: pedido.estado }, recuperarImpressao: true })}
        desfazer={() => desfazerPedido(pedido)}
        operacoesIfood={pedido.entrega_ifood && (
          <OperacoesIfood
            key={[pedido.entrega_ifood.estado, pedido.entrega_ifood.operacao_pendente, pedido.entrega_ifood.coleta, pedido.entrega_ifood.mudanca?.evento].join("-")}
            entrega={pedido.entrega_ifood}
            pedidoId={pedido.id}
            slug={unidade.slug}
            papel={unidade.papel}
            online={online && !consulta.isError && emMutacao === undefined}
            aoAtualizar={() => void clienteConsultas.invalidateQueries({ queryKey: ["pedidos", unidade.slug] })}
          />
        )}
        ajustes={unidade.papel !== "atendente" && ["confirmado", "em_preparo", "pronto"].includes(pedido.estado) ? <AjustesPedidoPago pedido={pedido} slug={unidade.slug} online={online && !consulta.isError && emMutacao === undefined} aoAtualizar={atualizado => {
          clienteConsultas.setQueryData<RespostaFilaPedidos>(chaveConsulta, anterior => anterior ? { ...anterior, pedidos: substituirPedidoPreservandoFila(anterior.pedidos, atualizado) } : anterior);
          void clienteConsultas.invalidateQueries({ queryKey: ["pedidos", unidade.slug] });
        }} /> : undefined}
      />
    );
  }

  if (sessaoExpirada) {
    return <p className="retomada-fila" role="status">Retomando seu acesso seguro…</p>;
  }

  const erroConhecido = consulta.error instanceof ErroApi ? consulta.error : undefined;

  return (
    <section className="modulo-fila" aria-labelledby="titulo-fila-pedidos">
      <header className="cabecalho-fila">
        <div>
          <p className="rotulo-marco">Fluxo da casa</p>
          <h2 id="titulo-fila-pedidos">Fila de pedidos</h2>
          <p>O que exige ação agora, em ordem de chegada.</p>
        </div>
        <div className="sincronizacao-fila">
          <p>Atualizado às <time>{ultimaAtualizacao}</time></p>
          <button
            type="button"
            disabled={consulta.isFetching || !online}
            onClick={() => void consulta.refetch()}
          >
            {consulta.isFetching && !consulta.isPending ? "Atualizando…" : "Atualizar agora"}
          </button>
          {estacaoCozinha ? (
            <AvisoSonoroPedidos
              key={unidade.slug}
              alertas={consultaOperacional.data?.alertas}
              pedidos={consultaOperacional.isSuccess && consultaOperacional.isFetchedAfterMount
                ? consultaOperacional.data.pedidos
                : undefined}
            />
          ) : null}
        </div>
      </header>

      {consulta.data?.alertas?.length ? (
        <section className="avisos-operacao" role="alert" aria-label="Pendências da operação">
          <strong>Confira estes pedidos</strong>
          <ul>{consulta.data.alertas.map(({ codigo, mensagem }, indice) =>
            <li key={codigo + indice}>{mensagem}</li>
          )}</ul>
        </section>
      ) : null}
      <ControlePausaCardapio key={unidade.slug} slug={unidade.slug} online={online} />
      <ConfiguracaoProducaoCozinha />
      {estacaoCozinha ? <RecepcaoComandas slug={unidade.slug} habilitada={online && consulta.isSuccess && !consulta.isError} impressao={impressao} /> : null}
      {impressao.controles}
      {!consulta.isError ? impressao.comanda : null}

      <div className="filtros-fila" aria-label="Visão da fila">
        <button
          type="button"
          aria-pressed={!estadoFiltrado}
          onClick={() => setEstadoFiltrado(undefined)}
        >
          Em operação
        </button>
        <button
          type="button"
          aria-pressed={estadoFiltrado === "criado"}
          onClick={() => setEstadoFiltrado("criado")}
        >
          Pedidos criados
        </button>
      </div>

      {!online ? (
        <p className="faixa-offline" role="alert">
          Sem conexão. A fila pode estar desatualizada; as ações estão pausadas.
        </p>
      ) : null}

      {mensagem ? (
        <p
          className={`mensagem-fila mensagem-fila--${mensagem.tipo}`}
          role={mensagem.tipo === "erro" ? "alert" : "status"}
        >
          {mensagem.texto}
        </p>
      ) : null}

      {consulta.isPending ? (
        <p className="somente-leitores" role="status" aria-label="Carregando fila de pedidos">
          Carregando fila de pedidos
        </p>
      ) : null}

      {consulta.isError && !sessaoExpirada ? (
        <section className="erro-fila" role="alert">
          <p className="rotulo-marco">
            {erroConhecido?.codigo === "SEM_PERMISSAO" ? "Acesso restrito" : "Fila interrompida"}
          </p>
          <h3>
            {erroConhecido?.codigo === "SEM_PERMISSAO"
              ? "Seu vínculo não permite consultar esta fila."
              : erroConhecido?.codigo === "NAO_ENCONTRADO"
                ? "A unidade não está disponível."
                : "Não foi possível carregar os pedidos."}
          </h3>
          {!erroConhecido || !["SEM_PERMISSAO", "NAO_ENCONTRADO"].includes(erroConhecido.codigo) ? (
            <button type="button" onClick={() => void consulta.refetch()}>
              Tentar novamente
            </button>
          ) : null}
        </section>
      ) : estadoFiltrado === "criado" ? (
        <section className="pedidos-criados" aria-labelledby="titulo-pedidos-criados">
          <header>
            <div>
              <h3 id="titulo-pedidos-criados">Pedidos criados</h3>
              <p>Aguardam confirmação automática do pagamento. O painel não confirma manualmente.</p>
            </div>
            <span>{pedidos.length} {pedidos.length === 1 ? "pedido" : "pedidos"}</span>
          </header>
          {!consulta.isPending && !pedidos.length ? (
            <p className="estado-vazio-fila">Nenhum pedido criado no momento</p>
          ) : null}
          <div className="lista-pedidos-criados">{pedidos.map(renderizarPedido)}</div>
        </section>
      ) : (
        <>
          {!consulta.isPending && !pedidos.length ? (
            <div className="estado-vazio-fila">
              <strong>Nenhum pedido aguardando ação</strong>
              <span>A casa está em dia. A fila será consultada novamente em segundo plano.</span>
            </div>
          ) : null}
          <div className="quadro-raias">
            <RaiaPedidos
              titulo="Confirmados"
              nomeAcessivel="Pedidos confirmados"
              pedidos={raias.confirmado}
              carregando={consulta.isPending}
              renderizarPedido={renderizarPedido}
            />
            <RaiaPedidos
              titulo="Em preparo"
              nomeAcessivel="Pedidos em preparo"
              pedidos={raias.em_preparo}
              carregando={consulta.isPending}
              renderizarPedido={renderizarPedido}
            />
            <RaiaPedidos
              titulo="Prontos"
              nomeAcessivel="Pedidos prontos"
              pedidos={raias.pronto}
              carregando={consulta.isPending}
              renderizarPedido={renderizarPedido}
            />
            <RaiaPedidos
              titulo="Saíram para entrega"
              nomeAcessivel="Pedidos que saíram para entrega"
              pedidos={raias.saiu_para_entrega}
              carregando={consulta.isPending}
              renderizarPedido={renderizarPedido}
            />
          </div>
        </>
      )}
    </section>
  );
}
