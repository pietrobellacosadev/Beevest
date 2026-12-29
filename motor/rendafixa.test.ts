import assert from "node:assert/strict";
import { test } from "node:test";
import { feriados, pascoa, semPregao, uteis } from "./calendario.ts";
import { avalia } from "./carteira.ts";
import { evolucao } from "./evolucao.ts";
import { codigoDe, curva, imposto, movsDe, noVencimento, type Titulo } from "./rendafixa.ts";

const perto = (a: number, b: number, erro = 0.005) => assert.ok(Math.abs(a - b) < erro, `${a} não é ${b}`);
const T: Titulo = { id: 7, nome: "CDB", tipo: "cdb", indice: "cdi", taxa: 100, valor: 1000, inicio: "2025-03-14", vencimento: "2027-03-15", diaria: false, isento: false, fim: null, recebido: null };

test("feriados e dias úteis", () => {
  assert.deepEqual([2024, 2025, 2026, 2027].map(pascoa), ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28"]);
  assert.equal(feriados(2027).get("2027-02-09"), "Carnaval");
  assert.equal(feriados(2027).get("2027-05-27"), "Corpus Christi");
  assert.equal(uteis("2027-01-01", "2028-01-01"), 251); // 261 dias de semana menos 10 feriados
  assert.equal(uteis("2024-01-01", "2025-01-01"), 253);
  assert.ok(semPregao(2027).some(([d]) => d === "2027-12-31") && !semPregao(2027).some(([d]) => d === "2027-05-01")); // sábado
});

test("o CDI de um dia só entra no valor do dia seguinte, na porcentagem contratada", () => {
  const series = { CDI: { 2025: { "03-14": 1, "03-17": 1 } } };
  assert.deepEqual(curva(T, series, "2025-03-18")[2025], { "03-14": 1000, "03-17": 1010, "03-18": 1010 * 1.01 });
  perto(curva({ ...T, taxa: 110 }, series, "2025-03-17")[2025]["03-17"], 1011);
  perto(curva({ ...T, indice: "cdimais", taxa: 10 }, series, "2025-03-17")[2025]["03-17"], 1010 * 1.1 ** (1 / 252));
});

test("prefixado e IPCA rendem a taxa em 252 dias úteis, e param no vencimento", () => {
  const pre: Titulo = { ...T, indice: "pre", taxa: 12, inicio: "2024-01-02", vencimento: "2024-12-31" }, c = curva(pre, {}, "2026-01-01");
  perto(c[2024]["12-31"], 1000 * 1.12 ** (uteis("2024-01-02", "2024-12-31") / 252));
  assert.equal(c[2025], undefined);
  const ipca = curva({ ...T, indice: "ipca", taxa: 0, inicio: "2025-03-31", vencimento: "2030-01-01" }, { IPCA: { 2025: { "04-01": 1 } } }, "2025-06-30");
  perto(ipca[2025]["04-15"], 1000 * 1.01 ** 0.5);
  perto(ipca[2025]["06-30"], 1010);
});

test("imposto: tabela regressiva, IOF, isentos e os 5% dos emitidos a partir de 2027", () => {
  const ir = (dia: string, t: Partial<Titulo> = {}) => imposto({ ...T, ...t }, 1100, dia);
  assert.deepEqual(["2025-09-10", "2025-09-11", "2026-03-09", "2026-03-10", "2027-03-04", "2027-03-05"].map((d) => ir(d).aliquota), [22.5, 20, 20, 17.5, 17.5, 15]);
  perto(ir("2027-03-15").liquido, 1085);
  perto(ir("2025-03-24").iof, 66);
  perto(ir("2025-03-24").liquido, 1100 - 66 - 34 * 0.225);
  assert.equal(ir("2025-04-13").iof, 0);
  assert.equal(ir("2025-03-24", { tipo: "lci" }).liquido, 1100);
  perto(ir("2028-03-24", { tipo: "lci", inicio: "2027-01-04" }).liquido, 1095);
  assert.equal(ir("2028-03-24", { tipo: "cra", inicio: "2027-01-04", isento: true }).liquido, 1100);
  assert.equal(ir("2028-03-24", { tipo: "incentivada", inicio: "2027-01-04" }).liquido, 1100);
  assert.equal(imposto(T, 900, "2025-05-01").liquido, 900); // sem ganho, sem imposto
});

test("a estimativa do vencimento segue o último CDI", () => {
  const e = noVencimento({ ...T, vencimento: "2027-01-08" }, 1000, { CDI: { 2026: { "12-28": 0.05 } } }, "2027-01-04");
  perto(e.bruto, 1000 * 1.0005 ** 4);
  // Só saiu o IPCA até novembro: a inflação de dezembro também entra na estimativa.
  const meses = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`${String(i + 1).padStart(2, "0")}-01`, 1])), i = noVencimento({ ...T, indice: "ipca", taxa: 0, vencimento: "2027-12-01" }, 1000, { IPCA: { 2025: { "12-01": 1 }, 2026: meses } }, "2026-12-29");
  perto(i.bruto, 1000 * 1.01 ** 12);
});

test("na carteira, o título conta como um ativo de uma unidade até o resgate", () => {
  const aberto = movsDe(T), serie = { [codigoDe(7)]: curva(T, { CDI: { 2025: { "03-14": 1, "03-17": 1 } } }, "2025-03-18") };
  assert.equal(avalia(aberto, { [codigoDe(7)]: { codigo: codigoDe(7), tipo: "rendafixa", nome: "CDB", valor: 1020.1, data: "2025-03-18" } }).total, 1020.1);
  perto(evolucao([aberto], { series: serie, proventos: [] }, "2025-03-18").at(-1)!.cota, 1.0201, 1e-9);
  const resgatado = evolucao([movsDe({ ...T, fim: "2025-03-18", recebido: 1015 })], { series: serie, proventos: [] }, "2025-03-20").at(-1)!;
  assert.deepEqual([resgatado.valor, resgatado.aplicado], [1015, 1000]);
});
