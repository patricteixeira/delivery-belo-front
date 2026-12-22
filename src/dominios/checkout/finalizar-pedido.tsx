"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { consultarCliente, esquecerCliente, type DadosCliente } from "@/dominios/clientes/api-cliente";
import { formatarTelefone } from "@/dominios/clientes/telefone";
import type { CardapioPublico, InformacoesUnidade } from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { conferirLinhas } from "@/dominios/carrinho/revalidacao-carrinho";
import { deCentavos, formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { calcularFrete, criarPedidoBh, type EntradaCheckout } from "./checkout";
import { CamposCartaoPagBank, criptografarCartao } from "./cartao-pagbank";
import { useCotacaoCheckout } from "./use-cotacao-checkout";
import estilos from "./finalizar-pedido.module.css";

const CHAVE_TENTATIVA = "belo:bh:tentativa-checkout";
const DADOS_VAZIOS: DadosCliente = { nome: "", telefone: "", endereco: {}, tipo_entrega: "retirada" };
const CAMPOS_ENDERECO = [
  { campo: "cep", rotulo: "CEP", limite: 9, completar: "postal-code" },
  { campo: "logradouro", rotulo: "Rua ou avenida", limite: 200, completar: "address-line1" },
  { campo: "numero", rotulo: "Número", limite: 30 },
  { campo: "complemento", rotulo: "Complemento", limite: 200, completar: "address-line2" },
  { campo: "bairro", rotulo: "Bairro", limite: 100 },
  { campo: "cidade", rotulo: "Cidade", limite: 100, completar: "address-level2" },
];

function resumirEndereco(endereco: DadosCliente["endereco"]) {
  return [endereco.logradouro, endereco.numero, endereco.complemento, endereco.bairro, endereco.cidade]
    .filter(Boolean).join(", ");
}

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
  const pagbank = informacoes.pagamento?.provedor === "pagbank" ? informacoes.pagamento : null;
  const [metodo, definirMetodo] = useState<"pix" | "cartao_credito">("pix");
  const [enviando, definirEnviando] = useState(false);
  const [problema, definirProblema] = useState("");
  const [codigoCriado, definirCodigoCriado] = useState("");
  const [tentativaPendente, definirTentativaPendente] = useState(false);
  const [cliente, definirCliente] = useState<DadosCliente>(DADOS_VAZIOS);
  const [enderecoSalvoId, definirEnderecoSalvoId] = useState("");
  const [editandoEndereco, definirEditandoEndereco] = useState(false);
  const [lembrar, definirLembrar] = useState(false);
  const [reconhecido, definirReconhecido] = useState<"cadastro" | "telefone" | null>(null);
  const [esquecendo, definirEsquecendo] = useState(false);
  const [avisoCliente, definirAvisoCliente] = useState("");
  const campoCep = useRef<HTMLInputElement>(null);
  const solicitouFocoEndereco = useRef(false);
  const editou = useRef(false);
  const ocupado = useRef(false);
  const tentativa = useRef<EntradaCheckout | null>(null);
  const itens = linhas.map(({ produto_id, quantidade, adicionais_ids, observacao }) => ({ produto_id, quantidade, adicionais_ids, observacao }));
  const trajetos = tipo === "entrega" && informacoes.frete.modo === "por_distancia";
  const promocaoFrete = trajetos ? informacoes.frete.frete_gratis_condicionado : undefined;
  const aceita = tipo === "retirada" ? informacoes.atendimento.aceita_retirada : informacoes.atendimento.aceita_entrega;
  const divergente = conferirLinhas(linhas, cardapio).some((linha) => linha.divergencias.length > 0);
  const telefone = formatarTelefone(cliente.telefone);
  const telefoneValido = /^\+55 \d{2} \d{8,9}$/.test(telefone);
  const enderecoCompleto = tipo === "retirada" || CAMPOS_ENDERECO.every(({ campo }) =>
    campo === "complemento" || Boolean(cliente.endereco[campo]?.trim()));
  const podeCotar = aceita && informacoes.aberto_agora && !divergente && itens.length > 0 && enderecoCompleto;
  const descontoAutomatico = Boolean(informacoes.desconto_primeira_compra_automatico);
  const cotacaoAutomatica = descontoAutomatico && podeCotar && telefoneValido && !tentativaPendente;
  const aceitaCupons = informacoes.cupom_promocional_disponivel || informacoes.cupom_primeira_compra_disponivel;
  const cotacao = useCotacaoCheckout({
    tipo_entrega: tipo,
    cliente_telefone: telefoneValido ? telefone : "",
    ...(tipo === "entrega" ? { endereco: Object.fromEntries(CAMPOS_ENDERECO.map(({ campo }) => [campo, (cliente.endereco[campo] ?? "").trim()])) } : {}),
    itens,
  }, subtotalEmCentavos, cotacaoAutomatica);
  const frete = cotacao.cotacao ? paraCentavos(cotacao.cotacao.taxa_entrega) : calcularFrete(tipo, subtotalEmCentavos, informacoes.frete);
  const desconto = cotacao.cotacao ? paraCentavos(cotacao.cotacao.desconto) : 0;
  const total = subtotalEmCentavos - desconto + (frete ?? 0);
  const cotacaoPendente = Boolean((cotacaoAutomatica || cotacao.cupomAplicado) && !cotacao.cotacao);
  const bloqueado = !informacoes.aberto_agora || divergente || frete === null || !aceita
    || (!tentativaPendente && (cotacaoPendente || (descontoAutomatico && (!telefoneValido || !enderecoCompleto))));
  const enderecosSalvos = cliente.enderecos ?? [];
  const exibirCamposEndereco = !enderecoSalvoId || editandoEndereco
    || CAMPOS_ENDERECO.some(({ campo }) => campo !== "complemento" && !cliente.endereco[campo]?.trim());

  useEffect(() => {
    const controle = new AbortController();
    void consultarCliente(controle.signal).then((dados) => {
      if (!dados || controle.signal.aborted || editou.current) return;
      const telefone = formatarTelefone(dados.telefone);
      const enderecoSalvo = dados.enderecos?.[0];
      definirCliente({ ...dados, telefone, endereco: enderecoSalvo?.endereco ?? dados.endereco });
      definirEnderecoSalvoId(enderecoSalvo?.id ?? "");
      definirReconhecido(dados.nome ? "cadastro" : "telefone");
      definirLembrar(Boolean(dados.nome));
      if ((dados.tipo_entrega === "entrega" && informacoes.atendimento.aceita_entrega)
        || (dados.tipo_entrega === "retirada" && informacoes.atendimento.aceita_retirada)) definirTipo(dados.tipo_entrega);
    }).catch(() => {
      if (!controle.signal.aborted) definirAvisoCliente("Não conseguimos recuperar seus dados agora. Você pode preencher e continuar.");
    });
    return () => controle.abort();
  }, [informacoes.atendimento.aceita_entrega, informacoes.atendimento.aceita_retirada]);

  useEffect(() => {
    if (solicitouFocoEndereco.current && campoCep.current) {
      campoCep.current.focus();
      solicitouFocoEndereco.current = false;
    }
  }, [enderecoSalvoId, exibirCamposEndereco]);

  function selecionarEndereco(id: string) {
    const endereco = enderecosSalvos.find((salvo) => salvo.id === id);
    editou.current = true;
    definirEnderecoSalvoId(endereco?.id ?? "");
    definirCliente((anterior) => ({ ...anterior, endereco: endereco?.endereco ?? {} }));
    definirEditandoEndereco(false);
  }

  async function esquecer() {
    if (ocupado.current) return;
    ocupado.current = true; definirEsquecendo(true);
    try {
      await esquecerCliente();
      definirCliente(DADOS_VAZIOS); definirReconhecido(null); definirLembrar(false);
      definirEnderecoSalvoId(""); definirEditandoEndereco(false);
      definirAvisoCliente("Dados esquecidos neste dispositivo.");
      editou.current = true;
    } catch { definirAvisoCliente("Não foi possível esquecer os dados. Tente novamente."); }
    finally { ocupado.current = false; definirEsquecendo(false); }
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado.current || bloqueado || !linhas.length) return;
    ocupado.current = true;
    definirEnviando(true); definirProblema("");
    try {
      if (!tentativa.current) {
        const formulario = evento.currentTarget;
        const dados = new FormData(formulario);
        const texto = (campo: string) => String(dados.get(campo) ?? "").trim();
        const telefone = formatarTelefone(texto("cliente_telefone"));
        let dadosPagamento: EntradaCheckout["dados_pagamento"];
        if (pagbank) {
          try {
            dadosPagamento = {
              metodo, cpf: texto("cpf"), email: texto("email"),
              ...(metodo === "cartao_credito"
                ? { cartao_criptografado: criptografarCartao(formulario, pagbank.chave_publica_cartao) }
                : {}),
            };
          } catch (erro) {
            definirProblema(erro instanceof Error ? erro.message : "Confira os dados do cartão.");
            return;
          }
        }
        tentativa.current = {
          lembrar_cliente: lembrar,
          chave_checkout: obterChave(),
          total_conferido: deCentavos(total),
          tipo_entrega: tipo,
          cliente_nome: texto("cliente_nome"),
          cliente_telefone: telefone,
          ...(cotacao.cupomAplicado ? { cupom_codigo: cotacao.cupomAplicado } : {}),
          observacoes: texto("observacoes"),
          ...(tipo === "entrega" ? { endereco: Object.fromEntries(
            CAMPOS_ENDERECO.map(({ campo }) => [campo, dados.has(campo) ? texto(campo) : (cliente.endereco[campo] ?? "").trim()]),
          ) } : {}),
          ...(tipo === "entrega" && lembrar && enderecoSalvoId
            ? { endereco_salvo_id: enderecoSalvoId } : {}),
          itens,
          ...(dadosPagamento ? { dados_pagamento: dadosPagamento } : {}),
        };
      }
      definirTentativaPendente(true);
      const pedido = await criarPedidoBh(tentativa.current);
      encerrarTentativa();
      tentativa.current = null;
      definirCodigoCriado(pedido.codigo_publico);
      limpar();
      navegador.push(`/bh/pedido/${pedido.codigo_publico}`);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status >= 400 && erro.status < 500) {
        definirProblema(erro.message);
        if (erro.status === 400 || (!pagbank && (erro.status === 404 || erro.status === 429))) {
          tentativa.current = null; encerrarTentativa();
          definirTentativaPendente(false);
          if (erro.status === 400 && descontoAutomatico) cotacao.cotar();
        }
      } else {
        definirProblema("Não recebemos a confirmação. Tente novamente com a mesma tentativa; seu pedido não será duplicado.");
      }
    } finally {
      ocupado.current = false; definirEnviando(false);
    }
  }

  if (codigoCriado) return <p role="status">Pedido criado. <Link href={`/bh/pedido/${codigoCriado}`}>{pagbank ? "Acompanhar pedido" : "Acompanhar e simular pagamento"}</Link></p>;
  if (!linhas.length) return <p>Seu carrinho está vazio. <Link href="/bh">Voltar ao cardápio</Link></p>;

  return <form method="post" className={estilos.formulario} onSubmit={enviar} onChange={() => { editou.current = true; }}>
    {pagbank ? (pagbank.sandbox ? <p>Ambiente de teste do PagBank. Use dados de teste.</p> : null)
      : <p>Pedido de teste, sem cobrança nem entrega real. Após criar, você poderá simular o pagamento.</p>}
    {!informacoes.aberto_agora ? <p role="status">A casa está fechada para novos pedidos.</p> : null}
    {divergente ? <p role="status">O cardápio mudou. Confira os itens no carrinho antes de continuar.</p> : null}
    {reconhecido ? <div>
      <p>{reconhecido === "cadastro" ? "Seus dados já estão preenchidos." : "Preenchemos seu telefone do WhatsApp."}</p>
      <button type="button" disabled={enviando || esquecendo || tentativaPendente} onClick={() => void esquecer()}>Esquecer meus dados neste dispositivo</button>
    </div> : null}
    {avisoCliente ? <p role="status">{avisoCliente}</p> : null}
    <fieldset disabled={enviando || esquecendo || Boolean(problema && tentativaPendente)} className={estilos.campos}>
      <legend>Como deseja receber?</legend>
      {informacoes.atendimento.aceita_retirada ? <label className={estilos.opcao}>
        <input type="radio" name="tipo_entrega" checked={tipo === "retirada"} onChange={() => definirTipo("retirada")} />Retirada na loja
      </label> : null}
      {informacoes.atendimento.aceita_entrega ? <label className={estilos.opcao}>
        <input type="radio" name="tipo_entrega" checked={tipo === "entrega"} onChange={() => definirTipo("entrega")} />Entrega
      </label> : null}
      {!aceita ? <p>Nenhuma modalidade disponível agora.</p> : null}
      <label>Seu nome<input name="cliente_nome" autoComplete="name" required maxLength={pagbank ? 120 : 160} value={cliente.nome} onChange={(evento) => definirCliente({ ...cliente, nome: evento.target.value })} /></label>
      <label>Telefone<input name="cliente_telefone" type="tel" autoComplete="tel" required minLength={10} maxLength={32} value={cliente.telefone}
        onChange={(evento) => definirCliente({ ...cliente, telefone: evento.target.value })}
        onBlur={(evento) => definirCliente({ ...cliente, telefone: formatarTelefone(evento.target.value) })} /></label>
      {tipo === "entrega" ? <>
        {enderecosSalvos.length ? <>
          <label>Endereço de entrega<select value={enderecoSalvoId} onChange={(evento) => selecionarEndereco(evento.target.value)}>
            {!enderecoSalvoId ? <option value="" disabled>Novo endereço</option> : null}
            {enderecosSalvos.map(({ id, endereco }) => <option key={id} value={id}>{resumirEndereco(endereco)}</option>)}
          </select></label>
          {enderecoSalvoId ? <div className={estilos.acoesEndereco}>
            {!exibirCamposEndereco ? <button type="button" onClick={() => {
              solicitouFocoEndereco.current = true;
              definirEditandoEndereco(true);
            }}>Editar endereço</button> : null}
            <button type="button" onClick={() => {
              solicitouFocoEndereco.current = true;
              selecionarEndereco("");
            }}>Adicionar endereço</button>
          </div> : null}
        </> : null}
        {exibirCamposEndereco ? CAMPOS_ENDERECO.map(({ campo, rotulo, limite, completar }) => <label key={campo}>{rotulo}<input
          ref={campo === "cep" ? campoCep : undefined}
          name={campo} autoComplete={completar} required={campo !== "complemento"} maxLength={limite}
          value={cliente.endereco[campo] ?? ""} onChange={(evento) => definirCliente({ ...cliente, endereco: { ...cliente.endereco, [campo]: evento.target.value } })}
        /></label>) : null}
      </> : null}
      <label className={estilos.opcao}><input type="checkbox" checked={lembrar} onChange={(evento) => definirLembrar(evento.target.checked)} />Lembrar meus dados para os próximos pedidos</label>
      <label>Observação para a loja<textarea name="observacoes" maxLength={2000} rows={3} /></label>
    </fieldset>
    {trajetos || descontoAutomatico || aceitaCupons ? <fieldset className={estilos.campos}
      disabled={enviando || esquecendo || tentativaPendente || !informacoes.aberto_agora || divergente}>
      <legend>Entrega e descontos</legend>
      {promocaoFrete ? (
        <p>Frete grátis até {Number(promocaoFrete.ate_km).toLocaleString("pt-BR")} km para pedidos acima de {formatarReais(paraCentavos(promocaoFrete.acima_subtotal))} em produtos.</p>
      ) : null}
      {trajetos ? <div className={estilos.acoesEndereco}>
        <button type="button" disabled={!podeCotar || cotacao.consultando} onClick={() => cotacao.cotar()}>Calcular entrega</button>
      </div> : null}
      {descontoAutomatico && !telefoneValido ? <p>Informe seu telefone para verificar os 10% de desconto da primeira compra.</p> : null}
      {aceitaCupons ? <div className={estilos.cupom}>
        <label>Código do cupom<input value={cotacao.codigo} maxLength={40} onChange={(evento) => cotacao.setCodigo(evento.target.value)} /></label>
        <button type="button" disabled={!podeCotar || !telefoneValido || !cotacao.codigo.trim() || cotacao.consultando} onClick={() => cotacao.cotar(cotacao.codigo)}>Aplicar cupom</button>
        {cotacao.cupomAplicado ? <button type="button" onClick={cotacao.removerCupom}>Remover cupom</button> : null}
      </div> : null}
      {cotacao.cotacao?.cupom_frete_gratis ? <p role="status">Frete grátis com o cupom {cotacao.cotacao.cupom_codigo}.</p> : null}
      {cotacao.consultando ? <p role="status">Calculando o pedido…</p> : null}
      {cotacao.erro && descontoAutomatico && !cotacao.cupomAplicado ? <button type="button" onClick={() => cotacao.cotar()}>Recalcular pedido</button> : null}
      {cotacao.erro ? <p role="alert">{cotacao.erro}</p> : null}
    </fieldset> : null}
    {pagbank ? <fieldset disabled={enviando || esquecendo || tentativaPendente} className={estilos.campos}>
      <legend>Como deseja pagar?</legend>
      <label className={estilos.opcao}><input type="radio" name="metodo_pagamento" checked={metodo === "pix"} onChange={() => definirMetodo("pix")} />Pix</label>
      {pagbank.chave_publica_cartao ? <label className={estilos.opcao}>
        <input type="radio" name="metodo_pagamento" checked={metodo === "cartao_credito"} onChange={() => definirMetodo("cartao_credito")} />Cartão de crédito
      </label> : null}
      <label>CPF<input name="cpf" inputMode="numeric" maxLength={14} required /></label>
      <label>E-mail<input name="email" type="email" autoComplete="email" maxLength={255} required /></label>
      {metodo === "cartao_credito" ? <CamposCartaoPagBank repetir={tentativaPendente} /> : null}
    </fieldset> : null}
    <section aria-label="Resumo do pedido" className={estilos.resumo}>
      <h2>Confira seu pedido</h2>
      <ul>{linhas.map((linha) => <li key={linha.linha_id}>
        {linha.quantidade} × {linha.exibicao.nome}
        {linha.exibicao.adicionais.length ? ` — ${linha.exibicao.adicionais.map((item) => item.nome).join(", ")}` : ""}
        {linha.observacao ? <p>{linha.observacao}</p> : null}
      </li>)}</ul>
      <p>Produtos: {formatarReais(subtotalEmCentavos)}</p>
      {desconto ? <p>{cotacao.cotacao?.desconto_primeira_compra ? "Desconto de primeira compra" : "Desconto do cupom"}: −{formatarReais(desconto)}</p> : null}
      {cotacaoPendente ? <p role="status">Confira o desconto e o total antes de pagar.</p>
        : frete === null ? <p role="status">{trajetos ? "Calcule a entrega para o endereço selecionado." : "Não há frete configurado para este valor. Escolha retirada ou ajuste o pedido."}</p> : <>
        <p>Taxa de entrega: {formatarReais(frete)}</p>
        <p data-testid="total-checkout"><strong>Total: {formatarReais(total)}</strong></p>
      </>}
      {!trajetos || cotacao.cotacao ? <p>Prazo previsto: {cotacao.cotacao?.tempo_estimado_min ?? (tipo === "retirada" ? informacoes.atendimento.tempo_estimado_retirada_min : informacoes.atendimento.tempo_estimado_entrega_min)} minutos.</p> : null}
    </section>
    {problema ? <p role="alert">{problema}</p> : null}
    <button className="publico-entrar" type="submit" disabled={enviando || esquecendo || bloqueado}>
      {enviando ? "Criando pedido…" : problema && tentativaPendente ? "Tentar novamente" : pagbank ? "Pagar pedido" : "Criar pedido de teste"}
    </button>
    <Link href="/bh/carrinho">Voltar ao carrinho</Link>
    <a href="/bh/novidades" target="_blank" rel="noopener">Receber ofertas da Belô em outra aba (opcional)</a>
  </form>;
}
