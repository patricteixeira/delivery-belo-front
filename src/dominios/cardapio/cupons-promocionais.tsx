import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ErroApi, clienteApi } from "@/infraestrutura/api/cliente-api";

interface CupomPromocional {
  id: number;
  codigo: string;
  percentual: number | null;
  frete_gratis?: boolean;
  ativo: boolean;
}

interface RascunhoCupom {
  id?: number;
  codigo: string;
  percentual: string;
  freteGratis: boolean;
}

const vazio: RascunhoCupom = { codigo: "", percentual: "", freteGratis: false };

export function CuponsPromocionais({ slug }: { slug: string }) {
  const rota = `/api/administracao/unidades/${encodeURIComponent(slug)}/cupons/`;
  const chave = [rota] as const;
  const consultas = useQueryClient();
  const [rascunho, definirRascunho] = useState(vazio);
  const consulta = useQuery({ queryKey: chave, queryFn: () => clienteApi.solicitar<CupomPromocional[]>(rota) });
  const salvar = useMutation({
    mutationFn: ({ id, ...dados }: Partial<CupomPromocional>) => clienteApi.solicitar<CupomPromocional>(
      id ? `${rota}${id}/` : rota, { metodo: id ? "PATCH" : "POST", corpo: dados },
    ),
    onSuccess: (cupom, alteracao) => {
      consultas.setQueryData<CupomPromocional[]>(chave, (anteriores = []) =>
        [...anteriores.filter((anterior) => anterior.id !== cupom.id), cupom]
          .sort((primeiro, segundo) => primeiro.codigo.localeCompare(segundo.codigo)),
      );
      if (alteracao.codigo !== undefined) definirRascunho(vazio);
    },
  });
  const codigo = rascunho.codigo.trim().toUpperCase();
  const valido = /^[A-Z0-9_-]{1,40}$/.test(codigo) && (rascunho.freteGratis || /^[1-9][0-9]?$/.test(rascunho.percentual));

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (valido) salvar.mutate({
      id: rascunho.id, codigo,
      ...(rascunho.freteGratis ? { frete_gratis: true } : { percentual: Number(rascunho.percentual) }),
    });
  }

  if (consulta.isPending) return <p role="status">Carregando os cupons…</p>;
  if (consulta.isError) return <p role="alert">Não foi possível consultar os cupons.</p>;

  return (
    <section className="produto-cardapio cupom-cardapio" aria-labelledby="titulo-cupons-promocionais">
      <h3 id="titulo-cupons-promocionais">Cupons promocionais</h3>
      <form onSubmit={enviar}>
        <div className="campo-editor-cardapio">
          <label htmlFor="beneficio-cupom">Benefício do cupom</label>
          <select id="beneficio-cupom" value={rascunho.freteGratis ? "frete" : "percentual"}
            onChange={(evento) => definirRascunho({ ...rascunho, freteGratis: evento.target.value === "frete" })}>
            <option value="percentual">Desconto nos produtos (%)</option>
            <option value="frete">Frete grátis</option>
          </select>
        </div>
        {rascunho.freteGratis
          ? <p>A Belô paga o frete integral em qualquer pedido dentro da área atendida, sem valor mínimo. O desconto de primeira compra continua valendo.</p>
          : <p>O percentual vale para os produtos. Se houver desconto de primeira compra, vale o maior desconto.</p>}
        <div className="campo-editor-cardapio">
          <label htmlFor="codigo-cupom-promocional">Código do cupom</label>
          <input id="codigo-cupom-promocional" value={rascunho.codigo} maxLength={40} required
            onChange={(evento) => definirRascunho({ ...rascunho, codigo: evento.target.value })} />
        </div>
        {!rascunho.freteGratis ? <div className="campo-editor-cardapio">
          <label htmlFor="percentual-cupom-promocional">Desconto (%)</label>
          <input id="percentual-cupom-promocional" value={rascunho.percentual} type="number" min={1} max={99} required
            onChange={(evento) => definirRascunho({ ...rascunho, percentual: evento.target.value })} />
        </div> : null}
        <p>Use letras, números, hífen ou sublinhado no código.{rascunho.freteGratis ? " Pause o cupom quando a promoção terminar." : " Informe um desconto entre 1% e 99%."}</p>
        <button type="submit" className="acao-principal-cardapio" disabled={!valido || salvar.isPending}>
          {rascunho.id ? "Salvar alterações" : "Criar cupom"}
        </button>
        {rascunho.id ? <button type="button" onClick={() => definirRascunho(vazio)}>Cancelar edição</button> : null}
      </form>
      {salvar.isSuccess ? <p role="status">Cupom salvo.</p> : null}
      {salvar.error ? <p role="alert">{salvar.error instanceof ErroApi ? salvar.error.message : "Não foi possível salvar o cupom."}</p> : null}
      {consulta.data.length ? <ul className="lista-adicionais-cardapio">
        {consulta.data.map((cupom) => <li key={cupom.id}>
          <div><strong>{cupom.codigo}</strong> <span>{cupom.frete_gratis ? "Frete grátis" : `${cupom.percentual}%`}</span> <small>{cupom.ativo ? "Ativo" : "Pausado"}</small></div>
          <div className="acoes-adicional-cardapio">
            <button type="button" aria-label={`Editar ${cupom.codigo}`} disabled={salvar.isPending}
              onClick={() => definirRascunho({ id: cupom.id, codigo: cupom.codigo, percentual: String(cupom.percentual ?? ""), freteGratis: Boolean(cupom.frete_gratis) })}>Editar</button>
            <button type="button" aria-label={`${cupom.ativo ? "Pausar" : "Ativar"} ${cupom.codigo}`} disabled={salvar.isPending}
              onClick={() => salvar.mutate({ id: cupom.id, ativo: !cupom.ativo })}>{cupom.ativo ? "Pausar" : "Ativar"}</button>
          </div>
        </li>)}
      </ul> : null}
    </section>
  );
}
