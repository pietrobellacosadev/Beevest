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

export const comConta = async (page: Page, email = novoEmail()) => { await entra(page, email); await expect(page.getByRole("button", { name: "Sair deste aparelho" })).toBeVisible(); return email; };
export const janela = (page: Page) => page.getByRole("dialog").filter({ visible: true });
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
