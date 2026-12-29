import assert from "node:assert/strict";
import { test } from "node:test";
import { type Movimentacao } from "./carteira.ts";
import { evolucao } from "./evolucao.ts";
import { ajustados, type Balanco, dozeMeses, indicadores, porAno, retorno, saltoSemAviso } from "./indicadores.ts";

const perto = (a: number | null | undefined, b: number, porque?: string) => assert.ok(a != null && Math.abs(a - b) < 1e-9, `${porque ?? ""} ${a} ≠ ${b}`);
const b = (fim: string, inicio: string, lucro: number, receita = lucro * 10, resto: Partial<Balanco> = {}): Balanco => ({ fim, inicio, lucro, receita, patrimonio: 1000, acoes: 100, ...resto });
const BALANCOS = [b("2026-09-30", "2026-01-01", 90), b("2026-06-30", "2026-01-01", 50), b("2025-12-31", "2025-01-01", 100), b("2025-09-30", "2025-01-01", 70), b("2024-12-31", "2024-01-01", 80), b("2024-09-30", "2024-01-01", 60)];
const papel = { codigo: "PETR4", tipo: "acao", valor: 24, data: "2026-12-28" }, vazio = { series: {}, proventos: [], eventos: [] };

test("doze meses: o que já saiu do ano, mais o ano passado, menos o mesmo trecho dele", () => {
  assert.deepEqual(dozeMeses(BALANCOS), { lucro: 120, receita: 1200 });
  assert.deepEqual(dozeMeses(BALANCOS.slice(2)), { lucro: 100, receita: 1000 }, "ano fechado vale como está");
  assert.equal(dozeMeses(BALANCOS, 1), undefined, "sem o mesmo trecho do ano passado, não inventa");
  assert.equal(dozeMeses([]), undefined);
  // Exercício que vai de abril a março, e fevereiro com 29 dias.
  assert.deepEqual(dozeMeses([b("2025-02-28", "2024-06-01", 9), b("2024-05-31", "2023-06-01", 12), b("2024-02-29", "2023-06-01", 8)]), { lucro: 13, receita: 130 });
  assert.deepEqual(porAno(BALANCOS).map((a) => [a.nome, a.lucro]), [["2024", 80], ["2025", 100], ["12 meses", 120]]);
});

test("os indicadores de uma ação", () => {
  const i = indicadores(papel, BALANCOS, { ...vazio, series: { PETR4: { 2025: { "12-20": 99, "12-30": 30 }, 2026: { "05-05": 18, "12-28": 24 } } }, proventos: [{ codigo: "PETR4", com: "2026-03-01", tipo: "dividendo", valor: 2, pagamento: null }, { codigo: "PETR4", com: "2025-12-28", tipo: "dividendo", valor: 50, pagamento: null }] });
  perto(i.lpa, 1.2); perto(i.pl, 20); perto(i.vpa, 10); perto(i.pvp, 2.4); perto(i.roe, 0.12); perto(i.margem, 0.1); perto(i.mercado, 2400); perto(i.dy, 2 / 24);
  perto(i.cresceLucro, 120 / 90 - 1, "contra os 12 meses até setembro de 2025");
  assert.deepEqual([i.minimo, i.maximo, i.em], [18, 30, "2026-09-30"]);
});

test("desdobramento depois do balanço, units e o que falta", () => {
  const eventos = [{ codigo: "PETR4", data: "2026-11-10", tipo: "desdobramento", fator: 2 }];
  const i = indicadores({ ...papel, valor: 12 }, BALANCOS, { ...vazio, eventos, proventos: [{ codigo: "PETR4", com: "2026-03-01", tipo: "jcp", valor: 2, pagamento: null }] });
  perto(i.pl, 20, "o dobro de ações pela metade do preço"); perto(i.dy, 1 / 12);
  perto(indicadores({ ...papel, codigo: "TAEE11" }, BALANCOS, vazio).lpa, 3.6, "três ações em cada unit");
  const outra = indicadores({ ...papel, codigo: "IGTI11" }, BALANCOS, vazio);
  assert.deepEqual([outra.pl, outra.mercado], [null, null]);
  perto(outra.roe, 0.12, "o que é da empresa inteira não depende da unit");
  const semDados = indicadores(papel, [], vazio);
  assert.deepEqual([semDados.pl, semDados.roe, semDados.em, semDados.dy], [null, null, null, 0]);
  assert.equal(indicadores(papel, [b("2025-12-31", "2025-01-01", -5, 50, { patrimonio: -20 })], vazio).roe, null, "patrimônio negativo");
  assert.equal(indicadores({ ...papel, codigo: "AAPL34", tipo: "bdr" }, [], vazio).dy, null, "não há lista de proventos de BDR");
});

