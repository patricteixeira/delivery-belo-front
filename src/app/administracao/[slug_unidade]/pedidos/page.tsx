import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

interface PropriedadesPaginaPedidos {
  params: Promise<{ slug_unidade: string }>;
}

export default async function PaginaPedidos({ params }: PropriedadesPaginaPedidos) {
  const { slug_unidade: slugUnidade } = await params;

  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <section className="abertura-modulo" aria-labelledby="titulo-modulo-pedidos">
        <p className="rotulo-marco">Contexto confirmado</p>
        <h2 id="titulo-modulo-pedidos">Pedidos</h2>
        <p>
          A unidade, o papel e a navegação já estão isolados. A fila operacional
          será construída neste espaço no próximo marco.
        </p>
      </section>
      <section className="marco-seguinte" aria-label="Próximo marco operacional">
        <span>04</span>
        <div>
          <strong>Próximo passo</strong>
          <p>Fila FIFO, estados reais e transições confirmadas pela API.</p>
        </div>
      </section>
    </ShellAdministrativo>
  );
}
