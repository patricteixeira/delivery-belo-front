"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { consultarConfiguracaoProducao, salvarConfiguracaoProducao, type ConfiguracaoProducao } from "./api-producao";

export function useConfiguracaoProducao(slug: string) {
  return useQuery({ queryKey: ["configuracao-producao", slug], queryFn: () => consultarConfiguracaoProducao(slug), refetchInterval: 10_000 });
}

export function ConfiguracaoProducaoCozinha() {
  const unidade = useUnidadeAtual();
  const consulta = useConfiguracaoProducao(unidade.slug);
  const cliente = useQueryClient();
  const [rascunho, definirRascunho] = useState<Partial<ConfiguracaoProducao>>();
  const mutacao = useMutation({
    mutationFn: (alteracoes: Partial<ConfiguracaoProducao>) => salvarConfiguracaoProducao(unidade.slug, alteracoes),
    onSuccess: (dados) => {
      cliente.setQueryData(["configuracao-producao", unidade.slug], dados);
      definirRascunho(undefined);
    },
  });
  const dados = consulta.data ? { ...consulta.data, ...rascunho } : undefined;
  const gestor = unidade.papel !== "atendente";

  return <section className="controle-impressao" aria-label="Operação da cozinha">
    <h3>Operação da cozinha</h3>
    {consulta.isError ? <p role="alert">Não foi possível consultar a operação da cozinha.</p> : null}
    {dados ? <>
      <p>{dados.aceite_automatico
        ? dados.impressao_automatica ? "Pagamento aprovado → aceite automático → impressão automática → preparo." : "Pedidos pagos entram em preparo com a impressão automática desativada."
        : "Pedidos pagos aguardam o aceite da equipe."}</p>
      <form onSubmit={(evento) => { evento.preventDefault(); if (rascunho) mutacao.mutate(rascunho); }}>
        {gestor && <label><input type="checkbox" checked={!dados.aceite_automatico} disabled={mutacao.isPending || consulta.isError} onChange={(evento) => definirRascunho({ ...rascunho, aceite_automatico: !evento.target.checked })} />Exigir aceite manual</label>}
        <label><input type="checkbox" checked={dados.impressao_automatica} disabled={mutacao.isPending || consulta.isError} onChange={(evento) => definirRascunho({ ...rascunho, impressao_automatica: evento.target.checked })} />Imprimir automaticamente na cozinha</label>
        {!dados.impressao_automatica && <p>Com a impressão desligada, use Iniciar preparo nos pedidos que aguardavam comanda. Ligue novamente quando a impressora voltar.</p>}
        <button type="submit" disabled={!rascunho || mutacao.isPending || consulta.isError || (typeof navigator !== "undefined" && !navigator.onLine)}>Salvar operação da cozinha</button>
        {mutacao.isSuccess ? <p role="status">Operação da cozinha atualizada.</p> : null}
        {mutacao.isError ? <p role="alert">Não foi possível salvar. Seu ajuste foi preservado.</p> : null}
      </form>
    </> : null}
    <Link href={`/administracao/${unidade.slug}/cozinha`}>Abrir estação da cozinha</Link>
    <p>Deixe a estação aberta no computador da Epson. Os demais painéis acompanham a fila.</p>
  </section>;
}
