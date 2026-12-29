CREATE TABLE carteira (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  simulada INTEGER NOT NULL -- 1 na carteira virtual, que não entra no patrimônio
);
CREATE INDEX carteira_usuario ON carteira (usuario_id);

-- Só o que a pessoa registrou. Quantidade, preço médio e dinheiro parado são sempre calculados a partir daqui (motor/carteira.ts).
CREATE TABLE movimentacao (
  id INTEGER PRIMARY KEY,
  carteira_id INTEGER NOT NULL REFERENCES carteira (id) ON DELETE CASCADE,
  tipo TEXT NOT NULL, -- compra, venda, aporte, resgate ou desdobramento
  codigo TEXT, -- de `ativo`. Vazio no aporte e no resgate
  data TEXT NOT NULL,
  quantidade REAL NOT NULL, -- 1 no aporte e no resgate. No desdobramento, em quantas se transformaram
  valor REAL NOT NULL, -- preço de cada uma, ou o total do aporte e do resgate. No desdobramento, quantas eram
  taxas REAL NOT NULL
);
CREATE INDEX movimentacao_carteira ON movimentacao (carteira_id);
