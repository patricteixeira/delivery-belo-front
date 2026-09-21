"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { apiCardapio } from "@/dominios/cardapio/api-cardapio";
import { FotoProdutoAdministrativa } from "@/dominios/cardapio/foto-produto-administrativa";
import {
  filtrarCategoriasCardapio,
  normalizarValorMonetario,
  validarDadosRecursoCardapio,
  type FiltroCardapio,
} from "@/dominios/cardapio/regras-cardapio";
import type {
  AdicionalCardapio,
  CardapioAdministrativo,
  CategoriaCardapio,
  DadosPorTipoCardapio,
  GrupoAdicionalCardapio,
  ProdutoCardapio,
  TipoRecursoCardapio,
} from "@/dominios/cardapio/tipos";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { podeAdministrarUnidade } from "@/dominios/unidades/rotulos-unidade";
import { ErroApi, type DetalheValidacao } from "@/infraestrutura/api/cliente-api";

type ModoEditor = "criar" | "editar";

interface RascunhoEditor {
  nome: string;
  descricao: string;
  preco: string;
  acrescimo_preco: string;
  ordem: string;
  ativo: boolean;
  disponivel: boolean;
  categoria_id: string;
  produto_id: string;
  grupo_id: string;
  minimo_selecoes: string;
  maximo_selecoes: string;
}

interface EditorAberto {
  modo: ModoEditor;
  tipo: TipoRecursoCardapio;
  id?: number;
  nomeOriginal?: string;
  valores: RascunhoEditor;
}

interface ExclusaoPendente {
  tipo: TipoRecursoCardapio;
  id: number;
  nome: string;
}

const ROTULOS_TIPO: Record<TipoRecursoCardapio, string> = {
  categoria: "categoria",
  produto: "produto",
  grupo: "grupo de adicionais",
  adicional: "adicional",
};

const ROTULOS_NOVO: Record<TipoRecursoCardapio, string> = {
  categoria: "Nova categoria",
  produto: "Novo produto",
  grupo: "Novo grupo de adicionais",
  adicional: "Novo adicional",
};

const rascunhoVazio: RascunhoEditor = {
  nome: "",
  descricao: "",
  preco: "",
  acrescimo_preco: "",
  ordem: "0",
  ativo: true,
  disponivel: true,
  categoria_id: "",
  produto_id: "",
  grupo_id: "",
  minimo_selecoes: "0",
  maximo_selecoes: "1",
};

function primeiroTextoValidacao(detalhe: DetalheValidacao): string {
  if (typeof detalhe === "string") {
    return detalhe;
  }
  if (Array.isArray(detalhe)) {
    return detalhe.length
      ? primeiroTextoValidacao(detalhe[0]!)
      : "Revise este campo.";
  }
  const primeiro = Object.values(detalhe)[0];
  return primeiro ? primeiroTextoValidacao(primeiro) : "Revise este campo.";
}

function dadosDoRascunho(
  tipo: TipoRecursoCardapio,
  rascunho: RascunhoEditor,
): DadosPorTipoCardapio[TipoRecursoCardapio] {
  if (tipo === "categoria") {
    return {
      nome: rascunho.nome.trim(),
      ordem: Number(rascunho.ordem),
      ativo: rascunho.ativo,
    };
  }
  if (tipo === "produto") {
    return {
      categoria_id: Number(rascunho.categoria_id),
      nome: rascunho.nome.trim(),
      descricao: rascunho.descricao.trim(),
      preco: normalizarValorMonetario(rascunho.preco) ?? rascunho.preco,
      ordem: Number(rascunho.ordem),
      ativo: rascunho.ativo,
      disponivel: rascunho.disponivel,
    };
  }
  if (tipo === "grupo") {
    return {
      produto_id: Number(rascunho.produto_id),
      nome: rascunho.nome.trim(),
      minimo_selecoes: Number(rascunho.minimo_selecoes),
      maximo_selecoes: Number(rascunho.maximo_selecoes),
    };
  }
  return {
    grupo_id: Number(rascunho.grupo_id),
    nome: rascunho.nome.trim(),
    acrescimo_preco:
      normalizarValorMonetario(rascunho.acrescimo_preco) ??
      rascunho.acrescimo_preco,
    disponivel: rascunho.disponivel,
  };
}

