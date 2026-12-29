# Checkpoint de avanço — TEX Origins

**Versão:** 0.15.0-proto · **Avanço físico estimado: 85 % (single-player completo; faltam Telegram/multiplayer e teste em aparelhos reais)** · **Publicação:** GitHub `miguellimaeng/TEX---Origens` (branch `main`) ligado ao projeto Vercel `tex-origins`; cada envio para `main` publica automaticamente. A 0.2 e a 0.3 foram publicadas e conferidas; a 0.7 foi enviada ao GitHub; a 0.8 foi enviada; a 0.9 foi enviada; a 0.10 foi enviada; a 0.11 foi enviada e o deploy da Vercel conferido como READY (commit 4926efe, assim como 0.4 a 0.10); a 0.12 sobe com este commit.

O cálculo usa os pesos da especificação e conta apenas o que está **implementado e testado**:

| Etapa | Peso | Crédito | Concluído | Pendente |
|---|---:|---:|---|---|
| 01 Arquitetura, motor, compatibilidade | 8 | 5 | Arquitetura modular; renderizador 3D próprio (ES5); detecção de capacidades; diagnóstico; perfis gráficos; ES5 validado por parser | Teste em iPad real; renderizador WebGL opcional |
| 02 Movimentação e câmera | 8 | 7 | Joystick, WASD, câmera orbital (arrastar/pinça/roda), colisões, caminhar/correr, água reduz velocidade | Validar em aparelho real |
| 03 Cenários, personagens, animações | 8 | 3 | Floresta + rio, árvores/palmeiras/pedras/arbustos, humanoide articulado, 2 animais, dia/noite | Variedade, cachoeiras, arte conceitual (imagens não recebidas), mais modelos |
| 04 Sobrevivência, coleta, inventário | 8 | 6 | Fome/sede/energia/vida, coleta, beber, caça, carne assada, **pesca (vara) e peixe assado**, sementes, inventário | Fibras, clima |
| 05 Construção, fabricação, agricultura | 10 | 8 | Moradia por etapas, fogueira, **oficina, área de cultivo (plantar/crescer/colher, cresce ao dormir), depósito, cerca contínua**, 5 receitas (2 exigem oficina) | Irrigação, mais receitas, armazenamento com limite |
| 06 RPG, NPCs, missões | 10 | 10 | Criação de personagem, 8 classes, 10 atributos, nível/XP, 3 NPCs com rotina, **missões 1 e 2 (Capítulo II "A primeira colheita")**, diário, **árvore de habilidades (8 habilidades × 3 níveis, 1 ponto por nível)**, **trabalhadores da aldeia**, **Capítulo III (campo de treino, guerreiros, invasão)**, **Capítulo IV (povos vizinhos, presentes, comércio, aliança)**, **Capítulo V (Casa do Conselho, 5 tecnologias com efeitos reais, monumento, eras)**, **Capítulo VI (estrangeiros: paz ou guerra)** | Missões dinâmicas (os 6 capítulos iniciais estão prontos) |
| 07 Mapa do Brasil e visão estratégica | 10 | 5 | **Mapa estratégico (Mochila → Mapa)**: 26 estados + DF em mosaico, 5 regiões, povo de referência e bioma, exploração por expedição, relações e tributo diário, território inicial por povo | Fronteiras reais/relevo, conquista, exércitos no mapa, eventos por estado |
| 08 Exércitos e conquista | 10 | 8 | **Exército (Mochila → Exército)**: lanceiros, arqueiros e guerreiros de clava; campo de treino; limite por território e campos; ataque a territórios vizinhos explorados; batalha por rodadas com relatório, baixas, saque, território conquistado e tributo | Combate visual em 3D, cercos, moral, manutenção do exército |
| 09 Economia completa | 10 | 5 | Manutenção do exército (1 colar/3 soldados, com deserção), produção diária de bens por território conquistado (por região), painel de finanças | Mercado com preços dinâmicos, rotas comerciais, eventos econômicos |
| 10 Diplomacia e dinastia | 5 | 3 | Aba Dinastia: herdeiros (até 3, prestígio diário), 6 eventos diários com escolha | Casamentos, diplomacia entre estados, morte e sucessão |
| 11 Objetivos e vitória | 7 | 5 | 4 objetivos de Ascensão (8 territórios, 120 prestígio, 2 herdeiros, 5 tecnologias) e tela de vitória | Múltiplos finais, placar |
| 12 | 8 | 1 | Economia inicial: moeda (colares de conchas), compra/venda e tributo diário (parte da Etapa 09) | Exércitos e guerra, economia completa, diplomacia/dinastia, Telegram/multiplayer, publicação final |
| **Total** | **100** | **50** | | |

