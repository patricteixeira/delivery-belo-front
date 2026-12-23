"use client";

import { MarcaBelo } from "@/dominios/unidades/marca-belo";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import {
  BotaoSaidaSessao,
  ErroSaidaSessao,
  EstadoErroSessao,
  EstadoRetomadaSessao,
} from "@/dominios/autenticacao/estados-sessao";
import { useSessaoAdministrativa } from "@/dominios/autenticacao/usar-sessao-administrativa";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import {
  inicioDaUnidade,
  nomesPapeis,
  podeAdministrarUnidade,
} from "@/dominios/unidades/rotulos-unidade";

interface PropriedadesShellAdministrativo {
  slugUnidade: string;
  children: React.ReactNode;
}

function VoltarAoMarketing({ destino }: { destino: string }) {
  const roteador = useRouter();
  useEffect(() => {
    roteador.replace(destino);
  }, [roteador, destino]);
  return <EstadoRetomadaSessao />;
}

export function ShellAdministrativo({
  slugUnidade,
  children,
}: PropriedadesShellAdministrativo) {
  const caminhoAtual = usePathname();
  const retorno = caminhoAtual;
  const { consultaSessao, mutacaoSaida, sessaoExpirada } =
    useSessaoAdministrativa(retorno);

  if (consultaSessao.isPending || sessaoExpirada) {
    return <EstadoRetomadaSessao />;
  }

  if (consultaSessao.error) {
    return <EstadoErroSessao consulta={consultaSessao} />;
  }

  const sessao = consultaSessao.data;
  const unidade = sessao.unidades.find(
    (unidadeVinculada) => unidadeVinculada.slug === slugUnidade,
  );

  if (!unidade) {
    return (
      <main
        id="conteudo-principal"
        className="pagina-unidade-restrita"
        tabIndex={-1}
      >
        <p className="marca"><MarcaBelo /></p>
        <section className="cartao-estado" role="alert" aria-label="Acesso restrito">
          <p className="rotulo-marco">Unidade não autorizada</p>
          <h1>Você não tem acesso a esta unidade</h1>
          <p>
            Nenhum dado foi carregado. Escolha um dos vínculos ativos da sua
            sessão para continuar com segurança.
          </p>
          <div className="atalhos-unidades-permitidas">
            {sessao.unidades.map((unidadePermitida) => (
              <Link
                key={unidadePermitida.slug}
                href={inicioDaUnidade(unidadePermitida)}
              >
                Ir para {unidadePermitida.nome}
              </Link>
            ))}
          </div>
          {!sessao.unidades.length ? (
            <Link className="acao-textual" href="/administracao">
              Voltar ao início do painel
            </Link>
          ) : null}
        </section>
      </main>
    );
  }

  const somenteMarketing = unidade.papel === "marketing";
  if (somenteMarketing && caminhoAtual !== inicioDaUnidade(unidade)) {
    return <VoltarAoMarketing destino={inicioDaUnidade(unidade)} />;
  }

  const permiteAdministracao = podeAdministrarUnidade(unidade.papel);
  // O bot conversa pelo simulador até o número ser vinculado à Meta.
  const simuladorDisponivel = ["homologacao", "desenvolvimento"].includes(
    process.env.NEXT_PUBLIC_AMBIENTE ?? "",
  );
  const caminhoPedidos = `/administracao/${unidade.slug}/pedidos`;
  const caminhoEntrega = `/administracao/${unidade.slug}/configuracao-entrega`;
  const caminhoCardapio = `/administracao/${unidade.slug}/cardapio`;
  const caminhoPerfilPublico = `/administracao/${unidade.slug}/perfil-publico`;
  const caminhoFinanceiro = `/administracao/${unidade.slug}/financeiro`;

  return (
    <div className="shell-administrativo">
      <header className="topo-shell">
        <Link className="marca marca--link" href="/administracao">
          <MarcaBelo />
        </Link>
        <div className="identidade-unidade">
          <p>Unidade em operação</p>
          <h1>{unidade.nome}</h1>
          <span>{nomesPapeis[unidade.papel]}</span>
        </div>
        <BotaoSaidaSessao mutacao={mutacaoSaida} />
      </header>

      <aside className="trilho-shell">
        <p className="marca-contexto marca-contexto--horizontal">
          Sistema de operação
        </p>
        <nav aria-label="Navegação da unidade">
          {somenteMarketing ? (
            <Link href={inicioDaUnidade(unidade)} aria-current="page">
              <span aria-hidden="true">01</span>Marketing
            </Link>
          ) : (
            <>
              <Link
                href={caminhoPedidos}
                aria-current={caminhoAtual === caminhoPedidos ? "page" : undefined}
              >
                <span aria-hidden="true">01</span>
                Pedidos
              </Link>
              {permiteAdministracao ? (
                <>
                  <Link
                    href={caminhoEntrega}
                    aria-current={caminhoAtual === caminhoEntrega ? "page" : undefined}
                  >
                    <span aria-hidden="true">02</span>
                    Entrega
                  </Link>
                  <Link
                    href={caminhoCardapio}
                    aria-current={caminhoAtual === caminhoCardapio ? "page" : undefined}
                  >
                    <span aria-hidden="true">03</span>
                    Cardápio
                  </Link>
                  <Link
                    href={caminhoPerfilPublico}
                    aria-current={
                      caminhoAtual === caminhoPerfilPublico ? "page" : undefined
                    }
                  >
                    <span aria-hidden="true">04</span>
                    Perfil público
                  </Link>
                  <Link href={caminhoFinanceiro} aria-current={caminhoAtual === caminhoFinanceiro ? "page" : undefined}>
                    <span aria-hidden="true">05</span>
                    Financeiro
                  </Link>
                </>
              ) : null}
              {!permiteAdministracao ? <Link href={`/administracao/${unidade.slug}/disponibilidade-cardapio`} aria-current={caminhoAtual.endsWith("/disponibilidade-cardapio") ? "page" : undefined}><span aria-hidden="true">03</span>Cardápio disponível</Link> : null}
              <Link href={`/administracao/${unidade.slug}/historico`} aria-current={caminhoAtual === `/administracao/${unidade.slug}/historico` ? "page" : undefined}>
                <span aria-hidden="true">06</span>
                Histórico
              </Link>
              {permiteAdministracao ? <Link href={`/administracao/${unidade.slug}/marketing`} aria-current={caminhoAtual.endsWith("/marketing") ? "page" : undefined}><span aria-hidden="true">07</span>Marketing</Link> : null}
              {unidade.slug === "bh" && unidade.papel === "admin_geral" ? <Link href="/administracao/bh/auditoria" aria-current={caminhoAtual === "/administracao/bh/auditoria" ? "page" : undefined}><span aria-hidden="true">08</span>Auditoria</Link> : null}
              {unidade.slug === "bh" && permiteAdministracao && simuladorDisponivel ? <Link href="/administracao/bh/simulador-whatsapp" aria-current={caminhoAtual === "/administracao/bh/simulador-whatsapp" ? "page" : undefined}><span aria-hidden="true">09</span>Simulador do WhatsApp</Link> : null}
            </>
          )}
        </nav>
        {sessao.unidades.length > 1 ? (
          <Link className="troca-unidade" href="/administracao">
            Trocar unidade
          </Link>
        ) : null}
      </aside>

      <main
        id="conteudo-principal"
        className="conteudo-shell"
        key={unidade.slug}
        tabIndex={-1}
      >
        <ProvedorUnidadeAtual unidade={unidade}>{children}</ProvedorUnidadeAtual>
      </main>

      <ErroSaidaSessao mutacao={mutacaoSaida} />
    </div>
  );
}
