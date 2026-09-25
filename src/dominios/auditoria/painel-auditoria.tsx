"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./painel-auditoria.module.css";

type Conteudo = Record<string, unknown> | null;
interface Evento { id: number; criado_em: string; ator: string; acao: string; recurso: string; recurso_id: number | null; antes: Conteudo; depois: Conteudo }
interface Resposta { eventos: Evento[]; paginacao: { pagina: number; paginas: number; total: number } }
const acoes: Record<string, string> = { criacao: "Criação", alteracao: "Alteração", exclusao: "Exclusão", emissao_link: "Emissão de link pessoal", alteracao_foto: "Alteração de foto", remocao_foto: "Remoção de foto", configuracao_acesso: "Configuração de acesso", estorno: "Estorno" };
const recursos: Record<string, string> = { categorias: "Categorias", produtos: "Produtos", "grupos-adicionais": "Grupos de adicionais", adicionais: "Adicionais", pedidos: "Pedidos", "configuracao-entrega": "Entrega", "perfil-publico": "Perfil da loja", contas: "Contas", pagamentos: "Pagamentos" };
const rotulo = (chave: string) => ({ preco: "Preço", descricao: "Descrição", nome: "Nome", ator: "Usuário", id: "Identificador", valor_frete: "Valor do frete", criado_em: "Criado em", atualizado_em: "Atualizado em" })[chave] ?? chave.replaceAll("_", " ");

function Valor({ valor }: { valor: unknown }) {
  if (valor === null || valor === undefined) return <>—</>;
  if (typeof valor === "boolean") return <>{valor ? "Sim" : "Não"}</>;
  if (Array.isArray(valor)) return <ul>{valor.map((item, indice) => <li key={indice}><Valor valor={item} /></li>)}</ul>;
  if (typeof valor === "object") return <dl>{Object.entries(valor).map(([chave, item]) => <div key={chave}><dt>{rotulo(chave)}</dt><dd><Valor valor={item} /></dd></div>)}</dl>;
  return <>{String(valor)}</>;
}

export function PainelAuditoria() {
  const unidade = useUnidadeAtual();
  if (unidade.slug !== "bh" || unidade.papel !== "admin_geral") return <section role="alert"><h2>Auditoria restrita</h2><p>Somente a administração geral pode consultar estes registros.</p></section>;
  return <ConsultaAuditoria key={unidade.slug} />;
}

function ConsultaAuditoria() {
  const [filtros, definirFiltros] = useState({ ator: "", acao: "", inicio: "", fim: "" });
  const [aplicados, definirAplicados] = useState(filtros);
  const [pagina, definirPagina] = useState(1);
  const parametros = new URLSearchParams({ pagina: String(pagina) });
  Object.entries(aplicados).forEach(([chave, valor]) => { if (valor) parametros.set(chave, valor); });
  const consulta = useQuery({ queryKey: ["auditoria", "bh", aplicados, pagina], queryFn: ({signal}) => clienteApi.solicitar<Resposta>(`/api/administracao/unidades/bh/auditoria/?${parametros}`, { sinal: signal }), retry: false });
  return <section className={estilos.painel}>
    <header><p className="rotulo-marco">Administração · 07</p><h2>Auditoria</h2><p>Quem alterou, quando e o conteúdo preservado de cada movimentação administrativa.</p></header>
    <form className={estilos.filtros} onSubmit={(evento) => { evento.preventDefault(); definirPagina(1); definirAplicados({...filtros}); }}>
      <label>Usuário<input value={filtros.ator} maxLength={150} onChange={(evento) => definirFiltros({...filtros, ator: evento.target.value})} /></label>
      <label>Ação<select value={filtros.acao} onChange={(evento) => definirFiltros({...filtros, acao: evento.target.value})}><option value="">Todas</option>{Object.entries(acoes).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}</select></label>
      <label>De<input type="date" value={filtros.inicio} onChange={(evento) => definirFiltros({...filtros, inicio: evento.target.value})} /></label>
      <label>Até<input type="date" value={filtros.fim} min={filtros.inicio || undefined} onChange={(evento) => definirFiltros({...filtros, fim: evento.target.value})} /></label>
      <button type="submit">Filtrar</button><button type="button" onClick={() => void consulta.refetch()} disabled={consulta.isFetching}>Atualizar</button>
    </form>
    <p>Os registros começam na ativação desta auditoria. Exclusões e alterações anteriores não são reconstruídas.</p>
    {consulta.isPending ? <p role="status">Consultando os registros…</p> : consulta.error ? <div role="alert"><p>Não foi possível consultar a auditoria.</p>{consulta.error instanceof ErroApi && consulta.error.status === 401 ? <Link href="/administracao/entrar?retorno=%2Fadministracao%2Fbh%2Fauditoria">Entrar novamente</Link> : <button onClick={() => void consulta.refetch()}>Tentar novamente</button>}</div> : <>
      {!consulta.data.eventos.length ? <p>Nenhuma movimentação neste filtro.</p> : <ol className={estilos.eventos}>{consulta.data.eventos.map((evento) => <li key={evento.id}>
        <header><h3>{acoes[evento.acao] ?? evento.acao} · {recursos[evento.recurso] ?? evento.recurso}{evento.recurso_id ? ` #${evento.recurso_id}` : ""}</h3><p><strong>{evento.ator}</strong> · <time dateTime={evento.criado_em}>{new Intl.DateTimeFormat("pt-BR", {dateStyle:"short", timeStyle:"medium", timeZone:"America/Sao_Paulo"}).format(new Date(evento.criado_em))}</time></p></header>
        <details><summary>Ver conteúdo registrado</summary><div className={estilos.comparacao}><section><h4>Antes</h4>{evento.antes ? <Valor valor={evento.antes} /> : <p>Registro ainda não existia</p>}</section><section><h4>Depois</h4>{evento.depois ? <Valor valor={evento.depois} /> : <p>Registro removido</p>}</section></div></details>
      </li>)}</ol>}
      <nav aria-label="Páginas da auditoria" className={estilos.paginacao}><button disabled={pagina <= 1 || consulta.isFetching} onClick={() => definirPagina(pagina - 1)}>Página anterior</button><p>Página {pagina} de {consulta.data.paginacao.paginas} · {consulta.data.paginacao.total} registros</p><button disabled={pagina >= consulta.data.paginacao.paginas || consulta.isFetching} onClick={() => definirPagina(pagina + 1)}>Próxima página</button></nav>
    </>}
  </section>;
}
