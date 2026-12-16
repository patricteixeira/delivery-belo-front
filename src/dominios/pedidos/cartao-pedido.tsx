"use client";

import { useState } from "react";

import {
  obterProximaAcao,
  podeCancelarPedidoCriado,
} from "@/dominios/pedidos/regras-fila";
import type {
  AlteracaoEstadoPedido,
  PedidoAdministrativo,
} from "@/dominios/pedidos/tipos";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { DesfazerTransicao } from "@/dominios/pedidos/desfazer-transicao";

interface PropriedadesCartaoPedido {
  pedido: PedidoAdministrativo;
  papel: PapelUnidade;
  online: boolean;
  emMutacao: boolean;
  alterarEstado: (alteracao: AlteracaoEstadoPedido) => void;
  imprimir: () => void;
  imprimindo: boolean;
  impressaoAutomatica: boolean;
  reenviarComanda: () => void;
  ajustes?: React.ReactNode;
  operacoesIfood?: React.ReactNode;
  desfazer?: () => void;
}

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function formatarMoeda(valor: string) {
  return formatadorMoeda.format(Number(valor));
}

function formatarHorario(data: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(data));
}

function descreverEndereco(pedido: PedidoAdministrativo) {
  const endereco = pedido.endereco;

  if (pedido.tipo_entrega === "retirada" || !endereco) {
    return "Retirada na unidade";
  }

  const primeiraLinha = [endereco.logradouro, endereco.numero]
    .filter(Boolean)
    .join(", ");
  const segundaLinha = [endereco.complemento, endereco.bairro, endereco.cidade]
    .filter(Boolean)
    .join(" · ");

  return [primeiraLinha, segundaLinha, endereco.cep].filter(Boolean).join(" — ");
}

function nomeAcessivelAcao(pedido: PedidoAdministrativo, impressaoAutomatica: boolean) {
  if (pedido.estado === "confirmado") {
    if (impressaoAutomatica) return `Aceitar pedido ${pedido.numero}`;
    return `Iniciar preparo do pedido ${pedido.numero}`;
  }

  if (pedido.estado === "em_preparo") {
    return `Marcar como pronto o pedido ${pedido.numero}`;
  }

  if (pedido.estado === "pronto" && pedido.tipo_entrega === "entrega") {
    return `Marcar saída para entrega do pedido ${pedido.numero}`;
  }

  if (pedido.estado === "saiu_para_entrega") {
    return `Marcar como entregue o pedido ${pedido.numero}`;
  }

  return `Concluir pedido ${pedido.numero}`;
}

