"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { MiniaturaItemCardapio } from "@/dominios/cardapio-publico/miniatura-item-cardapio";
import { precoComDescontoPercentual } from "@/dominios/cardapio-publico/preco-combo";
import { apiCardapio, type DadosDuplicacaoProduto } from "@/dominios/cardapio/api-cardapio";
import { BibliotecaAdicionais } from "@/dominios/cardapio/biblioteca-adicionais";
import { BuscaProdutosCombo, nomeSugerido } from "@/dominios/cardapio/busca-produtos-combo";
import { CuponsPromocionais } from "@/dominios/cardapio/cupons-promocionais";
import { FotoProdutoAdministrativa } from "@/dominios/cardapio/foto-produto-administrativa";
import { HorariosProduto } from "@/dominios/cardapio/horarios-produto";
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
import { deCentavos, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import type { HorarioFuncionamento } from "@/dominios/perfil-publico/tipos";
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
  eh_combo: boolean;
  calculo_combo: "fixo" | "percentual";
  percentual_desconto_combo: string;
  selos: string;
  preco_promocional: string;
  horarios_disponibilidade: HorarioFuncionamento[];
  horarios_promocao: HorarioFuncionamento[];
  configuracao_comercial: boolean;
  produto_componente_id: string;
  produtos_combo_ids: number[];
  era_componente: boolean;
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
  eh_combo: false,
  calculo_combo: "fixo",
  percentual_desconto_combo: "",
  selos: "",
  preco_promocional: "",
  horarios_disponibilidade: [],
  horarios_promocao: [],
  configuracao_comercial: false,
  produto_componente_id: "",
  produtos_combo_ids: [],
  era_componente: false,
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
    const selos = rascunho.selos.split(",").map((selo) => selo.trim()).filter(Boolean);
    const promocao = rascunho.preco_promocional.trim();
    const percentualCombo = rascunho.eh_combo && rascunho.calculo_combo === "percentual";
    const configurado = rascunho.configuracao_comercial || selos.length > 0 || promocao || rascunho.horarios_disponibilidade.length || rascunho.horarios_promocao.length;
    return {
      categoria_id: Number(rascunho.categoria_id),
      nome: rascunho.nome.trim(),
      descricao: rascunho.descricao.trim(),
      preco: percentualCombo ? "0.00" : normalizarValorMonetario(rascunho.preco) ?? rascunho.preco,
      ordem: Number(rascunho.ordem),
      ativo: rascunho.ativo,
      disponivel: rascunho.disponivel,
      ...(rascunho.eh_combo ? { eh_combo: true } : {}),
      ...(rascunho.produtos_combo_ids.length ? { produtos_combo_ids: rascunho.produtos_combo_ids } : {}),
      ...(rascunho.eh_combo ? {
        percentual_desconto_combo: percentualCombo ? Number(rascunho.percentual_desconto_combo) : null,
      } : {}),
      ...(configurado ? {
        selos,
        preco_promocional: promocao && !percentualCombo ? normalizarValorMonetario(promocao) ?? promocao : null,
        horarios_disponibilidade: rascunho.horarios_disponibilidade,
        horarios_promocao: percentualCombo ? [] : rascunho.horarios_promocao,
      } : {}),
    };
  }
  if (tipo === "grupo") {
    return {
      produto_id: rascunho.produto_id ? Number(rascunho.produto_id) : null,
      nome: rascunho.nome.trim(),
      minimo_selecoes: Number(rascunho.minimo_selecoes),
      maximo_selecoes: Number(rascunho.maximo_selecoes),
      ordem: Number(rascunho.ordem),
    };
  }
  return {
    grupo_id: Number(rascunho.grupo_id),
    ...(rascunho.produto_componente_id ? { produto_componente_id: Number(rascunho.produto_componente_id) } : {
      nome: rascunho.nome.trim(),
      ...(rascunho.era_componente ? { produto_componente_id: null } : {}),
    }),
    acrescimo_preco:
      normalizarValorMonetario(rascunho.acrescimo_preco) ??
      (rascunho.produto_componente_id && !rascunho.acrescimo_preco ? "0.00" : rascunho.acrescimo_preco),
    disponivel: rascunho.disponivel,
  };
}

