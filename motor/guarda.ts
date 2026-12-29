/** O que a BeeAI escreve passa por aqui antes de chegar à tela: todo número tem de existir nos dados que ela recebeu, e nenhuma frase pode mandar comprar ou vender. */
const ESCALA: Record<string, number> = { mil: 1e3, mi: 1e6, milhão: 1e6, milhões: 1e6, bi: 1e9, bilhão: 1e9, bilhões: 1e9, tri: 1e12, trilhão: 1e12, trilhões: 1e12 };
const NUMERO = /(?<![\p{L}\d.,])(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+)|\.(\d{1,2})(?!\d))?(?:\s?(mil|milhão|milhões|mi|bilhão|bilhões|bi|trilhão|trilhões|tri))?(?![\p{L}\d])/gu;

/** Os números de um texto. `parte` é a menor parte que cada um mostra: "1,2 mil" vale 1.200 e mostra até a centena, e "87.700" pode ser um arredondamento, de até 1%. */
export const numerosDe = (texto: string) => [...texto.replace(/S&P\s?500/gi, (t) => " ".repeat(t.length)).matchAll(NUMERO)].map((m) => {
  const [escrito, inteiro, virgula, ponto, escala] = m, casas = virgula ?? ponto ?? "", vezes = ESCALA[escala] ?? 1, valor = Number(`${inteiro.replaceAll(".", "")}.${casas || 0}`) * vezes;
  const antes = texto.slice(0, m.index), zeros = !casas && !escala && inteiro.includes(".") ? /0*$/.exec(inteiro.replaceAll(".", ""))![0].length : 0;
  return {
    escrito, valor, parte: zeros ? Math.min(10 ** zeros, valor * 0.01) : vezes / 10 ** casas.length,
    conta: /R\$\s?[+-]?$/.test(antes) ? "R$" : /^\s?(%|por cento)/.test(texto.slice(m.index + escrito.length)) ? "%" : "",
    sinal: /(?<![\p{L}\d])([+-])(?:R\$\s?)?$/u.exec(antes)?.[1] ?? /R\$\s?([+-])$/.exec(antes)?.[1] ?? "", solto: !Number(casas) && !escala,
  };
});

