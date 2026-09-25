"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import {
  consultarFinanceiro,
  periodoValido,
  type PeriodoFinanceiro,
} from "@/dominios/financeiro/api-financeiro";
import {
  DetalhesFinanceiros,
  ResumoDoFinanceiro,
} from "@/dominios/financeiro/resultados-financeiros";
import {
  atalhosFinanceiros,
  calcularPeriodoRapido,
  type AtalhoFinanceiro,
} from "@/dominios/financeiro/atalhos-periodo";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAcessarFinanceiro } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

import estilos from "./painel-financeiro.module.css";

interface Propriedades {
  periodo: PeriodoFinanceiro;
  comparativo: boolean;
  hoje: string;
  atalho?: AtalhoFinanceiro;
}

export function PainelFinanceiro({
  periodo,
  comparativo,
  hoje,
  atalho,
}: Propriedades) {
  const unidade = useUnidadeAtual();
  if (!podeAcessarFinanceiro(unidade.papel, unidade.slug)) {
    return (
      <section role="alert">
        <h2>Financeiro reservado à gestão</h2>
        <p>{unidade.slug === "bh" ? "Este relatório exige vínculo de administrador geral." : "Este relatório exige vínculo de gerente ou administrador."}</p>
      </section>
    );
  }
  if (comparativo && unidade.papel !== "admin_geral") {
    return (
      <section role="alert">
        <h2>Comparativo restrito</h2>
        <p>A comparação exige vínculo de administrador geral.</p>
        <Link href={`/administracao/${unidade.slug}/financeiro`}>
          Ver financeiro desta unidade
        </Link>
      </section>
    );
  }
  return (
    <ConsultaFinanceira
      key={`${unidade.slug}-${periodo.inicio}-${periodo.fim}-${comparativo}-${atalho}`}
      periodo={periodo}
      comparativo={comparativo}
      hoje={hoje}
      atalho={atalho}
    />
  );
}

