import assert from "node:assert/strict";
import { test } from "node:test";
import { avalia, centavos, comPonto, type Movimentacao, numero, pontua, resume, type Tipo } from "./carteira.ts";

let id = 0;
const m = (data: string, tipo: Tipo, quantidade: number, valor: number, codigo: string | null = "PETR4", taxas = 0): Movimentacao => ({ id: ++id, data, tipo, codigo, quantidade, valor, taxas });
const dinheiro = (data: string, tipo: "aporte" | "resgate", valor: number) => m(data, tipo, 1, valor, null);

test("preço médio: a compra soma com as taxas e a venda não muda o que fica", () => {
  const movs = [m("2025-01-10", "compra", 100, 30, "PETR4", 5), m("2025-02-10", "compra", 100, 40, "PETR4", 5)];
  assert.deepEqual(resume(movs).posicoes, [{ codigo: "PETR4", quantidade: 200, custo: 7010 }]);
  const depois = resume([...movs, m("2025-03-10", "venda", 50, 60, "PETR4", 3)]);
  assert.deepEqual(depois.posicoes, [{ codigo: "PETR4", quantidade: 150, custo: 5257.5 }]); // 35,05 cada, como antes
  assert.equal(depois.caixa, 2997);
});

test("a ordem de cadastro não importa, só a data", () => {
  assert.equal(resume([m("2025-03-10", "venda", 50, 60), m("2025-01-10", "compra", 100, 30)]).problema, "");
  assert.equal(resume([m("2025-01-10", "venda", 50, 60), m("2025-01-10", "compra", 100, 30)]).problema, "", "comprar e vender no mesmo dia");
});

test("recusa vender mais do que tinha no dia, mesmo comprando depois", () => {
  assert.equal(resume([m("2025-01-10", "compra", 10, 30), m("2025-02-10", "venda", 11, 30), m("2025-03-10", "compra", 50, 30)]).problema, "Em 10/02/2025 a carteira tinha 10 de PETR4, menos do que os 11 vendidos.");
});

test("vender tudo não deixa farelo", () => {
  const { posicoes, problema } = resume([m("2025-01-10", "compra", 0.1, 100, "BTC"), m("2025-01-11", "compra", 0.2, 100, "BTC"), m("2025-01-12", "venda", 0.3, 100, "BTC")]);
  assert.deepEqual([posicoes, problema], [[], ""]);
});

test("no mesmo dia, vale a ordem em que foi anotado", () => {
  const antes = m("2025-01-10", "compra", 100, 10), venda = m("2025-02-10", "venda", 100, 20), compra = m("2025-02-10", "compra", 100, 15);
  assert.equal(resume([antes, venda, compra]).posicoes[0].custo, 1500, "vendeu tudo e recomprou");
  assert.equal(resume([antes, { ...venda, id: ++id }, compra]).posicoes[0].custo, 1250, "comprou mais e vendeu metade");
  assert.match(resume([{ ...venda, quantidade: 201 }, antes, compra]).problema, /tinha 200 de PETR4/);
});

test("com dezenas de milhões de unidades, a soma ainda fecha", () => {
  for (const [vendida, ...compras] of [[35678641.77, 9483105.64, 13624969.36, 12570566.77], [33533481.95, 9024765.32, 12959817.5, 11548899.13]]) {
    const { posicoes, problema } = resume([...compras.map((q) => m("2025-01-10", "compra", q, 0.00002, "SHIB")), m("2025-01-12", "venda", vendida, 0.00002, "SHIB")]);
    assert.deepEqual([posicoes, problema], [[], ""]);
  }
  const resto = resume([m("2025-01-10", "compra", 49519689.41, 0.00002, "SHIB"), m("2025-01-11", "venda", 49518897.13, 0.00002, "SHIB"), m("2025-01-12", "venda", 792.28, 0.00002, "SHIB")]);
  assert.deepEqual([resto.posicoes, resto.problema], [[], ""], "o que restou depois de vender quase tudo");
  assert.notEqual(resume([m("2025-01-10", "compra", 100, 1), m("2025-01-12", "venda", 100.00000001, 1)]).problema, "");
});

