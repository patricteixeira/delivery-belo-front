import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { apiCardapio } from "@/dominios/cardapio/api-cardapio";
import type { AdicionalCardapio, GrupoAdicionalCardapio, ProdutoCardapio } from "@/dominios/cardapio/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

const limiteProdutosPorAplicacao = 300;

interface AcoesDaBiblioteca {
  aoCriar: () => void;
  aoEditar: (grupo: GrupoAdicionalCardapio) => void;
  aoExcluir: (grupo: GrupoAdicionalCardapio) => void;
  aoAdicionarOpcao: (grupo: GrupoAdicionalCardapio) => void;
  aoEditarOpcao: (opcao: AdicionalCardapio) => void;
  aoExcluirOpcao: (opcao: AdicionalCardapio) => void;
  aoReplicar: () => void;
}

export function BibliotecaAdicionais({ modelos, produtos, slug, acoes }: {
  modelos: GrupoAdicionalCardapio[];
  produtos: ProdutoCardapio[];
  slug: string;
  acoes: AcoesDaBiblioteca;
}) {
  const [modelo, setModelo] = useState<number>();
  const [selecionados, setSelecionados] = useState<number[]>([]);
  const replicacao = useMutation({
    mutationFn: ({ id, destinos }: { id: number; destinos: number[] }) => apiCardapio.replicarGrupo(slug, id, destinos),
    onSuccess: () => {
      setModelo(undefined);
      acoes.aoReplicar();
    },
  });

  function aplicar(evento: FormEvent<HTMLFormElement>, id: number, destinos: number[]) {
    evento.preventDefault();
    if (destinos.length && destinos.length <= limiteProdutosPorAplicacao) replicacao.mutate({ id, destinos });
  }

  return (
    <section className="biblioteca-cardapio" aria-labelledby="titulo-biblioteca-adicionais">
      <header className="barra-cardapio">
        <h3 id="titulo-biblioteca-adicionais">Grupos de complementos</h3>
        <button type="button" className="acao-principal-cardapio" onClick={acoes.aoCriar}>Criar grupo de complementos</button>
      </header>
      {replicacao.data ? <p role="status" className="mensagem-cardapio mensagem-cardapio--sucesso">
        Grupo aplicado a {replicacao.data.criados} {replicacao.data.criados === 1 ? "produto" : "produtos"}.
        {replicacao.data.existentes ? ` Já existia em ${replicacao.data.existentes}.` : ""}
      </p> : null}
      {replicacao.error ? <p role="alert" className="mensagem-cardapio mensagem-cardapio--erro">
        {replicacao.error instanceof ErroApi ? replicacao.error.message : "Não foi possível aplicar o grupo."}
      </p> : null}
      {modelos.length === 0 ? <p>Crie um grupo, adicione as opções e escolha os produtos que vão oferecê-las.</p> : null}
      {modelos.map((grupo) => {
        const idsVinculados = new Set(grupo.adicionais.map((opcao) => opcao.produto_componente_id));
        const temOpcaoVinculadaPaga = grupo.adicionais.some(
          (opcao) => opcao.produto_componente_id && paraCentavos(opcao.acrescimo_preco) > 0,
        );
        const elegiveis = produtos.filter(
          (produto) => !idsVinculados.has(produto.id) && !(produto.eh_combo && temOpcaoVinculadaPaga),
        );
        const idsElegiveis = elegiveis.map((produto) => produto.id);
        const destinos = idsElegiveis.filter((id) => selecionados.includes(id));
        const todosSelecionados = destinos.length === idsElegiveis.length;
        return <article className="produto-cardapio" key={grupo.id}>
          <header className="barra-cardapio">
            <div><h4>{grupo.nome}</h4><p>{grupo.minimo_selecoes} a {grupo.maximo_selecoes} escolhas</p></div>
            <div className="acoes-produto-cardapio">
              <button type="button" onClick={() => acoes.aoEditar(grupo)}>Editar grupo</button>
              <button type="button" onClick={() => acoes.aoExcluir(grupo)}>Excluir grupo</button>
              <button type="button" className={!grupo.adicionais.length ? "acao-principal-cardapio" : undefined}
                onClick={() => acoes.aoAdicionarOpcao(grupo)}>Adicionar opção</button>
              <button type="button" aria-label={`Aplicar ${grupo.nome} a produtos`}
                className={grupo.adicionais.length && elegiveis.length ? "acao-principal-cardapio" : undefined} disabled={!grupo.adicionais.length || !elegiveis.length || replicacao.isPending} onClick={() => {
                replicacao.reset(); setSelecionados([]); setModelo(grupo.id);
              }}>Aplicar a produtos</button>
            </div>
          </header>
          {grupo.adicionais.length ? <ul className="opcoes-biblioteca-cardapio">
            {grupo.adicionais.map((opcao) => <li key={opcao.id}>
              <span>{opcao.nome} · {formatarReais(paraCentavos(opcao.acrescimo_preco))}{opcao.disponivel ? "" : " · Pausado"}</span>
              <div className="controles-registro-cardapio">
                <button type="button" aria-label={`Editar ${opcao.nome}`} onClick={() => acoes.aoEditarOpcao(opcao)}>Editar</button>
                <button type="button" aria-label={`Excluir ${opcao.nome}`} onClick={() => acoes.aoExcluirOpcao(opcao)}>Excluir</button>
              </div>
            </li>)}
          </ul> : <p>Adicione a primeira opção para liberar a aplicação aos produtos.</p>}
          {modelo === grupo.id ? <form onSubmit={(evento) => aplicar(evento, grupo.id, destinos)}>
            {elegiveis.length < produtos.length && <p>
              A lista omite os produtos usados como opções e os combos incompatíveis com opções pagas.
            </p>}
            <fieldset className="produtos-biblioteca-cardapio" disabled={replicacao.isPending}>
              <legend>Produtos que receberão uma cópia do grupo</legend>
              {idsElegiveis.length > 1 && idsElegiveis.length <= limiteProdutosPorAplicacao ? <label>
                <input type="checkbox" checked={todosSelecionados}
                  onChange={(evento) => setSelecionados(evento.target.checked ? idsElegiveis : [])} />
                Selecionar todos os {idsElegiveis.length} produtos elegíveis
              </label> : null}
              {idsElegiveis.length > limiteProdutosPorAplicacao && <p>
                Selecione até {limiteProdutosPorAplicacao} produtos por aplicação.
              </p>}
              {elegiveis.map((produto) => <label key={produto.id}>
                <input type="checkbox" checked={selecionados.includes(produto.id)} onChange={(evento) => {
                  setSelecionados(evento.target.checked ? [...selecionados, produto.id] : selecionados.filter((id) => id !== produto.id));
                }} /> {produto.nome}
              </label>)}
            </fieldset>
            <button type="button" onClick={() => setModelo(undefined)} disabled={replicacao.isPending}>Cancelar</button>
            <button type="submit" className="acao-principal-cardapio"
              disabled={replicacao.isPending || !destinos.length || destinos.length > limiteProdutosPorAplicacao}>
              {replicacao.isPending ? "Aplicando…" : destinos.length
                ? `Aplicar a ${destinos.length} ${destinos.length === 1 ? "produto" : "produtos"}`
                : "Selecione os produtos"}
            </button>
          </form> : null}
        </article>;
      })}
    </section>
  );
}
