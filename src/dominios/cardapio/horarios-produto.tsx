import { NOMES_DIAS } from "@/dominios/perfil-publico/regras-expediente";
import type { HorarioFuncionamento } from "@/dominios/perfil-publico/tipos";

export function HorariosProduto({ rotulo, horarios, aoAlterar }: {
  rotulo: string;
  horarios: HorarioFuncionamento[];
  aoAlterar: (horarios: HorarioFuncionamento[]) => void;
}) {
  function editarDia(dia: number, intervalo?: HorarioFuncionamento) {
    const restantes = horarios.filter((horario) => horario.dia_semana !== dia);
    aoAlterar(intervalo ? [...restantes, intervalo].sort((a, b) => a.dia_semana - b.dia_semana) : restantes);
  }

  return (
    <fieldset className="agenda-produto-cardapio">
      <legend>{rotulo}</legend>
      <p>Sem dias selecionados, vale todo o expediente da unidade.</p>
      {NOMES_DIAS.map((nome, dia) => {
        const intervalo = horarios.find((horario) => horario.dia_semana === dia);
        return (
          <div key={nome} className="dia-agenda-produto">
            <label><input type="checkbox" checked={Boolean(intervalo)} onChange={(evento) => {
              editarDia(dia, evento.target.checked ? { dia_semana: dia, abre: "08:00", fecha: "18:00" } : undefined);
            }} /> {nome}</label>
            {intervalo ? <>
              <input type="time" aria-label={`${rotulo}, ${nome}, início`} value={intervalo.abre} onChange={(evento) => editarDia(dia, { ...intervalo, abre: evento.target.value })} />
              <input type="time" aria-label={`${rotulo}, ${nome}, fim`} value={intervalo.fecha} onChange={(evento) => editarDia(dia, { ...intervalo, fecha: evento.target.value })} />
            </> : null}
          </div>
        );
      })}
    </fieldset>
  );
}
