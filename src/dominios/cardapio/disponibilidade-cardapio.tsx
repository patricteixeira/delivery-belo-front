"use client";

import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { CardapioAdministrativo, ProdutoCardapio } from "./tipos";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";

export function consultarDisponibilidade(slug: string) {
  return clienteApi.solicitar<CardapioAdministrativo>(`/api/administracao/unidades/${encodeURIComponent(slug)}/disponibilidade-cardapio/`);
}

export function DisponibilidadeCardapio() {
  const unidade = useUnidadeAtual();
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const [busca, definirBusca] = useState("");
  const online = useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline(), () => true);
  const chave = ["disponibilidade-cardapio", unidade.slug];
  const consulta = useQuery({ queryKey: chave, queryFn: () => consultarDisponibilidade(unidade.slug), refetchInterval: 10_000 });
  const mutacao = useMutation({
    mutationFn: (produto: ProdutoCardapio) => clienteApi.solicitar(
      `/api/administracao/unidades/${encodeURIComponent(unidade.slug)}/produtos/${produto.id}/disponibilidade/`,
      { metodo: "PATCH", corpo: { disponivel: !produto.disponivel } },
    ),
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: chave }),
  });
  const erro = mutacao.error ?? consulta.error;
  useEffect(() => {
    if (erro instanceof ErroApi && erro.status === 401) {
      clienteConsultas.clear();
      roteador.replace(`/administracao/entrar?retorno=${encodeURIComponent(`/administracao/${unidade.slug}/cozinha`)}`);
    }
  }, [erro, clienteConsultas, roteador, unidade.slug]);

  return <section className="disponibilidade-cozinha" aria-label="Cardápio disponível">
    <h2>Cardápio disponível</h2>
    <p>Bloqueie o que acabou e libere quando estiver disponível novamente.</p>
    <label htmlFor="buscar-disponibilidade">Buscar produto</label>
    <input id="buscar-disponibilidade" type="search" value={busca} onChange={evento => definirBusca(evento.target.value)} />
    {!online ? <p role="status">Sem conexão. Aguarde para alterar a disponibilidade.</p> : null}
    {consulta.isPending ? <p role="status">Consultando o cardápio…</p> : null}
    {erro ? <p role="alert">{erro instanceof ErroApi ? erro.mensagem : "Não foi possível consultar ou alterar o cardápio."} <button type="button" onClick={() => { mutacao.reset(); void consulta.refetch(); }}>Tentar novamente</button></p> : null}
    {consulta.data?.categorias.filter(categoria => categoria.ativo).map(categoria => {
      const produtos = categoria.produtos.filter(produto => produto.ativo && produto.nome.toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR")));
      return produtos.length ? <section key={categoria.id} aria-label={categoria.nome}>
        <h3>{categoria.nome}</h3>
        <ul>{produtos.map(produto => <li key={produto.id}>
          <div><strong>{produto.nome}</strong><span>{produto.disponivel ? "Disponível" : "Bloqueado"}</span></div>
          <button type="button" aria-label={`${produto.disponivel ? "Bloquear" : "Liberar"} ${produto.nome}`} disabled={!online || mutacao.isPending || consulta.isError} onClick={() => mutacao.mutate(produto)}>{mutacao.isPending && mutacao.variables?.id === produto.id ? "Salvando…" : produto.disponivel ? "Bloquear" : "Liberar"}</button>
        </li>)}</ul>
      </section> : null;
    })}
  </section>;
}