test("dinheiro parado: a compra gasta o que há, e o que falta veio de fora", () => {
  assert.equal(resume([m("2025-01-10", "compra", 10, 30)]).caixa, 0);
  assert.equal(resume([dinheiro("2025-01-09", "aporte", 1000), m("2025-01-10", "compra", 10, 30)]).caixa, 700);
  // Trocou um ativo por outro no mesmo dia: o dinheiro da venda não pode sobrar em dobro.
  assert.equal(resume([m("2025-01-10", "compra", 10, 30), m("2025-02-10", "compra", 20, 15, "ITSA4"), m("2025-02-10", "venda", 10, 30)]).caixa, 0);
});

test("recusa resgatar mais do que o dinheiro parado", () => {
  const movs = [dinheiro("2025-01-09", "aporte", 100.1), dinheiro("2025-01-10", "aporte", 0.2)];
  assert.equal(resume([...movs, dinheiro("2025-01-10", "resgate", 100.3)]).problema, "");
  assert.match(resume([...movs, dinheiro("2025-01-09", "resgate", 100.3)]).problema, /^Em 09\/01\/2025 a carteira tinha R\$\s100,10 em dinheiro/);
});

test("desdobramento e grupamento mudam a quantidade, não o custo", () => {
  const compra = m("2025-01-10", "compra", 100, 30);
  assert.deepEqual(resume([compra, m("2025-02-10", "desdobramento", 2, 1)]).posicoes, [{ codigo: "PETR4", quantidade: 200, custo: 3000 }]);
  assert.deepEqual(resume([compra, m("2025-02-10", "desdobramento", 1, 10)]).posicoes, [{ codigo: "PETR4", quantidade: 10, custo: 3000 }]);
  assert.equal(resume([compra, m("2025-02-10", "desdobramento", 2, 1), m("2025-02-10", "venda", 200, 15)]).problema, "", "já vale para quem vende no dia");
  assert.match(resume([m("2025-02-10", "desdobramento", 2, 1)]).problema, /não tinha PETR4/);
});

test("avalia pelo último preço, do maior para o menor", () => {
  const ativo = (codigo: string, valor: number) => ({ codigo, valor, tipo: "acao", nome: codigo, data: "2026-12-28" });
  const { itens, vendas, ...resto } = avalia([dinheiro("2025-01-01", "aporte", 500), m("2025-01-10", "compra", 10, 30), m("2025-01-10", "compra", 100, 10, "ITSA4")], { PETR4: ativo("PETR4", 24), ITSA4: ativo("ITSA4", 12) });
  assert.deepEqual(itens.map((i) => [i.codigo, i.valor, i.lucro]), [["ITSA4", 1200, 200], ["PETR4", 240, -60]]);
  assert.deepEqual(resto, { caixa: 0, custo: 1300, total: 1440, lucro: 140 });
});

test("lê números escritos no Brasil", () => {
  for (const [texto, n] of [["1.234,56", 1234.56], ["1234,5", 1234.5], ["1.500", 1500], ["10.5", 10.5], ["0.001", 0.001], ["0,00012345", 0.00012345], ["R$ 38,20", 38.2], ["100", 100], [",5", 0.5], ["12,", 12]] as const) assert.equal(numero(texto), n, texto);
  for (const texto of ["", ",", "abc", "1,2,3", "1.2.3", "-5", "1e5", "1.23,4"]) assert.equal(numero(texto), undefined, texto);
});

test("os pontos de milhar entram sozinhos e a vírgula continua sendo o decimal", () => {
  assert.deepEqual(["1000", "1234567,8", "-2500", "1.00", ",5", "12%", "dez mil"].map((t) => pontua(t)), ["1.000", "1.234.567,8", "-2.500", "100", ",5", "12%", "dez mil"]);
  assert.deepEqual(["1.0000", "13.6475", "0.5", "1.500", "R$ 2000", "29,50", "4.000,01"].map((t) => pontua(t, true)), ["10.000", "13,6475", "0,5", "1.500", "2.000", "29,50", "4.000,01"]);
  const digita = [["1000", 1], ["10000", 1], ["1234567", 4, true], ["1234567", 4], ["1000000", 4], ["1", 1], ["150", 1], ["12345", 1], ["0005", 1], ["5", 0]] as const;
  assert.deepEqual(digita.map(([d, casa, grupos]) => comPonto(d, casa, grupos)), ["1.000", "10.000", "1.234.567", "1.234,567", "1.000.000", "1,", "1,50", "1,2345", "0,005", ",5"]);
  assert.deepEqual(["", "40", "1.234,5", "0,00012345", "abc"].map(centavos), ["", "40,00", "1.234,50", "0,00012345", "abc"]);
});
