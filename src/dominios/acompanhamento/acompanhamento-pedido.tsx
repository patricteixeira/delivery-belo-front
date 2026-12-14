"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { consultarPedidoBh, type PedidoAcompanhado } from "./api-acompanhamento";
import { SimulacaoPagamento } from "@/dominios/checkout/simulacao-pagamento";
import { ReceberNoWhatsapp } from "./receber-no-whatsapp";
import estilos from "./acompanhamento-pedido.module.css";

const estados = {
  criado: "Aguardando pagamento", confirmado: "Pedido confirmado", em_preparo: "Em preparo",
  pronto: "Pedido pronto", saiu_para_entrega: "Saiu para entrega",
  concluido: "Pedido concluído", cancelado: "Pedido cancelado",
};
const pagamentos = {
  pendente: "Pagamento pendente", aprovado: "Pagamento confirmado", expirado: "Pagamento expirado",
  recusado: "Pagamento recusado", estornado: "Pagamento estornado",
};
const falhaConsulta = "Não foi possível atualizar. Os dados exibidos são da última consulta bem-sucedida. Tente novamente.";
const semConexao = "Você está sem conexão. A consulta será retomada quando a conexão voltar.";

function paginaVisivel() {
  // Ler novamente após cada await: o documento pode mudar de estado durante a consulta.
  return document.visibilityState === "visible";
}

function PixPendente({ pix, expiraEm }: { pix: string; expiraEm?: string }) {
  const [aviso, definirAviso] = useState("");
  async function copiar() {
    try {
      await navigator.clipboard.writeText(pix);
      definirAviso("Código Pix copiado.");
    } catch {
      definirAviso("Selecione o código acima e copie manualmente.");
    }
  }
  return <div className={estilos.pix}>
    <p>Copie o código e cole na opção Pix do seu banco.</p>
    <label>Pix Copia e Cola<textarea rows={3} readOnly value={pix} /></label>
    {expiraEm ? <p>Válido até <time dateTime={expiraEm}>{new Date(expiraEm).toLocaleTimeString("pt-BR", {
      hour: "2-digit", minute: "2-digit",
    })}</time>.</p> : null}
    <button type="button" onClick={() => void copiar()}>Copiar código Pix</button>
    {aviso ? <p aria-live="polite">{aviso}</p> : null}
  </div>;
}

export function AcompanhamentoPedido({ codigoPublico }: { codigoPublico: string }) {
  return <ConsultaPedido key={codigoPublico} codigoPublico={codigoPublico} />;
}

