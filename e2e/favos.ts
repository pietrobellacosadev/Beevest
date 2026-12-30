import type { Page } from "@playwright/test";

/** Os textos que saem do desenho do favo. Confere cada linha de ponta a ponta, em cima e embaixo: o entalhe do favo corta o meio dela. */
export const foraDosFavos = (page: Page) => page.locator(".favo:not(.vazio)").filter({ visible: true }).evaluateAll((favos) => favos.flatMap((favo) => {
  const forma = [...favo.querySelectorAll<SVGPathElement>(".forma path")].find((p) => p.checkVisibility())!, m = forma.getScreenCTM()!.inverse();
  const nos = document.createTreeWalker(favo, NodeFilter.SHOW_TEXT), ruins: string[] = [], FOLGA = 4; // e nem encostam nele
  while (nos.nextNode()) {
    const trecho = document.createRange(), caixa = nos.currentNode.parentElement!.getBoundingClientRect();
    trecho.selectNodeContents(nos.currentNode);
    for (const r of trecho.getClientRects()) {
      if (r.width <= 1 || r.top >= caixa.bottom - 1) continue; // as linhas que o line-clamp esconde
      if (Array.from({ length: 22 }, (_, i) => new DOMPoint(r.left - FOLGA + ((r.width + 2 * FOLGA) * (i >> 1)) / 10, r.top + r.height * (i % 2 ? 0.8 : 0.2))).some((p) => !forma.isPointInFill(p.matrixTransform(m)))) ruins.push(nos.currentNode.textContent!);
    }
  }
  return ruins;
}));
export const JANELAS = [[1366, 641], [1280, 585], [1024, 768], [1280, 800], [1726, 856], [1920, 1080], [768, 1024], [412, 839], [320, 640]] as const;
