import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

type Linha = Record<string, string | number | null>;
const PERIODOS = ["dia", "semana", "mes", "ano"], POR_VEZ = 500;

/**
 * Roda variacoes.sql numa cópia em memória e devolve só o que mudou, em SQL.
 * No D1 a conta leria 4 milhões de linhas por vez, e o plano grátis dá 5 milhões por dia: o site ficaria sem banco até as 21h.
 */
export function variacoes(consulta: <T>(sql: string) => T[]): string {
  const db = new DatabaseSync(":memory:");
  for (const m of readdirSync("db/migrations").sort()) db.exec(readFileSync(`db/migrations/${m}`, "utf8"));
  const copia = (tabela: string, linhas: Linha[]) => {
    for (const l of linhas) db.prepare(`INSERT INTO ${tabela} (${Object.keys(l)}) VALUES (${Object.keys(l).map(() => "?")})`).run(...Object.values(l));
  };
  const antes = consulta<Linha>(`SELECT codigo, tipo, nome, valor, data, ${PERIODOS} FROM ativo`);
  copia("ativo", antes);
  copia("evento", consulta<Linha>("SELECT * FROM evento"));
  // Os mesmos papéis e anos que variacoes.sql olha: quem teve negócio nos últimos dez dias, com 380 dias para trás.
  const vivos = db.prepare("SELECT codigo FROM ativo WHERE tipo NOT IN ('juros', 'inflacao', 'expectativa') AND data >= (SELECT date(max(data), '-10 day') FROM ativo WHERE tipo = 'acao')").all().map((a) => a.codigo);
  const desde = db.prepare("SELECT substr(date(max(data), '-390 day'), 1, 4) AS ano FROM ativo WHERE tipo = 'acao'").get()!.ano;
  for (let i = 0; i < vivos.length; i += POR_VEZ) {
    const lista = JSON.stringify(vivos.slice(i, i + POR_VEZ)).replaceAll("'", "''");
    copia("serie", consulta<Linha>(`SELECT s.codigo, s.ano, s.dias FROM json_each('${lista}') j JOIN serie s ON s.codigo = j.value AND s.ano >= ${desde}`));
  }
  db.exec(readFileSync("coleta/variacoes.sql", "utf8"));
  const velho = new Map(antes.map((a) => [a.codigo, a]));
  return db.prepare(`SELECT codigo, ${PERIODOS} FROM ativo`).all()
    .filter((a) => PERIODOS.some((p) => a[p] !== velho.get(a.codigo as string)![p]))
    .map((a) => `UPDATE ativo SET ${PERIODOS.map((p) => `${p} = ${a[p] ?? "NULL"}`)} WHERE codigo = '${String(a.codigo).replaceAll("'", "''")}';\n`).join("");
}
