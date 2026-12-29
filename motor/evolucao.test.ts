import assert from "node:assert/strict";
import test from "node:test";
import { type Movimentacao, resume } from "./carteira.ts";
import { acumula, evolucao, faltaRegistrar, leitor, porMes, recebimentos, somaMeses } from "./evolucao.ts";

let id = 0;
const m = (data: string, tipo: Movimentacao["tipo"], quantidade: number, valor: number, codigo: string | null = "PETR4", taxas = 0): Movimentacao => ({ id: ++id, tipo, codigo, data, quantidade, valor, taxas });
const perto = (a: number, b: number, porque?: string) => assert.ok(Math.abs(a - b) < 1e-9, `${porque ?? ""} ${a} ≠ ${b}`);
const nada = { proventos: [] };

test("lê o preço do dia ou o último antes dele", () => {
  const le = leitor({ 2025: { "01-02": 11, "12-30": 12 }, 2024: { "12-30": 10 } });
  assert.deepEqual(["2024-12-29", "2024-12-30", "2025-01-01", "2025-01-02", "2026-05-01"].map(le), [undefined, 10, 10, 11, 12]);
  assert.deepEqual([somaMeses("2026-03-31", -1), somaMeses("2026-12-15", 2), somaMeses("2024-01-31", 1)], ["2026-02-28", "2027-02-15", "2024-02-29"]);
});

test("aporte e resgate não mudam a rentabilidade, só o patrimônio", () => {
  // Segunda a quinta. O preço sobe 10% na terça e mais 10% na quinta.
  const series = { PETR4: { 2025: { "03-10": 10, "03-11": 11, "03-12": 11, "03-13": 12.1 } } };
  const p = evolucao([[m("2025-03-10", "compra", 100, 10), m("2025-03-12", "compra", 900, 11)]], { series, ...nada }, "2025-03-13");
  assert.deepEqual(p.map((x) => x.data), ["2025-03-10", "2025-03-11", "2025-03-12", "2025-03-13"]);
  assert.deepEqual(p.map((x) => Math.round(x.valor)), [1000, 1100, 11000, 12100]);
  assert.deepEqual(p.map((x) => x.aplicado), [1000, 1000, 10900, 10900]);
  perto(p[3].cota, 1.21);
  const saque = evolucao([[m("2025-03-10", "compra", 100, 10), m("2025-03-12", "venda", 50, 11), m("2025-03-12", "resgate", 1, 550, null)]], { series, ...nada }, "2025-03-13");
  perto(saque[3].cota, 1.21);
  perto(saque[3].aplicado, 450);
});

test("o provento entra na rentabilidade no pregão em que o preço cai", () => {
  const series = { HGLG11: { 2025: { "03-13": 100, "03-14": 100, "03-17": 99 } } };
  const proventos = [{ codigo: "HGLG11", com: "2025-03-14", tipo: "rendimento", valor: 1, pagamento: "2025-03-20" }];
  const p = evolucao([[m("2025-03-13", "compra", 10, 100, "HGLG11")]], { series, proventos }, "2025-03-17");
  assert.equal(p.length, 3, "sem o fim de semana");
  perto(p[2].cota, 1);
  assert.equal(p[2].proventos, 10);
});

test("soma carteiras sem misturar o dinheiro delas, e vale o que foi pago enquanto não há cotação", () => {
  const venda = [m("2025-03-10", "compra", 10, 10), m("2025-03-11", "venda", 10, 10)], compra = [m("2025-03-11", "compra", 10, 10, "NOVO3")];
  const p = evolucao([venda, compra], { series: { PETR4: { 2025: { "03-10": 10 } } }, ...nada }, "2025-03-11");
  assert.deepEqual([p[1].valor, p[1].aplicado, p[1].cota], [200, 200, 1]);
  assert.deepEqual(evolucao([[]], { series: {}, ...nada }, "2025-03-11"), []);
});

