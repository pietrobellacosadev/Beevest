export type Ativo = { codigo: string; tipo: string; nome: string; volume?: number; vencimento?: string; taxa?: number };
export type Balanco = { cnpj: string; fim: string; inicio: string; receita?: number; lucro?: number; patrimonio?: number; acoes?: number };

type Valor = string | number | undefined;

const q = (v: Valor) => (v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${v.replaceAll("'", "''")}'`);

/** Insere ou atualiza muitas linhas por comando, dentro do limite de 100 KB do D1. Só grava o que mudou: cada linha escrita gasta a cota do dia. */
function grava(tabela: string, colunas: string[], chaves: number, linhas: Valor[][], novo = (c: string) => `excluded.${c}`, e = "") {
  const muda = colunas.slice(chaves), comandos: string[] = [];
  let valores: string[] = [], tamanho = 0;
  const fecha = () => {
    if (valores.length) comandos.push(`INSERT INTO ${tabela} (${colunas}) VALUES ${valores} ON CONFLICT DO UPDATE SET ${muda.map((c) => `${c} = ${novo(c)}`)} WHERE (${muda.map((c) => `${tabela}.${c}`)}) IS NOT (${muda.map(novo)})${e};`);
    [valores, tamanho] = [[], 0];
  };
  for (const l of linhas) {
    const v = `(${l.map(q)})`;
    if (tamanho + v.length > 60_000) fecha();
    valores.push(v);
    tamanho += v.length;
  }
  fecha();
  return comandos;
}

/** O que uma fonte trouxe, pronto para virar SQL. */
export class Colheita {
  ate = "";
  #ativos = new Map<string, Ativo>();
  #series = new Map<string, Record<string, number>>();
  #ultimo = new Map<string, string>();
  #empresas = new Map<string, Valor[]>();
  #balancos = new Map<string, Valor[]>();

  /** `data` em AAAA-MM-DD. */
  anota(codigo: string, data: string, valor: number) {
    if (!Number.isFinite(valor) || !/^\d{4}-\d\d-\d\d$/.test(data)) throw new Error(`valor estranho em ${codigo}: ${data} ${valor}`);
    const chave = `${data.slice(0, 4)}${codigo}`, dias = this.#series.get(chave) ?? {};
    dias[data.slice(5)] = valor;
    this.#series.set(chave, dias);
    if (data > (this.#ultimo.get(codigo) ?? "")) this.#ultimo.set(codigo, data);
    if (data > this.ate) this.ate = data;
  }

  /** O nome e o volume que ficam são os do dia mais novo. */
  ativo(data: string, a: Ativo, valor: number) {
    if (data >= (this.#ultimo.get(a.codigo) ?? "")) this.#ativos.set(a.codigo, a);
    this.anota(a.codigo, data, valor);
  }

  empresa(raiz: string, cnpj: string, setor: string) {
    this.#empresas.set(raiz, [raiz, cnpj.replace(/\D/g, "").padStart(14, "0"), setor.trim()]);
  }

  balanco(b: Balanco) {
    this.#balancos.set(b.cnpj + b.fim, [b.cnpj.replace(/\D/g, ""), b.fim, b.inicio, b.receita, b.lucro, b.patrimonio, b.acoes]);
    if (b.fim > this.ate) this.ate = b.fim;
  }

  paraSql(fonte: string, em: number) {
    if (!this.ate) throw new Error("a fonte respondeu, mas sem nenhum valor");
    const ativos = [...this.#ativos.values()].map((a) => {
      const data = this.#ultimo.get(a.codigo)!;
      return [a.codigo, a.tipo, a.nome, this.#series.get(data.slice(0, 4) + a.codigo)![data.slice(5)], data, a.volume, a.vencimento, a.taxa];
    });
    return [
      ...grava("ativo", ["codigo", "tipo", "nome", "valor", "data", "volume", "vencimento", "taxa"], 1, ativos, undefined, " AND excluded.data >= ativo.data"),
      ...grava("serie", ["codigo", "ano", "dias"], 2, [...this.#series].map(([chave, dias]) => [chave.slice(4), +chave.slice(0, 4), JSON.stringify(dias)]), () => "json_patch(serie.dias, excluded.dias)"),
      ...grava("empresa", ["raiz", "cnpj", "setor"], 1, [...this.#empresas.values()]),
      ...grava("balanco", ["cnpj", "fim", "inicio", "receita", "lucro", "patrimonio", "acoes"], 2, [...this.#balancos.values()]),
      ...grava("coleta", ["fonte", "em", "ate"], 1, [[fonte, em, this.ate]], (c) => (c === "ate" ? "max(coleta.ate, excluded.ate)" : `excluded.${c}`)),
    ].join("\n") + "\n";
  }
}
