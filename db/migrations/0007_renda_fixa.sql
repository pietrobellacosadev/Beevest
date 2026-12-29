-- CDBs, LCIs, debêntures e outros títulos que não têm preço público. Quanto valem a cada dia sai de motor/rendafixa.ts.
CREATE TABLE titulo (
  id INTEGER PRIMARY KEY,
  carteira_id INTEGER NOT NULL REFERENCES carteira (id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL, -- cdb, lci, lca, lig, cri, cra, lc, debenture, incentivada ou outro
  indice TEXT NOT NULL, -- cdi (% do CDI), cdimais (CDI + % ao ano), pre (% ao ano) ou ipca (IPCA + % ao ano)
  taxa REAL NOT NULL,
  valor REAL NOT NULL, -- o que foi aplicado
  inicio TEXT NOT NULL,
  vencimento TEXT NOT NULL,
  diaria INTEGER NOT NULL, -- 1 se dá para resgatar em qualquer dia
  isento INTEGER NOT NULL, -- 1 se foi emitido até 2026, mas comprado depois: a Lei 15.588/2026 só cobra dos novos
  fim TEXT, -- o dia do resgate
  recebido REAL -- o que caiu na conta no resgate, já sem o imposto
);
CREATE INDEX titulo_carteira ON titulo (carteira_id);

-- As divulgações do IBGE, para o calendário.
CREATE TABLE agenda (
  data TEXT NOT NULL,
  titulo TEXT NOT NULL,
  PRIMARY KEY (data, titulo)
) WITHOUT ROWID;
