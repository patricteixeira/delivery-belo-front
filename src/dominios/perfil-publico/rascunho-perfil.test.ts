import { describe, expect, it } from "vitest";

import {
  criarRascunhoPerfil,
  obterAlteracoesPerfil,
  type RascunhoPerfilPublico,
} from "@/dominios/perfil-publico/rascunho-perfil";
import type { PerfilPublico } from "@/dominios/perfil-publico/tipos";

const ENDERECO = {
  cep: "30140-071",
  logradouro: "Rua Antônio de Albuquerque",
  numero: "123",
  bairro: "Savassi",
  cidade: "Belo Horizonte",
  complemento: "Loja 2",
};

describe("rascunho do perfil público", () => {
  it("monta sempre os sete dias, na ordem da semana", () => {
    const rascunho = criarRascunhoPerfil({
      endereco: {},
      horarios_funcionamento: [{ dia_semana: 3, abre: "09:00", fecha: "18:00" }],
    });

    expect(rascunho.dias).toHaveLength(7);
    expect(rascunho.dias.map((dia) => dia.dia_semana)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("marca como aberto apenas os dias com intervalo", () => {
    const rascunho = criarRascunhoPerfil({
      endereco: {},
      horarios_funcionamento: [{ dia_semana: 3, abre: "09:00", fecha: "18:00" }],
    });

    expect(rascunho.dias[3]).toMatchObject({
      aberto: true,
      abre: "09:00",
      fecha: "18:00",
    });
    expect(rascunho.dias[0]?.aberto).toBe(false);
  });

  it("sugere 08:00 às 22:00 nos dias ainda fechados", () => {
    const rascunho = criarRascunhoPerfil({ endereco: {}, horarios_funcionamento: [] });

    expect(rascunho.dias[0]).toMatchObject({ abre: "08:00", fecha: "22:00" });
  });

  it("preenche o endereço em branco quando não informado", () => {
    const rascunho = criarRascunhoPerfil({ endereco: {}, horarios_funcionamento: [] });

    expect(rascunho.endereco).toEqual({
      cep: "",
      logradouro: "",
      numero: "",
      bairro: "",
      cidade: "",
      complemento: "",
    });
  });

  it("carrega o endereço existente", () => {
    const rascunho = criarRascunhoPerfil({
      endereco: ENDERECO,
      horarios_funcionamento: [],
    });

    expect(rascunho.endereco).toEqual(ENDERECO);
  });

  it("devolve somente os dias abertos, ordenados", () => {
    const rascunho: RascunhoPerfilPublico = criarRascunhoPerfil({
      endereco: {},
      horarios_funcionamento: [],
    });
    rascunho.dias[5] = {
      dia_semana: 5,
      aberto: true,
      abre: "09:00",
      fecha: "18:00",
    };
    rascunho.dias[1] = {
      dia_semana: 1,
      aberto: true,
      abre: "08:00",
      fecha: "22:00",
    };

    expect(obterAlteracoesPerfil(rascunho).horarios_funcionamento).toEqual([
      { dia_semana: 1, abre: "08:00", fecha: "22:00" },
      { dia_semana: 5, abre: "09:00", fecha: "18:00" },
    ]);
  });

  it("devolve expediente vazio quando nenhum dia está aberto", () => {
    const rascunho = criarRascunhoPerfil({ endereco: {}, horarios_funcionamento: [] });

    expect(obterAlteracoesPerfil(rascunho).horarios_funcionamento).toEqual([]);
  });

  it("devolve endereço vazio quando nenhum campo obrigatório foi preenchido", () => {
    const rascunho = criarRascunhoPerfil({ endereco: {}, horarios_funcionamento: [] });

    expect(obterAlteracoesPerfil(rascunho).endereco).toEqual({});
  });

  it("apara espaços e devolve o endereço preenchido", () => {
    const rascunho = criarRascunhoPerfil({
      endereco: { ...ENDERECO, bairro: "  Savassi  " },
      horarios_funcionamento: [],
    });

    expect(obterAlteracoesPerfil(rascunho).endereco).toEqual(ENDERECO);
  });

  it("preserva a ida e volta de um perfil completo", () => {
    const perfil: PerfilPublico = {
      endereco: ENDERECO,
      horarios_funcionamento: [
        { dia_semana: 0, abre: "08:00", fecha: "22:00" },
        { dia_semana: 6, abre: "09:00", fecha: "18:00" },
      ],
    };

    expect(obterAlteracoesPerfil(criarRascunhoPerfil(perfil))).toEqual(perfil);
  });
});
