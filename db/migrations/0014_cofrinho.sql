-- Uma meta pode ser um cofrinho: quanto guardar por mês e a renda fixa em que o dinheiro fica, em JSON {mensal, tipo, indice, taxa}. Vazio é a meta que só acompanha as carteiras.
ALTER TABLE meta ADD COLUMN cofrinho TEXT;
-- Cada depósito é um título. Excluir a meta não apaga o dinheiro: ele continua na renda fixa.
ALTER TABLE titulo ADD COLUMN meta INTEGER REFERENCES meta (id) ON DELETE SET NULL;
CREATE INDEX titulo_meta ON titulo (meta);
