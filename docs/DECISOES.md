# Registro de decisões técnicas

## ADR-001 — Renderizador 3D próprio sobre Canvas 2D (em vez de Three.js/WebGL)
- **Contexto:** requisito crítico de rodar em iPad com iOS 10 (WebGL 1 no máximo, sem WebGL 2, sem módulos ES). Versões atuais do Three.js exigem WebGL 2 e módulos; versões antigas (≤ r124) funcionam em WebGL 1 mas dependem de transpilação adicional e têm risco de falhas de shader em GPUs antigas.
- **Decisão:** projeção em perspectiva e rasterização de polígonos low-poly com Canvas 2D (`js/render.js`): sem WebGL, sem shaders, sem dependências. O jogo continua "3D" (câmera orbital em 3ª pessoa, personagens articulados, iluminação por face, névoa, dia/noite).
- **Consequências:** compatibilidade ampla e controle total; custo de CPU maior que GPU (limite prático: poucos milhares de polígonos por quadro). Os perfis gráficos (legado/equilibrado/avançado) ajustam distância, resolução e sombras.
- **Evolução:** a lógica (`game.js`) não depende do renderizador; um renderizador WebGL poderá ser adicionado depois para os perfis equilibrado/avançado, com o Canvas 2D mantido como alternativa.

## ADR-002 — JavaScript ES5 puro, scripts clássicos, sem build
Sem `let/const`, classes, arrow functions, módulos, `Promise`, `fetch`, `Map/Set`, template strings. Garantido por `acorn --ecma5` e por busca de APIs pós-ES5. Elimina a classe de falhas "página abre mas botões não funcionam" por erro de parsing em Safari antigo. Sem transpilador, nada a configurar errado.

## ADR-003 — Eventos de toque legados
Pointer Events só existem a partir do iOS 13. Entrada usa `touchstart/move/end` (identificadores por dedo), com `mouse*` como alternativa em computadores. `preventDefault` em `touchstart` evita o clique fantasma. Detecção de listeners passivos (`passive: false` só onde suportado).

## ADR-004 — Salvamento
`localStorage`, JSON versionado (`v: 1`, função `migrate` reservada para o futuro), 3 espaços, backup automático do salvamento anterior (`_bak`) e recuperação se o principal estiver corrompido, exportação/importação de texto. Se o navegador bloquear `localStorage` (ex.: aba privada do iOS), cai para memória e avisa o jogador. Sem IndexedDB (instável em iOS antigo).

## ADR-005 — Mundo procedural determinístico por semente
O mapa da região é gerado de uma semente salva; só o que muda (recursos esgotados, construções) vai no salvamento. Permite regiões carregadas sob demanda no futuro (ver Seção 6.2 da especificação).

## ADR-006 — Dados separados da lógica
Itens, receitas, construções, missões, povos e classes ficam em `js/data.js` para ampliar conteúdo sem mexer na lógica (metas da Seção 28).

## ADR-007 — Sem serviços pagos nem back-end no protótipo
Modo individual 100% local. Supabase/Telegram (Etapa 11) entram depois; a detecção do Telegram já existe e só carrega o script do Telegram se a URL indicar Mini App.
