import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

export const novoEmail = () => `${randomUUID()}@exemplo.com`;
/** Entra pelo Google de mentira (fora-falso.ts). */
export async function entra(page: Page, email: string, nome = "Zoé Araújo", botao = "Continuar", numero = "") {
  await page.goto("/conta");
  await page.getByRole("link", { name: "Continuar com o Google" }).click();
  await page.getByLabel("Nome").fill(nome);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Número da conta").fill(numero);
  await page.getByRole("button", { name: botao }).click();
}

/** Os preços de mercado.sql param em 28/12/2026, e a tela se comporta como no dia seguinte. Só a data muda: o relógio do Playwright trava as animações do Motion. */
export const comConta = async (page: Page, email = novoEmail()) => { await page.addInitScript((falta) => { const agora = Date.now; Date.now = () => agora() + falta; window.Date = new Proxy(Date, { construct: (D, a) => (a.length ? Reflect.construct(D, a) : new D(Date.now())) }); }, Date.parse("2026-12-29T15:00:00Z") - Date.now()); await entra(page, email); await expect(page.getByRole("button", { name: "Sair deste aparelho" })).toBeVisible(); return email; };
export const janela = (page: Page) => page.getByRole("dialog").filter({ visible: true });
/** Escolhe numa lista do site. */
export const escolhe = async (page: Page, nome: string, opcao: string) => { await page.getByRole("combobox", { name: nome, exact: true }).click(); await page.getByRole("option", { name: opcao, exact: true }).click(); };
/** Na Carteira, abre a janela de um dos grupos. */
export const grupo = async (page: Page, qual: "De verdade" | "Virtuais") => { await page.getByRole("main").getByRole("button", { name: qual }).click(); await expect(janela(page).getByRole("radio", { name: qual })).toBeChecked(); return janela(page); };
export const compra = { tipo: "compra", codigo: "PETR4", data: "2025-03-14", quantidade: 100, valor: 30, taxas: 0 };
type Mov = Omit<typeof compra, "codigo"> & { codigo: string | null };
/** Prepara uma carteira sem passar pelas telas. */
export async function cria(page: Page, nome: string, movs: Partial<Mov>[] = [], simulada = false) {
  const { id } = await (await page.request.post("/api/carteiras", { data: { nome, simulada } })).json();
  for (const m of movs) expect((await page.request.post(`/api/carteiras/${id}/movimentacoes`, { data: { ...compra, ...m } })).status()).toBe(204);
  return id as number;
}

/** O que passa da largura da tela e os textos que não cabem na caixa deles. Dos favos, quem cuida é foraDosFavos. */
export const sobra = (page: Page) => page.evaluate(() => [
  ...(document.documentElement.scrollWidth > innerWidth ? [`a página, em ${document.documentElement.scrollWidth - innerWidth}px`] : []),
  ...[...document.querySelectorAll<HTMLElement>("main :is(h1, h2, h3, p, dl, dt, dd, li, label, a, button)")].filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !e.matches(".sr-only, .truncate, .sr-only *, .favo *")).map((e) => e.textContent!),
]);
