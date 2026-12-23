"use client";

import { MarcaBelo } from "@/dominios/unidades/marca-belo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  BotaoSaidaSessao,
  ErroSaidaSessao,
  EstadoErroSessao,
  EstadoRetomadaSessao,
} from "@/dominios/autenticacao/estados-sessao";
import { useSessaoAdministrativa } from "@/dominios/autenticacao/usar-sessao-administrativa";
import { inicioDaUnidade, nomesPapeis } from "@/dominios/unidades/rotulos-unidade";

export function PortaAdministracao() {
  const roteador = useRouter();
  const destinoIniciado = useRef(false);
  const { consultaSessao, mutacaoSaida, sessaoExpirada } =
    useSessaoAdministrativa("/administracao");
  const unidadeUnica =
    consultaSessao.data?.unidades.length === 1
      ? consultaSessao.data.unidades[0]
      : undefined;

  useEffect(() => {
    if (unidadeUnica && !destinoIniciado.current) {
      destinoIniciado.current = true;
      roteador.replace(inicioDaUnidade(unidadeUnica));
    }
  }, [roteador, unidadeUnica]);

  if (consultaSessao.isPending || sessaoExpirada || unidadeUnica) {
    return <EstadoRetomadaSessao />;
  }

  if (consultaSessao.error) {
    return <EstadoErroSessao consulta={consultaSessao} />;
  }

  const sessao = consultaSessao.data;

  if (!sessao.unidades.length) {
    return (
      <main
        id="conteudo-principal"
        className="pagina-sem-unidade"
        tabIndex={-1}
      >
        <header className="cabecalho-sessao">
          <div>
            <p className="marca"><MarcaBelo /></p>
            <p className="marca-contexto marca-contexto--horizontal">
              Sistema de operação
            </p>
          </div>
          <BotaoSaidaSessao mutacao={mutacaoSaida} />
        </header>
        <section className="cartao-estado cartao-estado--sem-unidade">
          <p className="rotulo-marco">Contexto indisponível</p>
          <h1>Nenhuma unidade disponível</h1>
          <p>
            Sua conta está ativa, mas não possui vínculo operacional vigente.
            Procure a administração responsável antes de iniciar o turno.
          </p>
        </section>
        <ErroSaidaSessao mutacao={mutacaoSaida} />
      </main>
    );
  }

  return (
    <main
      id="conteudo-principal"
      className="pagina-escolha-unidade"
      tabIndex={-1}
    >
      <header className="cabecalho-sessao">
        <div>
          <p className="marca"><MarcaBelo /></p>
          <p className="marca-contexto marca-contexto--horizontal">
            Sistema de operação
          </p>
        </div>
        <BotaoSaidaSessao mutacao={mutacaoSaida} />
      </header>

      <section className="abertura-escolha" aria-labelledby="titulo-escolha-unidade">
        <p className="rotulo-marco">Início do turno</p>
        <h1 id="titulo-escolha-unidade">Escolha a unidade</h1>
        <p>
          Cada unidade mantém sua própria operação. A escolha define a URL,
          as permissões e todo o contexto visual deste turno.
        </p>
      </section>

      <section className="lista-escolha-unidade" aria-label="Unidades disponíveis">
        <p className="legenda-lista">
          {sessao.unidades.length.toString().padStart(2, "0")} vínculos ativos
        </p>
        <ul>
          {sessao.unidades.map((unidade, indice) => (
            <li key={unidade.slug}>
              <Link
                href={inicioDaUnidade(unidade)}
                aria-label={`${unidade.nome}. ${nomesPapeis[unidade.papel]}`}
              >
                <span className="indice-unidade">
                  {String(indice + 1).padStart(2, "0")}
                </span>
                <span className="nome-escolha-unidade">{unidade.nome}</span>
                <span className="papel-escolha-unidade">
                  {nomesPapeis[unidade.papel]}
                </span>
                <span className="seta-escolha" aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ErroSaidaSessao mutacao={mutacaoSaida} />
      <footer className="rodape-painel">
        <p>Belô Delivery</p>
        <p>Uma unidade por vez. Nenhum contexto misturado.</p>
      </footer>
    </main>
  );
}