test("os indicadores de um FII vêm do informe mensal", () => {
  const f = indicadores({ codigo: "HGLG11", tipo: "fii", valor: 160, data: "2026-12-28" }, [], { eventos: [], series: { "HGLG11 patrimonio": { 2026: { "10-01": 150, "11-01": 200 } } }, proventos: [{ codigo: "HGLG11", com: "2026-11-30", tipo: "rendimento", valor: 1.6, pagamento: null }] });
  perto(f.pvp, 0.8); perto(f.dy, 0.01);
  assert.deepEqual([f.em, f.pl], ["2026-11-01", null]);
});

test("o retorno com proventos é igual ao da carteira que registrou tudo", () => {
  const historico = { series: { BBAS3: { 2024: { "04-11": 50, "04-12": 56, "04-15": 27, "04-16": 30 } } }, eventos: [{ codigo: "BBAS3", data: "2024-04-12", tipo: "desdobramento", fator: 2 }], proventos: [{ codigo: "BBAS3", com: "2024-04-12", tipo: "jcp", valor: 1, pagamento: null }, { codigo: "BBAS3", com: "2024-04-15", tipo: "jcp", valor: 0.3, pagamento: null }] };
  const m = (data: string, tipo: Movimentacao["tipo"], quantidade: number, valor: number): Movimentacao => ({ id: 1, codigo: "BBAS3", data, tipo, quantidade, valor, taxas: 0 });
  const carteira = evolucao([[m("2024-04-11", "compra", 100, 50), m("2024-04-15", "desdobramento", 2, 1)]], historico, "2024-04-16"), r = retorno("BBAS3", historico, "2024-04-11");
  assert.deepEqual(r.map(([d]) => d), carteira.map((p) => p.data));
  r.forEach(([d, v], i) => perto(v, carteira[i].cota, d));
  assert.deepEqual([saltoSemAviso("bdr", [["2026-04-02", 127], ["2026-04-06", 5]]), saltoSemAviso("acao", [["2026-04-02", 127], ["2026-04-06", 5]]), saltoSemAviso("bdr", [["2026-04-02", 5]])], ["2026-04-06", undefined, undefined]);
  assert.deepEqual(ajustados("BBAS3", historico).map(([, v]) => v), [25, 28, 27, 30]);
});

test("código reaproveitado, devolução de capital, units de outros números e FII desdobrado", () => {
  const h = { ...vazio, series: { NATU3: { 2019: { "12-17": 36 }, 2025: { "07-02": 10 }, 2026: { "01-02": 9 } } } };
  assert.deepEqual(ajustados("NATU3", h), [["2025-07-02", 10], ["2026-01-02", 9]]);
  const devolve = { ...vazio, series: { PETR4: { 2026: { "12-20": 30, "12-28": 24 } } }, proventos: [{ codigo: "PETR4", com: "2026-12-20", tipo: "amortizacao", valor: 6, pagamento: null }] };
  perto(retorno("PETR4", devolve, "2026-12-20").at(-1)![1], 1);
  assert.equal(indicadores(papel, BALANCOS, devolve).dy, 0, "devolver o capital não é renda");
  assert.deepEqual(["RAIZ44", "IGTI3", "AZUL97"].map((codigo) => indicadores({ ...papel, codigo }, BALANCOS, vazio).pl), [null, null, null]);
  const fundo = (em: string) => indicadores({ codigo: "TEPP11", tipo: "fii", valor: 8.5, data: "2025-12-10" }, [], { ...vazio, series: { "TEPP11 patrimonio": { 2025: { [em]: 98 } } }, eventos: [{ codigo: "TEPP11", data: "2025-11-27", tipo: "desdobramento", fator: 10 }] });
  perto(fundo("10-01").vpa, 9.8);
  perto(fundo("11-01").vpa, 98, "o informe de novembro já tem as cotas novas");
  assert.deepEqual([fundo("05-01").pvp, fundo("05-01").em], [null, null], "velho demais");
});
