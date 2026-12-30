import { Link, type Location, type NavigationType, useLocation, useNavigate } from "react-router";
import { AREAS, TITULOS } from "./areas.ts";
import { Icone } from "./ui.tsx";

/** Cada entrada do histórico: de que página a pessoa veio, quantos passos atrás ela está e até onde esta rolou. Fica na aba, para sobreviver a um recarregar. */
type Entrada = { de?: string; passos?: number; y?: number };
const lidas = (): Record<string, Entrada> => { try { return JSON.parse(sessionStorage.getItem("volta") ?? "{}"); } catch { return {}; } };
const entradas = lidas(), pagina = (endereco: string) => endereco.split("?")[0];
let atual: Location | undefined, rola = 0, voltando = false;
history.scrollRestoration = "manual"; // o navegador rolaria a tela que ainda está saindo
const guarda = () => { try { sessionStorage.setItem("volta", JSON.stringify(entradas)); } catch { /* sem espaço ou bloqueado: vale até recarregar */ } };
const recarregou = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type !== "navigate";
addEventListener("pagehide", () => { if (atual) { (entradas[atual.key] ??= {}).y = scrollY; guarda(); } });

/** Chamada a cada navegação, com a tela antiga ainda no lugar. Repetir com o mesmo endereço não muda nada. */
export function anota(nova: Location, tipo: NavigationType) {
  if (atual?.key === nova.key) return;
  if (atual) {
    const antes = entradas[atual.key] ??= {}, mesma = atual.pathname === nova.pathname;
    antes.y = scrollY;
    // Trocar o que a página mostra não é mudar de página: ela continua voltando para a mesma.
    if (tipo === "REPLACE") entradas[nova.key] = { de: antes.de, passos: antes.passos };
    else if (tipo === "PUSH") entradas[nova.key] = mesma ? { de: antes.de, passos: antes.de && antes.passos! + 1 } as Entrada : { de: atual.pathname + atual.search, passos: 1 };
    guarda();
  }
  rola = ((atual || recarregou) && tipo === "POP" && entradas[nova.key]?.y) || 0;
  atual = nova;
  voltando = false;
}
/** Quem volta encontra a página onde a deixou; quem chega, no topo. */
export function poeNoLugar() {
  scrollTo(0, rola);
  if (!rola) return;
  // Parte da página só ganha altura depois de se medir, como o mapa de calor. Quem mexer na tela antes disso manda.
  const y = rola, vigia = new ResizeObserver(() => scrollTo(0, y)), MEXEU = ["wheel", "touchstart", "keydown", "pointerdown"];
  const para = () => { vigia.disconnect(); clearTimeout(espera); MEXEU.forEach((e) => removeEventListener(e, para)); }, espera = setTimeout(para, 1000);
  vigia.observe(document.body);
  MEXEU.forEach((e) => addEventListener(e, para, { passive: true }));
  return para;
}

const legivel = (t: string) => { try { return decodeURIComponent(t); } catch { return t; } };
const nomeDaPagina = (endereco: string) => {
  const p = pagina(endereco);
  if (p.startsWith("/mercado/ativo/")) return legivel(p.slice(15));
  return p === "/" ? "Início" : TITULOS[p] ?? AREAS.find((a) => a.para === p)?.nome ?? "Carteira";
};

/** O caminho de volta: a página de onde a pessoa veio ou, para quem chegou por um link de fora, a área. */
export function Volta({ area, nome, className = "" }: { area: string; nome?: string; className?: string }) {
  const vai = useNavigate(), { key } = useLocation(), { de, passos } = entradas[key] ?? {};
  // Depois de entrar na conta, voltar para a tela de entrar não serve.
  const vale = de && passos && (pagina(de) !== "/conta" || area === "/conta");
  return (
    <Link to={vale ? de : area} onClick={(e) => {
      if (!vale || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (voltando || atual?.key !== key) return; // o segundo toque de um duplo
      voltando = true;
      void vai(-passos);
    }} className={`-ml-1 inline-flex min-h-11 max-w-full items-center gap-1 pr-2 font-semibold ${className}`}>
      <Icone nome="volta" className="size-5 shrink-0" /><span className="truncate">{vale ? nomeDaPagina(de) : nome ?? AREAS.find((a) => a.para === area)?.nome ?? "Minha conta"}</span>
    </Link>
  );
}