const esquemaHorario = z.object({ dia_semana: z.number(), abre: z.string(), fecha: z.string() });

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
    eh_combo: z.boolean(),
    calculo_combo: z.enum(["fixo", "percentual"]),
    percentual_desconto_combo: z.string(),
    selos: z.string(),
    preco_promocional: z.string(),
    horarios_disponibilidade: z.array(esquemaHorario),
    horarios_promocao: z.array(esquemaHorario),
    configuracao_comercial: z.boolean(),
    produto_componente_id: z.string(),
    produtos_combo_ids: z.array(z.number()),
    era_componente: z.boolean(),
  })
  .and(z.object({ tipo: z.enum(["categoria", "produto", "grupo", "adicional"]).optional() }));

function esquemaParaTipo(tipo: TipoRecursoCardapio) {
  return esquemaEditor.superRefine((rascunho, contexto) => {
    if (tipo === "produto" && rascunho.eh_combo && rascunho.calculo_combo === "percentual"
      && !/^(?:[1-9]|[1-9][0-9])$/.test(rascunho.percentual_desconto_combo)) {
      contexto.addIssue({
        code: "custom", path: ["percentual_desconto_combo"],
        message: "Informe um percentual inteiro entre 1 e 99.",
      });
    }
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

function grupoFixoDoCombo(produto: ProdutoCardapio | undefined) {
  const grupos = produto?.grupos_adicionais ?? [];
  const principais = grupos.filter((grupo) => /^Item principal(?: \([0-9]+\))?$/.test(grupo.nome));
  const grupo = grupos.find((atual) => atual.nome === "Itens do combo")
    ?? (principais.length === 1 ? principais[0] : undefined);
  if (!grupo) return;
  const ids = new Set(grupo.adicionais.map((opcao) => opcao.produto_componente_id));
  if (grupo.minimo_selecoes === grupo.adicionais.length
    && grupo.maximo_selecoes === grupo.adicionais.length
    && !ids.has(undefined) && ids.size === grupo.adicionais.length) return grupo;
}

function valoresParaProduto(produto: ProdutoCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    produtos_combo_ids: produto.eh_combo
      ? grupoFixoDoCombo(produto)?.adicionais.flatMap((opcao) => opcao.produto_componente_id ?? []) ?? []
      : [],
    nome: produto.nome,
    descricao: produto.descricao,
    preco: produto.preco,
    ordem: String(produto.ordem),
    ativo: produto.ativo,
    disponivel: produto.disponivel,
    categoria_id: String(produto.categoria_id),
    eh_combo: produto.eh_combo ?? false,
    calculo_combo: produto.percentual_desconto_combo ? "percentual" : "fixo",
    percentual_desconto_combo: produto.percentual_desconto_combo?.toString() ?? "",
    selos: produto.selos?.join(", ") ?? "",
    preco_promocional: produto.preco_promocional ?? "",
    horarios_disponibilidade: produto.horarios_disponibilidade ?? [],
    horarios_promocao: produto.horarios_promocao ?? [],
    configuracao_comercial: Boolean(produto.selos?.length || produto.preco_promocional || produto.horarios_disponibilidade?.length || produto.horarios_promocao?.length),
  };
}

function valoresParaGrupo(grupo: GrupoAdicionalCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: grupo.nome,
    produto_id: grupo.produto_id === null ? "" : String(grupo.produto_id),
    minimo_selecoes: String(grupo.minimo_selecoes),
    maximo_selecoes: String(grupo.maximo_selecoes),
    ordem: String(grupo.ordem ?? 0),
  };
}

function valoresParaAdicional(adicional: AdicionalCardapio): RascunhoEditor {
  return {
    ...rascunhoVazio,
    nome: adicional.nome,
    grupo_id: String(adicional.grupo_id),
    acrescimo_preco: adicional.acrescimo_preco,
    produto_componente_id: adicional.produto_componente_id ? String(adicional.produto_componente_id) : "",
    era_componente: Boolean(adicional.produto_componente_id),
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
  naBiblioteca,
  aoFechar,
  aoSalvar,
  salvando,
  erroServidor,
}: {
  editor: EditorAberto;
  cardapio: CardapioAdministrativo;
  naBiblioteca: boolean;
  aoFechar: () => void;
  aoSalvar: (dados: DadosPorTipoCardapio[TipoRecursoCardapio]) => void;
  salvando: boolean;
  erroServidor?: ErroApi;
}) {
  const criandoGrupoNaBiblioteca = naBiblioteca && editor.tipo === "grupo" && editor.modo === "criar";
  const opcaoDaBiblioteca = naBiblioteca && editor.tipo === "adicional";
  const tituloPadrao = editor.valores.eh_combo
    ? editor.modo === "criar" ? "Novo combo" : "Editar combo"
    : editor.modo === "criar"
      ? ROTULOS_NOVO[editor.tipo]
      : `Editar ${ROTULOS_TIPO[editor.tipo]}`;
  const titulo = criandoGrupoNaBiblioteca ? "Criar grupo de complementos"
    : opcaoDaBiblioteca ? (editor.modo === "criar" ? "Adicionar opção" : "Editar opção") : tituloPadrao;
  const {
    register,
    control,
    getValues,
    setValue,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm<RascunhoEditor>({
    resolver: zodResolver(esquemaParaTipo(editor.tipo)),
    defaultValues: editor.valores,
    mode: "onChange",
  });
  const produtos = useMemo(() => cardapio.categorias.flatMap((categoria) => categoria.produtos), [cardapio.categorias]);
  const produtosPorId = useMemo(() => new Map(produtos.map((item) => [item.id, item])), [produtos]);
  const [grupoId, componenteId, preco, calculoCombo, descontoCombo, precoPromocional] = useWatch({
    control,
    name: ["grupo_id", "produto_componente_id", "preco", "calculo_combo", "percentual_desconto_combo", "preco_promocional"],
  });
  const grupoSelecionado = Number(grupoId);
  const donoDoGrupo = produtos.find((produto) => produto.grupos_adicionais.some((grupo) => grupo.id === grupoSelecionado));
  const componenteSelecionado = Boolean(componenteId);
  const incluidoNoPreco = Boolean(donoDoGrupo?.eh_combo && componenteSelecionado);
  const novoCombo = editor.valores.eh_combo && editor.modo === "criar";
  const produtoEditado = editor.id === undefined ? undefined : produtosPorId.get(editor.id);
  const editarComposicao = editor.valores.eh_combo && Boolean(
    novoCombo || grupoFixoDoCombo(produtoEditado) || produtoEditado?.grupos_adicionais.length === 0,
  );
  const adicionarAoCombo = editor.tipo === "adicional" && donoDoGrupo?.eh_combo;
  const adicionarAoModelo = editor.tipo === "adicional"
    && (cardapio.modelos_adicionais ?? []).some((grupo) => grupo.id === grupoSelecionado);
  const usarBuscaDeProduto = adicionarAoCombo || adicionarAoModelo;
  const ids = useWatch({ control, name: "produtos_combo_ids" });
  const itens = ids.flatMap((id) => produtosPorId.get(id) ?? []);

  function alterarItens(novos: ProdutoCardapio[]) {
    const nome = getValues("nome");
    if (!nome.trim() || nome === nomeSugerido(itens)) {
      setValue("nome", nomeSugerido(novos), { shouldDirty: true, shouldValidate: true });
    }
    setValue("produtos_combo_ids", novos.map((item) => item.id), { shouldDirty: true, shouldValidate: true });
  }

  const [percentual, setPercentual] = useState("");
  const precoNormalizado = normalizarValorMonetario(preco);
  const percentualNormalizado = normalizarValorMonetario(percentual);
  const pontosBase = percentualNormalizado ? paraCentavos(percentualNormalizado) : 0;
  const percentualCombo = editor.valores.eh_combo && calculoCombo === "percentual";
  const baseCombo = itens.length ? itens.reduce((total, item) => total + paraCentavos(item.preco), 0) : 10000;
  const exemploCombo = /^(?:[1-9]|[1-9][0-9])$/.test(descontoCombo)
    ? formatarValor(deCentavos(precoComDescontoPercentual(baseCombo, Number(descontoCombo))))
    : "";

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
    const anteriores = editor.valores.produtos_combo_ids;
    const alterouItens = anteriores.length !== rascunho.produtos_combo_ids.length
      || anteriores.some((id, indice) => id !== rascunho.produtos_combo_ids[indice]);
    if (alterouItens && !rascunho.produtos_combo_ids.length) {
      setError("produtos_combo_ids", { message: "Adicione ao menos um produto ao combo." });
      return;
    }
    aoSalvar(dadosDoRascunho(editor.tipo, {
      ...rascunho,
      produtos_combo_ids: alterouItens ? rascunho.produtos_combo_ids : [],
      acrescimo_preco: incluidoNoPreco ? "0.00" : rascunho.acrescimo_preco,
    }));
  }

  function calcularPromocao(precoInformado: string, descontoInformado: string) {
    const base = normalizarValorMonetario(precoInformado);
    const desconto = normalizarValorMonetario(descontoInformado);
    if (!base || !desconto) return;
    const pontos = paraCentavos(desconto);
    if (pontos <= 0 || pontos > 10000) return;
    const promocional = Math.floor((paraCentavos(base) * (10000 - pontos) + 5000) / 10000);
    setValue("preco_promocional", deCentavos(promocional), { shouldDirty: true, shouldValidate: true });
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
            {editarComposicao && <>
              <BuscaProdutosCombo categorias={cardapio.categorias} selecionados={itens} aoAlterar={alterarItens} />
              {campoErro("produtos_combo_ids") && <p role="alert" className="erro-campo">{campoErro("produtos_combo_ids")}</p>}
            </>}
            {adicionarAoModelo && <p className="campo-editor-cardapio--largo">
              Busque um produto do cardápio ou preencha o nome de uma opção avulsa.
            </p>}
            {usarBuscaDeProduto && (
              <BuscaProdutosCombo unico categorias={cardapio.categorias}
                rotuloSelecionados={adicionarAoModelo ? "Produto vinculado ao complemento" : undefined}
                selecionados={produtos.filter((item) => item.id === Number(componenteId))}
                aoAlterar={([item]) => {
                  setValue("produto_componente_id", item?.id.toString() ?? "", {
                    shouldValidate: true, shouldDirty: true,
                  });
                  if (adicionarAoModelo && item && !getValues("acrescimo_preco").trim()) {
                    setValue("acrescimo_preco", item.preco, { shouldValidate: true, shouldDirty: true });
                  }
                }} />
            )}
            {editor.tipo !== "adicional" || !componenteSelecionado ? <div className="campo-editor-cardapio campo-editor-cardapio--largo">
              <label htmlFor="cardapio-nome">{criandoGrupoNaBiblioteca ? "Nome do grupo" : editor.valores.eh_combo ? "Nome do combo" : "Nome"}</label>
              <input
                id="cardapio-nome"
                autoFocus={!editarComposicao && !usarBuscaDeProduto}
                maxLength={editor.valores.eh_combo ? 140 : undefined}
                aria-invalid={Boolean(campoErro("nome"))}
                {...register("nome")}
              />
              {campoErro("nome") ? <p className="erro-campo">{campoErro("nome")}</p> : null}
            </div> : null}

            {editor.tipo === "produto" ? (
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-categoria">{novoCombo ? "Onde o combo vai aparecer" : "Categoria"}</label>
                <select id="cardapio-categoria" {...register("categoria_id")}>
                  {cardapio.categorias.map((categoria) => (
                    <option value={categoria.id} key={categoria.id}>
                      {categoria.nome}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {editor.tipo === "grupo" && !criandoGrupoNaBiblioteca ? (
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-produto">Vínculo do grupo</label>
                <select id="cardapio-produto" {...register("produto_id")}>
                  <option value="">Modelo reutilizável</option>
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

            {editor.tipo === "adicional" ? (<>
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                <label htmlFor="cardapio-grupo">Grupo de adicionais</label>
                <select id="cardapio-grupo" {...register("grupo_id")}>
                  {(cardapio.modelos_adicionais ?? []).map((grupo) => (
                    <option value={grupo.id} key={grupo.id}>Modelo — {grupo.nome}</option>
                  ))}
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
              <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                {!usarBuscaDeProduto && <>
                <label htmlFor="cardapio-componente">Produto do cardápio</label>
                <select id="cardapio-componente" {...register("produto_componente_id")}>
                  <option value="">Opção sem vínculo com produto</option>
                  {produtos.filter((produto) => !produto.eh_combo && produto.id !== donoDoGrupo?.id).map((produto) => (
                    <option value={produto.id} key={produto.id}>{produto.nome}</option>
                  ))}
                </select>
                </>}
                {campoErro("produto_componente_id") ? <p className="erro-campo">{campoErro("produto_componente_id")}</p> : null}
              </div>
            </>) : null}

            {editor.tipo === "produto" ? (
              <>
                <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <label htmlFor="cardapio-descricao">Descrição</label>
                  <textarea id="cardapio-descricao" {...register("descricao")} />
                </div>
                {editor.valores.eh_combo ? <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <label htmlFor="cardapio-calculo-combo">Cálculo do preço do combo</label>
                  <select id="cardapio-calculo-combo" {...register("calculo_combo")}>
                    <option value="fixo">Preço total fixo</option>
                    <option value="percentual">Desconto sobre os preços dos itens</option>
                  </select>
                </div> : null}
                {percentualCombo ? <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <label htmlFor="cardapio-desconto-combo">Desconto sobre os itens (%)</label>
                  <input id="cardapio-desconto-combo" inputMode="numeric" maxLength={2}
                    aria-describedby="ajuda-desconto-combo" {...register("percentual_desconto_combo")} />
                  <p id="ajuda-desconto-combo">O sistema soma os preços avulsos dos produtos que o cliente escolher e aplica o desconto ao total. Adicionais com acréscimo são cobrados à parte.</p>
                  {exemploCombo ? <p role="status">
                    {itens.length ? "Pelos preços regulares, " : "Com esse desconto, "}
                    {formatarValor(deCentavos(baseCombo))} avulsos saem por {exemploCombo} no combo.
                  </p> : null}
                  {campoErro("percentual_desconto_combo") ? <p className="erro-campo">{campoErro("percentual_desconto_combo")}</p> : null}
                </div> : <>
                <div className="campo-editor-cardapio">
                  <label htmlFor="cardapio-preco">{editor.valores.eh_combo ? "Preço total do combo" : "Preço"}</label>
                  <input
                    id="cardapio-preco"
                    inputMode="decimal"
                    aria-invalid={Boolean(campoErro("preco"))}
                    {...register("preco", { onChange: (evento) => calcularPromocao(evento.target.value, percentual) })}
                  />
                  {campoErro("preco") ? <p className="erro-campo">{campoErro("preco")}</p> : null}
                </div>
                <div className="campo-editor-cardapio">
                  <label htmlFor="cardapio-preco-promocional">Preço promocional</label>
                  <input id="cardapio-preco-promocional" inputMode="decimal"
                    {...register("preco_promocional", { onChange: () => setPercentual("") })} />
                  {campoErro("preco_promocional") ? <p className="erro-campo">{campoErro("preco_promocional")}</p> : null}
                </div>
                <div className="campo-editor-cardapio campo-editor-cardapio--largo calculadora-promocao-cardapio">
                  <label htmlFor="cardapio-percentual">Desconto promocional (%)</label>
                  <input id="cardapio-percentual" inputMode="decimal" value={percentual} onChange={(evento) => {
                    setPercentual(evento.target.value);
                    calcularPromocao(preco, evento.target.value);
                  }} />
                  <p>O percentual é aplicado {editor.valores.eh_combo ? "ao preço fixo do combo" : "ao preço regular do produto"}.</p>
                  {precoNormalizado && precoPromocional && pontosBase > 0 && pontosBase <= 10000
                    ? <p role="status">De {formatarValor(precoNormalizado)} por {formatarValor(precoPromocional)}.</p> : null}
                </div>
                </>}
                <div className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <label htmlFor="cardapio-selos">Selos, separados por vírgulas</label>
                  <input id="cardapio-selos" {...register("selos")} />
                  {campoErro("selos") ? <p className="erro-campo">{campoErro("selos")}</p> : null}
                </div>
                <details className="campo-editor-cardapio campo-editor-cardapio--largo">
                  <summary>Dias e horários</summary>
                  <Controller control={control} name="horarios_disponibilidade" render={({ field }) => (
                    <HorariosProduto rotulo="Disponibilidade do produto" horarios={field.value} aoAlterar={field.onChange} />
                  )} />
                  {campoErro("horarios_disponibilidade") ? <p className="erro-campo">{campoErro("horarios_disponibilidade")}</p> : null}
                  {!percentualCombo ? <Controller control={control} name="horarios_promocao" render={({ field }) => (
                    <HorariosProduto rotulo="Horário da promoção" horarios={field.value} aoAlterar={field.onChange} />
                  )} /> : null}
                  {campoErro("horarios_promocao") ? <p className="erro-campo">{campoErro("horarios_promocao")}</p> : null}
                </details>
              </>
            ) : null}

            {editor.tipo === "adicional" && !incluidoNoPreco ? (
              <div className="campo-editor-cardapio">
                <label htmlFor="cardapio-acrescimo">Acréscimo de preço</label>
                <input
                  id="cardapio-acrescimo"
                  inputMode="decimal"
                  aria-invalid={Boolean(campoErro("acrescimo_preco"))}
                  {...register("acrescimo_preco")}
                />
                {adicionarAoModelo && <small>Valor cobrado ao escolher esta opção. Use zero se for gratuita.</small>}
                {campoErro("acrescimo_preco") ? (
                  <p className="erro-campo">{campoErro("acrescimo_preco")}</p>
                ) : null}
              </div>
            ) : null}

            {editor.tipo === "categoria" || editor.tipo === "produto" || editor.tipo === "grupo" ? (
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
                  <small>Zero torna o grupo opcional.</small>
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
                : opcaoDaBiblioteca ? "Salvar opção"
                : `${editor.modo === "criar" ? "Criar" : "Salvar"} ${editor.valores.eh_combo ? "combo" : ROTULOS_TIPO[editor.tipo]}`}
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

function EditorDuplicacaoProduto({
  produto, categorias, salvando, erro, aoFechar, aoSalvar,
}: {
  produto: ProdutoCardapio;
  categorias: CategoriaCardapio[];
  salvando: boolean;
  erro: Error | null;
  aoFechar: () => void;
  aoSalvar: (dados: DadosDuplicacaoProduto) => void;
}) {
  const [nome, definirNome] = useState(`${produto.nome.slice(0, 132)} (cópia)`);
  const [categoriaId, definirCategoriaId] = useState(produto.categoria_id);
  const [comoCombo, definirComoCombo] = useState(false);
  const detalhe = erro instanceof ErroApi ? Object.values(erro.campos ?? {})[0] : undefined;

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (nome.trim() && !salvando) {
      aoSalvar({ nome: nome.trim(), categoria_id: categoriaId, como_combo: comoCombo });
    }
  }

  return (
    <div className="fundo-editor-cardapio" role="presentation">
      <section className="editor-cardapio" role="dialog" aria-modal="true"
        aria-labelledby="titulo-duplicar-produto"
        onKeyDown={(evento) => controlarTecladoDialogo(evento, aoFechar)}>
        <header>
          <h3 id="titulo-duplicar-produto">Duplicar produto</h3>
          <button type="button" disabled={salvando} aria-label="Fechar editor" onClick={aoFechar}>Fechar</button>
        </header>
        <form onSubmit={enviar}>
          <fieldset disabled={salvando}>
            <p className="campo-editor-cardapio--largo">
              A cópia de {produto.nome} mantém a foto, a descrição e os complementos. Ela fica inativa até a equipe publicar.
            </p>
            <div className="campo-editor-cardapio campo-editor-cardapio--largo">
              <label htmlFor="nome-copia-produto">Nome da cópia</label>
              <input id="nome-copia-produto" autoFocus required maxLength={140} value={nome}
                onChange={(evento) => definirNome(evento.target.value)} />
            </div>
            <div className="campo-editor-cardapio campo-editor-cardapio--largo">
              <label htmlFor="categoria-copia-produto">Categoria de destino</label>
              <select id="categoria-copia-produto" value={categoriaId}
                onChange={(evento) => definirCategoriaId(Number(evento.target.value))}>
                {categorias.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}
              </select>
            </div>
            {!produto.eh_combo ? <label className="controle-binario-cardapio campo-editor-cardapio--largo">
              <input type="checkbox" checked={comoCombo} onChange={(evento) => definirComoCombo(evento.target.checked)} />
              <span><strong>Duplicar como combo</strong><small>Inclui o produto original como item principal. A equipe pode acrescentar os outros itens depois.</small></span>
            </label> : null}
          </fieldset>
          {erro ? <p role="alert">{detalhe ? primeiroTextoValidacao(detalhe) : erro.message}</p> : null}
          <footer>
            <button type="button" disabled={salvando} onClick={aoFechar}>Cancelar</button>
            <button className="acao-principal-cardapio" type="submit" disabled={salvando || !nome.trim()}>
              {salvando ? "Criando cópia…" : "Criar cópia"}
            </button>
          </footer>
        </form>
      </section>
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
  const [secao, setSecao] = useState<"produtos" | "biblioteca" | "cupom">("produtos");
  const [editor, setEditor] = useState<EditorAberto>();
  const [produtoParaCopiar, definirProdutoParaCopiar] = useState<ProdutoCardapio>();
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

  const mutacaoDuplicacao = useMutation({
    mutationFn: ({ produtoId, dados }: { produtoId: number; dados: DadosDuplicacaoProduto }) =>
      apiCardapio.duplicarProduto(unidade.slug, produtoId, dados),
    onSuccess: async () => {
      await clienteConsultas.invalidateQueries({ queryKey: chaveConsulta });
      setFiltro("todos");
      definirProdutoParaCopiar(undefined);
      setMensagem({ tipo: "sucesso", texto: "Cópia criada" });
    },
    onError: (erro) => {
      if (erro instanceof ErroApi && erro.codigo === "NAO_AUTENTICADO") redirecionarSessaoExpirada();
    },
  });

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
      const rotulo = variaveis.configuracao.valores.eh_combo ? "combo" : ROTULOS_TIPO[variaveis.configuracao.tipo];
      setEditor(undefined);
      setMensagem({
        tipo: "sucesso",
        texto: secao === "biblioteca" && variaveis.configuracao.tipo === "adicional"
          ? "Opção salva"
          : `${rotulo.charAt(0).toUpperCase()}${rotulo.slice(1)} ${variaveis.configuracao.modo === "criar" ? "criado" : "atualizado"}`,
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
  const fotosPorProduto = useMemo(
    () => new Map(consulta.data?.categorias.flatMap((categoria) =>
      categoria.produtos.map((produto) => [produto.id, produto.chave_foto] as const),
    )),
    [consulta.data?.categorias],
  );

  useEffect(() => {
    const dialogoAberto = Boolean(editor || exclusao || produtoParaCopiar);
    if (dialogoAberto) {
      haviaDialogoAberto.current = true;
      return;
    }
    if (haviaDialogoAberto.current) {
      focoAntesDoDialogo.current?.focus();
      haviaDialogoAberto.current = false;
    }
  }, [editor, exclusao, produtoParaCopiar]);

  function registrarFocoDeOrigem() {
    focoAntesDoDialogo.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  function abrirCriacao(
    tipo: TipoRecursoCardapio,
    relacao?: { categoriaId?: number; produtoId?: number; grupoId?: number; combo?: boolean },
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
        eh_combo: Boolean(relacao?.combo),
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

      <div className="filtros-cardapio secoes-cardapio" aria-label="Seções do cardápio">
        <button type="button" aria-pressed={secao === "produtos"} className={secao === "produtos" ? "ativo" : undefined} onClick={() => setSecao("produtos")}>Produtos e combos</button>
        <button type="button" aria-pressed={secao === "biblioteca"} className={secao === "biblioteca" ? "ativo" : undefined} onClick={() => setSecao("biblioteca")}>Complementos reutilizáveis</button>
        <button type="button" aria-pressed={secao === "cupom"} className={secao === "cupom" ? "ativo" : undefined} onClick={() => setSecao("cupom")}>Cupons promocionais</button>
      </div>

      {secao === "produtos" ? <div className="barra-cardapio">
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
        <div className="acoes-produto-cardapio">
        <button type="button" disabled={!cardapioAtual.categorias.length} onClick={() => abrirCriacao("produto", { categoriaId: cardapioAtual.categorias[0]?.id, combo: true })}>
          Novo combo
        </button>
        <button
          type="button"
          className="acao-principal-cardapio"
          onClick={() => abrirCriacao("categoria")}
        >
          Nova categoria
        </button>
        </div>
      </div> : null}

      {mensagem ? (
        <p
          className={`mensagem-cardapio mensagem-cardapio--${mensagem.tipo}`}
          role={mensagem.tipo === "erro" ? "alert" : "status"}
        >
          {mensagem.texto}
        </p>
      ) : null}

      {secao === "cupom" ? <CuponsPromocionais slug={unidade.slug} /> : secao === "biblioteca" ? (
        <BibliotecaAdicionais slug={unidade.slug} modelos={cardapioAtual.modelos_adicionais ?? []}
          produtos={cardapioAtual.categorias.flatMap((categoria) => categoria.produtos)}
          acoes={{
            aoCriar: () => abrirCriacao("grupo"),
            aoEditar: (grupo) => abrirEdicao("grupo", grupo.id, grupo.nome, valoresParaGrupo(grupo)),
            aoExcluir: (grupo) => solicitarExclusao("grupo", grupo.id, grupo.nome),
            aoAdicionarOpcao: (grupo) => abrirCriacao("adicional", { grupoId: grupo.id }),
            aoEditarOpcao: (opcao) => abrirEdicao("adicional", opcao.id, opcao.nome, valoresParaAdicional(opcao)),
            aoExcluirOpcao: (opcao) => solicitarExclusao("adicional", opcao.id, opcao.nome),
            aoReplicar: () => void clienteConsultas.invalidateQueries({ queryKey: chaveConsulta }),
          }} />
      ) : categoriasFiltradas.length ? (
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
                            {produto.eh_combo ? <span className="estado-registro">Combo</span> : null}
                            {!produto.ativo ? <span className="estado-registro inativo">Inativo</span> : null}
                            <span className={`estado-registro ${produto.disponivel ? "disponivel" : "indisponivel"}`}>
                              {produto.disponivel ? "Disponível" : "Indisponível"}
                            </span>
                          </div>
                          <p>{produto.descricao || "Sem descrição operacional."}</p>
                          {produto.eh_combo && !produto.grupos_adicionais.some((grupo) => grupo.adicionais.some((opcao) => opcao.produto_componente_id)) ? (
                            <p>Adicione os produtos aos grupos para disponibilizar o combo.</p>
                          ) : null}
                          <div className="metadados-produto-cardapio">
                            <strong>{produto.percentual_desconto_combo
                              ? `${produto.percentual_desconto_combo}% de desconto sobre os itens`
                              : formatarValor(produto.preco)}</strong>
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
                          <button type="button" aria-label={`Duplicar ${produto.nome}`}
                            onClick={() => {
                              registrarFocoDeOrigem();
                              setMensagem(undefined);
                              mutacaoDuplicacao.reset();
                              definirProdutoParaCopiar(produto);
                            }}>
                            Duplicar
                          </button>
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
                                    <strong className="nome-item-cardapio">
                                      {produto.eh_combo && adicional.produto_componente_id ? (
                                        <MiniaturaItemCardapio chaveFoto={fotosPorProduto.get(adicional.produto_componente_id)} nome={adicional.nome} />
                                      ) : null}
                                      {adicional.nome}
                                    </strong>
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
          naBiblioteca={secao === "biblioteca"}
          salvando={mutacaoEditor.isPending}
          erroServidor={mutacaoEditor.error instanceof ErroApi ? mutacaoEditor.error : undefined}
          aoFechar={() => {
            mutacaoEditor.reset();
            setEditor(undefined);
          }}
          aoSalvar={(dados) => mutacaoEditor.mutate({ configuracao: editor, dados })}
        />
      ) : null}

      {produtoParaCopiar ? (
        <EditorDuplicacaoProduto
          produto={produtoParaCopiar} categorias={cardapioAtual.categorias}
          salvando={mutacaoDuplicacao.isPending} erro={mutacaoDuplicacao.error}
          aoFechar={() => {
            if (!mutacaoDuplicacao.isPending) definirProdutoParaCopiar(undefined);
          }}
          aoSalvar={(dados) => mutacaoDuplicacao.mutate({ produtoId: produtoParaCopiar.id, dados })}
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
