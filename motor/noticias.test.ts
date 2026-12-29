import assert from "node:assert/strict";
import { test } from "node:test";
import { cita } from "./noticias.ts";

const a = (codigo: string, tipo = "acao", nome = codigo) => ({ codigo, tipo, nome });
test("a manchete cita o ativo só quando é mesmo dele", () => {
  const sim: [string, ReturnType<typeof a>][] = [["Lula troca CEO do Banco do Brasil", a("BBAS3")], ["Itaú (ITUB4) sobe 3%", a("ITUB3")], ["Itaú lucra mais", a("ITUB4")], ["Vale paga dividendos", a("VALE3")], ["Bitcoin cai", a("BTC", "cripto", "Bitcoin")], ["ETHEREUM sobe", a("ETH", "cripto", "Ethereum")], ["HGLG11 vende galpão", a("HGLG11", "fii")], ["Taxas do Tesouro Direto sobem", a("Tesouro Selic 01/03/2029", "tesouro")]];
  const nao: [string, ReturnType<typeof a>][] = [["Vale a pena investir?", a("VALE3")], ["Vale-refeição: novas regras", a("VALE3")], ["Vale lembrar: prazo do IR", a("VALE3")], ["Rumo aos 200 mil pontos", a("RAIL3")], ["Ao Vivo: a decisão do Copom", a("VIVT3")], ["Negócios na B3 dobram", a("B3SA3")], ["BB Seguridade (BBSE3) anuncia dividendos", a("BBAS3")], ["Itaú BBA corta recomendação de Vale", a("ITUB4")], ["BTG Pactual recomenda 10 ações", a("BPAC11")], ["Onde investir para render mais", a("RENDER", "cripto", "Render")], ["Avalanche de balanços", a("AVAX", "cripto", "Avalanche")], ["S&P 500 sobe", a("S", "cripto", "Sonic")], ["Quanto vale o dólar", a("VALE3")], ["Governo do Brasil corta gastos", a("BBAS3")], ["Tesouro Nacional arrecada mais", a("Tesouro Selic 01/03/2029", "tesouro")], ["CSNA sem nada", a("ABCD3")], ["Fundos em alta", a("HGLG11", "fii", "FII CSHG LOG")]];
  for (const [t, x] of sim) assert.ok(cita(t, x), t);
  for (const [t, x] of nao) assert.ok(!cita(t, x), t);
});
