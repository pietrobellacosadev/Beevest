import { type Estado, loja } from "./loja.ts";
import { Icone } from "./ui.tsx";

export const favoritos = loja<string[]>("/api/favoritos");

/** A estrela que põe e tira um ativo dos favoritos. Quem lê a lista é a tela: com uma leitura em cada estrela, seriam dezenas de pedidos ao servidor. */
export function Estrela({ codigo, meus }: { codigo: string; meus: Estado<string[]> }) {
  const tem = Array.isArray(meus) && meus.includes(codigo);
  const troca = () => favoritos.grava("", tem ? "DELETE" : "PUT", { codigo }).catch((e: Error) => alert(e.message));
  return <button type="button" aria-label={`Favoritar ${codigo}`} aria-pressed={tem} onClick={troca} className="estrela"><Icone nome="estrela" /></button>;
}
