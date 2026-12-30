import { expect, type Page, test } from "@playwright/test";
import { comConta, cria, sobra, escolhe } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

const painel = (page: Page, nome: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: nome, exact: true }) });
const topo = (page: Page) => page.locator(".painel-mel");

test("o simulador soma juros compostos e diz quando a meta chega", async ({ page }) => {
  await comConta(page);
  await page.goto("/planejar");
  await page.getByRole("link", { name: /Simulador de investimentos/ }).filter({ visible: true }).click();
  await expect(painel(page, "Seu plano")).toContainText("13,42% ao ano"); // 0,05% ao dia em 252 dias
  await page.getByLabel("Começa com").fill("1.000");
  await page.getByLabel("Coloca por mês").fill("100");
  await page.getByLabel("Por quantos anos").fill("1");
  await painel(page, "Seu plano").getByText("Outra taxa").click();
  await page.getByLabel("% ao ano").fill("12,682503"); // 1% ao mês
  await expect(topo(page)).toContainText(/Em 1 ano, você teria\s*R\$\s2\.395,08/);
  await expect(topo(page)).toContainText(/R\$\s2\.200,00\s*Saem do seu bolso|Saem do seu bolso\s*R\$\s2\.200,00/);
  await page.getByLabel("Quero juntar").fill("2.395,07");
  await expect(painel(page, "Uma meta")).toContainText(/você chega\s*em 1 ano/);
  await expect(painel(page, "Uma meta")).toContainText(/coloque por mês\s*R\$\s100,00/);
  await expect(painel(page, "Como o dinheiro cresce").getByRole("img")).toHaveAccessibleName(/Em 1 ano, R\$\s2\.395,08/);
  await page.getByLabel("Começa com").fill("1.0000"); // um zero a mais no fim de 1.000
  await expect(topo(page)).toContainText(/R\$\s11\.200,00\s*Saem do seu bolso|Saem do seu bolso\s*R\$\s11\.200,00/);
  await page.getByLabel("% ao ano").fill("doze");
  await expect(painel(page, "Seu plano").getByRole("alert")).toContainText("Escreva só o número");
  await page.getByLabel("Por quantos anos").fill("");
  await expect(painel(page, "Como o dinheiro cresce")).toContainText("Diga por quantos anos.");
});

test("renda passiva: quanto é preciso, e quantos de cada papel", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}]);
  await page.goto("/planejar/renda-passiva");
  // A PETR4 pagou 0,50 em 12 meses e custa 40: 1,25% ao ano. Para 1.000 por mês, 960 mil.
  await expect(topo(page)).toContainText(/R\$\s960\.000,00/);
  await expect(painel(page, "O que você já recebe")).toContainText(/PETR4.*24\.000 ações.*você tem 100/);
  await page.getByRole("button", { name: "Usar meu patrimônio" }).click();
  await expect(page.getByLabel("Já tenho")).toHaveValue("4.000,00");
  await expect(topo(page)).toContainText(/R\$\s4,17/);
  await painel(page, "Seu plano").getByText("Outra taxa").click();
  await page.getByLabel("% ao ano").fill("10");
  await expect(topo(page)).toContainText(/R\$\s125\.405,37/);
  await page.getByRole("button", { name: "Esconder valores" }).click();
  await expect(page.getByRole("main")).not.toContainText("125.405");
  await expect(page.getByLabel("Já tenho")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Usar meu patrimônio" })).toHaveCount(0);
});

test("o score mostra a nota e o que levou a ela", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{ quantidade: 5 }, { codigo: "Tesouro Selic 01/03/2029", quantidade: 0.1, valor: 15000 }]);
  await cria(page, "Ideias", [{ codigo: "BTC", quantidade: 1, valor: 100 }], true);
  await page.goto("/carteira");
  await page.getByRole("link", { name: "Score" }).click();
  // 200 em PETR4, que gira 2.000 por dia, e 1.700 no Tesouro.
  await expect(painel(page, "Concentração")).toContainText("PETR4 é 11% do total");
  await expect(painel(page, "Liquidez")).toContainText("100% do total vira dinheiro em poucos dias");
  await expect(painel(page, "Por tipo")).toContainText(/Tesouro Direto.*89%/);
  await expect(topo(page)).toContainText(/63\s*de 100\s*Equilíbrio razoável/);
});

test("os simuladores e o score cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  await cria(page, "Corretora de nome comprido", [{ quantidade: 1234567 }, { codigo: "Tesouro Selic 01/03/2029", quantidade: 100, valor: 15000 }, { codigo: "HGLG11" }]);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const [onde, titulo] of [["/planejar/simulador", "Uma meta"], ["/planejar/renda-passiva", "O que você já recebe"], ["/carteira/score", "Suas maiores posições"]]) {
      await page.goto(onde);
      await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
      expect([await sobra(page), await foraDosFavos(page)], `${onde} em ${width}x${height}`).toEqual([[], []]);
    }
  }
});

