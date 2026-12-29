import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/** Tema e privacidade, guardados no aparelho. O index.html aplica os dois antes de a página aparecer. */
const raiz = document.documentElement, ouvintes = new Set<() => void>();
const useRaiz = (le: () => boolean) => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), le);
const avisa = () => ouvintes.forEach((f) => f());
const guarda = (chave: string, valor: string) => { try { localStorage.setItem(`beevest:${chave}`, valor); } catch {} }; // em aba anônima, vale só para esta visita

export const useEscuro = () => useRaiz(() => raiz.dataset.theme === "dark");
export function trocaTema() {
  const novo = raiz.dataset.theme === "dark" ? "light" : "dark";
  const aplica = () => ((raiz.dataset.theme = novo), flushSync(avisa));
  // O tema novo abre em círculo a partir do menu (o desenho está no estilo.css). Navegador antigo ou com animação desligada troca direto.
  const { right = 0, top = 0 } = document.querySelector(".opcoes")?.getBoundingClientRect() ?? {};
  raiz.style.setProperty("--centro", `${right - 20}px ${top + 20}px`);
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(aplica);
  else aplica();
  guarda("tema", novo);
}

export const usePrivado = () => useRaiz(() => "privado" in raiz.dataset);
export function trocaPrivado() {
  const esconde = !("privado" in raiz.dataset);
  if (esconde) raiz.dataset.privado = "sim";
  else delete raiz.dataset.privado;
  avisa();
  guarda("privado", esconde ? "sim" : "");
}