export function CartaoPedido({
  pedido,
  papel,
  online,
  emMutacao,
  alterarEstado,
  imprimir,
  imprimindo,
  impressaoAutomatica,
  reenviarComanda,
  ajustes,
  operacoesIfood,
  desfazer,
}: PropriedadesCartaoPedido) {
  const [confirmandoConclusao, setConfirmandoConclusao] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erroMotivo, setErroMotivo] = useState("");
  const [confirmandoReenvio, definirConfirmandoReenvio] = useState(false);
  const aguardandoImpressao = impressaoAutomatica && pedido.estado === "confirmado" && Boolean(pedido.aceito_em);
  const correcaoPendente = impressaoAutomatica && Boolean(pedido.impressao_pendente && (pedido.revisao_comanda ?? 1) > 1);
  const aguardandoIfood = pedido.entrega_ifood &&
    !["cancelada", "falhou"].includes(pedido.entrega_ifood.estado) &&
    ["pronto", "saiu_para_entrega"].includes(pedido.estado);
  const proximaAcao = aguardandoImpressao || correcaoPendente || aguardandoIfood
    ? null : obterProximaAcao(pedido.estado, pedido.tipo_entrega);
  const permiteCancelar =
    pedido.estado === "criado" && podeCancelarPedidoCriado(papel);
  const quantidadeItens = pedido.itens.reduce(
    (quantidade, item) => quantidade + (item.ajuste?.tipo === "devolucao" ? 0 : item.quantidade),
    0,
  );

  function confirmarCancelamento(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const motivoNormalizado = motivo.trim();

    if (!motivoNormalizado) {
      setErroMotivo("Informe o motivo do cancelamento.");
      return;
    }

    setErroMotivo("");
    alterarEstado({ estado: "cancelado", motivo: motivoNormalizado });
  }

  return (
    <article className={`cartao-pedido cartao-pedido--${pedido.estado}`}>
      <header className="cabecalho-cartao-pedido">
        <div>
          <p className="numero-pedido">{pedido.numero}</p>
          <p className="horario-pedido">
            Recebido às <time dateTime={pedido.criado_em}>{formatarHorario(pedido.criado_em)}</time>
          </p>
        </div>
        <p className="total-pedido">{formatarMoeda(pedido.valores.total)}</p>
      </header>

      <div className="resumo-cartao-pedido">
        <p>
          <strong>{quantidadeItens}</strong> {quantidadeItens === 1 ? "item" : "itens"}
          <span aria-hidden="true"> · </span>
          {pedido.tipo_entrega === "entrega" ? "Entrega" : "Retirada"}
        </p>
        <ul>
          {pedido.itens.filter(item => item.ajuste?.tipo !== "devolucao").map((item) => (
            <li key={item.id}>
              {item.quantidade} × {item.nome}
            </li>
          ))}
        </ul>
      </div>

      <details className="detalhes-pedido">
        <summary>Ver detalhes do pedido {pedido.numero}</summary>
        <div className="corpo-detalhes-pedido">
          <section aria-labelledby={`cliente-${pedido.id}`}>
            <h4 id={`cliente-${pedido.id}`}>Cliente e destino</h4>
            <p>{pedido.cliente.nome}</p>
            <a href={`tel:${pedido.cliente.telefone}`}>{pedido.cliente.telefone}</a>
            <address>{descreverEndereco(pedido)}</address>
          </section>

          <section aria-labelledby={`itens-${pedido.id}`}>
            <h4 id={`itens-${pedido.id}`}>Composição do pedido</h4>
            {pedido.itens.map((item) => (
              <div className="item-detalhado" key={item.id}>
                <p>
                  <strong>{item.quantidade} × {item.nome}</strong>
                  <span>{formatarMoeda(item.preco_unitario)} cada</span>
                </p>
                {item.ajuste ? <>
                  <p>{item.ajuste.tipo === "troca" ? `Substitui ${item.ajuste.nome_original}` : "Retirado do preparo · devolução solicitada"}</p>
                  <p>{item.ajuste.motivo}</p>
                </> : null}
                {item.observacao ? <p>{item.observacao}</p> : null}
                {item.adicionais.length ? (
                  <ul>
                    {item.adicionais.map((adicional) => (
                      <li key={adicional.id}>
                        {adicional.nome} (+ {formatarMoeda(adicional.acrescimo_preco)})
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </section>

          {pedido.observacoes ? (
            <section aria-labelledby={`observacoes-${pedido.id}`}>
              <h4 id={`observacoes-${pedido.id}`}>Observações gerais</h4>
              <p>{pedido.observacoes}</p>
            </section>
          ) : null}

          <dl className="valores-pedido">
            <div><dt>Subtotal</dt><dd>{formatarMoeda(pedido.valores.subtotal)}</dd></div>
            <div><dt>Desconto</dt><dd>{formatarMoeda(pedido.valores.desconto)}</dd></div>
            <div><dt>Entrega</dt><dd>{formatarMoeda(pedido.valores.taxa_entrega)}</dd></div>
            <div><dt>Total</dt><dd>{formatarMoeda(pedido.valores.total)}</dd></div>
          </dl>
        </div>
      </details>

      {pedido.estado === "criado" ? (
        <p className="nota-pagamento">A confirmação depende do pagamento online.</p>
      ) : null}

      {pedido.entrega_ifood?.ocorrencia ? (
        <p className="nota-pagamento" role="alert">Entrega iFood · {pedido.entrega_ifood.ocorrencia}</p>
      ) : null}
      {pedido.entrega_ifood?.estado === "solicitada" && (!pedido.entrega_ifood.coleta || pedido.entrega_ifood.coleta === "aguardando") ? (
        <p className="nota-pagamento">iFood acionado · aguardando entregador</p>
      ) : null}
      {operacoesIfood}
      {aguardandoImpressao ? <p className="nota-pagamento">Aceito · aguardando impressão da comanda</p> : null}
      {correcaoPendente && !aguardandoImpressao ? <p className="nota-pagamento">Aguardando impressão da comanda corrigida.</p> : null}
      {(aguardandoImpressao || correcaoPendente) && papel !== "atendente" ? (
        confirmandoReenvio ? <div className="confirmacao-pedido" role="group" aria-label={`Recuperação da comanda ${pedido.numero}`}>
          <p>Confira o papel e a fila da Epson antes de reenviar. Uma impressão já enviada pode sair quando a impressora voltar.</p>
          <button type="button" className="acao-secundaria-pedido" disabled={!online || emMutacao}
            onClick={() => { reenviarComanda(); definirConfirmandoReenvio(false); }}>Conferi a impressora; reenviar comanda</button>
          <button type="button" className="acao-secundaria-pedido" onClick={() => definirConfirmandoReenvio(false)}>Manter aguardando</button>
        </div> : <button type="button" className="acao-secundaria-pedido" disabled={!online || emMutacao}
          aria-label={`Recuperar impressão do pedido ${pedido.numero}`} onClick={() => definirConfirmandoReenvio(true)}>Recuperar impressão</button>
      ) : null}

      {ajustes}

      {pedido.transicao_desfazivel && desfazer ? (
        <DesfazerTransicao
          key={pedido.transicao_desfazivel.evento_id}
          numero={pedido.numero}
          expiraEm={pedido.transicao_desfazivel.expira_em}
          aoDesfazer={desfazer}
          desabilitado={!online || emMutacao}
          avisaCliente={pedido.transicao_desfazivel.avisa_cliente}
        />
      ) : null}

      {["confirmado", "em_preparo", "pronto"].includes(pedido.estado) && !(pedido.estado === "confirmado" && (impressaoAutomatica || aguardandoImpressao)) ? (
        <button className="acao-secundaria-pedido" type="button"
          aria-label={`Imprimir pedido ${pedido.numero}`}
          disabled={!online || emMutacao || imprimindo} onClick={imprimir}>
          Imprimir
        </button>
      ) : null}

      {proximaAcao && !confirmandoConclusao ? (
        <button
          className="acao-pedido"
          type="button"
          aria-label={nomeAcessivelAcao(pedido, impressaoAutomatica)}
          disabled={!online || emMutacao}
          onClick={() => {
            if (proximaAcao.exigeConfirmacao) {
              setConfirmandoConclusao(true);
              return;
            }
            alterarEstado({ estado: proximaAcao.destino });
          }}
        >
          {emMutacao ? "Atualizando…" : pedido.estado === "confirmado" && impressaoAutomatica ? "Aceitar pedido" : proximaAcao.rotulo}
        </button>
      ) : null}

      {proximaAcao && confirmandoConclusao ? (
        <div className="confirmacao-pedido" role="group" aria-label={`Conclusão do pedido ${pedido.numero}`}>
          <p>Retirar {pedido.numero} da fila operacional?</p>
          <div>
            <button
              className="acao-pedido"
              type="button"
              disabled={!online || emMutacao}
              onClick={() => alterarEstado({ estado: "concluido" })}
            >
              {emMutacao ? "Concluindo…" : "Confirmar conclusão"}
            </button>
            <button
              className="acao-secundaria-pedido"
              type="button"
              disabled={emMutacao}
              onClick={() => setConfirmandoConclusao(false)}
            >
              Manter na fila
            </button>
          </div>
        </div>
      ) : null}

      {permiteCancelar && !cancelando ? (
        <button
          className="acao-cancelar-pedido"
          type="button"
          disabled={!online || emMutacao}
          onClick={() => setCancelando(true)}
        >
          Cancelar pedido {pedido.numero}
        </button>
      ) : null}

      {permiteCancelar && cancelando ? (
        <form className="formulario-cancelamento" onSubmit={confirmarCancelamento} noValidate>
          <h4>Cancelar {pedido.numero}</h4>
          <p>O pedido criado será retirado desta espera. Esta ação não confirma pagamento.</p>
          <label htmlFor={`motivo-${pedido.id}`}>Motivo do cancelamento</label>
          <textarea
            id={`motivo-${pedido.id}`}
            value={motivo}
            aria-invalid={Boolean(erroMotivo)}
            aria-describedby={erroMotivo ? `erro-motivo-${pedido.id}` : undefined}
            disabled={emMutacao}
            onChange={(evento) => setMotivo(evento.target.value)}
          />
          {erroMotivo ? <p id={`erro-motivo-${pedido.id}`} className="erro-campo">{erroMotivo}</p> : null}
          <div>
            <button className="acao-cancelar-pedido" type="submit" disabled={!online || emMutacao}>
              {emMutacao ? "Cancelando…" : "Confirmar cancelamento"}
            </button>
            <button
              className="acao-secundaria-pedido"
              type="button"
              disabled={emMutacao}
              onClick={() => {
                setCancelando(false);
                setErroMotivo("");
              }}
            >
              Voltar
            </button>
          </div>
        </form>
      ) : null}
    </article>
  );
}