test("metas: quanto falta, quanto guardar por mês, editar e excluir", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Viagens", [{}]); // 100 PETR4 a 40
  await cria(page, "Treino", [{ quantidade: 1000 }], true); // a simulada não entra
  await page.goto("/planejar");
  await page.getByRole("link", { name: /Metas/ }).click();
  await expect(painel(page, "Suas metas")).toContainText("Nenhuma meta ainda");
  await page.getByLabel("Nome").fill("Viagem");
  await page.getByLabel("Quero juntar").fill("dez mil");
  await page.getByRole("button", { name: "Criar meta" }).click();
  await expect(page.getByRole("alert")).toContainText("Confira o valor");
  await page.getByLabel("Quero juntar").fill("10.000");
  await escolhe(page, "Mês", "junho");
  await escolhe(page, "Ano", "2027");
  await page.getByRole("combobox", { name: "Conta o que está em" }).click();
  await expect(page.getByRole("option")).toHaveText(["Todas as carteiras", "Viagens"]);
  await page.getByRole("option", { name: "Viagens" }).click();
  await page.getByRole("button", { name: "Criar meta" }).click();
  const meta = painel(page, "Suas metas").getByRole("listitem");
  await expect(meta).toContainText(/40%: R\$\s4\.000,00 de R\$\s10\.000,00Viagens, até junho de 2027/);
  await expect(meta).toContainText(/Faltam R\$\s6\.000,00 em 6 meses\. Guarde R\$\s1\.000,00 por mês ou, se render 100% do CDI, R\$\s\d{3},\d\d\./);
  await expect(page.getByLabel("Nome")).toHaveValue("");
  await expect(page.getByRole("status").filter({ hasText: "Pronto: a meta “Viagem” já está na lista." })).toBeVisible();

  const opcao = async (nome: string) => { await page.getByRole("button", { name: "Opções de meta Viagem" }).click(); await page.getByRole("menuitem", { name: nome }).click(); };
  await opcao("Editar");
  await expect(page.getByRole("heading", { name: "Editar a meta" })).toBeFocused();
  await expect(page.getByLabel("Quero juntar")).toHaveValue("10.000,00");
  await page.getByLabel("Quero juntar").fill("4.000");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(meta).toContainText("Você chegou lá!");
  await expect(page.getByRole("heading", { name: "Nova meta" })).toBeVisible();

  // Sem a carteira, a meta continua, contando todas.
  expect((await page.request.delete(`/api/carteiras/${id}`, { data: {} })).ok()).toBe(true);
  await page.reload();
  await expect(meta).toContainText(/0%: R\$\s0,00 de R\$\s4\.000,00Todas as carteiras/);
  for (const [width, height] of JANELAS) { await page.setViewportSize({ width, height }); expect(await sobra(page), `${width}x${height}`).toEqual([]); }
  await opcao("Excluir");
  await expect(painel(page, "Suas metas")).toContainText("Nenhuma meta ainda");
});

test("metas: cada pessoa só mexe nas suas, e o servidor confere tudo", async ({ page, browser }) => {
  await comConta(page);
  const minha = await cria(page, "Minha"), treino = await cria(page, "Treino", [], true), boa = { nome: "Casa", valor: 1000, prazo: "2030-01", carteira: null };
  const manda = async (muda: object) => (await page.request.post("/api/metas", { data: { ...boa, ...muda } })).status();
  for (const muda of [{ nome: " " }, { nome: "a".repeat(61) }, { valor: 0 }, { valor: "10" }, { prazo: "2030-13" }, { prazo: "sempre" }]) expect(await manda(muda), JSON.stringify(muda)).toBe(400);
  expect(await manda({ carteira: treino })).toBe(404);
  expect(await manda({ carteira: minha })).toBe(204);
  const [{ id }] = await (await page.request.get("/api/metas")).json();
  const outra = await (await browser.newContext()).newPage();
  await comConta(outra);
  expect(await (await outra.request.get("/api/metas")).json()).toEqual([]);
  expect((await outra.request.post("/api/metas", { data: { ...boa, carteira: minha } })).status()).toBe(404);
  expect((await outra.request.put(`/api/metas/${id}`, { data: boa })).status()).toBe(404);
  expect((await outra.request.delete(`/api/metas/${id}`, { data: {} })).status()).toBe(404);
  await outra.context().close();
  expect((await page.request.put(`/api/metas/${id}`, { data: { ...boa, nome: "Sítio" } })).status()).toBe(204);
  expect(await (await page.request.get("/api/metas")).json()).toEqual([{ ...boa, id, nome: "Sítio" }]);
});
