import { expect, type Page, test } from "@playwright/test";
import { comConta, cria, sobra } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

const painel = (page: Page, nome: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: nome, exact: true }) });
const linha = (page: Page, nome: string) => painel(page, "Indicadores").locator("dl > div").filter({ has: page.getByText(nome, { exact: true }) });

test("da busca à página da ação, com os indicadores calculados", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{ codigo: "HGLG11" }]);
  await page.goto("/mercado");
  await page.getByRole("link", { name: /Análise de ativos/ }).filter({ visible: true }).click();
  await expect(painel(page, "Nas suas carteiras").getByRole("link", { name: /HGLG11/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Qual ativo você quer ver?" }).fill("petrobras");
  await page.getByRole("option", { name: /PETR4/ }).click();
  await expect(page).toHaveURL("/mercado/ativo/PETR4");
  await expect(page).toHaveTitle("PETR4 · Beevest");
  await expect(page.getByRole("main")).toContainText("PETROBRAS PN · Ações · Petróleo e Gás");
  // Lucro de 12 meses: 90 + 100 − 70 = 120, em 12 ações. Patrimônio de 600.
  for (const [nome, valor] of [["P/L", "4,00"], ["P/VP", "0,80"], ["ROE", "20,00%"], ["Margem líquida", "10,00%"], ["Dividend yield", "1,25%"], ["Lucro por ação", "R$ 10,00"], ["Receita em 12 meses", "–"]]) {
    if (valor === "–") await expect(linha(page, nome)).toHaveCount(0); // sem o balanço de setembro de 2024, não há com o que comparar
    else await expect(linha(page, nome).locator("dd")).toHaveText(valor.replace(" ", " "));
  }
  await expect(painel(page, "Indicadores")).toContainText("Balanço de 30/09/2026");
  await expect(painel(page, "Resultado da empresa").getByRole("img")).toHaveAccessibleName(/2024, R\$\s-30; 2025, R\$\s100; 12 meses, R\$\s120/);
  await expect(painel(page, "Proventos por papel").getByRole("listitem").first()).toContainText("Para quem tinha em 21/12/2026, cai em 22/02/2099");
  // Na data com de 13/03/2025 ainda não havia preço de comparação; a de 17/03, sim: 1 de JCP e 0,50 de dividendo.
  await painel(page, "Preço").getByText("Tudo").click();
  await expect(painel(page, "Preço")).toContainText(/\+12,7% no período, ou \+\d/);
});

test("FII, Tesouro e criptomoeda mostram o que cada um tem", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/ativo/HGLG11");
  await expect(linha(page, "P/VP").locator("dd")).toHaveText("0,80");
  await expect(painel(page, "Indicadores")).toContainText("Informe mensal de 01/11/2026");
  await page.goto("/mercado/cotacoes?tipo=tesouro");
  await page.getByRole("link", { name: /Selic 2029/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tesouro Selic 2029");
  await page.reload(); // o código tem barras
  await expect(painel(page, "Sobre este ativo")).toContainText("Selic + 0,10% ao ano");
  await page.goto("/mercado/ativo/BTC");
  await expect(painel(page, "Preço").getByRole("img")).toBeVisible();
  for (const nao of ["NAOEXISTE", "SELIC"]) {
    await page.goto(`/mercado/ativo/${nao}`);
    await expect(page.getByRole("main")).toContainText("Este ativo não está na lista do Beevest");
  }
});

test("o comparador soma investimentos pelo endereço, com rendimento e indicadores lado a lado", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/ativo/PETR4");
  await page.getByRole("link", { name: "Comparar" }).click();
  await page.getByRole("combobox", { name: "Adicionar outro" }).fill("hglg11");
  await page.getByRole("option", { name: /HGLG11/ }).click();
  await expect(page).toHaveURL(/ativos=PETR4(%7C|\|)HGLG11$/);
  await expect(painel(page, "Quanto rendeu").getByRole("img")).toHaveAccessibleName(/PETR4 .*HGLG11 .*CDI/);
  await painel(page, "Quanto rendeu").getByText("Ibovespa", { exact: true }).click();
  await expect(painel(page, "Quanto rendeu").getByRole("img")).toHaveAccessibleName(/Ibovespa/);
  const quadro = painel(page, "Indicadores").getByRole("table");
  await expect(quadro.getByRole("row", { name: /^P\/L/ })).toHaveText(/P\/L4,00–/);
  await expect(quadro.getByRole("row", { name: /^P\/VP/ })).toHaveText(/P\/VP0,800,80/);
  await page.getByRole("button", { name: "Tirar PETR4" }).click();
  await expect(page).toHaveURL(/ativos=HGLG11$/);
  await expect(quadro.getByRole("link", { name: "HGLG11" })).toBeVisible();
});

test("papel parado: dá para mudar o período, e o comparador diz desde quando não há preço", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/ativo/BTOW3");
  await expect(painel(page, "Preço")).toContainText("Sem negócios neste período. O último preço é de 16/07/2021.");
  await painel(page, "Preço").getByText("Tudo").click();
  await expect(painel(page, "Preço")).toContainText("-2,9% no período");
  await page.goto("/mercado/comparar?ativos=PETR4|BTOW3");
  await expect(painel(page, "Quanto rendeu").getByRole("img")).not.toHaveAccessibleName(/BTOW3/);
  await expect(painel(page, "Quanto rendeu")).toContainText("BTOW3 não tem preço desde 16/07/2021.");
  // O período escolhido continua valendo quando a lista muda, e o foco vai para o próximo campo.
  await painel(page, "Quanto rendeu").getByText("6 meses").click();
  await page.getByRole("combobox", { name: "Adicionar outro" }).fill("hglg11");
  await page.getByRole("option", { name: /HGLG11/ }).click();
  await expect(painel(page, "Quanto rendeu").getByRole("radio", { name: "6 meses" })).toBeChecked();
  await expect(page.getByRole("combobox", { name: "Adicionar outro" })).toBeFocused();
});

test("a análise e o comparador cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const onde of ["/mercado/ativo", "/mercado/ativo/PETR4", "/mercado/ativo/Tesouro Selic 01/03/2029", `/mercado/comparar?ativos=${encodeURIComponent("PETR4|HGLG11|Tesouro Selic 01/03/2029|BTC")}`]) {
      await page.goto(onde);
      await expect(onde === "/mercado/ativo" ? page.getByRole("heading", { name: "Ações mais negociadas" }) : onde.includes("ativo/Tesouro") ? page.getByRole("heading", { name: "Sobre este ativo" }) : page.locator("canvas").first()).toBeVisible();
      expect([await sobra(page), await foraDosFavos(page)], `${onde} em ${width}x${height}`).toEqual([[], []]);
    }
  }
});
