import { expect, type Page, test } from "@playwright/test";
import { comConta, cria, janela, sobra, escolhe } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

/** Os preços vêm de mercado.sql. */
const painel = (page: Page, titulo: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: titulo, exact: true }) });

test("os resultados contam preços, vendas e proventos, e comparam com os índices", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}]);
  await page.goto("/carteira");
  await page.getByRole("link", { name: "Resultados" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Resultados" })).toBeVisible();
  await expect(page).toHaveTitle("Resultados · Beevest");
  const origem = painel(page, "De onde veio o resultado");
  await expect(origem).toContainText(/Ainda na carteira▲ lucro de R\$\s1\.000,00/);
  await expect(origem, "só o JCP: o de antes da compra não é dela, e o de 2099 ainda não caiu").toContainText(/Proventos recebidos▲ lucro de R\$\s100,00/);
  await expect(origem).toContainText(/Resultado▲ lucro de R\$\s1\.100,00/);
  await page.getByText("Tudo", { exact: true }).click();
  const rent = painel(page, "Rentabilidade");
  // 31/30 do preço × (40 + 1 de JCP + 0,50 de dividendo) ÷ 31: os dois entram no pregão seguinte ao da data com, o de 28/12.
  await expect(rent.getByRole("img")).toHaveAccessibleName(/de 14\/03\/2025 a .*Sua carteira \+38,4%, CDI \+2,0%, Ibovespa \+25,0%, IPCA \+1,0%/);
  await expect(rent.locator("canvas")).toBeVisible();
  await rent.getByText("Ver em tabela").click();
  await expect(rent.getByRole("table")).toContainText("+38,4%");
  await expect(painel(page, "Histórico patrimonial").getByRole("img")).toHaveAccessibleName(/de R\$\s3\.000,00 em 14\/03\/2025 a R\$\s4\.000,00/);
  await expect(painel(page, "Mês a mês").getByRole("row", { name: /^2025/ })).toBeVisible();
});

test("os resultados somam as carteiras de verdade ou mostram uma só", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}]);
  await cria(page, "Outra", [{ codigo: "HGLG11", quantidade: 10, valor: 150 }]);
  const ideias = await cria(page, "Ideias", [{ codigo: "BTC", quantidade: 1, valor: 200000 }], true);
  await page.goto("/carteira/resultados");
  const total = painel(page, "Histórico patrimonial").getByRole("img");
  await expect(total).toHaveAccessibleName(/a R\$\s5\.600,00/);
  await escolhe(page, "Carteira", "Outra");
  await expect(total).toHaveAccessibleName(/a R\$\s1\.600,00/);
  await escolhe(page, "Carteira", "Ideias (virtual)");
  await expect(page).toHaveURL(`/carteira/resultados?carteira=${ideias}`);
  await expect(total).toHaveAccessibleName(/a R\$\s280\.000,00/);
});

test("quem só tem a carteira virtual vê os resultados dela, e uma vazia diz que está vazia", async ({ page }) => {
  await comConta(page);
  await cria(page, "Ideias", [{}], true);
  await page.goto("/carteira/resultados");
  await expect(painel(page, "Histórico patrimonial").getByRole("img")).toHaveAccessibleName(/a R\$\s4\.000,00/);
  const vazia = await cria(page, "Nova");
  for (const tela of ["resultados", "replay"]) {
    await page.goto(`/carteira/${tela}?carteira=${vazia}`);
    await expect(page.getByRole("main")).toContainText("Esta carteira ainda não tem movimentações.");
    await expect(page.getByRole("combobox", { name: "Carteira" })).toBeVisible();
  }
});

