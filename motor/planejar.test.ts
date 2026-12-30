import assert from "node:assert/strict";
import { test } from "node:test";
import { score } from "./score.ts";
import { acima, aoMes, aportePara, cresce, mesesAte, quandoChega, semImposto } from "./simula.ts";

const perto = (a: number, b: number, folga = 0.005) => assert.ok(Math.abs(a - b) < folga, `${a} ≠ ${b}`);

test("juros compostos com aportes no fim do mês", () => {
  // 1% ao mês: 1000 × 1,01¹² + 100 × (1,01¹² − 1) ÷ 0,01
  const plano = { inicial: 1000, aporte: 100, taxa: (1.01 ** 12 - 1) * 100 }, p = cresce(plano, 12);
  assert.equal(p.length, 13);
  perto(p[12].total, 1126.825 + 1268.2503, 0.001); assert.equal(p[12].aplicado, 2200);
  perto(aportePara(plano, p[12].total, 12), 100);
  assert.equal(quandoChega(plano, p[12].total), 12);
  assert.equal(quandoChega(plano, 500), 0);
  assert.equal(quandoChega({ inicial: 0, aporte: 0, taxa: 10 }, 1), undefined);
  perto(aportePara({ inicial: 0, taxa: 0 }, 1200, 12), 100);
  assert.equal(aportePara(plano, 10, 12), 0, "já passou da meta");
  // Tirando só o que rende no mês, o patrimônio fica igual.
  perto(aoMes(plano.taxa), 1); perto(cresce({ inicial: 100_000, aporte: -1000, taxa: plano.taxa }, 120)[120].total, 100_000, 0.01);
});

test("os meses até o prazo de uma meta", () => {
  assert.equal(mesesAte("2026-12-29", "2028-06"), 18);
  assert.equal(mesesAte("2026-12-01", "2026-12"), 1, "no próprio mês ainda dá para guardar");
  assert.equal(mesesAte("2026-12-01", "2026-11"), -1);
});

test("no dinheiro de hoje, só conta o que passa da inflação", () => {
  perto(acima(10, 10), 0);
  perto(cresce({ inicial: 1000, aporte: 0, taxa: 15.5, inflacao: 5 }, 12)[12].total, 1100);
  // 1000 viram 1155; o imposto é de 17,5% sobre 155, e não sobre 100.
  perto(semImposto({ inicial: 1000, aporte: 0, taxa: 15.5, inflacao: 5 }, 12), (1155 - 155 * 0.175) / 1.05);
  perto(semImposto({ inicial: 0, aporte: 100, taxa: 0 }, 6), 600);
});

test("a nota da carteira", () => {
  const tudoEmUma = score([{ codigo: "PETR4", tipo: "acao", valor: 1000, giro: 1e9 }], 0)!;
  assert.deepEqual([tudoEmUma.nota, tudoEmUma.notas], [25, { diversificacao: 0, concentracao: 0, liquidez: 100 }]);
  const dez = Array.from({ length: 10 }, (_, i) => ({ codigo: `A${i}`, tipo: ["acao", "fii", "tesouro"][i % 3], valor: 100, giro: 1e9 }));
  assert.ok(score(dez, 0)!.nota > 95);
  // A mesma ação em duas carteiras é uma posição só.
  const duas = score([{ codigo: "PETR4", tipo: "acao", valor: 500, giro: 9000 }, { codigo: "PETR4", tipo: "acao", valor: 500, giro: 9000 }], 1000)!;
  assert.deepEqual([duas.maior, duas.rapido, duas.ativos.length], [0.5, 0.5, 1], "juntas, passam de 10% do giro");
  const etf = score([{ codigo: "BOVA11", tipo: "etf", valor: 1000, giro: 1e9 }], 0)!;
  assert.deepEqual([etf.maior, Math.round(etf.nAtivos)], [0, 10]);
  assert.equal(score([{ codigo: "BITH11", tipo: "etf", valor: 1000, giro: 1e9 }], 0)!.nota, 25, "um ETF de bitcoin é como bitcoin");
  assert.equal(score([{ codigo: "RF 1", tipo: "rendafixa", valor: 1000, sai: false }], 0)!.rapido, 0);
  assert.equal(score([], 0), undefined);
});
