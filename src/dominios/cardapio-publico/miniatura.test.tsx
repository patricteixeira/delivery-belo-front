import {render,screen,fireEvent} from "@testing-library/react";
import {it,expect,vi} from "vitest";
import { FotoProduto } from "./foto-produto";
import { descreverEstado } from "../unidades-publicas/estado-casa";

it("carrega miniatura e reserva a original para ampliar",()=>{
  process.env.NEXT_PUBLIC_ORIGEM_API="https://belo.teste";
  HTMLDialogElement.prototype.showModal=vi.fn();
  const chave="envios/bh/"+"a".repeat(32)+".webp";
  render(<FotoProduto nome="Café" chaveFoto={chave}/>);
  expect(screen.getByTestId("slot-foto").getAttribute("src")).toContain("?miniatura=1");
  fireEvent.click(screen.getByRole("button",{name:"Ampliar foto de Café"}));
  expect(document.querySelector("dialog img")?.getAttribute("src")).toMatch(/webp$/);
});
it("considera horário especial e pula o feriado na próxima abertura",()=>{
 const estado={aberto_agora:false,horarios_funcionamento:[3,4,5].map(dia_semana=>({dia_semana,abre:"08:00",fecha:"20:30"})),horarios_especiais:[{data:"2026-12-24",abre:"08:00",fecha:"13:30"},{data:"2026-12-25"}]};
 expect(descreverEstado(estado,new Date(2026,11,24,14))).toContain("sábado");
 expect(descreverEstado({...estado,aberto_agora:true},new Date(2026,11,24,12))).toContain("13:30");
});
