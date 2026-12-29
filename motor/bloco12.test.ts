import assert from "node:assert/strict";
import { test } from "node:test";
import { codigoNo, operacoes, rateia } from "./documento.ts";
import { lista, passa } from "./radar.ts";
import { emissorDe, riscos } from "./riscos.ts";
import { score } from "./score.ts";

test("o radar usa as contas da página do ativo, e quem não tem o dado ou tem prejuízo não passa por barato", () => {
  const balancos = [{ fim: "2025-12-31", inicio: "2025-01-01", receita: 1000, lucro: 100, patrimonio: 500, acoes: 10 }];
  const l = lista([{ codigo: "PETR4", tipo: "acao", valor: 40, data: "2026-03-28" }, { codigo: "XPTO3", tipo: "acao", valor: 40, data: "2026-03-28" }], (c) => (c === "PETR4" ? balancos : []), { series: {}, eventos: [], proventos: [{ codigo: "PETR4", com: "2026-01-10", tipo: "dividendo", valor: 2, pagamento: null }] });
  assert.deepEqual(l.PETR4, [4, 0.8, 0.05, 0.2, 0.1, null, null]);
  assert.equal(passa(l.PETR4, { pl: { max: 5 }, dy: { min: 0.05 } }), "sim");
  assert.equal(passa(l.PETR4, { dy: { min: 0.06 } }), "nao");
  assert.equal(passa(l.XPTO3, { pl: { max: 5 } }), "falta");
  assert.equal(passa([-3, null, null, null, null, null, null], { pl: { max: 5 } }), "nao");
  assert.equal(passa(l.PETR4, {}), "sim");
});

test("o radar de riscos aponta concentração, FGC por banco, vencimento e preço parado", () => {
  assert.deepEqual(["CDB Banco Inter 110% CDI", "LCI Inter", "CDB Itaú"].map(emissorDe), ["INTER", "INTER", "ITAU"]);
  const itens = [{ codigo: "PETR4", nome: "PETR4", tipo: "acao", valor: 200_000, data: "2026-12-28" }, { codigo: "OIBR3", nome: "OIBR3", tipo: "acao", valor: 1000, data: "2026-11-01" }, { codigo: "RF 1", nome: "CDB Banco Inter", tipo: "rendafixa", valor: 180_000, data: "2026-12-29" }, { codigo: "RF 2", nome: "LCI Inter", tipo: "rendafixa", valor: 90_000, data: "2026-12-29" }];
  const titulos = [{ codigo: "RF 1", nome: "CDB Banco Inter", tipo: "cdb" as const, valor: 180_000, vencimento: "2027-01-08" }, { codigo: "RF 2", nome: "LCI Inter", tipo: "lci" as const, valor: 90_000, vencimento: "2028-01-01" }];
  const { achados, emOrdem } = riscos(score(itens, 0)!, itens, titulos, "2026-12-29", (v) => `R$ ${v}`, { acao: "Ações", rendafixa: "Renda fixa" });
  assert.deepEqual(achados.map((r) => [r.nivel, r.tema]), [["alto", "Concentração"], ["alto", "Concentração"], ["alto", "Liquidez"], ["alto", "Garantia do FGC"], ["atencao", "Preço parado"], ["aviso", "Vencimento"]]);
  assert.match(achados[3].titulo, /^CDB Banco Inter e LCI Inter: R\$ 20000 acima/);
  assert.ok(emOrdem.some((t) => /Criptomoedas/.test(t)));
  assert.ok(achados.every((r) => !/venda|compre|deveria/i.test(r.titulo + r.texto)));
});

test("da nota, só vale como conferido o que está escrito nela e fecha a conta", () => {
  const nota = "Nota de corretagem Data pregão 15/12/2026\n1-BOVESPA C VISTA PETROBRAS PN N2 100 38,45 3.845,00 D\n1-BOVESPA V FRACIONARIO ITUB4F 1.200 39,10 46.920,00 C";
  const o = operacoes([{ data: "15/12/2026", tipo: "compra", papel: "PETROBRAS PN N2", quantidade: "100", preco: "38,45" }, { data: "15/12/2026", tipo: "venda", papel: "ITUB4F", quantidade: "1.200", preco: "39,10" }, { data: "15/12/2026", tipo: "compra", papel: "PETROBRAS PN N2", quantidade: "100", preco: "39,10" }, { data: "", tipo: "compra", papel: "VALE3", quantidade: "x", preco: "1" }], nota);
  assert.deepEqual(o.map((x) => [x.codigo, x.data, x.quantidade, x.preco, x.certo]), [[undefined, "2026-12-15", 100, 38.45, true], ["ITUB4", "2026-12-15", 1200, 39.1, true], [undefined, "2026-12-15", 100, 39.1, false]]);
  assert.deepEqual([codigoNo("FII CSHG LOG HGLG11 CI ER"), codigoNo("PETR4F"), codigoNo("VALE ON NM")], ["HGLG11", "PETR4", undefined]);
  assert.deepEqual(rateia(1.01, [100, 100, 100]), [0.33, 0.33, 0.35]);
});
