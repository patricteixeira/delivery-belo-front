"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  consultarSessao,
  sair,
} from "@/dominios/autenticacao/api-autenticacao";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

const nomesPapeis: Record<PapelUnidade, string> = {
  admin_geral: "Administração geral",
  gerente_unidade: "Gerente de unidade",
  atendente: "Atendimento",
};

export function PainelSessao() {
  const roteador = useRouter();
  const clienteConsultas = useQueryClient();
  const redirecionamentoIniciado = useRef(false);
  const [sessaoEncerrada, setSessaoEncerrada] = useState(false);
  const consultaSessao = useQuery({
    queryKey: ["sessao"],
    queryFn: consultarSessao,
    enabled: !sessaoEncerrada,
  });
  const mutacaoSaida = useMutation({
    mutationFn: sair,
    onSuccess: () => {
      setSessaoEncerrada(true);
    },
  });

  const sessaoExpirada =
    consultaSessao.error instanceof ErroApi &&
    consultaSessao.error.codigo === "NAO_AUTENTICADO";

  useEffect(() => {
    if (sessaoExpirada && !redirecionamentoIniciado.current) {
      redirecionamentoIniciado.current = true;
      clienteConsultas.clear();
      roteador.replace(
        "/administracao/entrar?retorno=%2Fadministracao",
      );
    }
  }, [clienteConsultas, roteador, sessaoExpirada]);

  useEffect(() => {
    if (sessaoEncerrada) {
      clienteConsultas.clear();
      roteador.replace("/administracao/entrar?saida=confirmada");
    }
  }, [clienteConsultas, roteador, sessaoEncerrada]);

  if (consultaSessao.isPending || sessaoExpirada) {
    return (
      <main className="pagina-retomada">
        <p className="marca marca--retomada">Belô Café</p>
        <div className="pulso-retomada" aria-hidden="true" />
        <p role="status">Retomando sua sessão…</p>
      </main>
    );
  }

  if (consultaSessao.error) {
    const semPermissao =
      consultaSessao.error instanceof ErroApi &&
      consultaSessao.error.codigo === "SEM_PERMISSAO";

    return (
      <main className="pagina-estado-sessao">
        <p className="marca">Belô Café</p>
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
              onClick={() => void consultaSessao.refetch()}
            >
              <span>Tentar novamente</span>
              <span aria-hidden="true">↻</span>
            </button>
          ) : null}
        </section>
      </main>
    );
  }

  const sessao = consultaSessao.data;
  const primeiroNome = sessao.usuario.nome_completo.trim() || sessao.usuario.nome_usuario;

  return (
    <main className="pagina-sessao">
      <header className="cabecalho-sessao">
        <div>
          <p className="marca">Belô Café</p>
          <p className="marca-contexto marca-contexto--horizontal">
            Sistema de operação
          </p>
        </div>
        <button
          className="botao-saida"
          type="button"
          disabled={mutacaoSaida.isPending}
          onClick={() => mutacaoSaida.mutate()}
        >
          {mutacaoSaida.isPending
            ? "Saindo…"
            : mutacaoSaida.isError
              ? "Tentar sair novamente"
              : "Sair"}
        </button>
      </header>

      <section className="abertura-sessao" aria-labelledby="titulo-sessao">
        <p className="rotulo-marco">Sessão confirmada</p>
        <h1 id="titulo-sessao">Olá, {primeiroNome}</h1>
        <p>
          Seu contexto de trabalho foi retomado diretamente da API. Escolha e
          navegação por unidade entram no próximo marco.
        </p>
      </section>

      <section className="unidades-sessao" aria-labelledby="titulo-unidades">
        <div className="cabecalho-secao">
          <h2 id="titulo-unidades">Unidades vinculadas</h2>
          <span>{String(sessao.unidades.length).padStart(2, "0")}</span>
        </div>
        {sessao.unidades.length ? (
          <ul>
            {sessao.unidades.map((unidade, indice) => (
              <li key={unidade.slug}>
                <span className="indice-unidade">
                  {String(indice + 1).padStart(2, "0")}
                </span>
                <strong>{unidade.nome}</strong>
                <span>{nomesPapeis[unidade.papel]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="estado-vazio">
            Nenhuma unidade ativa está vinculada à sua conta.
          </p>
        )}
      </section>

      {mutacaoSaida.isError ? (
        <div
          className="mensagem-erro mensagem-erro--saida"
          role="alert"
          aria-label="Não foi possível sair"
        >
          <strong>Não foi possível confirmar a saída.</strong>
          <span>Sua sessão ainda pode estar ativa. Tente novamente.</span>
        </div>
      ) : null}

      <footer className="rodape-painel">
        <p>Belô Delivery</p>
        <p>Dados de sessão somente em memória.</p>
      </footer>
    </main>
  );
}
