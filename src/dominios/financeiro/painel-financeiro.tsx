"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  consultarFinanceiro,
  periodoValido,
  type PeriodoFinanceiro,
} from "@/dominios/financeiro/api-financeiro";
import {
  DetalhesFinanceiros,
  ResumoDoFinanceiro,
} from "@/dominios/financeiro/resultados-financeiros";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAdministrarUnidade } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

import estilos from "./painel-financeiro.module.css";

interface Propriedades {
  periodo: PeriodoFinanceiro;
  comparativo: boolean;
}

export function PainelFinanceiro({ periodo, comparativo }: Propriedades) {
  const unidade = useUnidadeAtual();
  if (!podeAdministrarUnidade(unidade.papel)) {
    return (
      <section role="alert">
        <h2>Financeiro reservado à gestão</h2>
        <p>Este relatório exige vínculo de gerente ou administrador.</p>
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
      key={`${unidade.slug}-${periodo.inicio}-${periodo.fim}-${comparativo}`}
      periodo={periodo}
      comparativo={comparativo}
    />
  );
}

function ConsultaFinanceira({ periodo, comparativo }: Propriedades) {
  const unidade = useUnidadeAtual();
  const roteador = useRouter();
  const cliente = useQueryClient();
  const redirecionou = useRef(false);
  const [rascunho, definirRascunho] = useState(periodo);
  const [erroPeriodo, definirErroPeriodo] = useState("");
  const caminho = `/administracao/${unidade.slug}/financeiro`;
  const parametros = new URLSearchParams(periodo);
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
    const novosParametros = new URLSearchParams(rascunho);
    if (comparativo) novosParametros.set("visao", "comparativo");
    roteador.replace(`${caminho}?${novosParametros}`, { scroll: false });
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
          href={`${caminho}?${new URLSearchParams(periodo)}`}
          aria-current={!comparativo ? "page" : undefined}
        >
          Esta unidade
        </Link>
        {unidade.papel === "admin_geral" ? (
          <Link
            href={`${caminho}?${new URLSearchParams(periodo)}&visao=comparativo`}
            aria-current={comparativo ? "page" : undefined}
          >
            Comparar unidades
          </Link>
        ) : null}
      </nav>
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
            type="date"
            required
            value={rascunho.inicio}
            onChange={(evento) =>
              definirRascunho({ ...rascunho, inicio: evento.target.value })
            }
            aria-describedby={erroPeriodo ? "erro-periodo" : undefined}
          />
        </label>
        <label>
          Até
          <input
            type="date"
            required
            value={rascunho.fim}
            onChange={(evento) =>
              definirRascunho({ ...rascunho, fim: evento.target.value })
            }
            aria-describedby={erroPeriodo ? "erro-periodo" : undefined}
          />
        </label>
        <button type="submit">Aplicar período</button>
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
