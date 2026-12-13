import type { InformacoesUnidade } from "@/dominios/cardapio-publico/tipos";

const DIAS = [
  "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira",
  "Sexta-feira", "Sábado", "Domingo",
];

export function CardapioInativo({ unidade }: { unidade: InformacoesUnidade }) {
  const pausado = unidade.estado_cardapio === "pausado";
  const horarios = new Map(unidade.horarios_funcionamento.map((horario) => [
    horario.dia_semana, horario,
  ]));

  return (
    <main className="publico-secao publico-cardapio-inativo" id="conteudo-principal">
      <header>
        <p className="publico-abertura-casa">{unidade.nome}</p>
        <h1 className="publico-titulo">
          {pausado ? "O delivery está pausado." : "Estamos fechados agora."}
        </h1>
        <p className="publico-linha-fina">
          {pausado
            ? "Voltamos a receber pedidos assim que a equipe reativar o cardápio."
            : "Você pode fazer seu pedido durante o horário de funcionamento."}
        </p>
      </header>
      <section className="publico-expediente" aria-labelledby="titulo-expediente">
        <h2 id="titulo-expediente">Horários de funcionamento</h2>
        <ul role="list" aria-labelledby="titulo-expediente">
          {DIAS.map((dia, indice) => {
            const horario = horarios.get(indice);
            return (
              <li key={dia}>
                <span>{dia}</span>
                <span>{horario ? `${horario.abre} às ${horario.fecha}` : "Fechado"}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
