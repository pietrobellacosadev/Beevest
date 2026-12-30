import type { NomeDoIcone } from "./ui.tsx";

/** A página de um ativo. Os títulos do Tesouro têm barras no código, que ficam como estão: ao recarregar, a Cloudflare trocaria %2F por elas. */
export const doAtivo = (codigo: string) => codigo.startsWith("RF ") ? "/carteira/renda-fixa" : `/mercado/ativo/${encodeURIComponent(codigo).replaceAll("%2F", "/")}`;

/** O nome de cada página de dentro das áreas. */
export const TITULOS: Record<string, string> = { "/conta": "Minha conta", "/privacidade": "Privacidade", "/carteira/resultados": "Resultados", "/carteira/replay": "Replay", "/carteira/renda-fixa": "Renda fixa", "/carteira/dividendos": "Dividendos", "/carteira/score": "Score da carteira", "/planejar/calendario": "Calendário financeiro", "/planejar/metas": "Metas", "/beeai/conversa": "Conversa com a BeeAI", "/beeai/acoes": "Análise de ações", "/beeai/fiis": "Análise de FIIs", "/beeai/aprender": "Educação financeira", "/beeai/hoje": "Resumo diário", "/beeai/semana": "Relatório semanal", "/beeai/documentos": "Leitura de documentos", "/beeai/oportunidades": "Radar de oportunidades", "/beeai/riscos": "Radar de riscos", "/beeai/noticias": "Notícias da carteira", "/planejar/simulador": "Simulador de investimentos", "/planejar/renda-passiva": "Renda passiva", "/mercado/cotacoes": "Cotações", "/mercado/mapa": "Mapa de calor", "/mercado/indicadores": "Indicadores econômicos", "/mercado/ativo": "Análise de ativos", "/mercado/comparar": "Comparador", "/mercado/noticias": "Notícias", "/mercado/alertas": "Alertas de preço" };

/** Sem `para`, a função ainda não abriu. */
export type Funcao = [nome: string, icone: NomeDoIcone, linha: string, para?: string];
export type Area = { para: string; nome: string; icone: NomeDoIcone; frase: string; grupos: [titulo: string, funcoes: Funcao[]][] };
/** As áreas do menu e o que cada uma reúne. */
export const AREAS: Area[] = [
  {
    para: "/carteira", nome: "Carteira", icone: "carteira", frase: "Tudo o que você investe, separado do seu jeito.",
    grupos: [
      ["Seus investimentos", [
        ["Minhas carteiras", "carteira", "Por corretora ou objetivo."],
        ["Movimentações", "trocas", "Compras, vendas e aportes."],
        ["Renda fixa", "cadeado", "CDB, LCI, debêntures e Tesouro.", "/carteira/renda-fixa"],
        ["Carteira virtual", "frasco", "Teste ideias sem dinheiro real."],
      ]],
      ["Seus resultados", [
        ["Rentabilidade", "porcento", "Lucros, prejuízos e desempenho.", "/carteira/resultados"],
        ["Dividendos", "moedas", "O que já caiu e o que está previsto.", "/carteira/dividendos"],
        ["Histórico patrimonial", "grafico", "Seu total ao longo do tempo.", "/carteira/resultados"],
        ["Replay financeiro", "replay", "A carteira em outra data.", "/carteira/replay"],
        ["Score da carteira", "medidor", "Uma nota para o equilíbrio dela.", "/carteira/score"],
      ]],
    ],
  },
  {
    para: "/mercado", nome: "Mercado", icone: "mercado", frase: "Cotações, indicadores e notícias em um lugar só.",
    grupos: [
      ["Para acompanhar", [
        ["Cotações", "velas", "Ações, FIIs, ETFs e criptomoedas.", "/mercado/cotacoes"],
        ["Mapa de calor", "mapa", "O que mais subiu e caiu.", "/mercado/mapa"],
        ["Indicadores econômicos", "banco", "Selic, CDI, IPCA e dólar.", "/mercado/indicadores"],
        ["Notícias", "jornal", "Economia e mercado financeiro.", "/mercado/noticias"],
      ]],
      ["Para pesquisar", [
        ["Análise de ativos", "lupa", "Indicadores e histórico.", "/mercado/ativo"],
        ["Comparador", "balanca", "Investimentos lado a lado.", "/mercado/comparar"],
        ["Favoritos", "estrela", "Os ativos que interessam a você.", "/mercado/cotacoes?tipo=favoritos"],
        ["Alertas de preço", "sino", "Aviso no valor que você quer.", "/mercado/alertas"],
      ]],
    ],
  },
  {
    para: "/planejar", nome: "Planejar", icone: "planejar", frase: "Veja aonde seus aportes podem chegar.",
    grupos: [
      ["Para os seus planos", [
        ["Metas", "bandeira", "Quanto juntar, até quando e quanto falta.", "/planejar/metas"],
        ["Simulador de investimentos", "calculadora", "O crescimento do patrimônio com juros compostos.", "/planejar/simulador"],
        ["Renda passiva", "broto", "Quanto seus investimentos podem render por mês.", "/planejar/renda-passiva"],
        ["Calendário financeiro", "calendario", "Dividendos, JCP, vencimentos e Copom.", "/planejar/calendario"],
      ]],
    ],
  },
  {
    para: "/beeai", nome: "BeeAI", icone: "beeai", frase: "A abelha lê os números já calculados e explica para você.",
    grupos: [
      ["Para perguntar", [
        ["Conversa", "balao", "Pergunte sobre a sua carteira.", "/beeai/conversa"],
        ["Análise de ações", "velas", "Fundamentos e resultados.", "/beeai/acoes"],
        ["Análise de FIIs", "predio", "Patrimônio e rendimentos.", "/beeai/fiis"],
        ["Leitura de documentos", "documento", "Notas, extratos e relatórios em PDF.", "/beeai/documentos"],
        ["Educação financeira", "capelo", "Conceitos explicados para você.", "/beeai/aprender"],
      ]],
      ["Para receber pronto", [
        ["Resumo diário", "sol", "O que aconteceu no último pregão.", "/beeai/hoje"],
        ["Relatório semanal", "calendario", "O desempenho da semana.", "/beeai/semana"],
        ["Radar de oportunidades", "alvo", "Ativos que passam nos seus filtros.", "/beeai/oportunidades"],
        ["Radar de riscos", "alerta", "Concentração e exposição demais.", "/beeai/riscos"],
        ["Notícias da carteira", "jornal", "O que tem a ver com os seus ativos.", "/beeai/noticias"],
      ]],
    ],
  },
];