test("o replay mostra a carteira em outra data", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}, { codigo: "HGLG11", data: "2026-12-23", quantidade: 10, valor: 158 }]);
  await page.goto("/carteira/replay");
  const flor = page.getByRole("heading", { level: 1 }).locator("..");
  await expect(flor).toContainText(/R\$\s5\.600,00/);
  await page.getByLabel("Ir para a data").fill("17/03/2025");
  await expect(flor).toContainText(/17\/03\/2025.*R\$\s3\.100,00/);
  // Pela metade ou fora do período, a data não muda nada; ao sair, o campo volta para a que está na tela.
  for (const errada of ["14/03", "14/03/0002"]) {
    await page.getByLabel("Ir para a data").fill(errada);
    await expect(flor).toContainText("17/03/2025");
  }
  await page.getByLabel("Ir para a data").blur();
  await expect(page.getByLabel("Ir para a data")).toHaveValue("17/03/2025");
  await page.getByLabel("Ir para a data").fill("");
  await page.getByLabel("Ir para a data").pressSequentially("14032025"); // as barras entram sozinhas
  await expect(page.getByLabel("Ir para a data")).toHaveValue("14/03/2025");
  await expect(flor).toContainText("14/03/2025");
  await page.getByLabel("Ir para a data").fill("17/03/2025");
  await expect(page.getByRole("listitem").filter({ hasText: "HGLG11" })).toContainText("fora da carteira nesse dia");
  await page.getByRole("slider", { name: "Dia" }).press("Home");
  await expect(flor).toContainText(/14\/03\/2025.*R\$\s3\.000,00/);
  await page.getByRole("button", { name: "Tocar" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await expect(flor).not.toContainText("14/03/2025");
  await page.getByRole("button", { name: "Pausar" }).click();
  await page.getByRole("slider", { name: "Dia" }).press("End");
  await expect(flor).toContainText(/R\$\s5\.600,00/);
});

test("o início fica só com a colmeia: o que mexeu no dia está no Mapa de calor, e a divisão e os gráficos, em Resultados", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/mapa");
  await expect(page.locator(".calor li").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "O que mais mexeu" })).toHaveCount(0); // sem carteira, só o mercado
  await cria(page, "Corretora", [{}, { codigo: "HGLG11", quantidade: 10, valor: 150 }, { tipo: "aporte", codigo: null, data: "2026-12-01", quantidade: 1, valor: 400 }]);
  await page.reload();
  await expect(painel(page, "O que mais mexeu")).toContainText(/Pregão de 28\/12/);
  await expect(painel(page, "O que mais mexeu").getByRole("listitem").filter({ hasText: "HGLG11" })).toContainText(/\+1,27% ▲ lucro de R\$\s20,00/);
  await page.goto("/");
  await expect(page.getByRole("main")).toContainText(/R\$\s6\.000,00/);
  for (const nome of ["O que mais mexeu", "Como está dividido"]) await expect(page.getByRole("heading", { name: nome })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("img")).toHaveCount(0);
  await page.goto("/mercado/mapa");
  await page.route("**/api/carteiras", (rota) => rota.abort());
  await page.reload();
  await expect(painel(page, "O que mais mexeu")).toContainText("Não deu para abrir suas carteiras");
  await page.unrouteAll();
  await painel(page, "O que mais mexeu").getByRole("button", { name: "Tentar de novo" }).click();
  await page.getByRole("link", { name: "Ver os resultados" }).click();
  await expect(page).toHaveURL("/carteira/resultados");
  await expect(painel(page, "Histórico patrimonial").getByRole("img")).toHaveAccessibleName(/a R\$\s6\.000,00/);
  await expect(painel(page, "Rentabilidade").getByRole("img")).toBeVisible();
  await expect(painel(page, "Como está dividido").getByRole("listitem")).toHaveText([/Ações.*67%/, /FIIs.*27%/, /Em dinheiro.*7%/]);
});

test("avisa do desdobramento que falta e já deixa o registro preenchido", async ({ page }) => {
  await comConta(page);
  const id = await cria(page, "Corretora", [{ codigo: "BBAS3", data: "2024-04-12", valor: 56 }]);
  await page.goto("/carteira/resultados");
  await page.getByRole("main").getByRole("link", { name: "Corretora" }).click();
  await expect(page).toHaveURL(`/carteira/${id}`);
  await expect(painel(page, "Falta registrar")).toContainText("BBAS3: desdobramento em 15/04/2024. De cada 1, passou a ter 2.");
  await page.getByRole("button", { name: "Registrar desdobramento de BBAS3" }).click();
  await janela(page).getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("heading", { name: "Falta registrar" })).toHaveCount(0);
  await expect(painel(page, "Investimentos")).toContainText(/Quantidade\s*200/);
});

