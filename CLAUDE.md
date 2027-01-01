# Trilho

PWA pessoal para iPhone, em português de Portugal. HTML, CSS e JS simples: sem frameworks, sem build, só caminhos relativos (GitHub Pages, numa subpasta).

## Regras que não se quebram
- **Repositório público:** nenhum dado pessoal no código, nos testes nem nos commits. Pesos, nomes, marcos e entregas entram só na app.
- **Nunca apagar dados:** em `js/dados.js`, só acrescentar ao fim de `MIGRACOES`. Os `id` dos hábitos não mudam.
- **Não castigar:** falhar não mostra vermelho nem mensagens de culpa. O trilho nunca desce.
- **Datas em hora local**, sempre com as funções de `js/regras.js`. O dia muda às 4h.

## Onde está o quê
- `js/regras.js`: regras puras (dia, nível, semanas, pausas, peso). Qualquer mudança leva teste.
- `js/nucleo.js`: estado em memória, gravação, folha e aviso. `js/dados.js`: IndexedDB.
- `js/planeador.js`: tarefas (perceber o texto, duração, plano do dia). Puro e isolado, para se poder juntar IA depois. Qualquer mudança leva teste.
- `js/cena.js`: serra em aguarela do ecrã Hoje. A luz vem de `horaDeLuz`, em `regras.js`.
- `js/hoje.js`, `tarefas.js`, `peso.js`, `semana.js`, `ano.js`: um ficheiro por ecrã. `js/app.js`: arranque e navegação.

## Antes de publicar
`node --test testes/*.test.mjs`. Se mudou um ficheiro da app, o teste falha e diz o novo valor de `VERSAO` para `sw.js`. Um ficheiro novo entra também em `FICHEIROS`.

## Decidido
- Semana incompleta: 5 em 7, arredondado ao mais próximo, com mínimo de 3 dias disponíveis. Nela, o nível pode subir mas não desce.
- Cada dia guarda o nível que tinha, para as correções não mudarem dias antigos.
- "+1 candidatura" não marca o hábito, exceto na versão mínima de um dia mau.
- Sem importação de cópias, por decisão do dono da app.
- Recados são tarefas. Os antigos foram copiados uma vez para `tarefas`; a tabela `recados` fica guardada, sem uso.
- Plano do dia: manhã 9h às 13h, tarde até às 19h, noite até às 22h30, com 30% livre. O plano fica em `config.plano` e só muda de sítio com "Perdi-me".
- As tarefas não contam para o dia cumprido, o nível nem o trilho.
- A montanha só existe no ecrã Hoje. O ecrã Ano tem o nível, os dias seguidos e o mapa.
- As 3 prioridades da revisão passam a tarefas de segunda-feira, com `id` `<semana>~p0` a `~p2`.
- Sem sincronização nem ecrã Casa, por decisão do dono da app.
- Para depois: comparação entre semanas, padrões, resumo do mês.
