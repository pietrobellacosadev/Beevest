-- `sal.hash` da senha já embaralhada no aparelho (src/conta.ts). Vazia em quem só entrou com o Google.
ALTER TABLE usuario ADD COLUMN senha TEXT;
-- A foto que a pessoa escolheu, já pequena, em `data:image/jpeg;base64,…`. Fica separada da do Google, que é atualizada a cada entrada por lá.
ALTER TABLE usuario ADD COLUMN foto_propria TEXT;
-- O nome e a senha de quem está se cadastrando ou trocando a senha esperam aqui até o código ser confirmado.
ALTER TABLE codigo ADD COLUMN nome TEXT;
ALTER TABLE codigo ADD COLUMN senha TEXT;
