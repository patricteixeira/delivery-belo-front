"use client";

import { useEffect, useState } from "react";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { clienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";
import type { PedidoAdministrativo } from "./tipos";

type Entrega = NonNullable<PedidoAdministrativo["entrega_ifood"]>;
type Motivo = { codigo: number; descricao: string };
type Acao =
  | { acao: "cancelar"; motivo: number }
  | { acao: "validar_coleta"; codigo: string }
  | { acao: "aceitar_endereco" | "recusar_endereco"; evento: string };

interface Propriedades {
  entrega: Entrega;
  pedidoId: number;
  slug: string;
  papel: PapelUnidade;
  online: boolean;
  aoAtualizar: () => void;
}

function MudancaEndereco({ mudanca, gerencia, bloqueado, enviar }: {
  mudanca: NonNullable<Entrega["mudanca"]>;
  gerencia: boolean;
  bloqueado: boolean;
  enviar: (acao: Acao) => void;
}) {
  const { endereco, evento, vence_em: prazo } = mudanca;
  const [expirou, definirExpirou] = useState(() => Date.parse(prazo) <= Date.now());
  useEffect(() => {
    const aviso = setTimeout(() => definirExpirou(true), Math.max(0, Date.parse(prazo) - Date.now()));
    return () => clearTimeout(aviso);
  }, [prazo]);
  const destino = [endereco.logradouro, endereco.numero, endereco.complemento, endereco.bairro,
    endereco.cidade, endereco.cep, endereco.referencia].filter(Boolean).join(", ");
  const horario = new Date(prazo).toLocaleTimeString("pt-BR", {
    hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo",
  });
  return (
    <section className="confirmacao-pedido">
      <strong>Alteração de endereço</strong>
      <p>{destino || "Endereço incompleto"}</p>
      {expirou ? <p>Prazo encerrado. Confira o destino no iFood.</p> : <>
        <p>{gerencia ? "Responda" : "Avise a gerência"} até {horario}.</p>
        {gerencia && <div>
          <button type="button" className="acao-secundaria-pedido" disabled={bloqueado}
            onClick={() => enviar({ acao: "recusar_endereco", evento })}>Recusar endereço</button>
          <button type="button" className="acao-pedido"
            disabled={bloqueado || !endereco.logradouro || !endereco.numero || !endereco.cidade}
            onClick={() => enviar({ acao: "aceitar_endereco", evento })}>Aceitar endereço</button>
        </div>}
      </>}
    </section>
  );
}

export function OperacoesIfood({ entrega, pedidoId, slug, papel, online, aoAtualizar }: Propriedades) {
  const [codigo, definirCodigo] = useState("");
  const [motivos, definirMotivos] = useState<Motivo[]>();
  const [motivo, definirMotivo] = useState("");
  const [ocupado, definirOcupado] = useState(false);
  const [mensagem, informar] = useState("");
  const [enviado, definirEnviado] = useState(false);
  if (!["solicitada", "em_transito"].includes(entrega.estado)) return null;
  if (entrega.operacao_pendente) {
    return <p role="status" className="nota-pagamento">Aguardando confirmação do iFood. Confira a corrida antes de prosseguir.</p>;
  }
  const rota = `/api/administracao/unidades/${encodeURIComponent(slug)}/pedidos/${pedidoId}/entrega-ifood/`;
  const gerencia = papel === "admin_geral" || papel === "gerente_unidade";
  const bloqueado = !online || ocupado || enviado;

  async function solicitar(corpo?: Acao) {
    if (bloqueado) return;
    definirOcupado(true);
    informar("");
    try {
      if (!corpo) {
        const resposta = await clienteApi.solicitar<{ motivos: Motivo[] }>(rota);
        definirMotivos(resposta.motivos);
        definirMotivo("");
        return;
      }
      const resposta = await clienteApi.solicitar<{ mensagem: string }>(rota, { metodo: "POST", corpo });
      definirEnviado(corpo.acao !== "validar_coleta");
      definirMotivos(undefined);
      if (corpo.acao !== "validar_coleta") informar(resposta.mensagem);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.campos?.codigo) informar("Confira o código com o entregador.");
      else informar(erro instanceof ErroApi ? erro.mensagem : "Sem confirmação. Confira a corrida no iFood.");
    } finally {
      if (corpo) {
        definirCodigo("");
        aoAtualizar();
      }
      definirOcupado(false);
    }
  }

  return <>
    {mensagem && <p className="nota-pagamento" role="status">{mensagem}</p>}
    {entrega.mudanca && <MudancaEndereco mudanca={entrega.mudanca} gerencia={gerencia}
      bloqueado={bloqueado} enviar={solicitar} />}
    {entrega.estado === "solicitada" && <>
      {entrega.coleta === "pendente" &&
        <form className="confirmacao-pedido" onSubmit={evento => {
          evento.preventDefault();
          if (/^[0-9]{4,8}$/.test(codigo)) void solicitar({ acao: "validar_coleta", codigo });
        }}>
          <p>Peça o código ao entregador e confira antes de liberar o pedido.</p>
          <label>Código de coleta
            <input autoComplete="off" inputMode="numeric" maxLength={8} pattern="[0-9]{4,8}"
              required disabled={bloqueado} value={codigo} onChange={evento => definirCodigo(evento.target.value)} />
          </label>
          <button className="acao-pedido" disabled={bloqueado || !/^[0-9]{4,8}$/.test(codigo)}>Conferir código</button>
        </form>}
      {entrega.coleta === "indisponivel" && <p role="alert">Confira o código no iFood antes de liberar o pedido.</p>}
      {entrega.coleta === "validada" && <p className="nota-pagamento">Código confirmado pelo iFood.</p>}
      {entrega.coleta === "conferida" && (
        <p className="nota-pagamento" role="status">Código conferido. A saída será registrada quando o iFood confirmar a retirada.</p>
      )}
      {entrega.coleta === "dispensada" && <p className="nota-pagamento">Entregador designado pelo iFood.</p>}
    </>}
    {gerencia && !enviado && (motivos ? (
      <section className="confirmacao-pedido">
        <strong>Cancelar somente a corrida?</strong>
        <p>O pedido e o pagamento continuam ativos.</p>
        {motivos.length ? <>
          <label>Motivo do cancelamento
            <select disabled={bloqueado} value={motivo} onChange={evento => definirMotivo(evento.target.value)}>
              <option value="">Selecione um motivo</option>
              {motivos.map(opcao => <option key={opcao.codigo} value={opcao.codigo}>{opcao.descricao}</option>)}
            </select>
          </label>
          <button className="acao-cancelar-pedido" type="button" disabled={bloqueado || !motivo}
            onClick={() => solicitar({ acao: "cancelar", motivo: Number(motivo) })}>Confirmar cancelamento da corrida</button>
        </> : <p>O iFood não oferece cancelamento neste momento.</p>}
        <button className="acao-secundaria-pedido" type="button" disabled={ocupado}
          onClick={() => definirMotivos(undefined)}>Voltar</button>
      </section>
    ) : <button className="acao-secundaria-pedido" type="button" disabled={bloqueado}
      onClick={() => solicitar()}>Cancelar corrida</button>)}
  </>;
}
