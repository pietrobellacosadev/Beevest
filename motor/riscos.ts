import type { score } from "./score.ts";
import type { TipoDeTitulo } from "./rendafixa.ts";

/** O teto do Fundo Garantidor de Créditos por pessoa em cada banco ou grupo. */
const FGC = 250_000, COBERTOS: TipoDeTitulo[] = ["cdb", "lci", "lca", "lc"], SEM_FGC: TipoDeTitulo[] = ["cri", "cra", "debenture", "incentivada", "lig"];
const NIVEIS = ["alto", "atencao", "aviso"] as const;
export type Risco = { nivel: (typeof NIVEIS)[number]; tema: string; titulo: string; texto: string; codigo?: string };
type Titulo = { codigo: string; nome: string; tipo: TipoDeTitulo; valor: number; vencimento: string };
type Item = { codigo: string; nome: string; tipo: string; valor: number; data: string; vencimento?: string | null };

/** Quem deve o dinheiro, tirado do nome que a pessoa deu: "CDB Banco Inter 110%" e "LCI Inter" são do Inter. */
export const emissorDe = (nome: string) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/(?<![A-Z\d])\d[\d.,/]*\s*%?(?![A-Z\d])/g, " ").replace(/(?<![A-Z])(CDB|RDB|LCI|LCA|LIG|LC|LETRA DE CAMBIO|PRE-?FIXADO|POS-?FIXADO|PRE|POS|IPCA|CDI|DI|BANCO|BCO|S\.?\/?A\.?|D[EOA]|LIQUIDEZ|DIARIA)(?![A-Z])/g, " ").replace(/[^A-Z\d ]/g, " ").replace(/\s+/g, " ").trim();

