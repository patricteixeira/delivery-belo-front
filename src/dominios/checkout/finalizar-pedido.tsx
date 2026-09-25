"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { CardapioPublico, InformacoesUnidade } from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { conferirLinhas } from "@/dominios/carrinho/revalidacao-carrinho";
import { deCentavos, formatarReais } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { calcularFrete, criarPedidoBh, type EntradaCheckout } from "./checkout";
import estilos from "./finalizar-pedido.module.css";

const CHAVE_TENTATIVA = "belo:bh:tentativa-checkout";
function obterChave() {
  try {
    const anterior = sessionStorage.getItem(CHAVE_TENTATIVA);
    if (anterior && /^[a-f0-9-]{36}$/.test(anterior)) return anterior;
  } catch { /* Armazenamento indisponível: a chave permanece na memória da tela. */ }
  const chave = crypto.randomUUID();
  try { sessionStorage.setItem(CHAVE_TENTATIVA, chave); } catch { /* Sem persistência. */ }
  return chave;
}
function encerrarTentativa() {
  try { sessionStorage.removeItem(CHAVE_TENTATIVA); } catch { /* Sem persistência. */ }
}

export function FinalizarPedido({ informacoes, cardapio }: {
  informacoes: InformacoesUnidade; cardapio: CardapioPublico;
}) {
  const { linhas, subtotalEmCentavos, limpar } = useCarrinho();
  const navegador = useRouter();
  const [tipo, definirTipo] = useState<"retirada" | "entrega">(
    informacoes.atendimento.aceita_retirada ? "retirada" : "entrega",
  );
  const [enviando, definirEnviando] = useState(false);
  const [problema, definirProblema] = useState("");
  const [codigoCriado, definirCodigoCriado] = useState("");
  const [tentativaPendente, definirTentativaPendente] = useState(false);
  const ocupado = useRef(false);
  const tentativa = useRef<EntradaCheckout | null>(null);
  const divergente = conferirLinhas(linhas, cardapio).some((linha) => linha.divergencias.length > 0);
  const frete = calcularFrete(tipo, subtotalEmCentavos, informacoes.frete);
  const aceita = tipo === "retirada" ? informacoes.atendimento.aceita_retirada : informacoes.atendimento.aceita_entrega;
  const bloqueado = !informacoes.aberto_agora || divergente || frete === null || !aceita;

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado.current || bloqueado || !linhas.length) return;
    ocupado.current = true;
    definirEnviando(true); definirProblema("");
    if (!tentativa.current) {
      const dados = new FormData(evento.currentTarget);
      const texto = (campo: string) => String(dados.get(campo) ?? "").trim();
      tentativa.current = {
        chave_checkout: obterChave(), total_conferido: deCentavos(subtotalEmCentavos + (frete ?? 0)),
        tipo_entrega: tipo, cliente_nome: texto("cliente_nome"), cliente_telefone: texto("cliente_telefone"),
        observacoes: texto("observacoes"),
        ...(tipo === "entrega" ? { endereco: Object.fromEntries(
          ["cep", "logradouro", "numero", "bairro", "cidade", "complemento"].map((campo) => [campo, texto(campo)]),
        ) } : {}),
        itens: linhas.map(({ produto_id, quantidade, adicionais_ids, observacao }) => ({
          produto_id, quantidade, adicionais_ids, observacao,
        })),
      };
    }
    try {
      definirTentativaPendente(true);
      const pedido = await criarPedidoBh(tentativa.current);
      encerrarTentativa();
      definirCodigoCriado(pedido.codigo_publico);
      limpar();
      navegador.push(`/bh/pedido/${pedido.codigo_publico}`);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status >= 400 && erro.status < 500) {
        definirProblema(erro.message);
        if (erro.status === 400 || erro.status === 404 || erro.status === 429) {
          tentativa.current = null; encerrarTentativa();
          definirTentativaPendente(false);
        }
      } else {
        definirProblema("Não recebemos a confirmação. Tente novamente com a mesma tentativa; seu pedido não será duplicado.");
      }
    } finally {
      ocupado.current = false; definirEnviando(false);
    }
  }

  if (codigoCriado) return <p role="status">Pedido criado. <Link href={`/bh/pedido/${codigoCriado}`}>Acompanhar e simular pagamento</Link></p>;
  if (!linhas.length) return <p>Seu carrinho está vazio. <Link href="/bh">Voltar ao cardápio</Link></p>;

  return <form className={estilos.formulario} onSubmit={enviar}>
    <p>Pedido de teste, sem cobrança nem entrega real. Após criar, você poderá simular o pagamento.</p>
    {!informacoes.aberto_agora ? <p role="status">A casa está fechada para novos pedidos.</p> : null}
    {divergente ? <p role="status">O cardápio mudou. Confira os itens no carrinho antes de continuar.</p> : null}
    <fieldset disabled={enviando || Boolean(problema && tentativaPendente)} className={estilos.campos}>
      <legend>Como deseja receber?</legend>
      {informacoes.atendimento.aceita_retirada ? <label className={estilos.opcao}>
        <input type="radio" name="tipo_entrega" checked={tipo === "retirada"} onChange={() => definirTipo("retirada")} />Retirada na loja
      </label> : null}
      {informacoes.atendimento.aceita_entrega ? <label className={estilos.opcao}>
        <input type="radio" name="tipo_entrega" checked={tipo === "entrega"} onChange={() => definirTipo("entrega")} />Entrega
      </label> : null}
      {!aceita ? <p>Nenhuma modalidade disponível agora.</p> : null}
      <label>Seu nome<input name="cliente_nome" autoComplete="name" required maxLength={160} /></label>
      <label>Telefone<input name="cliente_telefone" type="tel" autoComplete="tel" required minLength={10} maxLength={32} /></label>
      {tipo === "entrega" ? <>
        <label>CEP<input name="cep" autoComplete="postal-code" required maxLength={9} /></label>
        <label>Rua ou avenida<input name="logradouro" autoComplete="address-line1" required maxLength={200} /></label>
        <label>Número<input name="numero" required maxLength={30} /></label>
        <label>Complemento<input name="complemento" autoComplete="address-line2" maxLength={200} /></label>
        <label>Bairro<input name="bairro" required maxLength={100} /></label>
        <label>Cidade<input name="cidade" autoComplete="address-level2" required maxLength={100} /></label>
      </> : null}
      <label>Observação para a loja<textarea name="observacoes" maxLength={2000} rows={3} /></label>
    </fieldset>
    <section aria-label="Resumo do pedido" className={estilos.resumo}>
      <h2>Confira seu pedido</h2>
      <ul>{linhas.map((linha) => <li key={linha.linha_id}>
        {linha.quantidade} × {linha.exibicao.nome}
        {linha.exibicao.adicionais.length ? ` — ${linha.exibicao.adicionais.map((item) => item.nome).join(", ")}` : ""}
        {linha.observacao ? <p>{linha.observacao}</p> : null}
      </li>)}</ul>
      <p>Produtos: {formatarReais(subtotalEmCentavos)}</p>
      {frete === null ? <p role="status">Não há frete configurado para este valor. Escolha retirada ou ajuste o pedido.</p> : <>
        <p>Taxa de entrega: {formatarReais(frete)}</p>
        <p data-testid="total-checkout"><strong>Total: {formatarReais(subtotalEmCentavos + frete)}</strong></p>
      </>}
      <p>Prazo previsto: {tipo === "retirada" ? informacoes.atendimento.tempo_estimado_retirada_min : informacoes.atendimento.tempo_estimado_entrega_min} minutos.</p>
    </section>
    {problema ? <p role="alert">{problema}</p> : null}
    <button className="publico-entrar" type="submit" disabled={enviando || bloqueado}>
      {enviando ? "Criando pedido…" : problema && tentativaPendente ? "Tentar novamente" : "Criar pedido de teste"}
    </button>
    <Link href="/bh/carrinho">Voltar ao carrinho</Link>
  </form>;
}