function ConsultaPedido({ codigoPublico }: { codigoPublico: string }) {
  const [pedido, definirPedido] = useState<PedidoAcompanhado | null>(null);
  const [consultando, definirConsultando] = useState(true);
  const [problema, definirProblema] = useState("");
  const [ultimaConsulta, definirUltimaConsulta] = useState<Date | null>(null);
  const atualizar = useRef<() => void>(() => {});

  useEffect(() => {
    let ativo = true;
    let encerrado = false;
    let requisicao: AbortController | null = null;
    let proxima: ReturnType<typeof setTimeout> | undefined;

    function suspender() {
      clearTimeout(proxima);
      requisicao?.abort();
      requisicao = null;
    }

    async function consultar(manual = false) {
      if (!ativo || requisicao || (encerrado && !manual)) return;
      clearTimeout(proxima);
      if (!navigator.onLine) {
        definirProblema(semConexao); definirConsultando(false); return;
      }
      if (!paginaVisivel()) return;
      const controle = new AbortController();
      requisicao = controle;
      let expirou = false;
      let intervalo = 15_000;
      const limite = setTimeout(() => { expirou = true; controle.abort(); }, 10_000);
      definirConsultando(true);
      try {
        const atual = await consultarPedidoBh(codigoPublico, controle.signal);
        if (!ativo || controle.signal.aborted) return;
        definirPedido(atual); definirProblema(""); definirUltimaConsulta(new Date());
        encerrado = atual.estado === "concluido" || atual.estado === "cancelado";
      } catch (erro) {
        if (!ativo || (controle.signal.aborted && !expirou)) return;
        if (erro instanceof ErroApi && erro.status === 404) {
          definirPedido(null); definirUltimaConsulta(null); encerrado = true;
          definirProblema("Pedido não encontrado. Confira se você abriu o link completo recebido para BH.");
        } else {
          definirProblema(falhaConsulta);
          intervalo = erro instanceof ErroApi && erro.status === 429 ? 60_000 : 30_000;
        }
      } finally {
        clearTimeout(limite);
        if (ativo && requisicao === controle && (!controle.signal.aborted || expirou)) {
          requisicao = null; definirConsultando(false);
          if (!encerrado && navigator.onLine && paginaVisivel()) {
            proxima = setTimeout(() => void consultar(), intervalo);
          }
        }
      }
    }

    function mudarVisibilidade() {
      if (!paginaVisivel()) { suspender(); definirConsultando(false); }
      else void consultar();
    }
    function desconectar() {
      suspender(); definirConsultando(false); definirProblema(semConexao);
    }
    function reconectar() { void consultar(true); }
    atualizar.current = () => { void consultar(true); };
    void consultar();
    document.addEventListener("visibilitychange", mudarVisibilidade);
    window.addEventListener("offline", desconectar);
    window.addEventListener("online", reconectar);
    return () => {
      ativo = false; suspender();
      document.removeEventListener("visibilitychange", mudarVisibilidade);
      window.removeEventListener("offline", desconectar);
      window.removeEventListener("online", reconectar);
    };
  }, [codigoPublico]);

  const encerrado = pedido?.estado === "concluido" || pedido?.estado === "cancelado";
  return <section className={estilos.acompanhamento} aria-label="Acompanhamento do pedido">
    {pedido ? <>
      <h2 className={estilos.numero}>Pedido {pedido.numero}</h2>
      <p className={estilos.estado} role="status" aria-live="polite">
        {pedido.estado === "pronto" && pedido.tipo_entrega === "retirada" ? "Pronto para retirada" : estados[pedido.estado]}
      </p>
      <p>{pedido.tipo_entrega === "retirada" ? "Retirada na loja" : "Entrega"}</p>
      {pedido.estado === "pronto" && pedido.tipo_entrega === "entrega" ? <p>Seu pedido foi preparado. Aguarde a entrega.</p> : null}
      {pedido.tipo_entrega === "entrega" && pedido.link_rastreio_ifood ? (
        <>
          <p><a className="publico-entrar" href={pedido.link_rastreio_ifood} rel="noreferrer">
            Acompanhar entrega no iFood
          </a></p>
          <p>Confira no rastreio se há um código de entrega. Só informe o código ao entregador quando receber o pedido.</p>
        </>
      ) : null}

      {pedido.pagamento ? <p>{pagamentos[pedido.pagamento.estado]}</p> : null}
      {pedido.estado === "criado" && pedido.pagamento?.estado === "pendente" && pedido.pagamento.pix
        ? <PixPendente pix={pedido.pagamento.pix} expiraEm={pedido.pagamento.expira_em} /> : null}
      {pedido.estado === "criado" && pedido.pagamento?.estado === "pendente" && pedido.pagamento.metodo === "cartao_credito"
        ? <p>Aguarde a confirmação do cartão. O pedido será atualizado assim que o PagBank responder.</p> : null}
      {pedido.pagamento?.simulado === false && (pedido.pagamento.estado === "recusado" || pedido.pagamento.estado === "expirado")
        ? <Link href="/bh">Voltar ao cardápio e refazer o pedido</Link> : null}
      {!encerrado && !pedido.whatsapp_vinculado ? <ReceberNoWhatsapp codigoPublico={codigoPublico} /> : null}
      {process.env.NEXT_PUBLIC_AMBIENTE === "homologacao" && pedido.estado === "criado"
        && pedido.pagamento?.estado === "pendente" && pedido.pagamento.simulado !== false && !pedido.pagamento.pix ? (
        <SimulacaoPagamento codigoPublico={codigoPublico} aoConfirmar={() => atualizar.current()} />
      ) : null}
      {!encerrado && pedido.tempo_estimado_min > 0 ? <p>
        Prazo previsto: {pedido.tempo_estimado_min} minutos. Essa é a estimativa informada na criação do pedido, não o tempo restante.
      </p> : null}
      <dl className={estilos.valores}>
        <div><dt>Produtos</dt><dd>{formatarReais(paraCentavos(pedido.subtotal))}</dd></div>
        {pedido.desconto && paraCentavos(pedido.desconto) > 0 ? <div>
          <dt>{pedido.desconto_primeira_compra ? "Desconto de primeira compra"
            : pedido.cupom_codigo ? `Desconto · ${pedido.cupom_codigo}` : "Desconto"}</dt>
          <dd>−{formatarReais(paraCentavos(pedido.desconto))}</dd>
        </div> : null}
        <div><dt>Taxa de entrega</dt><dd>{formatarReais(paraCentavos(pedido.taxa_entrega))}</dd></div>
        <div className={estilos.total}><dt>Total do pedido</dt><dd>{formatarReais(paraCentavos(pedido.total))}</dd></div>
      </dl>
    </> : consultando ? <p role="status">Consultando seu pedido…</p> : null}
    {problema ? <p className={estilos.aviso} role="alert">{
      problema === falhaConsulta && !pedido ? "Não foi possível consultar seu pedido. Confira sua conexão e tente novamente." : problema
    }</p> : null}
    {ultimaConsulta ? <p className={estilos.atualizacao}>Última consulta: <time dateTime={ultimaConsulta.toISOString()}>
      {ultimaConsulta.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
    </time>.</p> : null}
    <button className="publico-entrar" type="button" disabled={consultando} onClick={() => atualizar.current()}>
      {consultando ? "Consultando…" : "Atualizar pedido"}
    </button>
    {pedido ? <p className={estilos.atualizacao}>{encerrado ? "A atualização automática foi encerrada." : "Atualização automática enquanto houver conexão e esta página estiver visível."}</p> : null}
    <p className={estilos.atualizacao}>Guarde este link. Quem tiver acesso a ele poderá consultar o andamento do pedido.</p>
  </section>;
}
