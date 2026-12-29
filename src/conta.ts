import { useSyncExternalStore } from "react";

export type Conta = { nome: string | null; email: string; foto: string | null; criadaEm: number };
/** `null` é quem ainda não entrou. */
type Estado = Conta | null | "abrindo" | "falhou";

let estado: Estado = "abrindo";
const ouvintes = new Set<() => void>();
const muda = (novo: Estado) => ((estado = novo), ouvintes.forEach((f) => f()));

/** O erro já vem com o texto para mostrar. */
async function pede(caminho: string, method = "GET", corpo?: object) {
  const r = await fetch(caminho, { method, ...(corpo && { body: JSON.stringify(corpo), headers: { "content-type": "application/json" } }) })
    .catch(() => { throw new Error("O site não respondeu. Confira a internet e tente de novo."); });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.erro ?? "Algo deu errado. Tente de novo.");
  return r;
}
export function abreConta() {
  muda("abrindo");
  pede("/api/conta").then((r) => r.json()).then(muda, () => muda("falhou"));
}
abreConta();
addEventListener("pageshow", (e) => { if (e.persisted) abreConta(); }); // o botão Voltar devolve a página como estava antes de entrar

export const useConta = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
export const sair = () => pede("/api/sair", "POST").then(() => muda(null));
export const excluiConta = (email: string) => pede("/api/conta", "DELETE", { email }).then(() => muda(null));
/** Sem o Resend, no computador de quem programa, o código vem na resposta. */
export const pedeCodigo = (email: string) => pede("/api/codigo", "POST", { email }).then((r) => r.json() as Promise<{ codigo?: string }>);
export const entraComCodigo = (codigo: string) => pede("/api/entrar", "POST", { codigo }).then(abreConta);
