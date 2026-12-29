import assert from "node:assert/strict";
import { test } from "node:test";
import { confere, manda, numerosDe } from "./guarda.ts";
import { ensina, SABER } from "./saber.ts";

test("lê os números como se escreve aqui", () => {
  assert.deepEqual(numerosDe("R$ 1.234,56, 12,5%, 1,2 mil, 3 milhões e PETR4 com HGLG11 em 28/12/2026").map((n) => n.valor), [1234.56, 12.5, 1200, 3e6, 28, 12, 2026]);
});

test("só passa número que está nos dados, mesmo arredondado", () => {
  const dados = "Hoje é 29/12/2026. Total: R$ 12.345,67. Rendeu 8,43% em 12 meses. PETR4: 31% do total.";
  for (const bom of ["Você tem R$ 12.345,67.", "São uns R$ 12,3 mil.", "Rendeu 8,4% em 12 meses.", "PETR4 é 31% do total.", "São 3 motivos.", "Está 100% na bolsa.", "Subiu em 2026."])
    assert.equal(confere(bom, dados).texto, bom, bom);
  for (const ruim of ["Você tem R$ 13.000,00.", "Rendeu 9% em 12 meses.", "Faltam 45 dias.", "Isso dá R$ 5 por dia.", "São 2% do total."])
    assert.equal(confere(ruim, dados).texto, "", ruim);
  const meio = confere("Você tem R$ 12.345,67. Em 2030 serão R$ 50 mil.\n\n**Resumo**\n* PETR4 é 31% do total.", dados);
  assert.equal(meio.texto, "Você tem R$ 12.345,67.\n\nResumo\n- PETR4 é 31% do total.");
  assert.deepEqual(meio.inventados, ["2030", "50 mil"]);
});

test("não deixa mandar comprar, vender nem prever preço", () => {
  for (const f of ["Compre PETR4.", "Então, venda as suas cotas.", "Recomendo a renda fixa.", "Você deveria vender uma parte.", "É um bom momento para comprar.", "Talvez vale a pena investir em FIIs.", "O preço vai subir.", "Não compre mais."])
    assert.ok(manda(f), f);
  for (const f of ["A venda de ações paga imposto.", "Não posso dizer se vale a pena comprar.", "A decisão é sua: comprar ou vender depende do seu plano.", "Quem compra uma ação vira sócio.", "Você fez uma compra em março.", "O resgate cai na conta em um dia.", "O preço subiu e depois caiu.", "Diversificar é dividir o dinheiro."])
    assert.ok(!manda(f), f);
});

test("os textos de educação passam na trava, e as perguntas acham o assunto certo", () => {
  for (const a of SABER) assert.deepEqual(confere(a.texto, a.texto).mandou, [], a.id);
  assert.equal(new Set(SABER.map((a) => a.id)).size, SABER.length);
  for (const [pergunta, id] of [["o que é P/VP?", "pvp"], ["Quanto pago de imposto na venda de ações?", "ir-bolsa"], ["o que é FGC", "fgc"], ["LCI paga imposto de renda? e a isenção da LCI", "renda-fixa"], ["Como funciona um FII?", "fiis"]])
    assert.ok(ensina(pergunta).some((a) => a.id === id), pergunta);
  assert.deepEqual(ensina("Como foi minha carteira?"), []);
});
