// npm run coleta -- [--desde=2021] [--so=b3,indices] [--remote]
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Colheita } from "./banco.ts";
import { FONTES } from "./fontes.ts";
import { variacoes } from "./variacoes.ts";

const pedidos = process.argv.slice(2), opcao = (nome: string) => pedidos.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1];
const dia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const hoje = dia(new Date()), ano = opcao("desde"), so = opcao("so")?.split(",") ?? Object.keys(FONTES);
if (ano && !/^20\d\d$/.test(ano)) throw new Error("--desde é um ano, como --desde=2021");
for (const f of so) if (!FONTES[f]) throw new Error(`Não conheço a fonte ${f}. São: ${Object.keys(FONTES).join(", ")}`);
// Todo dia refaz os últimos dez: se a coleta falhar por uma semana, a seguinte recupera sozinha.
const periodo = { desde: ano ? `${ano}-01-01` : dia(new Date(Date.now() - 10 * 86_400_000)), hoje };
// O que sobra vai para o wrangler: --remote grava no site publicado; sem ele, no banco deste computador.
const wrangler = pedidos.filter((a) => !/^--(desde|so)=/.test(a));
if (!wrangler.includes("--remote")) wrangler.push("--local");

const d1 = (...args: string[]) => {
  const r = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "DB", "--config", "wrangler.jsonc", "--yes", ...args, ...wrangler], { encoding: "utf8", maxBuffer: 1e9 });
  if (r.status !== 0) throw new Error(`o banco recusou: ${(r.stderr + r.stdout).slice(-1500)}`);
  return r.stdout;
};
/** Para a fonte que precisa saber o que já está no banco. */
const consulta = <T>(sql: string): T[] => JSON.parse(d1("--json", "--command", sql))[0].results;

const pasta = mkdtempSync(join(tmpdir(), "beevest-"));
try {
  for (const fonte of so) {
    const inicio = Date.now();
    try {
      const c = new Colheita();
      await FONTES[fonte](c, periodo, consulta);
      const sql = c.paraSql(fonte, Math.floor(Date.now() / 1000)), arquivo = join(pasta, `${fonte}.sql`);
      writeFileSync(arquivo, sql);
      d1("--file", arquivo);
      console.log(`✓ ${fonte.padEnd(13)} até ${c.ate}  ${(sql.length / 1024).toFixed(0).padStart(6)} KB  ${((Date.now() - inicio) / 1000).toFixed(0)} s`);
    } catch (e) {
      // Uma fonte fora do ar não impede as outras, mas a coleta termina em erro: é o que faz o GitHub avisar por e-mail.
      console.error(`✗ ${fonte}: ${e instanceof Error ? e.message : e}`);
      process.exitCode = 1;
    }
  }
  // Com os preços novos no banco, refaz as variações.
  if (so.some((f) => f !== "noticias")) try {
    const sql = variacoes(consulta), arquivo = join(pasta, "variacoes.sql");
    if (sql) { writeFileSync(arquivo, sql); d1("--file", arquivo); }
  } catch (e) {
    console.error(`✗ variações: ${e instanceof Error ? e.message : e}`);
    process.exitCode = 1;
  }
} finally {
  rmSync(pasta, { recursive: true, force: true });
}
