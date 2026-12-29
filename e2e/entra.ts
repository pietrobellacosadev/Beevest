import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";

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