const cento = (v: number) => `${Math.round(v * 100)}%`;
/** O que na carteira pede atenção, do mais forte ao mais leve, e o que foi conferido e está dentro dos limites. Os limites são do Beevest: não há um certo para todo mundo. */
export function riscos(nota: NonNullable<ReturnType<typeof score>>, itens: Item[], titulos: Titulo[], hoje: string, reais: (v: number) => string, tipos: Record<string, string>, /** Os títulos de todas as carteiras: o FGC é por pessoa. */ deTodas = titulos) {
  const achados: Risco[] = [], emOrdem: string[] = [], total = nota.total, nomes = new Map(itens.map((i) => [i.codigo, i.nome])), dias = (data: string) => Math.round((Date.parse(data) - Date.parse(hoje)) / 864e5);
  const confere = (tema: string, lista: Omit<Risco, "tema">[], certo: string) => { if (lista.length) achados.push(...lista.map((r) => ({ tema, ...r }))); else emOrdem.push(certo); };

  confere("Concentração", nota.sozinhos.filter((a) => a.peso > 0.2).map((a) => ({ nivel: a.peso > 0.35 ? "alto" : "atencao", codigo: a.nome, titulo: `${nomes.get(a.nome) ?? a.nome} é ${cento(a.peso)} da carteira`, texto: `Se só ele cair 30%, a carteira inteira cai ${cento(a.peso * 0.3)}.` })), "Fora o Tesouro, o dinheiro e os fundos de muitos papéis, nenhum investimento sozinho passa de 20% da carteira.");
  const classe = nota.classes.filter((c) => !/^(tesouro|caixa|cripto)$/.test(c.tipo) && c.peso > 0.7)[0];
  confere("Tipo de investimento", classe ? [{ nivel: "atencao", titulo: `${tipos[classe.tipo]} são ${cento(classe.peso)} da carteira`, texto: "Investimentos do mesmo tipo costumam subir e cair juntos." }] : [], "Fora o Tesouro, as criptomoedas e o dinheiro, nenhum tipo de investimento passa de 70% da carteira.");
  const cripto = nota.classes.find((c) => c.tipo === "cripto")?.peso ?? 0;
  confere("Criptomoedas", cripto > 0.1 ? [{ nivel: cripto > 0.25 ? "alto" : "atencao", titulo: `Criptomoedas são ${cento(cripto)} da carteira`, texto: "Elas já perderam mais da metade do valor em menos de um ano, mais de uma vez." }] : [], "Criptomoedas, sem contar as de ETFs, não passam de 10% da carteira.");
  confere("Liquidez", nota.rapido < 0.2 ? [{ nivel: nota.rapido < 0.1 ? "alto" : "atencao", titulo: `Só ${cento(nota.rapido)} da carteira vira dinheiro em poucos dias`, texto: "Em uma emergência, o resto pode ter de esperar o vencimento ou ser vendido por menos." }] : [], "Pelo menos 20% da carteira vira dinheiro em poucos dias.");

  const cobertos = deTodas.filter((t) => COBERTOS.includes(t.tipo)), bancos = [...Map.groupBy(cobertos, (t) => emissorDe(t.nome) || t.codigo)].map(([, l]) => ({ nomes: [...new Set(l.map((t) => t.nome))], valor: l.reduce((s, t) => s + t.valor, 0) })).filter((b) => b.valor > FGC * 0.9);
  if (cobertos.length) confere("Garantia do FGC", bancos.map((b) => ({ nivel: b.valor > FGC ? "alto" : "aviso", titulo: b.valor > FGC ? `${b.nomes.join(" e ")}: ${reais(b.valor - FGC)} acima da garantia` : `${b.nomes.join(" e ")}: perto do limite da garantia`, texto: `O FGC devolve até ${reais(FGC)} por pessoa em cada banco ou grupo, com os juros. Aqui estão ${reais(b.valor)}.` })), cobertos.every((t) => emissorDe(t.nome)) ? "Em cada banco, seus títulos cabem na garantia do FGC, pelo nome que você deu a eles." : "");
  const semFgc = titulos.filter((t) => SEM_FGC.includes(t.tipo)).reduce((s, t) => s + t.valor, 0) / total;
  if (semFgc > 0) confere("Títulos sem garantia", semFgc > 0.2 ? [{ nivel: "atencao", titulo: `${cento(semFgc)} da carteira está em títulos sem FGC`, texto: "CRI, CRA, LIG e debêntures dependem de quem emitiu pagar, ou das garantias do próprio título." }] : [], "Títulos sem a garantia do FGC não passam de 20% da carteira.");

  const vencem = [...titulos, ...itens.flatMap((i) => (i.tipo === "tesouro" && i.vencimento ? [{ ...i, vencimento: i.vencimento }] : []))];
  confere("Vencimento", vencem.filter((t) => dias(t.vencimento) <= 30).map((t) => ({ nivel: "aviso", codigo: t.codigo, titulo: dias(t.vencimento) < 0 ? `${t.nome} já venceu` : dias(t.vencimento) === 0 ? `${t.nome} vence hoje` : `${t.nome} vence em ${dias(t.vencimento) === 1 ? "1 dia" : `${dias(t.vencimento)} dias`}`, texto: dias(t.vencimento) < 0 ? "Registre o resgate para a carteira ficar certa." : `São ${reais(t.valor)} que voltam para a conta.` })), vencem.length ? "Nenhum título vence nos próximos 30 dias." : "");
  confere("Preço parado", itens.filter((i) => i.tipo !== "rendafixa" && dias(i.data) < -15 && !(i.vencimento && dias(i.vencimento) < 0)).map((i) => ({ nivel: "atencao", codigo: i.codigo, titulo: `${i.nome} está sem preço novo há ${-dias(i.data)} dias`, texto: "Ele pode ter mudado de código ou parado de ser negociado. O valor na carteira é o do último preço." })), "Todos os investimentos têm preço recente.");
  return { achados: achados.sort((a, b) => NIVEIS.indexOf(a.nivel) - NIVEIS.indexOf(b.nivel)), emOrdem: emOrdem.filter(Boolean) };
}
