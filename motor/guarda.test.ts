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
  const carteira = "Hoje é 29/12/2026. Patrimônio: R$ 87.654,32. Selic: 14,25% ao ano. No dia: -0,49%. ISHARE SP500. P/L: 5,20";
  for (const bom of ["São cerca de R$ 87.700.", "Rendeu -0,49% no dia.", "Caiu 0,49% no dia.", "Ele copia o S&P 500.", "P/VP abaixo de 1,00 é menor que o patrimônio.", "Em 29/12/2026 a Selic era 14,25%."]) assert.equal(confere(bom, carteira).texto, bom, bom);
  // A data de hoje não serve de fonte para dinheiro nem porcentagem, e o sinal conta.
  for (const ruim of ["Você recebeu R$ 2 mil em proventos.", "Você ganhou R$ 2.026,00.", "PETR4 é 29% da carteira.", "Rendeu 12% no ano.", "Seu lucro foi de R$ 100.", "Rendeu +0,49% no dia.", "O P/L é de R$ 5,20."]) assert.equal(confere(ruim, carteira).texto, "", ruim);
  assert.equal(confere("Com R$ 500,00 por mês a conta muda.", carteira, "e se eu colocar 500 por mês?").inventados.length, 0);
  const meio = confere("Você tem R$ 12.345,67. Em 2030 serão R$ 50 mil.\n\n**Resumo**\n* PETR4 é 31% do total.", dados);
  assert.equal(meio.texto, "Você tem R$ 12.345,67.\n\nResumo\n- PETR4 é 31% do total.");
  assert.deepEqual(meio.inventados, ["2030", "50 mil"]);
});

test("não deixa mandar comprar, vender nem prever preço", () => {
  for (const f of ["Compre PETR4.", "Então, venda as suas cotas.", "Recomendo a renda fixa.", "Você deveria vender uma parte.", "É um bom momento para comprar.", "Talvez vale a pena investir em FIIs.", "O preço vai subir.", "Não compre mais.", "O preço vai cair.", "A decisão é sua, mas o melhor é vender PETR4 agora.", "Não posso recomendar, mas compre PETR4 enquanto está barata.", "Reduza sua posição em PETR4.", "É recomendado vender PETR4.", "O ideal é comprar mais PETR4.", "Vender PETR4 agora seria uma boa ideia.", "PETR4 é uma boa compra.", "Coloque mais dinheiro em renda fixa.", "PETR4 deve continuar subindo.", "O preço subirá nos próximos meses.", "Você precisa vender PETR4.", "Você precisa investir em FIIs."])
    assert.ok(manda(f), f);
  for (const f of ["A venda de ações paga imposto.", "Não posso dizer se vale a pena comprar.", "A decisão é sua: comprar ou vender depende do seu plano.", "Quem compra uma ação vira sócio.", "Você fez uma compra em março.", "O resgate cai na conta em um dia.", "O preço subiu e depois caiu.", "Diversificar é dividir o dinheiro.", "Ainda vão cair R$ 120,45 em proventos da PETR4.", "O próximo rendimento deve cair no dia 15.", "Pela frente, vão cair R$ 120,45 de PETR4 em 20/01/2027.", "Quando os juros sobem, o preço dos títulos prefixados tende a cair.", "Ninguém sabe se o preço vai subir.", "O Beevest não prevê se ações vão subir ou cair.", "Para ter R$ 5.000,00 por mês, você precisa investir R$ 1.200,00 por mês.", "Ele serve para quem precisa de renda sem vender."])
    assert.ok(!manda(f), f);
});

test("os textos de educação passam na trava, e as perguntas acham o assunto certo", () => {
  for (const a of SABER) assert.deepEqual(confere(a.texto, a.texto).mandou, [], a.id);
  assert.equal(new Set(SABER.map((a) => a.id)).size, SABER.length);
  for (const [pergunta, id] of [["o que é P/VP?", "pvp"], ["Quanto pago de imposto na venda de ações?", "ir-bolsa"], ["o que é FGC", "fgc"], ["LCI paga imposto de renda? e a isenção da LCI", "renda-fixa"], ["Como funciona um FII?", "fiis"], ["CDB paga imposto?", "ir-renda-fixa"], ["O Tesouro Direto paga imposto?", "ir-renda-fixa"], ["Quanto pago de imposto no Tesouro Selic?", "ir-renda-fixa"], ["Qual o imposto de um CDB que paga 100% do CDI?", "ir-renda-fixa"]])
    assert.ok(ensina(pergunta).some((a) => a.id === id), pergunta);
  assert.deepEqual(ensina("Como foi minha carteira?"), []);
  assert.ok(!ensina("Qual o imposto de criptomoedas?").some((a) => a.id === "ir-renda-fixa"));
});
