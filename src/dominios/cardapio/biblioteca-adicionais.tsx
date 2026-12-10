import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { apiCardapio } from "@/dominios/cardapio/api-cardapio";
import type { AdicionalCardapio, GrupoAdicionalCardapio, ProdutoCardapio } from "@/dominios/cardapio/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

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

  function aplicar(evento: FormEvent<HTMLFormElement>, id: number) {
    evento.preventDefault();
    if (selecionados.length) replicacao.mutate({ id, destinos: selecionados });
  }

  return (
    <section className="biblioteca-cardapio" aria-labelledby="titulo-biblioteca-adicionais">
      <header className="barra-cardapio">
        <h3 id="titulo-biblioteca-adicionais">Modelos de adicionais</h3>
        <button type="button" className="acao-principal-cardapio" onClick={acoes.aoCriar}>Novo modelo</button>
      </header>
      {replicacao.data ? <p role="status" className="mensagem-cardapio mensagem-cardapio--sucesso">
        Grupo aplicado a {replicacao.data.criados} {replicacao.data.criados === 1 ? "produto" : "produtos"}.
        {replicacao.data.existentes ? ` Já existia em ${replicacao.data.existentes}.` : ""}
      </p> : null}
      {replicacao.error ? <p role="alert" className="mensagem-cardapio mensagem-cardapio--erro">
        {replicacao.error instanceof ErroApi ? replicacao.error.message : "Não foi possível aplicar o grupo."}
      </p> : null}
      {modelos.length === 0 ? <p>Crie um modelo para aplicar as mesmas opções a vários produtos.</p> : null}
      {modelos.map((grupo) => (
        <article className="produto-cardapio" key={grupo.id}>
          <header className="barra-cardapio">
            <div><h4>{grupo.nome}</h4><p>{grupo.minimo_selecoes} a {grupo.maximo_selecoes} escolhas</p></div>
            <div className="acoes-produto-cardapio">
              <button type="button" onClick={() => acoes.aoEditar(grupo)}>Editar modelo</button>
              <button type="button" onClick={() => acoes.aoExcluir(grupo)}>Excluir modelo</button>
              <button type="button" onClick={() => acoes.aoAdicionarOpcao(grupo)}>Nova opção</button>
              <button type="button" aria-label={`Aplicar ${grupo.nome} a produtos`} disabled={!grupo.adicionais.length || !produtos.length || replicacao.isPending} onClick={() => {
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
          </ul> : null}
          {modelo === grupo.id ? <form onSubmit={(evento) => aplicar(evento, grupo.id)}>
            <fieldset className="produtos-biblioteca-cardapio" disabled={replicacao.isPending}>
              <legend>Produtos que receberão uma cópia do grupo</legend>
              {produtos.map((produto) => <label key={produto.id}>
                <input type="checkbox" checked={selecionados.includes(produto.id)} onChange={(evento) => {
                  setSelecionados(evento.target.checked ? [...selecionados, produto.id] : selecionados.filter((id) => id !== produto.id));
                }} /> {produto.nome}
              </label>)}
            </fieldset>
            <button type="button" onClick={() => setModelo(undefined)} disabled={replicacao.isPending}>Cancelar</button>
            <button type="submit" className="acao-principal-cardapio" disabled={replicacao.isPending || !selecionados.length}>Aplicar aos selecionados</button>
          </form> : null}
        </article>
      ))}
    </section>
  );
}