const esquemaEditor = z
  .object({
    nome: z.string(),
    descricao: z.string(),
    preco: z.string(),
    acrescimo_preco: z.string(),
    ordem: z.string(),
    ativo: z.boolean(),
    disponivel: z.boolean(),
    categoria_id: z.string(),
    produto_id: z.string(),
    grupo_id: z.string(),
    minimo_selecoes: z.string(),
    maximo_selecoes: z.string(),
  })
  .and(z.object({ tipo: z.enum(["categoria", "produto", "grupo", "adicional"]).optional() }));

function esquemaParaTipo(tipo: TipoRecursoCardapio) {
  return esquemaEditor.superRefine((rascunho, contexto) => {
    const erros = validarDadosRecursoCardapio(
      tipo,
      dadosDoRascunho(tipo, rascunho),
    );
    for (const [campo, mensagem] of Object.entries(erros)) {
      contexto.addIssue({ code: "custom", path: [campo], message: mensagem });
    }
  });
}

function useProtecaoRascunhoCardapio(alterado: boolean) {
  useEffect(() => {
    if (!alterado) {
      return;
    }

    const protegerFechamento = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = "";
    };
    const protegerNavegacao = (evento: MouseEvent) => {
      const alvo = evento.target;
      const link = alvo instanceof Element ? alvo.closest("a[href]") : null;
      if (link && !window.confirm("Descartar as alterações não salvas do cardápio?")) {
        evento.preventDefault();
      }
    };

    window.addEventListener("beforeunload", protegerFechamento);
    document.addEventListener("click", protegerNavegacao, true);
    return () => {
      window.removeEventListener("beforeunload", protegerFechamento);
      document.removeEventListener("click", protegerNavegacao, true);
    };
  }, [alterado]);
}

function valoresParaCategoria(categoria: CategoriaCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: categoria.nome,
    ordem: String(categoria.ordem),
    ativo: categoria.ativo,
  };
}

function valoresParaProduto(produto: ProdutoCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: produto.nome,
    descricao: produto.descricao,
    preco: produto.preco,
    ordem: String(produto.ordem),
    ativo: produto.ativo,
    disponivel: produto.disponivel,
    categoria_id: String(produto.categoria_id),
  };
}

function valoresParaGrupo(grupo: GrupoAdicionalCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: grupo.nome,
    produto_id: String(grupo.produto_id),
    minimo_selecoes: String(grupo.minimo_selecoes),
    maximo_selecoes: String(grupo.maximo_selecoes),
  };
}

function valoresParaAdicional(adicional: AdicionalCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: adicional.nome,
    grupo_id: String(adicional.grupo_id),
    acrescimo_preco: adicional.acrescimo_preco,
    disponivel: adicional.disponivel,
  };
}

