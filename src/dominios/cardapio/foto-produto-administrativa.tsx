"use client";

import { useEffect, useId, useRef, useState } from "react";
import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./foto-produto-administrativa.module.css";

interface PropriedadesFoto {
  slugUnidade: string;
  produto: { id: number; nome: string; chave_foto: string };
  aoSalvar(chave: string): void;
  aoExpirarSessao(): void;
}

function descreverErro(erro: unknown): string {
  if (erro instanceof ErroApi) {
    if (erro.status === 409) return "A foto foi alterada por outro operador. Recarregue o cardápio e confira a imagem atual antes de tentar novamente.";
    if (erro.status === 403) return "Sua sessão ou permissão não permite alterar esta foto. Entre novamente para continuar.";
    if (erro.status === 404) return "Este produto não está mais disponível para edição nesta unidade.";
    const campo = erro.campos?.foto;
    if (Array.isArray(campo) && typeof campo[0] === "string") return campo[0];
  }
  return "Não foi possível confirmar a alteração. Confira o cardápio antes de tentar novamente; a foto pode ter sido salva se a conexão caiu após o envio.";
}

export function FotoProdutoAdministrativa({ slugUnidade, produto, aoSalvar, aoExpirarSessao }: PropriedadesFoto) {
  const [aberta, definirAberta] = useState(false);
  const [arquivo, definirArquivo] = useState<File | null>(null);
  const [previa, definirPrevia] = useState("");
  const [salvando, definirSalvando] = useState(false);
  const [removendo, definirRemovendo] = useState(false);
  const [erro, definirErro] = useState("");
  const [mensagem, definirMensagem] = useState("");
  const chaveConferida = useRef(produto.chave_foto);
  const previaAtual = useRef("");
  const requisicao = useRef<AbortController | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const identificador = useId();

  useEffect(() => () => {
    if (previaAtual.current) URL.revokeObjectURL(previaAtual.current);
    requisicao.current?.abort();
  }, []);

  if (slugUnidade !== "bh") return null;

  function descartarPrevia() {
    if (previaAtual.current) URL.revokeObjectURL(previaAtual.current);
    previaAtual.current = "";
    definirPrevia(""); definirArquivo(null);
  }

  function selecionar(nova: File | undefined) {
    descartarPrevia(); definirErro(""); definirRemovendo(false);
    if (!nova) return;
    if (nova.size > 5 * 1024 * 1024) { definirErro("Envie uma foto de até 5 MB."); return; }
    if (!["image/jpeg", "image/png", "image/webp"].includes(nova.type)) {
      definirErro("Escolha uma foto JPEG, PNG ou WebP."); return;
    }
    const url = URL.createObjectURL(nova);
    previaAtual.current = url;
    definirPrevia(url); definirArquivo(nova);
  }

  async function salvar(remover = false) {
    if (requisicao.current || (!remover && !arquivo)) return;
    const controle = new AbortController();
    requisicao.current = controle;
    definirSalvando(true); definirErro("");
    const corpo = new FormData();
    corpo.set("chave_foto_atual", chaveConferida.current);
    if (arquivo) corpo.set("foto", arquivo, arquivo.name);
    try {
      const atual = await clienteApi.solicitar<{ chave_foto: string }>(
        `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/produtos/${produto.id}/foto/`,
        { metodo: remover ? "DELETE" : "POST", corpo: remover ? { chave_foto_atual: chaveConferida.current } : corpo, sinal: controle.signal },
      );
      if (controle.signal.aborted) return;
      chaveConferida.current = atual.chave_foto;
      descartarPrevia(); definirAberta(false); definirRemovendo(false);
      definirMensagem(remover ? "Foto removida." : "Foto atualizada.");
      aoSalvar(atual.chave_foto);
      requestAnimationFrame(() => botao.current?.focus({ preventScroll: true }));
    } catch (falha) {
      if (controle.signal.aborted) return;
      if (falha instanceof ErroApi && falha.status === 401) aoExpirarSessao();
      definirErro(descreverErro(falha));
    } finally {
      if (!controle.signal.aborted) { requisicao.current = null; definirSalvando(false); }
    }
  }

  const atual = resolverUrlFoto(produto.chave_foto);
  return <div className={estilos.foto}>
    <button type="button" ref={botao} aria-label={`Foto de ${produto.nome}`} aria-expanded={aberta}
      disabled={salvando} onClick={() => {
        if (aberta) return;
        chaveConferida.current = produto.chave_foto;
        definirAberta(true); definirMensagem(""); definirErro("");
      }}>Foto</button>
    {mensagem ? <p role="status">{mensagem}</p> : null}
    {aberta ? <section aria-label={`Foto de ${produto.nome}`} className={estilos.editor}>
      <h5>Foto de {produto.nome}</h5>
      {atual ? /* eslint-disable-next-line @next/next/no-img-element */
        <img className={estilos.previa} src={atual} alt={`Foto atual de ${produto.nome}`} /> : <p>Produto sem foto.</p>}
      <p>JPEG, PNG ou WebP, até 5 MB e 16 megapixels. A imagem será ajustada para o cardápio.</p>
      <label htmlFor={identificador}>Escolher foto</label>
      <input id={identificador} type="file" accept="image/jpeg,image/png,image/webp" disabled={salvando}
        onChange={(evento) => selecionar(evento.target.files?.[0])} />
      {previa ? /* eslint-disable-next-line @next/next/no-img-element */
        <img className={estilos.previa} src={previa} alt={`Prévia da nova foto de ${produto.nome}`} /> : null}
      {erro ? <p role="alert">{erro}</p> : null}
      {removendo ? <p>Remover a foto de {produto.nome} do cardápio?</p> : null}
      <div className={estilos.acoes}>
        <button type="button" disabled={salvando || !arquivo} onClick={() => void salvar()}>{salvando ? "Enviando…" : "Salvar foto"}</button>
        {produto.chave_foto ? <button type="button" disabled={salvando} onClick={() => {
          if (removendo) void salvar(true); else definirRemovendo(true);
        }}>{removendo ? "Confirmar remoção" : "Remover foto"}</button> : null}
        <button type="button" disabled={salvando} onClick={() => {
          descartarPrevia(); definirAberta(false); definirRemovendo(false); definirErro("");
          botao.current?.focus({ preventScroll: true });
        }}>Cancelar foto</button>
      </div>
    </section> : null}
  </div>;
}
