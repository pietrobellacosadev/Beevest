/** O que a BeeAI escreve passa por aqui antes de chegar à tela: todo número tem de existir nos dados que ela recebeu, e nenhuma frase pode mandar comprar ou vender. */
const ESCALA: Record<string, number> = { mil: 1e3, mi: 1e6, milhão: 1e6, milhões: 1e6, bi: 1e9, bilhão: 1e9, bilhões: 1e9, tri: 1e12, trilhão: 1e12, trilhões: 1e12 };
const NUMERO = /(?<![\p{L}\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+)|\.(\d{1,2})(?!\d))?(?:\s?(mil|milhão|milhões|mi|bilhão|bilhões|bi|trilhão|trilhões|tri))?(?![\p{L}\d])/gu;

/** Os números de um texto, com a menor parte que cada um mostra: "1,2 mil" vale 1.200 e mostra até a centena. */
export const numerosDe = (texto: string) => [...texto.matchAll(NUMERO)].map((m) => {
  const [escrito, inteiro, virgula, ponto, escala] = m, casas = virgula ?? ponto ?? "", vezes = ESCALA[escala] ?? 1;
  const conta = /R\$\s?-?$/.test(texto.slice(0, m.index)) || /^\s?(%|por cento)/.test(texto.slice(m.index + escrito.length));
  return { escrito, valor: Number(`${inteiro.replaceAll(".", "")}.${casas || 0}`) * vezes, parte: vezes / 10 ** casas.length, conta, solto: !casas && !escala };
});

const NEGOCIAR = "(?:comprar|vender|investir|aplicar|resgatar|trocar|aportar|comprando|vendendo|investindo)";
const MANDA = [
  /(?:^|[.!?;:,–—]\s*|\be\s+|\bent[ãa]o\s+)(?:n[ãa]o\s+)?(?:compre|invista|aplique|troque|fuja|aproveite)(?!\p{L})/iu,
  /(?:^|[.!?;:,–—]\s*|\be\s+|\bent[ãa]o\s+)(?:n[ãa]o\s+)?(?:venda|resgate|aporte)\s+(?:as?|os?|suas?|seus?|mais|menos|tud[oa]|j[áa]|agora|parte|metade|[A-Z]{4}\d)(?!\p{L})/iu,
  /(?<!\p{L})(?:recomend(?:o|amos|a-se|ável)|sugiro|aconselho|minha (?:recomendação|sugestão)|oportunidade de (?:compra|venda))(?!\p{L})/iu,
  new RegExp(`(?<!\\p{L})(?:deve|deveria|devia|precisa|convém|vale a pena|melhor|hora de|momento (?:de|para)|considere|pense em|poderia|pode ser (?:bom|boa|interessante|uma boa))(?!\\p{L})[^.!?]{0,40}(?<!\\p{L})${NEGOCIAR}(?!\\p{L})`, "iu"),
  /(?<!\p{L})(?:vai|vão|deve|devem|irá|irão|tende a|tendem a) (?:subir|cair|valorizar|desvalorizar|se valorizar|disparar)(?!\p{L})/iu,
];
/** "Não posso dizer se vale a pena comprar" é o contrário de mandar. */
const RECUSA = /(?<!\p{L})(?:não|nem) (?:\p{L}+ ){0,2}(?:posso|devo|digo|dizer|faço|cabe|recomendar|sei)(?!\p{L})|decisão (?:é|fica) (?:sua|com você)/iu;
export const manda = (frase: string) => !RECUSA.test(frase) && MANDA.some((r) => r.test(frase));

/** Separa em frases, sem o realce que o modelo às vezes põe, e tira as que não passam. `fontes` é tudo o que ele recebeu. */
export function confere(resposta: string, fontes: string) {
  const deles = numerosDe(fontes), inventados: string[] = [], mandou: string[] = [];
  const existe = (n: ReturnType<typeof numerosDe>[number]) => (n.solto && (n.valor <= 12 || n.valor === 100) && !(n.conta && n.valor !== 100)) || deles.some((d) => Math.abs(d.valor - n.valor) <= n.parte / 2 + 1e-9);
  const linhas = resposta.replace(/\r/g, "").replace(/[*_`#]{2,}|^\s*#+\s*|`/gm, "").split("\n").map((linha) => linha.trimEnd().replace(/^\s*[*•–-]\s+/, "- ").split(/(?<=[.!?])\s+/).filter((frase) => {
    const falsos = numerosDe(frase).filter((n) => !existe(n)), ordem = manda(frase.replace(/^- /, ""));
    inventados.push(...falsos.map((n) => n.escrito));
    if (ordem) mandou.push(frase);
    return !falsos.length && !ordem;
  }).join(" ")).filter((l, i, todas) => l !== "-" && (l || todas[i - 1]));
  return { texto: linhas.join("\n").trim(), inventados: [...new Set(inventados)], mandou };
}
