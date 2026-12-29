import assert from "node:assert/strict";
import { test } from "node:test";
import { evolucao } from "./evolucao.ts";
import { noPeriodo } from "./periodo.ts";

const mov = (codigo: string, quantidade: number, valor: number, data = "2026-12-21") => ({ id: 1, tipo: "compra", codigo, data, quantidade, valor, taxas: 0 }) as never;
test("no período, o lucro dos preços e a rentabilidade contam os mesmos dias, com o fim de semana das criptomoedas", () => {
  // 21 é segunda; 26 e 27, sábado e domingo.
  const historico = { eventos: [], proventos: [], series: { PETR4: { 2026: { "12-21": 40, "12-23": 41, "12-28": 42 } }, BTC: { 2026: { "12-21": 100, "12-23": 110, "12-25": 120, "12-26": 90, "12-27": 100, "12-28": 108 } }, CDI: { 2026: { "12-28": 0.05 } } } };
  const contas = [[mov("PETR4", 10, 40), mov("BTC", 1, 100)]], pontos = evolucao(contas, historico as never, "2026-12-29");
  const dia = noPeriodo(contas, historico as never, pontos, "2026-12-28", 1, "2026-12-29")!;
  assert.deepEqual([dia.de, dia.ate, dia.lucro.toFixed(6)], ["2026-12-25", "2026-12-28", "-2.000000"]); // PETR4 +10, BTC de 120 a 108
  assert.equal(dia.rendeu!.toFixed(9), (-2 / 530).toFixed(9));
  assert.equal(dia.porPapel.find((p) => p.codigo === "BTC")!.muda.toFixed(9), "-0.100000000");
  assert.equal(dia.indices[0].muda.toFixed(6), "0.000500");
  const semana = noPeriodo(contas, historico as never, pontos, "2026-12-28", 7, "2026-12-29")!;
  assert.deepEqual([semana.de, semana.lucro.toFixed(6), semana.rendeu!.toFixed(9)], ["2026-12-21", "28.000000", (28 / 500).toFixed(9)]);
});

test("quem comprou dentro do período conta desde o preço que pagou", () => {
  const historico = { eventos: [], proventos: [], series: { PETR4: { 2026: { "12-21": 40, "12-23": 41, "12-28": 42 } } } } as never;
  const roda = (quando: string, valor: number, dias: number) => { const contas = [[mov("PETR4", 10, valor, quando)]]; return noPeriodo(contas, historico, evolucao(contas, historico, "2026-12-29"), "2026-12-28", dias, "2026-12-29"); };
  const conta = (r: ReturnType<typeof roda>) => [r!.lucro.toFixed(2), r!.rendeu.toFixed(4)];
  assert.deepEqual(conta(roda("2026-12-28", 40, 1)), ["20.00", "0.0500"]);
  assert.deepEqual(conta(roda("2026-12-23", 38, 7)), ["40.00", (4 / 38).toFixed(4)]);
  assert.equal(roda("2026-12-29", 40, 7), undefined);
});
