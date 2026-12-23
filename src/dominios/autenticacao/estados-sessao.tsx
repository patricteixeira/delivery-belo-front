"use client";

import { MarcaBelo } from "@/dominios/unidades/marca-belo";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import type { ContextoSessao } from "@/dominios/autenticacao/tipos";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

export function EstadoRetomadaSessao() {
  return (
    <main
      id="conteudo-principal"
      className="pagina-retomada"
      tabIndex={-1}
    >
      <p className="marca marca--retomada"><MarcaBelo /></p>
      <div className="pulso-retomada" aria-hidden="true" />
      <p role="status">Retomando sua sessão…</p>
    </main>
  );
}

interface PropriedadesEstadoErroSessao {
  consulta: UseQueryResult<ContextoSessao, Error>;
}

export function EstadoErroSessao({ consulta }: PropriedadesEstadoErroSessao) {
  const semPermissao =
    consulta.error instanceof ErroApi &&
    consulta.error.codigo === "SEM_PERMISSAO";

  return (
    <main
      id="conteudo-principal"
      className="pagina-estado-sessao"
      tabIndex={-1}
    >
      <p className="marca"><MarcaBelo /></p>
      <section
        className="cartao-estado"
        role="alert"
        aria-label={semPermissao ? "Acesso restrito" : "Falha de conexão"}
      >
        <p className="rotulo-marco">
          {semPermissao ? "Acesso restrito" : "Sessão interrompida"}
        </p>
        <h1>
          {semPermissao
            ? "Esta área não está disponível."
            : "Não foi possível retomar o painel."}
        </h1>
        <p>
          {semPermissao
            ? "Sua sessão continua ativa; nenhuma permissão foi presumida."
            : "A conexão falhou antes de confirmar sua sessão."}
        </p>
        {!semPermissao ? (
          <button
            className="botao-principal"
            type="button"
            onClick={() => void consulta.refetch()}
          >
            <span>Tentar novamente</span>
            <span aria-hidden="true">↻</span>
          </button>
        ) : null}
      </section>
    </main>
  );
}

interface PropriedadesSaidaSessao {
  mutacao: UseMutationResult<void, Error, void, unknown>;
}

export function BotaoSaidaSessao({ mutacao }: PropriedadesSaidaSessao) {
  return (
    <button
      className="botao-saida"
      type="button"
      disabled={mutacao.isPending}
      onClick={() => mutacao.mutate()}
    >
      {mutacao.isPending
        ? "Saindo…"
        : mutacao.isError
          ? "Tentar sair novamente"
          : "Sair"}
    </button>
  );
}

export function ErroSaidaSessao({ mutacao }: PropriedadesSaidaSessao) {
  if (!mutacao.isError) {
    return null;
  }

  return (
    <div
      className="mensagem-erro mensagem-erro--saida"
      role="alert"
      aria-label="Não foi possível sair"
    >
      <strong>Não foi possível confirmar a saída.</strong>
      <span>Sua sessão ainda pode estar ativa. Tente novamente.</span>
    </div>
  );
}
