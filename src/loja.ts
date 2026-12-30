import { useEffect, useSyncExternalStore } from "react";
import { pede, useConta } from "./conta.ts";

/** `null` é quem ainda não entrou. */
export type Estado<T> = T | null | "abrindo" | "falhou";
/** Dados da pessoa que ficam no servidor, em `url`: a tela guarda a última cópia e a relê a cada mudança. `monta` prepara o que chegou. */
export function loja<T, V = T>(url: string, monta: (veio: V) => T = (veio) => veio as unknown as T) {
  let estado: Estado<T> = "abrindo", dono = "", pedidos = 0, mostrado = 0;
  const ouvintes = new Set<() => void>();
  const muda = (novo: Estado<T>) => ((estado = novo), ouvintes.forEach((f) => f()));
  const busca = async () => {
    const de = dono, n = ++pedidos, dados = monta(await (await pede(url)).json());
    // A pessoa pode ter trocado de conta enquanto a resposta vinha, e a de um pedido antigo pode chegar depois da nova.
    if (de === dono && n > mostrado) { mostrado = n; muda(dados); }
  };
  const abre = () => {
    if (typeof estado !== "object") muda("abrindo");
    busca().catch(() => { if (typeof estado !== "object") muda("falhou"); });
  };
  return {
    abre,
    /** Lê algo ao lado dos dados, sem guardar. */
    pede: <R>(caminho: string): Promise<R> => pede(url + caminho).then((r) => r.json()),
    use(): Estado<T> {
      const conta = useConta(), email = conta && typeof conta === "object" ? conta.email : "";
      const guardado = useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
      useEffect(() => {
        if (!email) return;
        if (dono !== email) { dono = email; estado = "abrindo"; }
        abre();
      }, [email]);
      if (conta === null || typeof conta === "string") return conta;
      return dono === email ? guardado : "abrindo";
    },
    /** Grava e só termina com a tela já atualizada. Se só a releitura falhar, a mudança está salva: não pode parecer que deu errado. */
    async grava<R>(caminho: string, method: string, corpo?: object, semRede = "A resposta não chegou. Antes de tentar de novo, feche e veja se a mudança já aparece na tela."): Promise<R | undefined> {
      const r = await pede(url + caminho, method, corpo).catch(async (e: Error) => {
        if (e.cause !== "rede") throw e;
        await busca().catch(() => {}); // a mudança pode ter sido salva, e só a resposta se perdido: repetir gravaria duas vezes
        throw new Error(semRede);
      }), dados = r.status === 200 ? await r.json() : undefined;
      await busca().catch(() => muda("falhou"));
      return dados;
    },
  };
}
