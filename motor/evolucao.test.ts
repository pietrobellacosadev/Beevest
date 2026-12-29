import assert from "node:assert/strict";
import test from "node:test";
import { type Movimentacao, resume } from "./carteira.ts";
import { acumula, acumulado12, evolucao, faltaRegistrar, leitor, noPregao, porMes, recebimentos, somaMeses } from "./evolucao.ts";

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

test("sem pregão entre a data com e a virada do ano, o provento espera o preço cair", () => {
  const series = { HGLG11: { 2025: { "12-29": 100, "12-30": 100 }, 2026: { "01-02": 99, "01-05": 99 } } };
  const proventos = [{ codigo: "HGLG11", com: "2025-12-30", tipo: "rendimento", valor: 1, pagamento: "2026-01-20" }];
  const p = evolucao([[m("2025-12-29", "compra", 10, 100, "HGLG11"), m("2026-01-02", "venda", 10, 99, "HGLG11")]], { series, proventos }, "2026-01-05");
  for (const x of p) perto(x.cota, 1, x.data);
  assert.deepEqual(p.map((x) => x.proventos), [0, 0, 0, 0, 10, 0]);
});

test("quem vendeu antes de o papel voltar a ser negociado não perde o provento, nem ele cai sobre o que sobrou", () => {
  const series = { HGLG11: { 2025: { "02-28": 100, "03-03": 99 } }, PETR4: { 2025: { "02-28": 1 } } }, proventos = [{ codigo: "HGLG11", com: "2025-02-28", tipo: "rendimento", valor: 1, pagamento: null }];
  const p = evolucao([[m("2025-02-28", "compra", 100, 100, "HGLG11"), m("2025-02-28", "compra", 1000, 1), m("2025-03-01", "venda", 100, 100, "HGLG11"), m("2025-03-01", "resgate", 1, 10000, null)]], { series, proventos }, "2025-03-03");
  assert.deepEqual(p.map((x) => x.proventos), [0, 100, 0]);
  perto(p.at(-1)!.cota, 11100 / 11000);
});

test("depois de perder tudo, outra compra volta a contar", () => {
  const series = { PETR4: { 2025: { "01-02": 1 } }, ITUB4: { 2025: { "03-03": 10, "04-01": 20 } } };
  const t = porMes(evolucao([[m("2025-01-02", "compra", 100, 1), m("2025-02-03", "venda", 100, 0), m("2025-03-03", "compra", 10, 10, "ITUB4")]], { series, ...nada }, "2025-04-01"))[2025];
  assert.deepEqual([1, 2, 3, 12].map((i) => Math.round(t[i]! * 100)), [-100, 0, 100, -100]);
});

test("o que mexeu no pregão desconta desdobramento e o que foi comprado no dia", () => {
  const series = { BBAS3: { 2024: { "04-12": 56, "04-15": 28 } }, PETR4: { 2024: { "04-12": 30, "04-15": 40 } }, BTC: { 2024: { "04-12": 1, "04-16": 2 } } };
  const eventos = [{ codigo: "BBAS3", data: "2024-04-12", tipo: "desdobramento", fator: 2 }];
  const movs = [m("2024-01-10", "compra", 100, 50, "BBAS3"), m("2024-04-15", "desdobramento", 2, 1, "BBAS3"), m("2024-04-15", "compra", 100, 38), m("2024-04-15", "venda", 40, 39), m("2024-01-10", "compra", 1, 1, "BTC")];
  assert.deepEqual(noPregao([movs], { series, eventos }, "2024-04-15").map((x) => [x.codigo, x.muda, x.lucro]), [["PETR4", 40 / 30 - 1, 60 * 2 + 40 * 1], ["BBAS3", 0, 0]]);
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
  const series = { BBAS3: { 2024: { "04-12": 56, "04-15": 28 } }, MGLU3: { 2024: { "05-24": 1, "05-27": 10 } }, ITUB4: { 2025: { "12-23": 40, "12-26": 39 } } };
  assert.deepEqual(faltaRegistrar(compras, { eventos, series }).map((e) => [e.codigo, e.dia, e.valor, e.vira]), [["BBAS3", "2024-04-15", 1, 2], ["MGLU3", "2024-05-27", 10, 1], ["ITUB4", "2025-12-26", 100, 103]]);
  assert.deepEqual(faltaRegistrar([...compras, m("2024-04-16", "desdobramento", 2, 1, "BBAS3")], { eventos: eventos.slice(0, 1), series }), []);
  assert.deepEqual(faltaRegistrar([m("2024-04-15", "compra", 1, 1, "BBAS3")], { eventos: eventos.slice(0, 1), series }), [], "comprou depois");
  assert.deepEqual(faltaRegistrar(compras, { eventos: eventos.slice(0, 1), series: { BBAS3: { 2024: { "04-12": 56 } } } }), [], "o preço novo ainda não saiu");
  // Dois no mesmo dia, como fez a Vivo: 80 para 1 e depois 1 para 40.
  const dois = (f1: number, f2: number) => faltaRegistrar(compras.slice(0, 1), { series, eventos: [{ ...eventos[0], fator: f1 }, { ...eventos[0], tipo: "grupamento", fator: f2 }] });
  assert.deepEqual(dois(80, 1 / 40).map((e) => [e.tipo, e.valor, e.vira]), [["desdobramento", 1, 2]]);
  assert.deepEqual(dois(100, 1 / 100), []);
  // O papel ficou um mês sem negócio: registrar na data sugerida basta.
  const parado = { eventos: eventos.slice(0, 1), series: { BBAS3: { 2024: { "04-12": 56, "05-20": 28 } } } }, [falta] = faltaRegistrar(compras.slice(0, 1), parado);
  assert.equal(falta.dia, "2024-05-20");
  assert.deepEqual(faltaRegistrar([...compras, m(falta.dia, "desdobramento", 2, 1, "BBAS3")], parado), []);
  const soBonus = { eventos: eventos.filter((e) => e.tipo === "bonificacao"), series };
  assert.equal(faltaRegistrar(compras, soBonus).length, 1);
  assert.deepEqual(faltaRegistrar([...compras, m("2025-12-26", "compra", 3, 0, "ITUB4")], soBonus), [], "bonificação registrada como compra de graça");
  assert.equal(Math.abs(noPregao([[...compras.slice(2), m("2025-12-26", "compra", 3, 0, "ITUB4")]], { ...soBonus, series: { ITUB4: { 2025: { "12-23": 103, "12-26": 100 } } } }, "2025-12-26")[0].lucro) < 1e-9, true);
});

test("guarda o lucro do que já foi vendido", () => {
  const { vendas } = resume([m("2025-01-10", "compra", 100, 10, "PETR4", 10), m("2025-01-11", "venda", 50, 12, "PETR4", 5), m("2025-01-12", "venda", 50, 9)]);
  perto(vendas.get("PETR4")!, 600 - 5 - 505 + (450 - 505));
});

test("doze meses juntam as taxas de cada mês", () => {
  const um = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`${String(i + 1).padStart(2, "0")}-01`, 1]));
  const r = acumulado12({ 2025: um, 2026: { "01-01": 2 } });
  assert.deepEqual(r.map(([dia]) => dia), ["2025-12-01", "2026-01-01"]);
  perto(r[0][1], 100 * (1.01 ** 12 - 1), "1% por 12 meses");
  perto(r[1][1], 100 * (1.01 ** 11 * 1.02 - 1), "o mês novo entra e o mais antigo sai");
  assert.deepEqual(acumulado12({ 2026: { "01-01": 2 } }), []);
});