## Testes executados (Chromium 1243, Playwright, versão 0.2)
- `workers.js`: 16/16 — contratar, limites, trabalho real simulado (4 min), entrega ao depósito, tarefas, persistência, save antigo.
- `skills.js`: 8/8 — pontos por nível, limite de 3 níveis, efeito real do Lenhador (+75% de dano no nível 3), migração de save antigo.
- `chapter2.js`: 24/24 em 3 execuções — oficina, cultivo, pesca, assar peixe, depósito, cerca, missão 2, migração de save antigo.
- `dynasty.js`: 10/10 — herdeiros, eventos, prestígio diário, vitória, aba, migração.
- `economy.js`: 7/7 — manutenção, deserção, produção, finanças.
- `army.js`: 17/17 — treino e limite, poder, ataque (vitória/derrota), baixas, saque, tributo, interface, save e migração.
- `map.js`: 18/18 — 27 territórios únicos, bloqueio antes do IV, território inicial por povo, exploração e vizinhança, relações e tributo, interface (27 tiles, selecionar, explorar), varredura do Brasil inteiro, salvar/carregar, save antigo.
- `chapter6.js`: 16/16 — oferta do VI, acampamento, diálogo, paz (custo, tributo), guerra (6 soldados, guarda, salvar/carregar, vitória e despojos), save antigo.
- `chapter5.js`: 18/18 — oferta do V, custo da Casa do Conselho, bloqueio do monumento, 5 tecnologias com efeitos medidos (vida, venda, vagas, cultivo), população 8+, monumento conclui, eras, salvar/carregar, save antigo.
- `chapter4.js`: 21/21 — Yara oferece o IV, aldeias vizinhas (fora d'água), diálogo do cacique, presentes, vender/comprar, aliança (regras de confiança e custo), bônus de aliado, 3 moradias, tributo diário, colisão com moradias, aba Aldeia, salvar/carregar, save antigo.
- `chapter3.js`: 16/16 — Yara oferece o III, campo, recrutar (custo e limite), aviso e invasão, salvar/carregar durante o ataque, golpe do jogador, guerreiros vencem, missão concluída, dispensar, save antigo.
- `acceptance.js`: 18/18 em 3 execuções seguidas (critérios 1–14 + subetapas) — teclado/mouse reais.
- `touch.js`: 12/12 em 2 execuções — eventos `touch` reais (CDP), 667×375.
- `systems.js`: 14/14 em 2 execuções — NPCs, sobrevivência, água, combate, culinária, onça, desmaio, noite, diálogo, save corrompido, backup, perfis gráficos.
- 0 erros de JavaScript em todas as execuções.

## Problemas encontrados e corrigidos nesta etapa
- Toque rápido na tecla E não interagia (flag apagado antes do quadro) → agora aciona direto.
- Painel de missão sobrepunha a barra de XP.
- Personagem "Vitrine" aparecia na tela inicial.
- `classList.toggle` com 2º argumento (não confiável em iOS antigo) → função própria.
- Segurar **Interagir** podia abrir o diálogo de um NPC que passasse perto no meio de uma obra → segurar agora só repete trabalho.
- Arbustos/pedras sorteados na clareira inicial podiam impedir a moradia → clareira de 8,5 unidades garantida livre.
- Estruturas têm prioridade sobre recursos vizinhos no botão Interagir.

## Limitações conhecidas
- Compatibilidade com iOS 10 **não comprovada**; desempenho em hardware antigo **não medido**.
- Sem áudio. Sem multiplayer. Mundo é uma única região (160×160).
- Ícones simples gerados por código; direção de arte ainda básica.
- Capivaras fogem e onças perseguem, mas o balanceamento não foi ajustado com jogadores reais.

## Novidades da 0.2
- Capítulo II: após concluir o I, fale com a Anciã Yara ("Iniciar Capítulo II").
- Pesca: com a vara e a sede saciada (≥70) o botão do rio vira "Pescar"; com sede, "Beber água".
- Bug corrigido durante os testes: o aviso de missão concluída era coberto pelo diálogo do depósito.
- Saves antigos migram sem perder nada (itens novos entram zerados).
- Sem Service Worker (decisão por causa do iOS 10): não há modo offline.

- Habilidades: Mochila → Habilidades. Efeitos em coleta, caça, pesca, cultivo, vida e corrida.

## Novidades da 0.3 — trabalhadores
- Mochila → Aldeia: chame até 2 trabalhadores por moradia pronta (máx. 6), custo 8 madeira, exige depósito.
- Tarefas: Lenha, Pedra, Frutas, Cultivo. Eles andam até o recurso, trabalham e entregam no depósito; o recurso some e renasce.
- Lavrador colhe a mandioca madura e replanta com sementes do depósito.
- Converse com um trabalhador para abrir o painel. Trocar tarefa e dispensar a qualquer momento.
- Balanceamento não testado com jogadores: em ~4 min de jogo 2 trabalhadores entregaram ~97 itens, o que pode estar generoso demais.
- Menu de abas agora rola e mantém a aba ativa visível.

## Novidades da 0.4 — Capítulo III
- Após o Capítulo II, a Anciã Yara oferece "Iniciar Capítulo III — A defesa da aldeia".
- Construir → Campo de treino (16 madeira, 10 pedra). Cada campo abriga 3 guerreiros (máx. 6).
- Mochila → Aldeia → Recrutar guerreiro (6 madeira, 4 pedra). Guerreiros seguem o jogador, atacam invasores e onças; feridos caem e voltam ao campo depois de 25 s (não morrem).
- Com campo e 3 guerreiros, batedores avisam e, após ~18 s, 5 invasores chegam pela borda do mapa. Quantos restam é salvo; ao salvar/carregar no meio da invasão, o ataque continua.
- Vencer a invasão conclui a missão (XP, reputação e itens).
- Balanceamento (vida/dano dos invasores) não foi testado com jogadores reais.

## Novidades da 0.5 — Capítulo IV
- Yara oferece "Iniciar Capítulo IV — Povos do rio" depois do III.
- Duas aldeias vizinhas fora do seu território: Povo do Alto Rio (Cacique Itamar, nordeste) e Povo da Serra (Cacique Tuíra, sudoeste). Têm moradias com colisão, fogueira e o cacique.
- Mochila → Aldeia → Povos vizinhos mostra distância e direção (norte do mapa = para cima no minimapa).
- Conversar com o cacique: Presentear (sobe a confiança), Vender mercadorias, Comprar, Propor aliança (confiança 60 + 8 colares).
- Nova moeda: Colar de conchas. Aliados pagam 25% a mais e enviam 2 colares de tributo por dia.
- Missão: visitar, 2 presentes, 1 troca, 3 moradias prontas, aliança.
- Painel de missão e Diário agora funcionam para qualquer capítulo (antes era fixo no II).
- Preços, tributo e custos não foram testados com jogadores reais.

## Novidades da 0.6 — Capítulo V
- Yara oferece "Iniciar Capítulo V — A era do conhecimento" depois do IV.
- Construir: Casa do Conselho (30 madeira, 20 pedra, 5 colares) e Monumento da aldeia (40/40/15; exige 3 tecnologias).
- Mochila → Aldeia → Conselho: 5 tecnologias — Roça aprimorada (cultivo +30%, +1 colheita), Armas de osso (+3 dano jogador, +4 guerreiros), Ervas medicinais (regeneração +60%, +10 vida), Rotas de troca (+20% vendas, +1 tributo por aliado), Conselho de anciãos (+2 vagas de trabalhadores e de guerreiros).
- Missão: Casa do Conselho, 3 tecnologias, 8 habitantes (trabalhadores + guerreiros), monumento.
- Eras: Sobrevivência → Comunidade → Guerreiros → Alianças → Conhecimento → Civilizações (mostrada na aba Aldeia).
- Custos e efeitos não foram balanceados com jogadores reais.

## Novidades da 0.7 — Capítulo VI
- Yara oferece "Iniciar Capítulo VI — Velas no horizonte" depois do V.
- Um navio encalhado, tendas, fogueira, o Capitão Duarte e 2 soldados aparecem ao norte do mapa (a ~60 m do início).
- Escolha única entre dois caminhos:
  - Paz: entregar 10 colares + 5 mandioca; depois, +3 colares por dia de comércio; reputação e prestígio.
  - Guerra: 6 soldados estrangeiros (mais fortes que os invasores) guardam o acampamento e atacam quando você chega perto; vitória dá 20 colares. Guerreiros e a tecnologia Armas de osso ajudam.
- A guerra em andamento sobrevive a salvar/carregar.
- Esta é a última missão da campanha inicial; os capítulos seguintes dependem do mapa do Brasil (Etapa 07).
- Dificuldade da guerra e valores do comércio não foram balanceados com jogadores reais.

## Novidades da 0.8 — Mapa estratégico (Etapa 07)
- Mochila → Mapa (liberado ao concluir o Capítulo IV): mosaico dos 26 estados e do DF, em 5 regiões coloridas, com posição aproximada.
- Seu povo começa no território de referência (Guarani → SP, Tupinambá → RJ, Pataxó → BA, Munduruku → PA).
- Territórios vizinhos ao alcance (?) podem ser explorados por 2 colares; isso revela o povo de referência, o bioma e a riqueza (1 a 3).
- Depois de explorado, estabelecer relações custa 3 colares por ponto de riqueza e rende ceil(riqueza/2) colares por dia.
- Dá para explorar o Brasil inteiro a partir de qualquer território inicial.
- Não é um mapa cartográfico: é um mosaico estilizado (decisão por compatibilidade com aparelhos antigos e para não inventar fronteiras imprecisas). Os "povos de referência" são pontos de partida de jogabilidade, não afirmações etnográficas.
- Conquista e exércitos no mapa são da Etapa 08.

## Próximas atividades
1. Publicar a 0.2 na Vercel (e GitHub, quando o acesso for reconectado).
2. Você testar no iPad/iPhone e enviar o "Diagnóstico do dispositivo".
3. Ajustar desempenho/compatibilidade conforme o resultado real.
4. Capítulo III (líder de guerreiros), ajustar balanceamento dos trabalhadores; depois Etapa 07 (mapa do Brasil).

## Novidades da 0.9 — Exércitos e conquista (Etapa 08)

- Aba **Exército**: treinar três tipos de tropa (exige campo de treino), dispensar, ver poder total e limite (8 + 4 por território + 2 por campo).
- Atacar territórios **explorados e vizinhos** dos seus (botão no Mapa e na aba Exército). A força do defensor cresce com a riqueza e a distância.
- Batalha em até 12 rodadas, com relatório. Vitória: território conquistado (⚑), saque em colares, tributo diário, prestígio. Derrota: baixas, sem perda de território.
- Balanceamento **não** foi validado por jogo real; os números são iniciais. Testado apenas em Chromium de computador.

## Novidades da 0.10 — Economia (Etapa 09)

- Todo dia o exército custa 1 colar a cada 3 soldados; sem colares, um soldado deserta.
- Cada território conquistado produz bens por região (N frutas, NE mandioca, CO carne, SE pedra, S madeira), 2 × riqueza por dia.
- A aba Exército mostra receita, manutenção e produção diárias. Números iniciais, sem equilíbrio validado.

## Novidades da 0.11 — Dinastia, eventos e vitória (Etapas 10–11)

- Aba **Dinastia**: cerimônia de herdeiro (20 colares + 10 mandioca), até 3; cada um rende +1 prestígio por dia.
- Com o mapa liberado, cada dia tem 30% de chance de um evento com duas escolhas (mercador, seca, cheia, festa, viajante, veio de pedra).
- Vitória (Ascensão) ao cumprir os 4 objetivos; o jogo continua depois. Números iniciais, equilíbrio não validado.

## Fechamento da 0.12 — pendências honestas (Etapa 12)

**Feito:** campanha (6 capítulos), sobrevivência, construção, trabalhadores, guerreiros, povos, tecnologias, mapa do Brasil (27 territórios), exército e conquista, economia, dinastia, eventos e vitória; save versionado com migração; 3 perfis gráficos; ~230 verificações automáticas em Chromium.

**Pendente / não verificado:**
1. **Teste em aparelhos reais** (iPad iOS 10, iPhone 6s, Android). Compatibilidade com iOS 10 NÃO comprovada.
2. **Telegram Mini App e multiplayer** — não iniciados (exigem credenciais/autorização). Nuvem opcional (save e placar) feita na 0.13.
3. **Equilíbrio** de sobrevivência, ataques, guerra, preços, tributo, manutenção, eventos e metas de vitória — todos números iniciais.
4. **Deployment Protection** da Vercel segue ligada: o link público pode exigir login até o dono autorizar desligá-la.
5. Batalhas do mapa são resolvidas em relatório de texto (sem cena 3D), ainda não há visão de comandante/batalha em tempo real, casamento/sucessão, instalação como app (sem Service Worker, por compatibilidade).
6. Arte, áudio e textos finais são provisórios.

## Novidades da 0.13 — Nuvem opcional (Supabase)

- Projeto Supabase **separado** `tex-origins` (região sa-east-1, ref `vmzfqtfkwcwqsyjxzmby`). Não usa as tabelas de outros projetos.
- Tabelas `saves` e `scores` com RLS ligado e **sem acesso direto** (nem leitura) para `anon`/`authenticated`. O acesso é só pelas funções `cloud_save`, `cloud_load`, `submit_score`, `top_scores`.
- O jogador tem um **código de nuvem** aleatório por aparelho; o servidor guarda apenas o hash SHA-256. Quem souber o código acessa o save (é uma senha). Sem login de e-mail ainda.
- Ajustes → Nuvem: enviar save, baixar save para um espaço, enviar pontuação, ver placar. O jogo funciona normalmente sem nuvem (single-player independente).
- No navegador vai só a chave **pública** (publishable). Nenhum segredo no repositório.
- `tests/cloud.js` (9/9) usa rede simulada; **o servidor real foi testado só no banco (SQL), não pelo navegador**, porque o ambiente de desenvolvimento não alcança o host do Supabase. A primeira conferência real é abrir o jogo online e usar Ajustes → Nuvem.
- Limitações: sem proteção contra pontuação falsa (o cliente envia o próprio prestígio); placar é por diversão, não competitivo.
- Telegram Mini App e multiplayer em tempo real continuam não feitos.

## Decisão do dono do projeto

- **Telegram Mini App adiado** por decisão do dono: o jogo segue como web (navegador/PWA-less) por enquanto. O código mantém a detecção condicional do Telegram em `compat.js`, sem depender dele.

## Novidades da 0.14 — Mundo maior e mapa do Brasil ampliado (feedback do teste no celular)

- **Mundo jogável de 160×160 para 260×260** (≈2,6× a área): ~1.500 recursos novos (árvores, palmeiras, pedras, arbustos) e ~2.200 elementos decorativos no anel novo. A região original é gerada de forma idêntica, então **saves antigos continuam válidos** (verificado em `tests/world.js` comparando com o gerador antigo).
- Os sorteios de animais, aldeias e invasores passaram a usar a área toda automaticamente. O minimapa continua mostrando 64 unidades ao redor.
- **Mapa do Brasil**: no celular horizontal o mapa ocupa mais da tela (mapa à esquerda, informações à direita) e há o botão **Ampliar mapa (tela cheia)** que usa a tela toda.
- Não há ainda conteúdo novo exclusivo do anel (aldeias, ruínas, biomas distintos); só mais floresta, rio, pedras e caça. Desempenho medido apenas em Chromium de computador (geração do mundo ≈10 ms); **não** medido em celular.
- `tests/world.js`: 8/8.

## Novidades da 0.15 — Locais de interesse e zonas perigosas (inspirado em survival de mundo aberto)

- 10 locais no anel externo do mundo (≥ 88 m do início): **Ruínas antigas** (colares + pedra) e **Acampamentos abandonados** (madeira, carne, colares). Cada um é vasculhado uma vez (botão Interagir) e rende XP e prestígio.
- **Onças guardam** os locais (2 por ruína, 1 por acampamento): risco maior longe da aldeia.
- Locais não vasculhados aparecem como losango dourado no minimapa; a aba Dinastia mostra quantos foram vasculhados. Entram no save (saves antigos migram).
- Posições determinísticas por semente do mundo. `tests/pois.js`: 9/9. Ajuste em `tests/chapter4.js` (contagem de estruturas de aldeia ignora locais).
- Ainda sem biomas distintos nem aldeias novas no anel; balanceamento do saque e das onças não validado.

## Novidades da 0.16 — Defesas da base

- **Torre de vigia** (madeira 18, pedra 8): atira sozinha no invasor ou animal hostil mais próximo num raio de 14 m.
- **Armadilha** (madeira 5, pedra 2): dispara uma vez contra quem pisar perto (dano 34) e se desfaz.
- Parâmetros em `D.DEF` (`js/data.js`). `tests/defense.js`: 8/8.
- Balanceamento (dano, alcance, custo) não validado em jogo real; só Chromium de computador.

## Novidades da 0.17 — Caça e pesca ricas

- **Pesca**: +15% de chance ao amanhecer (5h–8h) e entardecer (17h–19h); uma fruta silvestre como isca (+12%, consome 1); 8% de captura rara — **Tucunaré dourado** (3 peixes + 2–4 conchas, 30 XP).
- **Caça**: nova **Anta** (4 no mundo): 70 de vida, 6 de carne, 60 XP, foge como a capivara (modelo maior e escuro). Renasce como anta.
- `tests/hunt.js`: 7/7. Regressão completa anterior passou. Só Chromium de computador; balanceamento não validado. O abate da anta em si não tem teste automático dedicado (reusa o fluxo da capivara).

## Novidades da 0.18 — Cão companheiro e furtividade

- **Cão vira-lata** a 34–52 m do início (posição fixa por semente). Ofereça carne (crua ou assada) para ele confiar e passar a te acompanhar; entra no save (saves antigos migram).
- O cão **avisa** (“Au! Au!”) quando há inimigo hostil a até 16 m e **morde** invasores/animais hostis a até 9 m do jogador (5 de dano a cada 1,1 s). Ele é invulnerável nesta versão e reaparece ao seu lado se ficar a mais de 20 m.
- **Furtividade automática**: parado ou andando (sem correr) a menos de 2,3 m de árvore, palmeira ou arbusto, o jogador fica “Escondido”: o alcance de detecção das onças cai para 40% e uma onça já em perseguição perde o rastro a mais de 4 m. **Vale só para animais**; invasores de ataques seguem a base e não são afetados.
- Parâmetros em `D.DOG`. `tests/dog.js`: 11/11 (o teste de save só confirma que o save com cão é importável, não que o cão volta na posição).
- Só Chromium de computador; balanceamento e visual do cão (blocos simples) não avaliados em celular.

## Novidades da 0.19 — Câmera em 1ª pessoa (opcional)

- Ajustes → Câmera: **3ª pessoa** (padrão) ou **1ª pessoa**; no computador, a tecla **V** alterna. A escolha fica salva.
- Na 1ª pessoa a câmera fica nos olhos do jogador (1,62 m), o corpo não é desenhado, arrastar a tela olha em volta (inclusive para cima) e o jogador sempre encara o ponto de mira, então atacar/interagir segue o olhar.
- Limitações: o corpo e a arma/ferramenta em mãos não são desenhados; objetos a menos de 0,6 m somem por corte de proximidade; o joystick move relativo à câmera. Testado só em Chromium de computador (`tests/fpv.js` 8/8); **não** testado em toque real nem em iOS 10. O desempenho em 1ª pessoa em celular não foi medido.
- **Gráficos**: ainda sem melhorias de qualidade visual nesta versão.

## Novidades da 0.20 — Visual do perfil Avançado

- Só no perfil **Avançado** (computadores; flag `fx` em `S.QUALITY`): **sol** com brilho e **lua** que cruzam o céu, **nuvens** à deriva, **tom quente** no amanhecer/entardecer, **tom azulado** à noite e **vinheta** nas bordas. Os perfis Legado e Equilibrado **não mudam** (nenhum custo extra nos aparelhos antigos).
- `tests/gfx.js`: 5/5 (renderiza os 3 perfis em 4 horários sem erro). Avaliei por capturas de tela no Chromium de computador (entardecer, manhã, noite).
- Limites: o visual de referência (o jogo *Never Be Alone*) **não pôde ser visto por mim**; ajustei por estética de sobrevivência em geral. Sol/lua/nuvens só foram verificados por ausência de erro, não por captura olhando para o céu. Desempenho do perfil Avançado só em computador.

## Novidades da 0.21 — Detalhes nos personagens

- Nos perfis **Equilibrado** e **Avançado** (flag `detail`), todo humano ganha botas, cinto, colar, faixa na cabeça e olhos (7 peças extras). O perfil **Legado** não muda.
- Avaliado por captura de tela no Chromium de computador; custo de desempenho em celular **não medido** (são ~7 malhas a mais por pessoa). Se o Equilibrado ficar pesado num aparelho, basta pôr `detail: false` em `S.QUALITY.balanced`.
- Não alterei animais (a onça já tinha manchas) nem construções.

## Novidades da 0.22 — Som procedural

- Novo `js/audio.js`: **sem arquivos de áudio** (tudo gerado por Web Audio): vento, pássaros de dia, grilos à noite, passos, machado/picareta, ataque, dano, coleta, pesca, latido do cão, torre e subida de capítulo (gancho `G.sound('quest')` ainda **não** ligado ao fim de missão).
- Ajustes → **Som** (Ligado/Desligado, salvo). O áudio só é criado no primeiro toque/clique (regra dos navegadores móveis).
- `tests/audio.js`: 7/7 — confirma suporte, ganchos, ligar/desligar e ausência de exceções. **Eu não consigo ouvir:** volume, timbre e se soa bem são **não avaliados**; e **não testei em iPhone/iPad/iOS 10** (usa o prefixo `webkitAudioContext`, em teoria compatível). Se o som atrapalhar em aparelho fraco, é só desligar em Ajustes.
- Observação de teste: `tests/acceptance.js` falhou 2 checks (comida) em 1 de 4 rodadas, depois passou 3 de 3 — instabilidade no mundo sorteado, **causa não identificada** (hipótese não confirmada: o cão vira-lata ou uma onça perto do arbusto). Vale investigar.

## Novidades da 0.23 — Casamento diplomático

- Com um povo **aliado**, o líder oferece **Propor casamento** (12 colares + 8 mandioca). Um casamento por dinastia. Efeitos: +12 prestígio, +6 reputação, confiança do povo vai a 100, **+1 vaga de herdeiro** (3 → 4) e **+1 prestígio por dia**. A aba Dinastia mostra o casamento. Entra no save (saves antigos migram com cônjuge vazio).
- `tests/marry.js`: 11/11 (regras, custos, efeitos, aba, migração). O botão no diálogo do líder foi conferido **só por leitura de código**, não clicado em teste; o prestígio diário não foi testado ao virar o dia.
- Sucessão (herdeiro assumir quando o jogador cai) **não foi implementada**: nada muda ao desmaiar. O cônjuge não aparece como personagem no mundo.
- Investigação da falha instável do acceptance: em 14 mundos novos, o alvo ao lado do arbusto sempre foi "coletar" (hipótese do cão/onça no alvo **não reproduzida**). Causa segue desconhecida.

## Novidades da 0.24 — Cônjuge na aldeia e sucessão suave

- Após o casamento, o **cônjuge** (Moema, do Povo do Alto Rio, ou Iara, do Povo da Serra) vive na aldeia, perto do início. Falar com ele(a) dá **Cuidados**: restaura vida, energia, fome e sede, **1 vez por dia**.
- **Sucessão suave**: se você desmaia tendo pelo menos 1 herdeiro, ele assume a aldeia e você se recupera melhor (85% da vida, fome/sede ≥ 60) em vez de 60%/35. O contador `dynasty.successions` é salvo (saves antigos migram).
- **Limite honesto:** não é sucessão de personagem (não se joga como o herdeiro, não há morte definitiva nem troca de protagonista). O herdeiro e o cônjuge não são personagens com aparência própria além de um humano genérico com as cores do povo.
- `tests/marry.js`: 16/16 (inclui cônjuge, cuidados 1x/dia, sucessão). O diálogo do cônjuge foi conferido por leitura de código, não clicado.

## Novidades da 0.25 — Aldeias e biomas do anel externo

- **Duas novas aldeias** no anel (fora dos 80 m originais): **Povo do Cerrado** (Cacique Tibiriçá, a oeste) e **Povo da Várzea** (Cacique Potira, a leste). Cada uma tem 3 casas, fogueira e um líder com tudo das outras aldeias: presentear, comerciar, **aliança** e **casamento** (cônjuges Janaína e Ubiratã). Aparecem na aba Aldeia e no minimapa/diálogos como as demais.
- São criadas **depois** dos locais de interesse e escolhem um ponto a ≥ 26 m deles, para não sobrepor ruínas/acampamentos; os locais **mantêm as mesmas posições** de antes (verificado ao recarregar o save). Em 6 mundos sorteados as aldeias ficaram sempre dentro dos limites, em terra firme e longe dos locais.
- **Biomas visuais**: o chão do anel muda de cor com transição suave: **Cerrado** seco/amarelado a oeste e **Várzea** verde-azulada úmida a leste (só cor do chão; a vegetação e o relevo seguem iguais).
- Ajuste de teste: `tests/chapter4.js` agora espera 4 povos/16 casas. `tests/biomes.js`: 9/9.
- Limites: os biomas são só tinta de chão (sem fauna, vegetação ou clima próprios); economia/tributos com 4 povos **não foram reequilibrados**; só Chromium de computador.

## Novidades da 0.26 — Batalhas visuais

- Ao tocar em **Atacar** (aba Exército ou Mapa), abre uma **cena de batalha em tela cheia**: seu exército (cor do seu povo) contra os defensores avançam e lutam rodada a rodada, com barras de vida e soldados que caem conforme o resultado; termina com **VITÓRIA!/DERROTA** e “Toque para continuar”, ou **Pular**. Depois abre o relatório na aba Exército. O jogo fica **pausado** durante a cena.
- É só **animação** do resultado que o jogo já calculava (`attackState`): a mecânica, o saque e as baixas não mudaram. O número de soldados desenhados é proporcional (até 14 por lado).
- `tests/battle.js`: 8/8 (cena abre, pausa o jogo, fecha por toque e por Pular, relatório presente). Avaliada por capturas de tela no Chromium de computador.
- Limites: figuras 2D simples, sem som próprio da batalha, sem escolha de tática; o lado perdedor tende a sumir rápido em batalhas desiguais; toque real e desempenho em celular **não** testados.

## Novidades da 0.27 — Vegetação e fauna dos biomas

- **Várzea** (leste, x > 76): ~55% das árvores viram **palmeiras** (menos madeira, mais aparência de terreno úmido) e passam a viver ali **6 capivaras** e **2 antas**.
- **Cerrado** (oeste, x < −76): ~55% das árvores viram **arbustos secos** (colhem frutas) e vivem ali **7 emas** (nova caça: 14 de vida, 3 de carne, 20 XP, **fogem mais rápido que a capivara**; modelo próprio de ave de pernas e pescoço longos).
- A troca de tipo é feita **sem novos sorteios** e só no anel externo: a região original e os ids dos recursos ficam iguais (saves antigos válidos; `tests/world.js` confere). Fauna renasce no mesmo bioma.
- `tests/fauna.js`: 8/8. Visual avaliado por captura (a ema é pequena e distante na tela; não há tinta nova nas árvores).
- Limites: animais dos biomas não são salvos (renascem a cada carga, como os demais); sem clima/estações por bioma; balanceamento de carne/XP não validado.

## Novidades da 0.28 — Nuvem automática

- **Cópia automática**: o jogo em andamento vai sozinho para a nuvem a cada 2 minutos, ao concluir capítulo e ao sair. Dá para desligar em Ajustes → Nuvem. Antes só enviava à mão, e a tabela `saves` estava vazia em 29/12/2026.
- **Uma cópia por espaço** (`código/1`, `/2`, `/3`), sem mudança no banco. `código/1a` guarda o jogo anterior daquele espaço quando se começa um novo por cima.
- **Nunca por cima de um jogo mais avançado**: antes do primeiro envio o jogo compara com a nuvem; se houver outro jogo ou o mesmo mais adiantado, para e deixa o jogador escolher.
- **Outro aparelho**: link `#nuvem=CÓDIGO`, tela Continuar com “Trazer da nuvem”, e “Voltar ao jogo anterior deste espaço” para desfazer (vale também para importar backup e sobrescrever).
- O banco gratuito hiberna: a primeira resposta pode demorar; o limite de espera subiu para 45 s, com novas tentativas.
- **Ao fechar**, o último trecho vai por `fetch` com `keepalive` (`C.leave`), porque o navegador cancela o XMLHttpRequest quando a página fecha (achado no teste com a nuvem real). Em navegador antigo, sem `keepalive`, vale a cópia de no máximo 2 minutos antes.
- **Ao voltar do segundo plano** (`C.recheck`) compara de novo com a nuvem antes de enviar.
- `tests/cloud.js`: 28/28, com rede simulada e dois aparelhos.

## Novidades da 0.29 — Capítulos VII a X e finais

- **VII Além do rio**: 4 expedições, 3 territórios (aliados ou conquistados) e a notícia de Kauã.
- **VIII O que fica depois de nós**: casamento, herdeiro, 2 locais vasculhados e o ensinamento do herdeiro (`flags.teach`: lanca +3 dano dos guerreiros; palavra +10 prestígio e +5 reputação; troca +2 colares por dia).
- **IX O grande cerco**: 2 torres, 5 guerreiros, sinal, 3 investidas (`D.SIEGE`, `st.siege`), Comandante Falcão na última e destino dele (`flags.fate`). Ajudam 3 marujos de Duarte (paz) ou 3 guerreiros aliados (guerra). Sobrevive a salvar/carregar.
- **X O nome que fica**: os 4 objetivos da Ascensão, grande conselho e 3 finais (`D.ENDINGS`), com epílogo montado pelas escolhas (`D.epilogue`). O jogo continua depois; dá para rever pelo Diário.
- Saves antigos: quem terminou o VI recebe o VII com Yara. Sem mudança de formato.
- **Correção antiga**: inimigos e guerreiros paravam para sempre ao esbarrar de frente num obstáculo (podia travar os Capítulos III e VI). Agora contornam (`walkTo`).
- Dificuldade do cerco medida por simulação em 6 mundos, não com jogadores. Povos, nomes e falas seguem provisórios (ver `CULTURA.md`).
- `tests/finais.js`: 35/35.
