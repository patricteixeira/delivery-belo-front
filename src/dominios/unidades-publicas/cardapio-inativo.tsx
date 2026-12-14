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
      <header className="publico-cardapio-inativo-aviso">
        <p className="publico-abertura-casa">{unidade.nome}</p>
        <h1 className="publico-titulo">
          {pausado ? "Em manutenção! Voltamos em breve." : "Estamos fechados agora."}
        </h1>
        {pausado ? null : (
          <p className="publico-linha-fina">
            Você pode fazer seu pedido durante o horário de funcionamento.
          </p>
        )}
      </header>
      <section className="publico-expediente" aria-labelledby="titulo-expediente">
        <h2 id="titulo-expediente">Horários de funcionamento</h2>
        <ul role="list" aria-labelledby="titulo-expediente">
          {DIAS.map((dia, indice) => {
            const horario = horarios.get(indice);
            return (
              <li key={dia}>
                <span>{dia}</span>
                <span>
                  {horario ? (
                    <><time dateTime={horario.abre}>{horario.abre}</time> às <time dateTime={horario.fecha}>{horario.fecha}</time></>
                  ) : "Fechado"}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <figure className="publico-cardapio-inativo-foto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/cardapio/identidade/cafe-e-bolo.webp"
          width="760"
          height="740"
          alt="Xícara de café e bolinho servidos no Belô."
        />
      </figure>
    </main>
  );
}
