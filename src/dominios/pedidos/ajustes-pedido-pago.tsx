"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { consultarDisponibilidade } from "@/dominios/cardapio/disponibilidade-cardapio";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import type { PedidoAdministrativo } from "./tipos";

export function AjustesPedidoPago({ pedido, slug, online, aoAtualizar }: {
  pedido: PedidoAdministrativo; slug: string; online: boolean; aoAtualizar: (pedido: PedidoAdministrativo) => void;
}) {
  const [aberto, definirAberto] = useState(false);
  const [tipo, definirTipo] = useState<"troca" | "devolucao">("troca");
  const itens = pedido.itens.filter(item => item.ajuste?.tipo !== "devolucao");
  const [itemId, definirItemId] = useState(itens[0]?.id ?? 0);
  const [produtoId, definirProdutoId] = useState("");
  const [adicionais, definirAdicionais] = useState<number[]>([]);
  const [motivo, definirMotivo] = useState("");
  const [contato, definirContato] = useState(false);
  const [erroLocal, definirErroLocal] = useState("");
  const [resultado, definirResultado] = useState("");
  const autorizacao = useRef({ assinatura: "", chave: "" });
  const roteador = useRouter();
  const catalogo = useQuery({ queryKey: ["disponibilidade-cardapio", slug], queryFn: () => consultarDisponibilidade(slug), enabled: aberto && tipo === "troca" });
  const categorias = catalogo.data?.categorias.filter(categoria => categoria.ativo) ?? [];
  const produtos = categorias.flatMap(categoria => categoria.produtos).filter(produto => produto.ativo && produto.disponivel);
  const produto = produtos.find(produto => produto.id === Number(produtoId));
  const mutacao = useMutation({
    mutationFn: (entrada: { tipo: string; motivo: string; contato_confirmado: boolean; produto_id?: number; adicionais_ids: number[]; chave: string }) => clienteApi.solicitar<PedidoAdministrativo>(
      `/api/administracao/unidades/${encodeURIComponent(slug)}/pedidos/${pedido.id}/itens/${itemId}/ajustar/`,
      { metodo: "POST", corpo: entrada },
    ),
    onSuccess: atualizado => {
      aoAtualizar(atualizado);
      definirAberto(false);
      definirResultado(tipo === "troca" ? "Troca registrada. A cozinha receberá a comanda atualizada." : "Devolução solicitada. Aguarde a confirmação do provedor.");
    },
    onError: erro => {
      if (erro instanceof ErroApi && erro.status === 401) roteador.replace(`/administracao/entrar?retorno=${encodeURIComponent(`/administracao/${slug}/pedidos`)}`);
    },
  });

  function confirmar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!contato) { definirErroLocal("Confirme o acordo com o cliente antes de continuar."); return; }
    if (!motivo.trim()) { definirErroLocal("Registre o motivo e o acordo com o cliente."); return; }
    if (tipo === "troca" && !produto) { definirErroLocal("Escolha um produto disponível para substituir o item."); return; }
    definirErroLocal("");
    const dados = { tipo, motivo: motivo.trim(), contato_confirmado: contato, adicionais_ids: tipo === "troca" ? adicionais : [], ...(tipo === "troca" ? { produto_id: Number(produtoId) } : {}) };
    const assinatura = JSON.stringify({ itemId, ...dados });
    if (autorizacao.current.assinatura !== assinatura) autorizacao.current = { assinatura, chave: crypto.randomUUID() };
    mutacao.mutate({ ...dados, chave: autorizacao.current.chave });
  }
  const erro = erroLocal || (mutacao.error instanceof ErroApi ? mutacao.error.mensagem : mutacao.error ? "Não foi possível registrar. Confira o pedido e tente novamente." : "");
  const bloqueado = !online || mutacao.isPending;
  return <div className="ajustes-pedido-pago">
    {resultado ? <p role="status">{resultado}</p> : null}
    {pedido.devolucoes?.map(devolucao => <p key={devolucao.id}>Devolução de {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(devolucao.valor))}: {devolucao.estado === "concluida" ? "confirmada pelo provedor" : "aguardando o provedor"}{devolucao.dados_simulados ? " · simulação, sem transferência real" : ""}.</p>)}
    {!aberto && itens.length ? <button type="button" className="acao-secundaria-pedido" disabled={!online} onClick={() => { definirItemId(itens[0]!.id); definirAberto(true); definirContato(false); definirMotivo(""); definirErroLocal(""); mutacao.reset(); }}>Trocar item ou devolver pagamento</button> : null}
    {aberto ? <form onSubmit={confirmar} noValidate aria-label={`Ajustar pedido ${pedido.numero}`}>
      <h4>Troca ou devolução · {pedido.numero}</h4>
      <p>Entre em contato com <a href={`tel:${pedido.cliente.telefone}`}>{pedido.cliente.nome}</a> e combine a solução antes de confirmar.</p>
      <label htmlFor={`item-ajuste-${pedido.id}`}>Item do pedido</label>
      <select id={`item-ajuste-${pedido.id}`} value={itemId} disabled={bloqueado} onChange={evento => definirItemId(Number(evento.target.value))}>{itens.map(item => <option key={item.id} value={item.id}>{item.quantidade} × {item.nome}</option>)}</select>
      <fieldset disabled={bloqueado}><legend>Solução combinada</legend>
        <label><input type="radio" name={`solucao-${pedido.id}`} checked={tipo === "troca"} onChange={() => definirTipo("troca")} />Trocar item</label>
        <label><input type="radio" name={`solucao-${pedido.id}`} checked={tipo === "devolucao"} onChange={() => definirTipo("devolucao")} />Devolver no meio de pagamento original</label>
      </fieldset>
      {tipo === "troca" ? <>
        <p>A troca deve ter o mesmo valor do item, incluindo adicionais e quantidade.</p>
        {catalogo.isPending ? <p role="status">Consultando produtos disponíveis…</p> : null}
        {catalogo.isError ? <p role="alert">Não foi possível consultar o cardápio. <button type="button" onClick={() => void catalogo.refetch()}>Tentar novamente</button></p> : null}
        <label htmlFor={`substituto-${pedido.id}`}>Produto substituto</label>
        <select id={`substituto-${pedido.id}`} value={produtoId} disabled={bloqueado || catalogo.isError || catalogo.isPending} onChange={evento => { definirProdutoId(evento.target.value); definirAdicionais([]); }}><option value="">Escolha o produto</option>{produtos.map(produto => <option key={produto.id} value={produto.id}>{produto.nome}</option>)}</select>
        {produto?.grupos_adicionais.map(grupo => <fieldset key={grupo.id} disabled={bloqueado}><legend>{grupo.nome} · de {grupo.minimo_selecoes} a {grupo.maximo_selecoes} escolhas</legend>{grupo.adicionais.filter(adicional => adicional.disponivel).map(adicional => <label key={adicional.id}><input type="checkbox" checked={adicionais.includes(adicional.id)} onChange={evento => definirAdicionais(evento.target.checked ? [...adicionais, adicional.id] : adicionais.filter(id => id !== adicional.id))} />{adicional.nome} (+ R$ {adicional.acrescimo_preco.replace(".", ",")})</label>)}</fieldset>)}
      </> : <p>O item será retirado do preparo. O servidor calcula o valor pago a devolver. Se todos os itens forem retirados, o pedido será cancelado e o saldo integral devolvido. A devolução só é confirmada após a resposta do provedor.</p>}
      <label htmlFor={`motivo-ajuste-${pedido.id}`}>Motivo e acordo com o cliente</label>
      <textarea id={`motivo-ajuste-${pedido.id}`} maxLength={2000} value={motivo} disabled={bloqueado} onChange={evento => definirMotivo(evento.target.value)} />
      <label><input type="checkbox" checked={contato} disabled={bloqueado} onChange={evento => definirContato(evento.target.checked)} />Conversei com o cliente e confirmei esta solução</label>
      {erro ? <p role="alert">{erro}</p> : null}
      <button type="submit" className="acao-pedido" disabled={bloqueado}>{mutacao.isPending ? "Registrando…" : tipo === "troca" ? "Confirmar troca" : "Solicitar devolução"}</button>
      <button type="button" className="acao-secundaria-pedido" disabled={mutacao.isPending} onClick={() => definirAberto(false)}>Voltar sem alterar</button>
    </form> : null}
  </div>;
}