function formatarValor(valor: string) {
  const [inteiros = "0", decimais = "00"] = valor.split(".");
  const agrupado = inteiros.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${agrupado},${decimais.padEnd(2, "0").slice(0, 2)}`;
}

function controlarTecladoDialogo(
  evento: React.KeyboardEvent<HTMLElement>,
  aoFechar: () => void,
) {
  if (evento.key === "Escape") {
    evento.preventDefault();
    evento.stopPropagation();
    aoFechar();
    return;
  }

  if (evento.key !== "Tab") {
    return;
  }

  const focaveis = Array.from(
    evento.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]',
    ),
  ).filter((elemento) => elemento.getAttribute("aria-hidden") !== "true");
  const primeiro = focaveis[0];
  const ultimo = focaveis.at(-1);

  if (!primeiro || !ultimo) {
    evento.preventDefault();
    return;
  }
  if (evento.shiftKey && document.activeElement === primeiro) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primeiro.focus();
  }
}

function EditorCardapio({
  editor,
  cardapio,
  aoFechar,
  aoSalvar,
  salvando,
  erroServidor,
}: {
  editor: EditorAberto;
  cardapio: CardapioAdministrativo;
  aoFechar: () => void;
  aoSalvar: (dados: DadosPorTipoCardapio[TipoRecursoCardapio]) => void;
  salvando: boolean;
  erroServidor?: ErroApi;
}) {
  const titulo =
    editor.modo === "criar"
      ? ROTULOS_NOVO[editor.tipo]
      : `Editar ${ROTULOS_TIPO[editor.tipo]}`;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<RascunhoEditor>({
    resolver: zodResolver(esquemaParaTipo(editor.tipo)),
    defaultValues: editor.valores,
    mode: "onChange",
  });

  useProtecaoRascunhoCardapio(isDirty);

  useEffect(() => {
    if (erroServidor?.codigo !== "VALIDACAO") {
      return;
    }
    for (const [campo, detalhe] of Object.entries(erroServidor.campos ?? {})) {
      setError(campo as keyof RascunhoEditor, {
        type: "server",
        message: primeiroTextoValidacao(detalhe),
      });
    }
  }, [erroServidor, setError]);

  function campoErro(campo: keyof RascunhoEditor) {
    return errors[campo]?.message;
  }

  function enviar(rascunho: RascunhoEditor) {
    aoSalvar(dadosDoRascunho(editor.tipo, rascunho));
  }

  return (
    <div className="fundo-editor-cardapio" role="presentation">
      <section
        className="editor-cardapio"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editor-cardapio"
        onKeyDown={(evento) => controlarTecladoDialogo(evento, aoFechar)}
      >
        <header>
          <div>
            <p className="rotulo-marco">Registro do acervo</p>
            <h3 id="titulo-editor-cardapio">{titulo}</h3>
          </div>
          <button type="button" onClick={aoFechar} aria-label="Fechar editor">
            Fechar
          </button>
        </header>
        <form onSubmit={handleSubmit(enviar)} noValidate>
          <fieldset disabled={salvando}>
            <div className="campo-editor-cardapio campo-editor-cardapio--largo">
              <label htmlFor="cardapio-nome">Nome</label>
              <input
                id="cardapio-nome"
                autoFocus
                aria-invalid={Boolean(campoErro("nome"))}
                {...register("nome")}
              />
              {campoErro("nome") ? <p className="erro-campo">{campoErro("nome")}</p> : null}
            </div>

            {editor.tipo === "produto" ? (
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-categoria">Categoria</label>
                <select id="cardapio-categoria" {...register("categoria_id")}>
                  {cardapio.categorias.map((categoria) => (
                    <option value={categoria.id} key={categoria.id}>
                      {categoria.nome}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {editor.tipo === "grupo" ? (
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-produto">Produto</label>
                <select id="cardapio-produto" {...register("produto_id")}>
                  {cardapio.categorias.flatMap((categoria) =>
                    categoria.produtos.map((produto) => (
                      <option value={produto.id} key={produto.id}>
                        {categoria.nome} — {produto.nome}
                      </option>
                    )),
                  )}
                </select>
              </div>
            ) : null}

            {editor.tipo === "adicional" ? (
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-grupo">Grupo de adicionais</label>
                <select id="cardapio-grupo" {...register("grupo_id")}>
                  {cardapio.categorias.flatMap((categoria) =>
                    categoria.produtos.flatMap((produto) =>
                      produto.grupos_adicionais.map((grupo) => (
                        <option value={grupo.id} key={grupo.id}>
                          {produto.nome} — {grupo.nome}
                        </option>
                      )),
                    ),
                  )}
                </select>
              </div>
            ) : null}

            {editor.tipo === "produto" ? (
              <>
                <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <label htmlFor="cardapio-descricao">Descrição</label>
                  <textarea id="cardapio-descricao" {...register("descricao")} />
                </div>
                <div className="campo-editor-cardapio">
                  <label htmlFor="cardapio-preco">Preço</label>
                  <input
                    id="cardapio-preco"
                    inputMode="decimal"
                    aria-invalid={Boolean(campoErro("preco"))}
                    {...register("preco")}
                  />
                  {campoErro("preco") ? <p className="erro-campo">{campoErro("preco")}</p> : null}
                </div>
              </>
            ) : null}

            {editor.tipo === "adicional" ? (
              <div className="campo-editor-cardapio">
                <label htmlFor="cardapio-acrescimo">Acréscimo de preço</label>
                <input
                  id="cardapio-acrescimo"
                  inputMode="decimal"
                  aria-invalid={Boolean(campoErro("acrescimo_preco"))}
                  {...register("acrescimo_preco")}
                />
                {campoErro("acrescimo_preco") ? (
                  <p className="erro-campo">{campoErro("acrescimo_preco")}</p>
                ) : null}
              </div>
            ) : null}

            {editor.tipo === "categoria" || editor.tipo === "produto" ? (
              <div className="campo-editor-cardapio">
                <label htmlFor="cardapio-ordem">Ordem</label>
                <input
                  id="cardapio-ordem"
                  inputMode="numeric"
                  aria-invalid={Boolean(campoErro("ordem"))}
                  {...register("ordem")}
                />
                {campoErro("ordem") ? <p className="erro-campo">{campoErro("ordem")}</p> : null}
              </div>
            ) : null}

            {editor.tipo === "grupo" ? (
              <>
                <div className="campo-editor-cardapio">
                  <label htmlFor="cardapio-minimo">Mínimo de seleções</label>
                  <input
                    id="cardapio-minimo"
                    inputMode="numeric"
                    aria-invalid={Boolean(campoErro("minimo_selecoes"))}
                    {...register("minimo_selecoes")}
                  />
                  {campoErro("minimo_selecoes") ? (
                    <p className="erro-campo">{campoErro("minimo_selecoes")}</p>
                  ) : null}
                </div>
                <div className="campo-editor-cardapio">
                  <label htmlFor="cardapio-maximo">Máximo de seleções</label>
                  <input
                    id="cardapio-maximo"
                    inputMode="numeric"
                    aria-invalid={Boolean(campoErro("maximo_selecoes"))}
                    {...register("maximo_selecoes")}
                  />
                  {campoErro("maximo_selecoes") ? (
                    <p className="erro-campo">{campoErro("maximo_selecoes")}</p>
                  ) : null}
                </div>
              </>
            ) : null}

            {editor.tipo === "categoria" || editor.tipo === "produto" ? (
              <label className="controle-binario-cardapio">
                <input type="checkbox" {...register("ativo")} />
                <span>
                  <strong>Ativo no cardápio</strong>
                  <small>Recursos inativos permanecem no histórico administrativo.</small>
                </span>
              </label>
            ) : null}

            {editor.tipo === "produto" || editor.tipo === "adicional" ? (
              <label className="controle-binario-cardapio">
                <input type="checkbox" {...register("disponivel")} />
                <span>
                  <strong>Disponível para novos pedidos</strong>
                  <small>A disponibilidade pode ser alterada depois, direto na listagem.</small>
                </span>
              </label>
            ) : null}
          </fieldset>

          {erroServidor && erroServidor.codigo !== "VALIDACAO" ? (
            <p className="mensagem-cardapio mensagem-cardapio--erro" role="alert">
              Não foi possível salvar este registro. Tente novamente.
            </p>
          ) : null}

          <footer>
            <button type="button" className="acao-textual-cardapio" onClick={aoFechar}>
              Cancelar
            </button>
            <button type="submit" className="acao-principal-cardapio" disabled={salvando}>
              {salvando
                ? "Salvando…"
                : `${editor.modo === "criar" ? "Criar" : "Salvar"} ${ROTULOS_TIPO[editor.tipo]}`}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function ControlesRegistro({
  rotulo,
  aoEditar,
  aoExcluir,
}: {
  rotulo: string;
  aoEditar: () => void;
  aoExcluir: () => void;
}) {
  return (
    <div className="controles-registro-cardapio">
      <button type="button" onClick={aoEditar} aria-label={`Editar ${rotulo}`}>
        Editar
      </button>
      <button type="button" onClick={aoExcluir} aria-label={`Excluir ${rotulo}`}>
        Excluir
      </button>
    </div>
  );
}

export function GestaoCardapio() {
  const unidade = useUnidadeAtual();
  const permiteAdministracao = podeAdministrarUnidade(unidade.papel);
  const clienteConsultas = useQueryClient();
  const roteador = useRouter();
  const chaveConsulta = ["cardapio-administrativo", unidade.slug] as const;
  const [filtro, setFiltro] = useState<FiltroCardapio>("todos");
  const [editor, setEditor] = useState<EditorAberto>();
  const [exclusao, setExclusao] = useState<ExclusaoPendente>();
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string }>();
  const focoAntesDoDialogo = useRef<HTMLElement | null>(null);
  const haviaDialogoAberto = useRef(false);

  const consulta = useQuery({
    queryKey: chaveConsulta,
    queryFn: () => apiCardapio.consultar(unidade.slug),
    enabled: permiteAdministracao,
  });

  function redirecionarSessaoExpirada() {
    clienteConsultas.clear();
    roteador.replace(
      `/administracao/entrar?retorno=${encodeURIComponent(`/administracao/${unidade.slug}/cardapio`)}`,
    );
  }

  const mutacaoDisponibilidade = useMutation({
    mutationFn: ({
      tipo,
      id,
      disponivel,
    }: {
      tipo: "produto" | "adicional";
      id: number;
      disponivel: boolean;
    }) => apiCardapio.alterar(unidade.slug, { tipo, id }, { disponivel }),
    onSuccess: async () => {
      await clienteConsultas.invalidateQueries({ queryKey: chaveConsulta });
      setMensagem({ tipo: "sucesso", texto: "Disponibilidade atualizada" });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") {
        redirecionarSessaoExpirada();
        return;
      }
      setMensagem({
        tipo: "erro",
        texto: "A disponibilidade não foi alterada. A leitura atual foi preservada.",
      });
    },
  });

  const mutacaoEditor = useMutation({
    mutationFn: ({
      configuracao,
      dados,
    }: {
      configuracao: EditorAberto;
      dados: DadosPorTipoCardapio[TipoRecursoCardapio];
    }) =>
      configuracao.modo === "criar"
        ? apiCardapio.criar(unidade.slug, configuracao.tipo, dados as never)
        : apiCardapio.alterar(
            unidade.slug,
            { tipo: configuracao.tipo, id: configuracao.id! },
            dados as never,
          ),
    onSuccess: async (_resposta, variaveis) => {
      await clienteConsultas.invalidateQueries({ queryKey: chaveConsulta });
      const rotulo = ROTULOS_TIPO[variaveis.configuracao.tipo];
      setEditor(undefined);
      setMensagem({
        tipo: "sucesso",
        texto: `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)} ${variaveis.configuracao.modo === "criar" ? "criado" : "atualizado"}`,
      });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") {
        redirecionarSessaoExpirada();
      }
    },
  });

  const mutacaoExclusao = useMutation({
    mutationFn: (recurso: ExclusaoPendente) =>
      apiCardapio.remover(unidade.slug, recurso),
    onSuccess: async (_resposta, recurso) => {
      await clienteConsultas.invalidateQueries({ queryKey: chaveConsulta });
      setExclusao(undefined);
      setMensagem({
        tipo: "sucesso",
        texto: `${ROTULOS_TIPO[recurso.tipo]} removido do cardápio`,
      });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") {
        redirecionarSessaoExpirada();
        return;
      }
      setMensagem({
        tipo: "erro",
        texto:
          erro instanceof ErroApi && erro.codigo === "RECURSO_EM_USO"
            ? "Essa categoria ainda possui produtos. Remova ou mova os produtos antes de excluí-la."
            : "O registro não foi excluído. A leitura atual foi preservada.",
      });
      setExclusao(undefined);
    },
  });

  const sessaoExpirada =
    consulta.error instanceof ErroApi && consulta.error.codigo === "NAO_AUTENTICADO";

  useEffect(() => {
    if (sessaoExpirada) {
      redirecionarSessaoExpirada();
    }
    // A função usa somente as dependências listadas, mantendo um único redirecionamento por erro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessaoExpirada]);

  const categoriasFiltradas = useMemo(
    () => filtrarCategoriasCardapio(consulta.data?.categorias ?? [], filtro),
    [consulta.data?.categorias, filtro],
  );

  useEffect(() => {
    const dialogoAberto = Boolean(editor || exclusao);
    if (dialogoAberto) {
      haviaDialogoAberto.current = true;
      return;
    }
    if (haviaDialogoAberto.current) {
      focoAntesDoDialogo.current?.focus();
      haviaDialogoAberto.current = false;
    }
  }, [editor, exclusao]);

  function registrarFocoDeOrigem() {
    focoAntesDoDialogo.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  function abrirCriacao(
    tipo: TipoRecursoCardapio,
    relacao?: { categoriaId?: number; produtoId?: number; grupoId?: number },
  ) {
    registrarFocoDeOrigem();
    setMensagem(undefined);
    setEditor({
      modo: "criar",
      tipo,
      valores: {
        ...rascunhoVazio,
        categoria_id: relacao?.categoriaId ? String(relacao.categoriaId) : "",
        produto_id: relacao?.produtoId ? String(relacao.produtoId) : "",
        grupo_id: relacao?.grupoId ? String(relacao.grupoId) : "",
      },
    });
  }

  function abrirEdicao(
    tipo: TipoRecursoCardapio,
    id: number,
    nome: string,
    valores: RascunhoEditor,
  ) {
    registrarFocoDeOrigem();
    setMensagem(undefined);
    setEditor({ modo: "editar", tipo, id, nomeOriginal: nome, valores });
  }

  function solicitarExclusao(tipo: TipoRecursoCardapio, id: number, nome: string) {
    registrarFocoDeOrigem();
    setMensagem(undefined);
    setExclusao({ tipo, id, nome });
  }

  if (!permiteAdministracao) {
    return (
      <section className="estado-cardapio estado-cardapio--restrito" role="alert">
        <p className="rotulo-marco">Acesso restrito</p>
        <h2>Cardápio reservado à gestão</h2>
        <p>
          Atendimento opera os pedidos, mas somente gerência e administração
          alteram o acervo comercial da unidade.
        </p>
      </section>
    );
  }

  if (consulta.isPending || sessaoExpirada) {
    return (
      <p className="estado-cardapio" role="status">
        {sessaoExpirada ? "Retomando seu acesso seguro…" : "Abrindo o acervo da unidade…"}
      </p>
    );
  }

  if (consulta.isError) {
    const erro = consulta.error instanceof ErroApi ? consulta.error : undefined;
    return (
      <section className="estado-cardapio" role="alert">
        <p className="rotulo-marco">
          {erro?.codigo === "SEM_PERMISSAO" ? "Acesso restrito" : "Leitura interrompida"}
        </p>
        <h2>
          {erro?.codigo === "SEM_PERMISSAO"
            ? "Seu vínculo não permite consultar este cardápio."
            : erro?.codigo === "NAO_ENCONTRADO"
              ? "A unidade não está disponível."
              : "Não foi possível carregar o cardápio."}
        </h2>
        {!erro || !["SEM_PERMISSAO", "NAO_ENCONTRADO"].includes(erro.codigo) ? (
          <button type="button" onClick={() => void consulta.refetch()}>
            Tentar novamente
          </button>
        ) : null}
      </section>
    );
  }

  const cardapioAtual = consulta.data as CardapioAdministrativo;

  return (
    <section className="modulo-cardapio" aria-labelledby="titulo-cardapio">
      <header className="cabecalho-cardapio">
        <div>
          <p className="rotulo-marco">Inventário da casa</p>
          <h2 id="titulo-cardapio">Cardápio</h2>
          <p>
            Organize o que a unidade oferece sem apagar o rastro do que já fez
            parte da mesa.
          </p>
        </div>
        <div className="resumo-cardapio" aria-label="Resumo do cardápio">
          <span>03 / ACERVO</span>
          <strong>{String(cardapioAtual.categorias.length).padStart(2, "0")}</strong>
          <small>categorias registradas</small>
        </div>
      </header>

      <div className="barra-cardapio">
        <div className="filtros-cardapio" aria-label="Filtrar cardápio">
          {([
            ["todos", "Todos"],
            ["ativos", "Em operação"],
            ["indisponiveis", "Indisponíveis"],
          ] as const).map(([valor, rotulo]) => (
            <button
              type="button"
              key={valor}
              className={filtro === valor ? "ativo" : undefined}
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="acao-principal-cardapio"
          onClick={() => abrirCriacao("categoria")}
        >
          Nova categoria
        </button>
      </div>

      {mensagem ? (
        <p
          className={`mensagem-cardapio mensagem-cardapio--${mensagem.tipo}`}
          role={mensagem.tipo === "erro" ? "alert" : "status"}
        >
          {mensagem.texto}
        </p>
      ) : null}

      {categoriasFiltradas.length ? (
        <ol className="lista-categorias-cardapio">
          {categoriasFiltradas.map((categoria, indiceCategoria) => (
            <li className="categoria-cardapio" key={categoria.id}>
              <header>
                <span className="numero-categoria-cardapio" aria-hidden="true">
                  {String(indiceCategoria + 1).padStart(2, "0")}
                </span>
                <div>
                  <div className="linha-titulo-cardapio">
                    <h3>{categoria.nome}</h3>
                    <span className={`estado-registro ${categoria.ativo ? "ativo" : "inativo"}`}>
                      {categoria.ativo ? "Ativa" : "Inativa"}
                    </span>
                  </div>
                  <p>
                    ordem {categoria.ordem} · {categoria.produtos.length}{" "}
                    {categoria.produtos.length === 1 ? "produto" : "produtos"}
                  </p>
                </div>
                <div className="acoes-categoria-cardapio">
                  <button
                    type="button"
                    onClick={() => abrirCriacao("produto", { categoriaId: categoria.id })}
                    aria-label={`Novo produto em ${categoria.nome}`}
                  >
                    + Produto
                  </button>
                  <ControlesRegistro
                    rotulo={`categoria ${categoria.nome}`}
                    aoEditar={() =>
                      abrirEdicao(
                        "categoria",
                        categoria.id,
                        categoria.nome,
                        valoresParaCategoria(categoria),
                      )
                    }
                    aoExcluir={() => solicitarExclusao("categoria", categoria.id, categoria.nome)}
                  />
                </div>
              </header>

              {categoria.produtos.length ? (
                <ol className="lista-produtos-cardapio">
                  {categoria.produtos.map((produto) => (
                    <li className="produto-cardapio" key={produto.id}>
                      <div className="cabecalho-produto-cardapio">
                        <div className="leitura-produto-cardapio">
                          <div className="linha-titulo-cardapio">
                            <h4>{produto.nome}</h4>
                            {!produto.ativo ? <span className="estado-registro inativo">Inativo</span> : null}
                            <span className={`estado-registro ${produto.disponivel ? "disponivel" : "indisponivel"}`}>
                              {produto.disponivel ? "Disponível" : "Indisponível"}
                            </span>
                          </div>
                          <p>{produto.descricao || "Sem descrição operacional."}</p>
                          <div className="metadados-produto-cardapio">
                            <strong>{formatarValor(produto.preco)}</strong>
                            <span>ordem {produto.ordem}</span>
                            {produto.chave_foto ? <span>imagem vinculada</span> : <span>sem imagem</span>}
                          </div>
                        </div>
                        <div className="acoes-produto-cardapio">
                          <button
                            type="button"
                            className="acao-disponibilidade-cardapio"
                            disabled={
                              mutacaoDisponibilidade.isPending &&
                              mutacaoDisponibilidade.variables?.tipo === "produto" &&
                              mutacaoDisponibilidade.variables.id === produto.id
                            }
                            aria-label={`${produto.disponivel ? "Pausar" : "Disponibilizar"} ${produto.nome}`}
                            onClick={() => {
                              setMensagem(undefined);
                              mutacaoDisponibilidade.mutate({
                                tipo: "produto",
                                id: produto.id,
                                disponivel: !produto.disponivel,
                              });
                            }}
                          >
                            {produto.disponivel ? "Pausar" : "Disponibilizar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirCriacao("grupo", { produtoId: produto.id })}
                            aria-label={`Novo grupo de adicionais em ${produto.nome}`}
                          >
                            + Grupo
                          </button>
                          <ControlesRegistro
                            rotulo={`produto ${produto.nome}`}
                            aoEditar={() =>
                              abrirEdicao(
                                "produto",
                                produto.id,
                                produto.nome,
                                valoresParaProduto(produto),
                              )
                            }
                            aoExcluir={() => solicitarExclusao("produto", produto.id, produto.nome)}
                          />
                        </div>
                      </div>

                      <FotoProdutoAdministrativa slugUnidade={unidade.slug} produto={produto}
                        aoExpirarSessao={redirecionarSessaoExpirada}
                        aoSalvar={(chave) => {
                          clienteConsultas.setQueryData<CardapioAdministrativo>(chaveConsulta, (anterior) => anterior ? {
                            ...anterior, categorias: anterior.categorias.map((categoriaAtual) => ({
                              ...categoriaAtual, produtos: categoriaAtual.produtos.map((item) => item.id === produto.id ? { ...item, chave_foto: chave } : item),
                            })),
                          } : anterior);
                        }} />

                      {produto.grupos_adicionais.map((grupo) => (
                        <section className="grupo-cardapio" key={grupo.id}>
                          <header>
                            <div>
                              <p className="rotulo-marco">Grupo de escolha</p>
                              <h5>{grupo.nome}</h5>
                              <span>
                                selecione de {grupo.minimo_selecoes} a {grupo.maximo_selecoes}
                              </span>
                            </div>
                            <div className="acoes-grupo-cardapio">
                              <button
                                type="button"
                                onClick={() => abrirCriacao("adicional", { grupoId: grupo.id })}
                                aria-label={`Novo adicional em ${grupo.nome}`}
                              >
                                + Adicional
                              </button>
                              <ControlesRegistro
                                rotulo={`grupo ${grupo.nome}`}
                                aoEditar={() =>
                                  abrirEdicao(
                                    "grupo",
                                    grupo.id,
                                    grupo.nome,
                                    valoresParaGrupo(grupo),
                                  )
                                }
                                aoExcluir={() => solicitarExclusao("grupo", grupo.id, grupo.nome)}
                              />
                            </div>
                          </header>
                          {grupo.adicionais.length ? (
                            <ul className="lista-adicionais-cardapio">
                              {grupo.adicionais.map((adicional) => (
                                <li key={adicional.id}>
                                  <div>
                                    <strong>{adicional.nome}</strong>
                                    <span>{formatarValor(adicional.acrescimo_preco)}</span>
                                    <small>{adicional.disponivel ? "Disponível" : "Indisponível"}</small>
                                  </div>
                                  <div className="acoes-adicional-cardapio">
                                    <button
                                      type="button"
                                      className="acao-disponibilidade-cardapio"
                                      disabled={
                                        mutacaoDisponibilidade.isPending &&
                                        mutacaoDisponibilidade.variables?.tipo === "adicional" &&
                                        mutacaoDisponibilidade.variables.id === adicional.id
                                      }
                                      aria-label={`${adicional.disponivel ? "Pausar" : "Disponibilizar"} ${adicional.nome}`}
                                      onClick={() => {
                                        setMensagem(undefined);
                                        mutacaoDisponibilidade.mutate({
                                          tipo: "adicional",
                                          id: adicional.id,
                                          disponivel: !adicional.disponivel,
                                        });
                                      }}
                                    >
                                      {adicional.disponivel ? "Pausar" : "Disponibilizar"}
                                    </button>
                                    <ControlesRegistro
                                      rotulo={`adicional ${adicional.nome}`}
                                      aoEditar={() =>
                                        abrirEdicao(
                                          "adicional",
                                          adicional.id,
                                          adicional.nome,
                                          valoresParaAdicional(adicional),
                                        )
                                      }
                                      aoExcluir={() =>
                                        solicitarExclusao("adicional", adicional.id, adicional.nome)
                                      }
                                    />
                                  </div>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="vazio-grupo-cardapio">Nenhum adicional neste grupo.</p>
                          )}
                        </section>
                      ))}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="vazio-categoria-cardapio">Nenhum produto nesta categoria.</p>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="vazio-cardapio">
          <strong>Nenhum registro neste recorte</strong>
          <span>Troque o filtro ou acrescente uma nova categoria à unidade.</span>
        </div>
      )}

      {editor ? (
        <EditorCardapio
          key={`${editor.modo}-${editor.tipo}-${editor.id ?? "novo"}`}
          editor={editor}
          cardapio={cardapioAtual}
          salvando={mutacaoEditor.isPending}
          erroServidor={mutacaoEditor.error instanceof ErroApi ? mutacaoEditor.error : undefined}
          aoFechar={() => {
            mutacaoEditor.reset();
            setEditor(undefined);
          }}
          aoSalvar={(dados) => mutacaoEditor.mutate({ configuracao: editor, dados })}
        />
      ) : null}

      {exclusao ? (
        <div className="fundo-editor-cardapio" role="presentation">
          <section
            className="confirmacao-exclusao-cardapio"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="titulo-exclusao-cardapio"
            onKeyDown={(evento) =>
              controlarTecladoDialogo(evento, () => setExclusao(undefined))
            }
          >
            <p className="rotulo-marco">Ação irreversível</p>
            <h3 id="titulo-exclusao-cardapio">
              Excluir {ROTULOS_TIPO[exclusao.tipo] === "categoria" ? "a" : "o"}{" "}
              {ROTULOS_TIPO[exclusao.tipo]} “{exclusao.nome}”?
            </h3>
            <p>
              A exclusão só será aceita se o registro não sustentar outro item do
              cardápio desta unidade.
            </p>
            <div>
              <button type="button" autoFocus onClick={() => setExclusao(undefined)}>
                Manter registro
              </button>
              <button
                type="button"
                className="acao-perigosa-cardapio"
                disabled={mutacaoExclusao.isPending}
                onClick={() => mutacaoExclusao.mutate(exclusao)}
              >
                {mutacaoExclusao.isPending ? "Excluindo…" : "Confirmar exclusão"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </section>
  );
}
