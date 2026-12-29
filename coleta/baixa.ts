import { createInflateRaw } from "node:zlib";

/** Baixa com três tentativas. Devolve vazio no 404, que nessas fontes quer dizer "não tem": feriado, ano que ainda não começou. */
export async function baixa<T>(url: string, le: (r: Response) => Promise<T>): Promise<T | undefined> {
  for (let vez = 1; ; vez++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (r.status === 404) return void (await r.body?.cancel());
      if (!r.ok) throw new Error(`respondeu ${r.status}`);
      return await le(r); // aqui dentro: o Banco Central às vezes responde 200 com uma página de erro
    } catch (e) {
      if (vez === 3) throw new Error(`${url}: ${e instanceof Error ? e.message : e}`, { cause: e });
      await new Promise((ok) => setTimeout(ok, vez * 3000));
    }
  }
}
export const json = <T>(url: string) => baixa(url, (r) => r.json() as Promise<T>);
export const zip = (url: string) => baixa(url, async (r) => abreZip(Buffer.from(await r.arrayBuffer())));

/** Os arquivos de um ZIP, sem abrir nenhum. O índice fica no fim. */
export function abreZip(b: Buffer) {
  const fim = b.lastIndexOf(Buffer.from("PK\x05\x06")), nomes = new Map<string, Buffer>();
  if (fim < 0) throw new Error("não é um ZIP, ou veio cortado");
  for (let i = 0, p = b.readUInt32LE(fim + 16); i < b.readUInt16LE(fim + 10); i++) {
    const nome = b.readUInt16LE(p + 28), inicio = b.readUInt32LE(p + 42);
    if (b.readUInt16LE(p + 10) !== 8) throw new Error("ZIP com uma compressão que a coleta não conhece");
    const dados = inicio + 30 + b.readUInt16LE(inicio + 26) + b.readUInt16LE(inicio + 28);
    nomes.set(b.toString("latin1", p + 46, p + 46 + nome), b.subarray(dados, dados + b.readUInt32LE(p + 20)));
    p += 46 + nome + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return nomes;
}

/** Linha por linha, porque o ano da B3 passa de 700 MB aberto. */
export async function* linhas(comprimido: Buffer) {
  const aberto = createInflateRaw();
  aberto.setEncoding("latin1").end(comprimido);
  let resto = "";
  for await (const pedaco of aberto) {
    const partes = (resto + pedaco).split("\n");
    resto = partes.pop()!;
    for (const l of partes) yield l.trimEnd();
  }
  if (resto) yield resto.trimEnd();
}

/** As linhas de um CSV do governo, pelo nome da coluna. */
export async function* csv(origem: AsyncIterable<string> | Iterable<string>) {
  let nomes: string[] | undefined;
  for await (const l of origem) {
    const campos = l.split(";");
    if (!nomes) nomes = campos;
    else if (campos.length === nomes.length) yield Object.fromEntries(nomes.map((n, i) => [n, campos[i]])) as Record<string, string>; // um ";" solto num texto desalinharia a linha
  }
}
