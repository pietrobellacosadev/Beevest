-- Os indicadores de todos os papéis de um tipo em uma linha só, {"PETR4": [P/L, P/VP, ...]} na ordem de motor/radar.ts: a tela filtra o mercado inteiro lendo uma linha. Quem preenche é a coleta, com as mesmas contas da página do ativo.
CREATE TABLE radar (
  tipo TEXT PRIMARY KEY, -- acao ou fii (com os Fiagros)
  lista TEXT NOT NULL
) WITHOUT ROWID;