test("o mapa de calor abre para quem só tem dinheiro parado na carteira", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{ tipo: "aporte", codigo: null, quantidade: 1, valor: 1000 }]);
  await page.goto("/mercado/mapa");
  await expect(page.getByRole("heading", { name: "O que mais mexeu" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("Ainda não há dois dias de preço");
});

test("no modo privacidade, nem os gráficos nem as tabelas mostram os valores", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora", [{}]);
  await page.goto("/carteira/resultados");
  await expect(painel(page, "Histórico patrimonial").getByRole("img")).toHaveAccessibleName(/R\$\s4\.000/);
  await page.getByRole("button", { name: "Esconder valores" }).click();
  for (const onde of ["/carteira/resultados", "/carteira/replay", "/mercado/mapa", "/"]) {
    await page.goto(onde);
    await expect(page.getByRole("main")).toContainText("••••");
    await expect(page.getByText("Abrindo…")).toHaveCount(0);
    expect(await page.getByRole("main").evaluate((m) => m.innerHTML.match(/R\$(\s|&nbsp;)[^•<]{1,12}/g) ?? []), onde).toEqual([]);
  }
});

test("sem movimentação ou sem internet, as páginas dizem o que fazer", async ({ page }) => {
  await comConta(page);
  await cria(page, "Corretora");
  for (const onde of ["/carteira/resultados", "/carteira/replay"]) { await page.goto(onde); await expect(page.getByRole("main")).toContainText("Registre a primeira movimentação"); }
  await cria(page, "Outra", [{}]);
  await page.route("**/api/mercado/historico?**", (rota) => rota.abort());
  await page.goto("/carteira/resultados");
  await expect(page.getByRole("alert")).toBeVisible();
  await page.unrouteAll();
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(painel(page, "Rentabilidade").getByRole("img")).toBeVisible();
});

test("o histórico do mercado traz só o que se pede, com o ano inteiro", async ({ page }) => {
  await comConta(page);
  const { request } = page, r = await request.get("/api/mercado/historico?codigos=PETR4|BBAS3|NAOEXISTE&desde=2025"), dados = await r.json();
  expect(r.headers()["cache-control"]).toContain("private");
  expect(dados).toMatchObject({ series: { PETR4: { 2026: { "12-28": 40 } } }, eventos: [] });
  expect(dados.proventos.map((p: { com: string }) => p.com).sort()).toEqual(["2025-03-13", "2025-03-17", "2026-12-21"]);
  expect((await (await request.get("/api/mercado/historico?codigos=BBAS3&desde=2024")).json()).eventos).toHaveLength(1);
  expect(await (await request.get("/api/mercado/historico")).json()).toEqual({ series: {}, proventos: [], eventos: [] });
  expect((await (await request.get("/api/mercado/ativos?busca=petr")).json())[0].codigo).toBe("PETR4");
});

test("resultados, replay, início e mapa de calor cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  await cria(page, "Aposentadoria antecipada da família Araú", [{ quantidade: 987_654 }, { codigo: "BTC", quantidade: 0.12345678, valor: 200_000 }, { codigo: "Tesouro Selic 01/03/2029", valor: 15_000 }, { codigo: "HGLG11" }, { codigo: "BBAS3" }, { codigo: "XRPH11" }, { codigo: "ITUB4" }]);
  await cria(page, "Outra", [{}]);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const onde of ["/carteira/resultados", "/carteira/replay", "/mercado/mapa", "/"]) {
      await page.goto(onde);
      await expect(onde === "/carteira/replay" ? page.getByRole("slider", { name: "Dia" }) : onde === "/" ? page.locator(".placa") : onde === "/mercado/mapa" ? painel(page, "O que mais mexeu").getByRole("listitem").first() : page.locator("canvas").first()).toBeVisible();
      expect([await sobra(page), await foraDosFavos(page)], `${onde} em ${width}x${height}`).toEqual([[], []]);
    }
  }
});