const COMECO = "(?:^|[.!?;:,–—]\\s*|\\be\\s+|\\bent[ãa]o\\s+)(?:n[ãa]o\\s+)?", NEGOCIAR = "(?:comprar|vender|investir|aplicar|resgatar|trocar|aportar|comprando|vendendo|investindo)";
const regra = (texto: string) => new RegExp(texto, "iu");
const MANDA = [
  regra(`${COMECO}(?:compre|invista|aplique|troque|fuja|aproveite|reduza|diminua|aumente|coloque|mantenha|evite)(?!\\p{L})`),
  regra(`${COMECO}(?:venda|resgate|aporte)\\s+(?:as?|os?|suas?|seus?|mais|menos|tud[oa]|j[áa]|agora|parte|metade|[A-Z]{4}\\d)(?!\\p{L})`),
  /(?<!\p{L})(?:recomend(?:o|amos|a-se|ável|ad[oa])|sugiro|aconselho|minha (?:recomendação|sugestão)|oportunidade de (?:compra|venda)|(?:boa|ótima|excelente) (?:compra|venda))(?!\p{L})/iu,
  regra(`(?<!\\p{L})(?:deve|deveria|devia|convém|vale a pena|melhor|o ideal é|hora de|momento (?:de|para)|considere|pense em|(?:pode|seria|seria uma) (?:ser )?(?:uma )?(?:bom|boa|interessante))(?!\\p{L})[^.!?]{0,40}(?<!\\p{L})${NEGOCIAR}(?!\\p{L})`),
  regra(`(?<!\\p{L})${NEGOCIAR}(?!\\p{L})[^.!?]{0,40}(?<!\\p{L})seria (?:uma )?(?:bom|boa|ótima?|interessante)(?!\\p{L})`),
  // "Você precisa investir R$ 1.200,00 por mês" é o resultado de uma conta do simulador, e o valor é conferido como os outros.
  /(?<!\p{L})(?:precisa(?!\s+de)|poderia)(?!\p{L})[^.!?]{0,40}(?<!\p{L})(?:comprar|vender|resgatar|trocar|(?:investir|aplicar|aportar|investindo)(?!\s+(?:até juntar\s+)?R\$))(?!\p{L})/iu,
];
const PREVE = /(?<!\p{L})(?:(?:vai|vão|deve|devem|irá|irão|tende a|tendem a) (?:continuar )?(?:a )?(?:subir|cair|subindo|caindo|valorizar|desvalorizar|se valorizar|disparar)|subir[áã]o?|cair[áã]o?)(?!\p{L})/iu;
/** Provento que "vai cair na conta" e juros que mudam o preço de um título não são previsão. */
const NAO_PREVE = (parte: string) => (/provento|dividendo|rendimento|jcp|na conta|\d{2}\/\d{2}\/\d{4}/i.test(parte) && !/preço|cotação|valor/i.test(parte)) || (/^\s*(?:quando|se)\s/i.test(parte) && /juros|selic|cdi|inflação|ipca/i.test(parte) && !/[A-Z]{4}\d/.test(parte));
/** "Não posso dizer se vale a pena comprar" é o contrário de mandar. */
const RECUSA = /(?<!\p{L})(?:não|nem) (?:\p{L}+ ){0,2}(?:posso|devo|digo|dizer|faço|cabe|recomendar|sei|prevê|prever|saber)(?!\p{L})|ninguém sabe|decisão (?:é|fica) (?:sua|com você)/iu;
/** A ressalva vale só até o "mas": "a decisão é sua, mas venda" continua mandando. */
export const manda = (frase: string) => frase.split(/;|,?\s(?:mas|porém|no entanto|contudo|só que)\s/iu).some((parte) => !RECUSA.test(parte) && (MANDA.some((r) => r.test(parte.trim())) || (PREVE.test(parte) && !NAO_PREVE(parte))));

/**
 * Separa em frases, sem o realce que o modelo às vezes põe, e tira as que não passam. `dados` é o que o sistema calculou: um valor em R$ ou em % só vale se estiver lá em R$ ou em %, e a data de hoje não serve de fonte para ele.
 * `livres` é o que a pessoa escreveu ou mandou, em que o número pode vir sem o R$.
 */
export function confere(resposta: string, dados: string, livres = "") {
  const semDatas = (t: string) => t.replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, " "), todos = numerosDe(`${dados}\n${livres}`), contas = [...numerosDe(semDatas(dados)).filter((d) => d.conta), ...numerosDe(semDatas(livres))], inventados: string[] = [], mandou: string[] = [];
  const existe = (n: ReturnType<typeof numerosDe>[number]) => (n.solto && (n.conta ? n.conta === "%" && n.valor === 100 : n.valor <= 12 || n.valor === 100))
    || (n.conta ? contas : todos).some((d) => Math.abs(d.valor - n.valor) <= n.parte / 2 + 1e-9 && (!d.conta || !n.conta || d.conta === n.conta) && !(n.sinal && d.sinal && n.sinal !== d.sinal));
  const linhas = resposta.replace(/\r/g, "").replace(/[*_`#]{2,}|^\s*#+\s*|`/gm, "").split("\n").map((linha) => linha.trimEnd().replace(/^\s*[*•–-]\s+/, "- ").split(/(?<=[.!?])\s+/).filter((frase) => {
    const falsos = numerosDe(frase).filter((n) => !existe(n)), ordem = manda(frase.replace(/^- /, ""));
    inventados.push(...falsos.map((n) => n.escrito));
    if (ordem) mandou.push(frase);
    return !falsos.length && !ordem;
  }).join(" ")).filter((l, i, todas) => l !== "-" && (l || todas[i - 1]));
  return { texto: linhas.join("\n").trim(), inventados: [...new Set(inventados)], mandou };
}
