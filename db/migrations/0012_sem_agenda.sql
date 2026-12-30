-- O calendário deixou de mostrar as divulgações do IBGE.
DROP TABLE agenda;
DELETE FROM coleta WHERE fonte = 'agenda';