function ConsultaFinanceira({
  periodo,
  comparativo,
  hoje,
  atalho,
}: Propriedades) {
  const unidade = useUnidadeAtual();
  const roteador = useRouter();
  const cliente = useQueryClient();
  const redirecionou = useRef(false);
  const [rascunho, definirRascunho] = useState(periodo);
  const [atalhoRascunho, definirAtalhoRascunho] = useState(atalho);
  const campoInicio = useRef<HTMLInputElement>(null);
  const [aplicandoPeriodo, iniciarAplicacao] = useTransition();
  const [erroPeriodo, definirErroPeriodo] = useState("");
  const caminho = `/administracao/${unidade.slug}/financeiro`;
  const parametrosPeriodo = new URLSearchParams(periodo);
  if (atalho) parametrosPeriodo.set("atalho", atalho);
  const parametros = new URLSearchParams(parametrosPeriodo);
  if (comparativo) parametros.set("visao", "comparativo");
  const retorno = `${caminho}?${parametros}`;
  const intervaloValido = periodoValido(periodo);
  const consulta = useQuery({
    queryKey: [
      "financeiro",
      unidade.slug,
      comparativo,
      periodo.inicio,
      periodo.fim,
    ],
    queryFn: ({ signal }) =>
      consultarFinanceiro(unidade.slug, periodo, comparativo, signal),
    enabled: intervaloValido,
    gcTime: 0,
  });
  const expirou =
    consulta.error instanceof ErroApi && consulta.error.status === 401;
  useEffect(() => {
    if (expirou && !redirecionou.current) {
      redirecionou.current = true;
      cliente.clear();
      roteador.replace(
        `/administracao/entrar?retorno=${encodeURIComponent(retorno)}`,
      );
    }
  }, [cliente, expirou, retorno, roteador]);

  function aplicar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!periodoValido(rascunho)) {
      definirErroPeriodo(
        "Informe um período de 1 a 366 dias, com início anterior ou igual ao fim.",
      );
      return;
    }
    definirErroPeriodo("");
    navegarParaPeriodo(rascunho, atalhoRascunho);
  }

  function navegarParaPeriodo(
    novoPeriodo: PeriodoFinanceiro,
    novoAtalho?: AtalhoFinanceiro,
  ) {
    definirRascunho(novoPeriodo);
    definirAtalhoRascunho(novoAtalho);
    definirErroPeriodo("");
    const novosParametros = new URLSearchParams(novoPeriodo);
    if (novoAtalho) novosParametros.set("atalho", novoAtalho);
    if (comparativo) novosParametros.set("visao", "comparativo");
    iniciarAplicacao(() =>
      roteador.replace(`${caminho}?${novosParametros}`, { scroll: false }),
    );
  }

  return (
    <div className={estilos.painel}>
      <header className={estilos.abertura}>
        <div>
          <p className="rotulo-marco">Gestão · 05</p>
          <h2>
            Financeiro<span aria-hidden="true">.</span>
          </h2>
          <p>As vendas da casa, em perspectiva.</p>
        </div>
        <button
          type="button"
          onClick={() => void consulta.refetch()}
          disabled={consulta.isFetching || !intervaloValido}
        >
          Atualizar dados
        </button>
      </header>
      <nav className={estilos.visoes} aria-label="Visão financeira">
        <Link
          href={`${caminho}?${parametrosPeriodo}`}
          aria-current={!comparativo ? "page" : undefined}
        >
          Esta unidade
        </Link>
        {unidade.papel === "admin_geral" ? (
          <Link
            href={`${caminho}?${parametrosPeriodo}&visao=comparativo`}
            aria-current={comparativo ? "page" : undefined}
          >
            Comparar unidades
          </Link>
        ) : null}
      </nav>
      <fieldset
        className={estilos.atalhos}
        disabled={aplicandoPeriodo}
        aria-describedby="orientacao-atalhos"
      >
        <legend>Atalhos do período</legend>
        <div>
          {atalhosFinanceiros.map((opcao) => (
            <button
              key={opcao.valor}
              type="button"
              aria-pressed={atalhoRascunho === opcao.valor}
              onClick={() =>
                navegarParaPeriodo(
                  calcularPeriodoRapido(opcao.valor, hoje),
                  opcao.valor,
                )
              }
            >
              {opcao.rotulo}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={!atalhoRascunho}
            onClick={() => {
              definirAtalhoRascunho(undefined);
              campoInicio.current?.focus();
            }}
          >
            Personalizado
          </button>
        </div>
      </fieldset>
      <p className={estilos.orientacaoAtalhos} id="orientacao-atalhos">
        Atalhos consultam o período atual até hoje. Semana de segunda a domingo;
        demais períodos seguem o calendário. Para outras datas, personalize
        abaixo.
      </p>
      {aplicandoPeriodo ? <p role="status">Aplicando período…</p> : null}
      <form
        aria-label="Período do relatório"
        className={estilos.filtros}
        onSubmit={aplicar}
        noValidate
      >
        <p>
          Período de aprovação
          <br />
          <span>Inclui as duas datas</span>
        </p>
        <label>
          De
          <input
            ref={campoInicio}
            type="date"
            required
            disabled={aplicandoPeriodo}
            value={rascunho.inicio}
            onChange={(evento) => {
              definirRascunho({ ...rascunho, inicio: evento.target.value });
              definirAtalhoRascunho(undefined);
            }}
            aria-describedby={erroPeriodo ? "erro-periodo" : undefined}
          />
        </label>
        <label>
          Até
          <input
            type="date"
            required
            disabled={aplicandoPeriodo}
            value={rascunho.fim}
            onChange={(evento) => {
              definirRascunho({ ...rascunho, fim: evento.target.value });
              definirAtalhoRascunho(undefined);
            }}
            aria-describedby={erroPeriodo ? "erro-periodo" : undefined}
          />
        </label>
        <button type="submit" disabled={aplicandoPeriodo}>
          Aplicar período
        </button>
      </form>
      {erroPeriodo ? (
        <p role="alert" id="erro-periodo">
          {erroPeriodo}
        </p>
      ) : null}
      {!intervaloValido ? (
        <p role="alert">
          O período da URL é inválido. Escolha de 1 a 366 dias para consultar.
        </p>
      ) : null}
      {intervaloValido && (consulta.isPending || expirou) ? (
        <p role="status">Consultando o financeiro…</p>
      ) : null}
      {consulta.error && !expirou ? (
        <section role="alert" className={estilos.aviso}>
          <h3>
            {consulta.error instanceof ErroApi && consulta.error.status === 403
              ? "Seu acesso a este relatório não está disponível."
              : "Não foi possível carregar o financeiro."}
          </h3>
          <p>
            Nenhum número desta consulta será exibido até a leitura ser
            confirmada.
          </p>
          <button
            type="button"
            onClick={() => void consulta.refetch()}
            disabled={consulta.isFetching}
          >
            Tentar novamente
          </button>
        </section>
      ) : null}
      {consulta.data && !consulta.error && intervaloValido ? (
        <>
          <p role="status" className={estilos.sincronizacao}>
            {consulta.isFetching
              ? "Atualizando valores…"
              : `Consulta atualizada às ${new Date(consulta.dataUpdatedAt).toLocaleTimeString("pt-BR")}.`}
          </p>
          {consulta.data.dados_simulados ? (
            <p className={estilos.aviso}>
              Ambiente de testes: os valores são simulados.
            </p>
          ) : null}
          <ResumoDoFinanceiro resumo={consulta.data.resumo} />
          <p className={estilos.regra}>
            Vendas pela data de aprovação, no fuso de cada unidade. Estornos
            destas vendas já estão excluídos do faturamento confirmado, mesmo
            quando realizados depois do período.
          </p>
          {!consulta.data.resumo.pedidos_validos ? (
            <p className={estilos.vazio}>
              Nenhuma venda confirmada neste período.
            </p>
          ) : null}
          <DetalhesFinanceiros dados={consulta.data} />
          <footer className={estilos.rodape}>
            Valores das vendas registradas. Taxas do provedor, repasses,
            despesas e lucro não compõem este relatório.
          </footer>
        </>
      ) : null}
    </div>
  );
}
