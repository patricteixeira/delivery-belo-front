import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ErroApi, clienteApi } from "@/infraestrutura/api/cliente-api";

interface CupomConfigurado {
  codigo: string;
  percentual: number;
}

export function CupomPrimeiraCompra({ slug }: { slug: string }) {
  const rota = `/api/administracao/unidades/${encodeURIComponent(slug)}/cupom-primeira-compra/`;
  const chave = [rota] as const;
  const clienteConsultas = useQueryClient();
  const [rascunho, setRascunho] = useState<string>();
  const consulta = useQuery({ queryKey: chave, queryFn: () => clienteApi.solicitar<CupomConfigurado>(rota) });
  const salvar = useMutation({
    mutationFn: (codigo: string) => clienteApi.solicitar<CupomConfigurado>(rota, { metodo: "PATCH", corpo: { codigo } }),
    onSuccess: (configuracao) => {
      clienteConsultas.setQueryData(chave, configuracao);
      setRascunho(undefined);
    },
  });

  if (consulta.isPending) return <p role="status">Carregando o cupom…</p>;
  if (consulta.isError) return <p role="alert">Não foi possível consultar o cupom da unidade.</p>;
  const codigo = rascunho ?? consulta.data.codigo;
  const normalizado = codigo.trim().toUpperCase();

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    salvar.mutate(normalizado);
  }

  return (
    <section className="produto-cardapio cupom-cardapio" aria-labelledby="titulo-cupom-primeira-compra">
      <h3 id="titulo-cupom-primeira-compra">Cupom de primeira compra</h3>
      <p>{consulta.data.percentual}% de desconto nos produtos da primeira compra paga na unidade.</p>
      <form onSubmit={enviar}>
        <div className="campo-editor-cardapio">
          <label htmlFor="codigo-primeira-compra">Código de primeira compra</label>
          <input id="codigo-primeira-compra" value={codigo} maxLength={40} aria-invalid={!/^[a-zA-Z0-9_-]*$/.test(normalizado)} onChange={(evento) => {
            salvar.reset();
            setRascunho(evento.target.value);
          }} />
        </div>
        <p>Deixe o campo vazio para desativar o cupom.</p>
        <button type="submit" className="acao-principal-cardapio" disabled={salvar.isPending || normalizado === consulta.data.codigo || !/^[a-zA-Z0-9_-]*$/.test(normalizado)}>Salvar cupom</button>
      </form>
      {salvar.isSuccess ? <p role="status">Cupom salvo.</p> : null}
      {salvar.error ? <p role="alert">{salvar.error instanceof ErroApi ? salvar.error.message : "Não foi possível salvar o cupom."}</p> : null}
    </section>
  );
}