test("compara com CDI, IPCA e Ibovespa a partir do mesmo dia", () => {
  const datas = ["2025-01-31", "2025-02-03", "2025-02-14", "2025-02-28", "2025-03-10"];
  const cdi = acumula("CDI", { CDI: { 2025: { "01-31": 5, "02-03": 1, "02-04": 1 } } }, datas);
  assert.equal(cdi[0], 1, "o dia da partida não rende");
  perto(cdi[1], 1.01);
  perto(cdi[4], 1.0201);
  const ipca = acumula("IPCA", { IPCA: { 2025: { "01-01": 3, "02-01": 1 } } }, datas);
  assert.equal(ipca[0], 1);
  perto(ipca[2], 1.01 ** 0.5);
  perto(ipca[4], 1.01, "março ainda não saiu");
  perto(acumula("IPCA", { IPCA: { 2025: { "01-01": 3, "02-01": 1 } } }, ["2025-01-01", "2025-02-28"])[1], 1.03 ** (30 / 31) * 1.01);
  assert.deepEqual(acumula("IBOV", { IBOV: { 2025: { "01-30": 100, "02-14": 120 } } }, datas), [1, 1, 1.2, 1.2, 1.2]);
});

test("rentabilidade de cada mês e do ano", () => {
  const p = (data: string, cota: number) => ({ data, cota, valor: 0, aplicado: 0, proventos: 0 });
  const t = porMes([p("2025-11-10", 1), p("2025-11-28", 1.1), p("2025-12-30", 1.21), p("2026-01-30", 1.331)]);
  perto(t[2025][10]!, 0.1);
  perto(t[2025][11]!, 0.1);
  perto(t[2025][12]!, 0.21);
  perto(t[2026][0]!, 0.1);
  perto(t[2026][12]!, 0.1);
  assert.equal(t[2025][0], undefined);
});

test("proventos são de quem tinha o papel no dia certo", () => {
  const p = (com: string, pagamento: string | null) => ({ codigo: "PETR4", com, tipo: "dividendo", valor: 2, pagamento });
  const contas = [[m("2025-01-10", "compra", 100, 10), m("2025-02-10", "venda", 60, 10)], [m("2025-02-10", "compra", 5, 10)]];
  const r = recebimentos(contas, [p("2025-01-09", "2025-01-20"), p("2025-02-07", "2025-02-20"), p("2025-02-10", "2025-06-20"), p("2024-01-01", null), p("2025-04-01", null)], "2025-03-01");
  assert.deepEqual(r.map((x) => [x.quantidade, x.total, x.recebido]), [[100, 200, true], [45, 90, false]]);
});

test("avisa do desdobramento que a pessoa ainda não registrou", () => {
  const eventos = [{ codigo: "BBAS3", data: "2024-04-12", tipo: "desdobramento", fator: 2 }, { codigo: "MGLU3", data: "2024-05-24", tipo: "grupamento", fator: 0.1 }, { codigo: "ITUB4", data: "2025-12-23", tipo: "bonificacao", fator: 1.03 }];
  const compras = ["BBAS3", "MGLU3", "ITUB4"].map((c) => m("2024-01-10", "compra", 100, 10, c));
  assert.deepEqual(faltaRegistrar(compras, eventos, "2026-01-01").map((e) => [e.codigo, e.dia, e.valor, e.vira]), [["BBAS3", "2024-04-15", 1, 2], ["MGLU3", "2024-05-27", 10, 1], ["ITUB4", "2025-12-24", 100, 103]]);
  assert.deepEqual(faltaRegistrar([...compras, m("2024-04-16", "desdobramento", 2, 1, "BBAS3")], eventos.slice(0, 1), "2026-01-01"), []);
  assert.deepEqual(faltaRegistrar([m("2024-04-15", "compra", 1, 1, "BBAS3")], eventos.slice(0, 1), "2026-01-01"), [], "comprou depois");
});

test("guarda o lucro do que já foi vendido", () => {
  const { vendas } = resume([m("2025-01-10", "compra", 100, 10, "PETR4", 10), m("2025-01-11", "venda", 50, 12, "PETR4", 5), m("2025-01-12", "venda", 50, 9)]);
  perto(vendas.get("PETR4")!, 600 - 5 - 505 + (450 - 505));
});
