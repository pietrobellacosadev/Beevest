import { useSyncExternalStore } from "react";

export type Conta = { nome: string; email: string; foto: string | null; criadaEm: number };
/** `null` é quem ainda não entrou. */
type Estado = Conta | null | "abrindo" | "falhou";

let estado: Estado = "abrindo";
const ouvintes = new Set<() => void>();
const muda = (novo: Estado) => ((estado = novo), ouvintes.forEach((f) => f()));

async function pede(caminho: string, method = "GET") {
  const r = await fetch(caminho, { method });
  if (!r.ok) throw new Error(`${caminho} respondeu ${r.status}`);
  return r;
}
export function abreConta() {
  muda("abrindo");
  pede("/api/conta").then((r) => r.json()).then(muda, () => muda("falhou"));
}
abreConta();

export const useConta = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
export const sair = () => pede("/api/sair", "POST").then(() => muda(null));
export const excluiConta = () => pede("/api/conta", "DELETE").then(() => muda(null));
