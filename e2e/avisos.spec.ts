import { expect, test, type Page } from "@playwright/test";
import { comConta, cria, novoEmail, sobra } from "./entra.ts";
import { foraDosFavos, JANELAS } from "./favos.ts";

const painel = (page: Page, nome: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: nome, exact: true, level: 2 }) });
async function novo(page: Page, codigo: string, quando: "Cair até" | "Subir até", valor: string) {
  await page.getByRole("combobox", { name: "Ativo" }).fill(codigo);
  await page.getByRole("option", { name: new RegExp(`^${codigo} ·`) }).click();
  await page.getByText(quando).click();
  await page.getByLabel("Valor", { exact: true }).fill(valor);
  await page.getByRole("button", { name: "Criar alerta" }).click();
}

test("as notícias abrem no site de quem escreveu, de 15 em 15, e dá para ver só as dos meus ativos", async ({ page }) => {
  await comConta(page);
  await cria(page, "Minha", [{}]);
  await page.goto("/mercado/noticias");
  const lista = painel(page, "Últimas"), primeira = lista.getByRole("listitem").first();
  await expect(lista.getByRole("listitem")).toHaveCount(15);
  await expect(primeira).toContainText("InfoMoney · Hoje");
  await expect(primeira.getByRole("link", { name: "PETR4", exact: true })).toHaveAttribute("href", "/mercado/ativo/PETR4");
  await expect(primeira.getByRole("link", { name: /anuncia dividendos/ })).toHaveAttribute("href", "https://exemplo.com/petrobras");
  await expect(primeira.getByRole("link", { name: /anuncia dividendos/ })).toHaveAttribute("rel", /noopener/);
  await lista.getByRole("button", { name: "Mostrar mais" }).click();
  await expect(lista.getByRole("listitem")).toHaveCount(23);
  await lista.getByText("Dos meus ativos").click();
  await expect(lista.getByRole("listitem")).toHaveCount(2);
  await lista.getByText("Banco Central", { exact: true }).click();
  await expect(lista.getByRole("listitem")).toHaveText([/Pix/]);
});

test("cria um alerta a partir da página do ativo, confere o valor e exclui", async ({ page }) => {
  await comConta(page);
  await page.goto("/mercado/ativo/PETR4");
  await page.getByRole("link", { name: "Criar alerta" }).click();
  const form = painel(page, "Novo alerta");
  await expect(form).toContainText("Fechou em R$ 40,00 em 28/12/2026");
  await page.getByLabel("Valor", { exact: true }).fill("45");
  await page.getByRole("button", { name: "Criar alerta" }).click();
  await expect(form.getByRole("alert")).toHaveText("O preço já está nesse valor ou abaixo dele.");
  await page.getByLabel("Valor", { exact: true }).fill("36");
  await expect(form).toContainText("-10,0% em relação ao último fechamento");
  await page.getByRole("button", { name: "Criar alerta" }).click();
  await expect(form.getByRole("status").filter({ hasText: "Pronto" })).toContainText("quando PETR4 chegar a R$ 36,00");
  const esperando = painel(page, "Esperando");
  await expect(esperando.getByRole("listitem")).toContainText(/Quando cair até R\$\s36,00\s*Fechou em R\$\s40,00 em 28\/12\/2026, a 10,0% de distância · Também por e-mail/);
  await expect(page.getByRole("link", { name: /alerta de preço chegou/ })).toBeHidden();
  await page.getByRole("button", { name: /Opções de alerta de PETR4/ }).click();
  await page.getByRole("menuitem", { name: "Excluir" }).click();
  await expect(esperando).toContainText("Nenhum alerta esperando");
});

test("quando o preço chega, avisa no topo do site e por e-mail, uma vez só", async ({ page }) => {
  const email = novoEmail(), carta = async () => (await page.request.get(`http://localhost:4179/emails?para=${encodeURIComponent(email)}`)).json();
  await comConta(page, email);
  await page.goto("/mercado/alertas");
  await novo(page, "XRP", "Cair até", "5"); // mercado.sql troca por 12
  await expect(painel(page, "Já chegaram").getByRole("listitem")).toContainText(/XRP\s*Novo\s*Caiu até R\$\s12,00: fechou em R\$\s11,00 em 28\/12\/2026/);
  await page.request.get("/cdn-cgi/handler/scheduled");
  await expect.poll(async () => (await carta())?.subject.replace(/\s/g, " ")).toBe("XRP chegou a R$ 12,00");
  expect((await carta()).html).toContain("http://localhost:4177/mercado/alertas");
  // Outro alerta chega com a pessoa em outra página.
  await page.goto("/");
  await page.request.post("/api/alertas", { data: { codigo: "XRP", acima: false, valor: 6, email: false } });
  await page.reload();
  await page.getByRole("link", { name: "1 alerta de preço chegou" }).click();
  await expect(painel(page, "Já chegaram").getByText("Novo", { exact: true })).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Esconder valores" })).toBeVisible();
  await expect(page.getByRole("link", { name: /alertas? de preço cheg/ })).toHaveCount(0);
});

test("o servidor confere o alerta e de quem ele é", async ({ page, browser }) => {
  await comConta(page);
  const cria = (data: object) => page.request.post("/api/alertas", { data: { codigo: "PETR4", acima: true, valor: 50, email: false, ...data } });
  for (const [data, erro] of [[{ valor: -1 }, "maior que zero"], [{ valor: "50" }, "maior que zero"], [{ valor: 30 }, "nesse valor ou acima"], [{ codigo: "IBOV" }, "Não conhecemos"], [{ codigo: "BTOW3", valor: 90 }, "há mais de 30 dias"], [{ acima: 1 }, "alta ou na queda"]] as const) expect((await (await cria(data)).json()).erro).toContain(erro);
  expect((await cria({})).status()).toBe(204);
  const [{ id }] = await (await page.request.get("/api/alertas")).json();
  const outra = await (await browser.newContext({ baseURL: "http://localhost:4177" })).newPage();
  expect((await outra.request.get("/api/alertas")).status()).toBe(401);
  await comConta(outra);
  expect((await outra.request.delete(`/api/alertas/${id}`, { data: {} })).status()).toBe(404);
  await outra.context().close();
});

test("notícias e alertas cabem em qualquer janela", async ({ page }) => {
  test.slow();
  await comConta(page);
  for (const codigo of ["XRP", "Tesouro Selic 01/03/2029"]) expect((await page.request.post("/api/alertas", { data: { codigo, acima: false, valor: 5, email: true } })).status()).toBe(204);
  for (const [width, height] of JANELAS) {
    await page.setViewportSize({ width, height });
    for (const [onde, titulo] of [["/mercado/noticias", "Últimas"], ["/mercado/alertas", "Já chegaram"]]) {
      await page.goto(onde);
      await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
      expect([await sobra(page), await foraDosFavos(page)], `${onde} em ${width}x${height}`).toEqual([[], []]);
    }
  }
});
