/* TEX ORIGINS - data.js
 * Dados configuráveis do jogo (itens, receitas, construcoes, missoes, povos, classes) e icones vetoriais.
 * Conteudo e dados ficam separados da logica para facilitar a ampliacao.
 */
(function () {
  'use strict';
  var T = window.TEX;
  var D = T.Data = {};

  D.ITEMS = {
    wood:   { name: 'Madeira', icon: 'wood', desc: 'Troncos e galhos para construir e fabricar.' },
    stone:  { name: 'Pedra', icon: 'stone', desc: 'Material para ferramentas e alicerces.' },
    berry:  { name: 'Frutas silvestres', icon: 'berry', food: 12, water: 3, desc: 'Colhidas nos arbustos. Matam a fome e um pouco da sede.' },
    meat:   { name: 'Carne crua', icon: 'meat', food: 10, desc: 'Melhor se for cozida na fogueira.' },
    cooked: { name: 'Carne assada', icon: 'cooked', food: 38, hp: 8, desc: 'Refeição substanciosa.' },
    axe:    { name: 'Machado de pedra', icon: 'axe', tool: 'axe', desc: 'Corta árvores com mais rapidez e rende mais madeira.' },
    pick:   { name: 'Picareta de pedra', icon: 'pick', tool: 'pick', desc: 'Quebra pedras e rende mais material.' },
    spear:  { name: 'Lança', icon: 'spear', tool: 'spear', desc: 'Arma para caça e defesa.' },
    seed:   { name: 'Sementes', icon: 'seed', desc: 'Para plantar mandioca numa área de cultivo. Saem dos arbustos de frutas.' },
    manioc: { name: 'Mandioca', icon: 'manioc', food: 26, desc: 'Raiz farta e nutritiva, base da alimentação de muitos povos.' },
    fish:   { name: 'Peixe cru', icon: 'fish', food: 10, desc: 'Pescado no rio. Fica melhor assado na fogueira.' },
    grilled:{ name: 'Peixe assado', icon: 'grilled', food: 32, hp: 6, desc: 'Peixe assado na brasa.' },
    rod:    { name: 'Vara de pesca', icon: 'rod', tool: 'rod', desc: 'Permite pescar no rio quando você não está com sede.' },
    shell:  { name: 'Colar de conchas', icon: 'shell', desc: 'Moeda de troca entre os povos do rio. Vale em qualquer aldeia amiga.' },
    hoe:    { name: 'Enxada de pedra', icon: 'hoe', tool: 'hoe', desc: 'Rende mais mandioca na colheita.' }
  };
  D.RESOURCE_ORDER = ['wood', 'stone', 'berry', 'meat', 'cooked', 'seed', 'manioc', 'fish', 'grilled', 'shell'];
  D.TOOL_ORDER = ['axe', 'pick', 'spear', 'rod', 'hoe'];
  /* itens consumiveis que contam como alimento no painel */
  D.FOODS = ['berry', 'meat', 'cooked', 'manioc', 'fish', 'grilled'];

  D.RECIPES = [
    { id: 'axe',   cost: { wood: 3, stone: 2 }, text: 'Primeira ferramenta de todo explorador.' },
    { id: 'pick',  cost: { wood: 3, stone: 3 }, text: 'Para extrair pedra com eficiência.' },
    { id: 'spear', cost: { wood: 2, stone: 1 }, text: 'Para caçar e se defender.' },
    { id: 'rod',   cost: { wood: 3, stone: 1 }, needs: 'workshop', text: 'Para pescar no rio. Exige uma oficina por perto.' },
    { id: 'hoe',   cost: { wood: 3, stone: 3 }, needs: 'workshop', text: 'Aumenta a colheita. Exige uma oficina por perto.' }
  ];

  /* radius = folga ao posicionar; gate = liberada ao concluir o Capitulo I */
  D.BUILDS = [
    { id: 'fire',  name: 'Fogueira', icon: 'fire', cost: { wood: 5, stone: 3 }, radius: 0.9, desc: 'Aquece, ilumina a noite e cozinha carne e peixe.' },
    { id: 'house', name: 'Moradia', icon: 'house', cost: { wood: 12, stone: 5 }, radius: 2.6, desc: 'Abrigo para descansar e recuperar a energia.' },
    { id: 'workshop', name: 'Oficina', icon: 'hammer', gate: true, cost: { wood: 10, stone: 6 }, radius: 1.4, desc: 'Bancada para fabricar vara de pesca e enxada.' },
    { id: 'farm', name: 'Área de cultivo', icon: 'manioc', gate: true, cost: { wood: 4 }, radius: 1.6, desc: 'Terra preparada para plantar mandioca. Cresce com o tempo, inclusive enquanto você dorme.' },
    { id: 'storage', name: 'Depósito', icon: 'bag', gate: true, cost: { wood: 10, stone: 2 }, radius: 1.0, desc: 'Guarda recursos e alimentos da comunidade.' },
    { id: 'fence', name: 'Cerca', icon: 'fence', gate: true, cost: { wood: 2 }, radius: 0.45, desc: 'Peça de cerca de 1 m. Você continua posicionando peças até cancelar.' },
    { id: 'camp', name: 'Campo de treino', icon: 'sword', gate: true, cost: { wood: 16, stone: 10 }, radius: 2.2, desc: 'Paliçada com alvo e bandeira. Abriga 3 guerreiros; é daqui que você comanda a defesa da aldeia.' },
    { id: 'hall', name: 'Casa do Conselho', icon: 'scroll', gate: true, cost: { wood: 30, stone: 20, shell: 5 }, radius: 2.8, desc: 'Grande maloca onde os anciãos pesquisam tecnologias para a aldeia.' },
    { id: 'tower', name: 'Torre de vigia', icon: 'sword', gate: true, cost: { wood: 18, stone: 8 }, radius: 1.3, desc: 'Atira em invasores e onças a até 14 m. Dano pequeno, mas constante.' },
    { id: 'trap', name: 'Armadilha', icon: 'fence', gate: true, cost: { wood: 5, stone: 2 }, radius: 0.6, desc: 'Fica escondida no chão. Causa dano forte ao primeiro inimigo que pisar e se desfaz.' },
    { id: 'monument', name: 'Monumento da aldeia', icon: 'star', gate: true, needTech: 3, cost: { wood: 40, stone: 40, shell: 15 }, radius: 1.6, desc: 'Totem que celebra a ascensão do seu povo. Exige 3 tecnologias pesquisadas.' }
  ];
  /* raio de folga de cada tipo ja construido e raio de colisao com o jogador */
  D.CLEAR = { house: 2.4, fire: 0.9, workshop: 1.4, farm: 1.6, storage: 1.0, fence: 0.45, camp: 2.2, hall: 2.8, monument: 1.6, ship: 2.4, tower: 1.3, trap: 0.6 };
  D.COLL = { house: 2.0, fire: 0.55, workshop: 1.0, farm: 0, storage: 0.8, fence: 0.5, camp: 0.7, hall: 2.4, monument: 0.8, ship: 2.2, ruin: 1.5, abcamp: 1.4, tower: 1.0, trap: 0 };
  /* locais de interesse no anel externo do mundo (v0.15) */
  D.POI = { count: 10, minFromStart: 88, minApart: 38, guards: { ruin: 2, abcamp: 1 },
    loot: { ruin: { shell: [8, 14], stone: [6, 12] }, abcamp: { wood: [8, 14], meat: [2, 4], shell: [4, 8] } },
    names: { ruin: 'Ruína antiga', abcamp: 'Acampamento abandonado' }, xp: { ruin: 70, abcamp: 45 } };
  D.DOG = { strayMin: 34, strayMax: 52, alertRange: 16, fightRange: 9, bite: 5, biteEvery: 1.1, hideRadius: 2.3, hideAggro: 0.4, loseDist: 4 };
  D.BIOME = { cerrado: { xmin: -128, xmax: -80 }, varzea: { xmin: 80, xmax: 128 }, emas: 7, capsVarzea: 6, tapirsVarzea: 2 };
  D.DEF = { towerRange: 14, towerDmg: 5, towerEvery: 1.4, trapDmg: 34, trapRadius: 1.3 };
  D.GROW_MIN = 720; // minutos de jogo para a mandioca amadurecer (3 min reais)

  /* ---------- povos (fictício / jogabilidade) ---------- */
  D.CIVS = [
    { id: 'guarani', name: 'Guarani', region: 'São Paulo', skin: [150, 104, 72], cloth: [170, 70, 50], cloth2: [236, 214, 170], hair: [28, 20, 16], note: 'Povo de referência do território de São Paulo.', bonus: 'Sobrevivência +1' },
    { id: 'tupinamba', name: 'Tupinambá', region: 'Rio de Janeiro', skin: [166, 116, 80], cloth: [196, 60, 52], cloth2: [225, 190, 120], hair: [24, 18, 14], note: 'Povo de referência do território do Rio de Janeiro.', bonus: 'Construção +1' },
    { id: 'pataxo', name: 'Pataxó', region: 'Bahia', skin: [140, 96, 64], cloth: [52, 120, 150], cloth2: [232, 200, 140], hair: [22, 16, 12], note: 'Povo de referência do território da Bahia.', bonus: 'Carisma +1' },
    { id: 'munduruku', name: 'Munduruku', region: 'Pará', skin: [156, 108, 70], cloth: [60, 120, 70], cloth2: [210, 170, 100], hair: [26, 18, 14], note: 'Povo de referência do território do Pará.', bonus: 'Resistência +1' }
  ];

  D.CLASSES = [
    { id: 'guerreiro', name: 'Guerreiro', icon: 'sword', attrs: { forca: 6, resistencia: 5, agilidade: 4, inteligencia: 2, lideranca: 3, carisma: 2, diplomacia: 1, conhecimento: 1, construcao: 2, sobrevivencia: 3 }, desc: 'Combate corpo a corpo e proteção da comunidade.' },
    { id: 'cacador', name: 'Caçador', icon: 'spear', attrs: { forca: 4, resistencia: 4, agilidade: 6, inteligencia: 2, lideranca: 1, carisma: 2, diplomacia: 1, conhecimento: 2, construcao: 2, sobrevivencia: 5 }, desc: 'Rastreia animais e se move com agilidade.' },
    { id: 'explorador', name: 'Explorador', icon: 'map', attrs: { forca: 3, resistencia: 4, agilidade: 5, inteligencia: 4, lideranca: 2, carisma: 2, diplomacia: 2, conhecimento: 4, construcao: 1, sobrevivencia: 4 }, desc: 'Conhece rotas e territórios.' },
    { id: 'agricultor', name: 'Agricultor', icon: 'berry', attrs: { forca: 4, resistencia: 5, agilidade: 3, inteligencia: 3, lideranca: 2, carisma: 3, diplomacia: 2, conhecimento: 3, construcao: 2, sobrevivencia: 4 }, desc: 'Cultiva alimentos e sustenta a aldeia.' },
    { id: 'artesao', name: 'Artesão', icon: 'hammer', attrs: { forca: 3, resistencia: 3, agilidade: 3, inteligencia: 5, lideranca: 2, carisma: 3, diplomacia: 2, conhecimento: 4, construcao: 5, sobrevivencia: 2 }, desc: 'Fabrica ferramentas e objetos de qualidade.' },
    { id: 'comerciante', name: 'Comerciante', icon: 'bag', attrs: { forca: 2, resistencia: 3, agilidade: 3, inteligencia: 4, lideranca: 3, carisma: 6, diplomacia: 5, conhecimento: 3, construcao: 1, sobrevivencia: 2 }, desc: 'Negocia, viaja e conecta povos.' },
    { id: 'construtor', name: 'Construtor', icon: 'house', attrs: { forca: 5, resistencia: 5, agilidade: 2, inteligencia: 3, lideranca: 2, carisma: 2, diplomacia: 1, conhecimento: 3, construcao: 6, sobrevivencia: 3 }, desc: 'Ergue moradias e obras comunitárias.' },
    { id: 'estrategista', name: 'Estrategista', icon: 'scroll', attrs: { forca: 2, resistencia: 3, agilidade: 3, inteligencia: 6, lideranca: 5, carisma: 4, diplomacia: 4, conhecimento: 5, construcao: 2, sobrevivencia: 2 }, desc: 'Planeja, lidera e negocia.' }
  ];
  D.ATTR_NAMES = { forca: 'Força', resistencia: 'Resistência', agilidade: 'Agilidade', inteligencia: 'Inteligência', lideranca: 'Liderança', carisma: 'Carisma', diplomacia: 'Diplomacia', conhecimento: 'Conhecimento', construcao: 'Construção', sobrevivencia: 'Sobrevivência' };

  D.SKIN_TONES = [[236, 196, 160], [200, 150, 108], [160, 108, 72], [112, 74, 50]];
  D.CLOTH_COLORS = [[170, 70, 50], [52, 120, 150], [60, 120, 70], [200, 160, 60], [110, 70, 140], [90, 90, 100]];

  /* ---------- missoes ---------- */
  D.CHAPTERS = [
    { n: 'I', name: 'Sobrevivência', ready: true },
    { n: 'II', name: 'O nascimento da comunidade', ready: true },
    { n: 'III', name: 'O líder de guerreiros', ready: true },
    { n: 'IV', name: 'A formação de uma nação', ready: true },
    { n: 'V', name: 'A ascensão das civilizações', ready: true },
    { n: 'VI', name: 'A chegada dos estrangeiros', ready: true },
    { n: 'VII', name: 'Os caminhos do Brasil', ready: true },
    { n: 'VIII', name: 'A casa dos herdeiros', ready: true },
    { n: 'IX', name: 'O retorno das velas', ready: true },
    { n: 'X', name: 'A Ascensão', ready: true }
  ];

  D.QUESTS = [
    {
      id: 'q_abrigo', chapter: 'Capítulo I — Sobrevivência', title: 'Seu primeiro abrigo', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio',
      desc: 'Você chegou com quase nada. Antes que a noite caia, aprenda a tirar da floresta o que precisa: reúna materiais, fabrique ferramentas, erga uma moradia e acenda uma fogueira.',
      objectives: [
        { t: 'Explorar a região até o rio', key: 'river', target: 1 },
        { t: 'Coletar madeira', key: 'wood', target: 15 },
        { t: 'Coletar pedras', key: 'stone', target: 5 },
        { t: 'Fabricar ferramentas (machado e picareta)', key: 'tools', target: 2 },
        { t: 'Escolher um local adequado', key: 'site', target: 1 },
        { t: 'Construir uma moradia', key: 'house', target: 1 },
        { t: 'Acender uma fogueira', key: 'fire', target: 1 },
        { t: 'Conseguir alimentos', key: 'food', target: 3 },
        { t: 'Descansar na moradia', key: 'rest', target: 1 }
      ],
      reward: { xp: 150, items: { wood: 10, stone: 5 }, text: 'Novas construções liberadas: oficina, área de cultivo, depósito e cerca. Fale com a Anciã Yara para o Capítulo II.' }
    },
    {
      id: 'q_colheita', chapter: 'Capítulo II — O nascimento da comunidade', title: 'A primeira colheita', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio',
      desc: 'Uma comunidade se sustenta com o que planta e pesca, e guarda o que sobra. Monte uma oficina, prepare a terra, plante mandioca, pesque e organize um depósito.',
      objectives: [
        { t: 'Construir uma oficina', key: 'workshop', target: 1 },
        { t: 'Fabricar vara de pesca e enxada', key: 'tools2', target: 2 },
        { t: 'Preparar uma área de cultivo', key: 'farmbuilt', target: 1 },
        { t: 'Plantar mandioca', key: 'planted', target: 1 },
        { t: 'Colher mandioca', key: 'harvest', target: 1 },
        { t: 'Pescar um peixe', key: 'fish', target: 1 },
        { t: 'Construir um depósito', key: 'storage', target: 1 },
        { t: 'Guardar recursos no depósito', key: 'stored', target: 1 }
      ],
      reward: { xp: 220, items: { berry: 5, seed: 3, wood: 10 }, text: 'A aldeia agora tem comida e estoque. Fale com a Anciã Yara para o Capítulo III.' }
    },
    {
      id: 'q_guerreiros', chapter: 'Capítulo III — O líder de guerreiros', title: 'A defesa da aldeia', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio',
      desc: 'Uma aldeia próspera atrai olhares famintos. Erga um campo de treino, reúna guerreiros e esteja pronto: batedores avistaram invasores a caminho.',
      objectives: [
        { t: 'Construir um campo de treino', key: 'camp', target: 1 },
        { t: 'Recrutar 3 guerreiros', key: 'warriors', target: 3 },
        { t: 'Rechaçar os invasores', key: 'raid', target: 1 }
      ],
      reward: { xp: 320, items: { wood: 12, stone: 8, meat: 4 }, text: 'Seus guerreiros agora seguem você e defendem a aldeia. Fale com a Anciã Yara para o Capítulo IV.' }
    },
    {
      id: 'q_nacao', chapter: 'Capítulo IV — A formação de uma nação', title: 'Povos do rio', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Aldeias vizinhas',
      desc: 'Nenhuma aldeia vive só. Procure os povos vizinhos, ganhe a confiança de seus caciques com presentes, troque mercadorias por colares de conchas e selem uma aliança. Uma nação começa com amigos.',
      objectives: [
        { t: 'Visitar um povo vizinho', key: 'visit', target: 1 },
        { t: 'Presentear os vizinhos (2 vezes)', key: 'gifts', target: 2 },
        { t: 'Realizar uma troca de mercadorias', key: 'sold', target: 1 },
        { t: 'Ter 3 moradias prontas', key: 'houses', target: 3 },
        { t: 'Selar uma aliança', key: 'alliance', target: 1 }
      ],
      reward: { xp: 400, items: { shell: 10, seed: 4, wood: 15 }, text: 'Seus aliados enviam tributo todo dia (colares de conchas) e o Mapa do Brasil foi liberado na Mochila. Fale com a Anciã Yara para o Capítulo V.' }
    },
    {
      id: 'q_ascensao', chapter: 'Capítulo V — A ascensão das civilizações', title: 'A era do conhecimento', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio',
      desc: 'Seu povo cresceu e tem amigos. Agora é hora de guardar o saber: erga a Casa do Conselho, pesquise tecnologias, reúna uma população e deixe um monumento para as gerações futuras.',
      objectives: [
        { t: 'Construir a Casa do Conselho', key: 'hall', target: 1 },
        { t: 'Pesquisar 3 tecnologias', key: 'techs', target: 3 },
        { t: 'Reunir 8 habitantes (trabalhadores e guerreiros)', key: 'pop', target: 8 },
        { t: 'Erguer o Monumento da aldeia', key: 'monument', target: 1 }
      ],
      reward: { xp: 520, items: { shell: 12, wood: 20, stone: 20 }, text: 'Seu povo entra na Era das Civilizações. Fale com a Anciã Yara para o Capítulo VI.' }
    },
    {
      id: 'q_estrangeiros', chapter: 'Capítulo VI — A chegada dos estrangeiros', title: 'Velas no horizonte', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Praia dos estrangeiros',
      desc: 'Um navio encalhou na costa, ao norte. Homens de barba e armaduras de ferro montaram acampamento. Fale com o capitão e decida o destino do seu povo: acolher e negociar, ou expulsar os invasores.',
      objectives: [
        { t: 'Encontrar o acampamento dos estrangeiros', key: 'met', target: 1 },
        { t: 'Escolher entre a paz e a guerra', key: 'choice', target: 1 },
        { t: 'Cumprir o caminho escolhido (presentes ou vitória)', key: 'resolved', target: 1 }
      ],
      reward: { xp: 650, items: { shell: 15, wood: 20, stone: 20 }, text: 'A história do seu povo mudou para sempre. Fale com a Anciã Yara para o Capítulo VII.' }
    },
    /* ---- capitulos finais (v0.29): 'intro' e a fala de Yara que abre o capitulo ---- */
    {
      id: 'q_caminhos', chapter: 'Capítulo VII — Os caminhos do Brasil', title: 'Além do rio', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Mapa do Brasil',
      intro: 'O navio dos estrangeiros nos mostrou uma coisa, {nome}: o mundo é maior que o nosso rio. Há povos inteiros que nunca ouviram falar de nós. Abra o mapa, mande expedições e faça desses caminhos uma rede. Quem conhece os caminhos não é pego de surpresa.',
      start: 'Missão iniciada: Além do rio. Abra Mochila → Mapa.',
      desc: 'O mundo é maior que o rio. Mande expedições pelo mapa, junte territórios ao seu, por amizade ou por conquista, e ouça o que Kauã descobriu nas trilhas.',
      objectives: [
        { t: 'Explorar territórios no mapa', key: 'expl', target: 4 },
        { t: 'Reunir territórios (aliados ou conquistados)', key: 'lands', target: 3 },
        { t: 'Ouvir as notícias de Kauã', key: 'rumor', target: 1 }
      ],
      reward: { xp: 700, items: { shell: 20, manioc: 10 }, text: 'Os caminhos estão abertos, e por eles chega uma notícia: há mais velas no mar. Fale com a Anciã Yara para o Capítulo VIII.' }
    },
    {
      id: 'q_herdeiros', chapter: 'Capítulo VIII — A casa dos herdeiros', title: 'O que fica depois de nós', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio e terras distantes',
      intro: 'Mais velas no mar... Elas ainda demoram luas para chegar, {nome}, e nós não duramos para sempre. Um povo só atravessa a tempestade se alguém souber continuar o caminho. Una a sua casa à de um povo amigo, prepare quem virá depois e procure nas ruínas o que os antigos deixaram.',
      start: 'Missão iniciada: O que fica depois de nós. Case com o líder de um povo aliado.',
      desc: 'Antes que as velas voltem, garanta o futuro: una sua casa à de um povo aliado, tenha um herdeiro, busque a memória dos antigos nas ruínas e decida o que ensinar a quem virá.',
      objectives: [
        { t: 'Casar com alguém de um povo aliado', key: 'wed', target: 1 },
        { t: 'Ter um herdeiro', key: 'heir1', target: 1 },
        { t: 'Vasculhar ruínas ou acampamentos antigos', key: 'pois', target: 2 },
        { t: 'Escolher o que ensinar ao herdeiro', key: 'teach', target: 1 }
      ],
      reward: { xp: 800, items: { shell: 20, wood: 30, stone: 30 }, text: 'Sua casa tem futuro. Agora é preciso que a aldeia também tenha. Fale com a Anciã Yara para o Capítulo IX.' }
    },
    {
      id: 'q_retorno', chapter: 'Capítulo IX — O retorno das velas', title: 'O grande cerco', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Clareira do Rio',
      intro: '{velas} Eles vêm pela aldeia, {nome}. Erga torres, reúna guerreiros e, quando tudo estiver pronto, volte aqui. Eu acendo o sinal, e não haverá como apagá-lo.',
      start: 'Missão iniciada: O grande cerco. Erga 2 torres de vigia e reúna 5 guerreiros.',
      desc: 'Uma frota fundeou na costa. O Comandante Falcão quer a terra, não o comércio. Prepare a aldeia, acenda o sinal e resista a três investidas.',
      objectives: [
        { t: 'Erguer torres de vigia', key: 'towers', target: 2 },
        { t: 'Reunir guerreiros', key: 'warriors', target: 5 },
        { t: 'Acender o sinal com a Anciã Yara', key: 'beacon', target: 1 },
        { t: 'Resistir às investidas', key: 'siege', target: 3 },
        { t: 'Decidir o destino do Comandante Falcão', key: 'fate', target: 1 }
      ],
      reward: { xp: 1000, items: { shell: 30, wood: 30, stone: 30 }, text: 'A aldeia resistiu, e a notícia corre por todos os caminhos. Fale com a Anciã Yara para o último capítulo.' }
    },
    {
      id: 'q_legado', chapter: 'Capítulo X — A Ascensão', title: 'O nome que fica', cat: 'Principal',
      giver: 'Anciã Yara', place: 'Todo o território',
      intro: 'Vencemos, {nome}. Mas vencer um dia não é o mesmo que durar. Povos de todos os cantos querem saber o que seremos agora. Complete a obra: terras, saber, herdeiros e respeito. Depois, chame o grande conselho. A última palavra será sua.',
      start: 'Missão iniciada: O nome que fica. Complete os objetivos da Ascensão.',
      desc: 'Falta pouco. Complete os quatro objetivos da Ascensão e convoque o grande conselho com a Anciã Yara para decidir o que o seu povo será.',
      objectives: [
        { t: 'Territórios (conquistados + aliados)', key: 'gland', target: 8 },
        { t: 'Prestígio', key: 'gprest', target: 120 },
        { t: 'Herdeiros', key: 'gheirs', target: 2 },
        { t: 'Tecnologias dominadas', key: 'techs', target: 5 },
        { t: 'Convocar o grande conselho', key: 'council', target: 1 }
      ],
      reward: { xp: 1500, items: { shell: 50 }, text: 'A campanha chegou ao fim. O mundo continua aberto para você.' }
    }
  ];

  /* ---------- capitulos finais ---------- */
  D.VELAS = {
    paz: 'O Capitão Duarte veio correndo, de noite, para nos avisar: a frota que chegou não é dele. O homem que a comanda, um tal Falcão, rasgou o acordo de paz. Duarte e seus marujos lutarão ao nosso lado.',
    guerra: 'Os soldados que você expulsou não esqueceram o caminho. Voltaram com uma frota inteira e um comandante, um tal Falcão, que jurou vingança. Mas não estamos sós: os povos amigos mandaram seus melhores guerreiros.'
  };
  D.TEACH = [
    { id: 'lanca', t: 'A defesa: proteger os seus', d: 'guerreiros causam +3 de dano', ep: 'aprendeu a proteger os seus, e nunca levantou a lança sem necessidade' },
    { id: 'palavra', t: 'A palavra: ouvir e unir', d: '+10 de prestígio e +5 de reputação', ep: 'aprendeu a ouvir antes de falar, e nenhum povo vizinho lhe negou uma conversa' },
    { id: 'troca', t: 'As trocas: repartir com justiça', d: '+2 colares por dia', ep: 'aprendeu a trocar com justiça, e nunca faltou comida nas malocas' }
  ];
  /* cerco: 3 investidas; a ultima traz o comandante */
  D.SIEGE = { waves: [7, 10, 8], pause: 14, hp: 82, dmg: 9, speed: 2.7, boss: { name: 'Comandante Falcão', hp: 500, dmg: 16, speed: 2.4 }, guests: 3, loot: 25 };
  D.ENDINGS = [
    { id: 'uniao', t: 'Uma grande união: cada povo livre, todos juntos', name: 'A Grande União', title: 'Voz da União',
      p: 'Você devolveu a cada povo a palavra sobre a sua própria terra, e pediu só uma coisa em troca: que, no perigo, todos viessem. E todos vieram, sempre. Nenhuma frota encontrou de novo uma aldeia sozinha.' },
    { id: 'guia', t: 'Um só povo, guiado pela sua casa', name: 'A Casa do Rio', title: 'Guia dos Povos',
      p: 'Os povos do rio, da serra, do cerrado e da várzea passaram a responder a um só conselho, e o conselho à sua casa. Foi um tempo de roças largas e caminhos seguros. E de uma pergunta que cada herdeiro teve de responder de novo: guiar é mandar, ou é servir?' },
    { id: 'memoria', t: 'Guardiões da memória: ensinar tudo o que sabemos', name: 'Os Guardiões da Memória', title: 'Guarda da Memória',
      p: 'Você abriu as portas da Casa do Conselho. Vieram aprendizes de muito longe, e cada um voltou para casa levando uma semente, uma técnica e uma história. As aldeias mudaram de lugar, os nomes mudaram, mas o saber não se perdeu.' }
  ];
  D.endingDef = function (id) { for (var i = 0; i < D.ENDINGS.length; i++) { if (D.ENDINGS[i].id === id) { return D.ENDINGS[i]; } } return D.ENDINGS[0]; };
  /* epilogo montado com as escolhas do jogador: lista de paginas { t, p } */
  D.epilogue = function (st, info) {
    var e = D.endingDef(st.flags.ending), pg = [], tch = null, i, paz = st.flags.path !== 'guerra';
    for (i = 0; i < D.TEACH.length; i++) { if (D.TEACH[i].id === st.flags.teach) { tch = D.TEACH[i]; } }
    pg.push({ t: 'O começo', p: st.name + ' chegou à Clareira do Rio com quase nada. Naquela primeira noite houve um abrigo, uma fogueira e pouca comida. Quem estava lá contava isso aos netos, e os netos achavam que era exagero.' });
    pg.push({ t: 'Os homens do mar', p: (paz ? 'Quando o primeiro navio encalhou, você estendeu a mão. Duarte nunca esqueceu. Na noite do cerco, foi ele quem veio avisar.' : 'Quando o primeiro navio encalhou, você escolheu a luta, e o mar cobrou de volta. Mas, na noite do cerco, os povos amigos já estavam ao seu lado.') +
      (st.flags.fate === 'poupar' ? ' O Comandante Falcão foi embora vivo, com um recado. Dizem que ele o repetiu até o fim da vida, palavra por palavra.' : ' O Comandante Falcão foi posto num bote, sem armas e sem bandeira. Nunca mais se ouviu falar dele.') });
    pg.push({ t: 'A casa', p: (info.spouse ? info.spouse + ', do ' + info.tribe + ', dividiu com você a palavra e o trabalho por toda a vida. ' : '') + (tch ? 'Quem veio depois ' + tch.ep + '.' : 'Quem veio depois seguiu o caminho aberto por você.') });
    pg.push({ t: e.name, p: e.p });
    return pg;
  };

  /* ---------- estrangeiros ---------- */
  D.STRANGERS = { x: 6, z: -58, name: 'Capitão Duarte', tribe: 'Estrangeiros do mar' };
  D.PEACE_COST = { shell: 10, manioc: 5 };   // presentes para firmar a paz
  D.PEACE_TRIBUTE = 3;                        // colares por dia depois da paz
  D.WAR = { n: 6, hp: 62, dmg: 7, speed: 2.9, loot: 20 };


  /* ---------- mapa estrategico do Brasil: 26 estados + DF em mosaico geografico (c = coluna, r = linha) ----------
   * val = riqueza do territorio (1-3). 'ref' = povo de referencia para jogabilidade (nao e uma afirmacao etnografica). */
  D.REGIONS = { N: { name: 'Norte', col: '#3f8f5a' }, NE: { name: 'Nordeste', col: '#c98a3a' }, CO: { name: 'Centro-Oeste', col: '#a8a23a' }, SE: { name: 'Sudeste', col: '#4f7fc0' }, S: { name: 'Sul', col: '#8a62b8' } };
  D.STATES = [
    { id: 'RR', name: 'Roraima', reg: 'N', c: 1, r: 0, ref: 'Yanomami', biome: 'Floresta amazônica e savanas', val: 1 },
    { id: 'AP', name: 'Amapá', reg: 'N', c: 2, r: 0, ref: 'Wajãpi', biome: 'Floresta e manguezais', val: 1 },
    { id: 'AM', name: 'Amazonas', reg: 'N', c: 1, r: 1, ref: 'Tikuna', biome: 'Floresta amazônica', val: 3 },
    { id: 'PA', name: 'Pará', reg: 'N', c: 2, r: 1, ref: 'Munduruku', biome: 'Amazônia e rios caudalosos', val: 3 },
    { id: 'MA', name: 'Maranhão', reg: 'NE', c: 3, r: 1, ref: 'Guajajara', biome: 'Transição amazônica e cerrado', val: 2 },
    { id: 'PI', name: 'Piauí', reg: 'NE', c: 4, r: 1, ref: 'Tabajara', biome: 'Caatinga e cerrado', val: 1 },
    { id: 'CE', name: 'Ceará', reg: 'NE', c: 5, r: 1, ref: 'Tremembé', biome: 'Litoral e caatinga', val: 2 },
    { id: 'RN', name: 'Rio Grande do Norte', reg: 'NE', c: 6, r: 1, ref: 'Potiguara', biome: 'Litoral e caatinga', val: 1 },
    { id: 'AC', name: 'Acre', reg: 'N', c: 0, r: 2, ref: 'Huni Kuin', biome: 'Floresta amazônica', val: 1 },
    { id: 'RO', name: 'Rondônia', reg: 'N', c: 1, r: 2, ref: 'Suruí', biome: 'Floresta amazônica', val: 2 },
    { id: 'MT', name: 'Mato Grosso', reg: 'CO', c: 2, r: 2, ref: 'Xavante', biome: 'Cerrado, Pantanal e Amazônia', val: 3 },
    { id: 'TO', name: 'Tocantins', reg: 'N', c: 3, r: 2, ref: 'Xerente', biome: 'Cerrado', val: 2 },
    { id: 'BA', name: 'Bahia', reg: 'NE', c: 4, r: 2, ref: 'Pataxó', biome: 'Mata Atlântica, caatinga e cerrado', val: 3 },
    { id: 'PE', name: 'Pernambuco', reg: 'NE', c: 5, r: 2, ref: 'Xukuru', biome: 'Litoral e agreste', val: 2 },
    { id: 'PB', name: 'Paraíba', reg: 'NE', c: 6, r: 2, ref: 'Potiguara', biome: 'Litoral e agreste', val: 1 },
    { id: 'MS', name: 'Mato Grosso do Sul', reg: 'CO', c: 2, r: 3, ref: 'Terena', biome: 'Pantanal e cerrado', val: 2 },
    { id: 'GO', name: 'Goiás', reg: 'CO', c: 3, r: 3, ref: 'Karajá', biome: 'Cerrado', val: 2 },
    { id: 'DF', name: 'Distrito Federal', reg: 'CO', c: 4, r: 3, ref: 'Povos do Cerrado', biome: 'Cerrado', val: 1 },
    { id: 'MG', name: 'Minas Gerais', reg: 'SE', c: 5, r: 3, ref: 'Maxakali', biome: 'Cerrado e Mata Atlântica', val: 3 },
    { id: 'AL', name: 'Alagoas', reg: 'NE', c: 6, r: 3, ref: 'Wassu', biome: 'Litoral e agreste', val: 1 },
    { id: 'SE', name: 'Sergipe', reg: 'NE', c: 7, r: 3, ref: 'Xokó', biome: 'Litoral e agreste', val: 1 },
    { id: 'PR', name: 'Paraná', reg: 'S', c: 2, r: 4, ref: 'Kaingang', biome: 'Mata de araucárias', val: 2 },
    { id: 'SP', name: 'São Paulo', reg: 'SE', c: 3, r: 4, ref: 'Guarani', biome: 'Mata Atlântica e cerrado', val: 3 },
    { id: 'RJ', name: 'Rio de Janeiro', reg: 'SE', c: 4, r: 4, ref: 'Tupinambá', biome: 'Mata Atlântica e litoral', val: 2 },
    { id: 'ES', name: 'Espírito Santo', reg: 'SE', c: 5, r: 4, ref: 'Tupiniquim', biome: 'Mata Atlântica e litoral', val: 1 },
    { id: 'SC', name: 'Santa Catarina', reg: 'S', c: 2, r: 5, ref: 'Xokleng', biome: 'Mata Atlântica e araucárias', val: 2 },
    { id: 'RS', name: 'Rio Grande do Sul', reg: 'S', c: 2, r: 6, ref: 'Kaingang', biome: 'Pampa e mata de araucárias', val: 2 }
  ];
  /* territorio inicial de cada povo jogavel */
  D.HOME = { guarani: 'SP', tupinamba: 'RJ', pataxo: 'BA', munduruku: 'PA' };
  D.MAP = { exploreCost: { shell: 2 }, relCost: 3, grid: { cols: 8, rows: 7 }, unlockIdx: 3 }; // relCost = colares por ponto de riqueza; unlockIdx = missao cujo fim libera o mapa (Capitulo IV)

  /* ---------- exercito e conquista (Etapa 08) ---------- */
  D.UNITS = [
    { id: 'lanc', name: 'Lanceiros', icon: 'spear', atk: 6, def: 8, hp: 30, cost: { wood: 4, stone: 2, berry: 4 }, desc: 'Linha de frente: resistentes e baratos.' },
    { id: 'arq', name: 'Arqueiros', icon: 'rod', atk: 10, def: 3, hp: 18, cost: { wood: 5, stone: 1, berry: 4 }, desc: 'Muito dano, pouca defesa.' },
    { id: 'clav', name: 'Guerreiros de clava', icon: 'sword', atk: 9, def: 6, hp: 28, cost: { wood: 3, stone: 4, meat: 2 }, desc: 'Equilibrados e fortes no corpo a corpo.' }
  ];
  D.ARMY = { baseCap: 8, capPerLand: 4, capPerCamp: 2, rounds: 12, defSoak: 0.15, techAtk: 0.15, lootPerVal: 5 };
  /* forca do defensor de um territorio: cresce com a riqueza e com a distancia ao seu territorio inicial */
  /* economia (Etapa 09): manutencao do exercito e producao dos territorios conquistados */
  D.ECON = { upkeepUnits: 3, upkeepShell: 1, good: { N: 'berry', NE: 'manioc', CO: 'meat', SE: 'stone', S: 'wood' }, goodPerVal: 2 };
  /* dinastia, eventos e vitoria (Etapas 10 e 11) */
  D.DYN = { heirCost: { shell: 20, manioc: 10 }, maxHeirs: 3, heirPrestige: 1, eventChance: 0.3 };
  D.MARRY = { names: { itamar: 'Moema', tuira: 'Iara', tibirica: 'Janaína', potira: 'Ubiratã' }, cost: { shell: 12, manioc: 8 }, prest: 12, rep: 6, extraHeirs: 1, dailyPrest: 1 };
  D.GOALS = [
    { id: 'land', t: 'Dominar 8 territórios (conquistados + aliados)', need: 8 },
    { id: 'prest', t: 'Alcançar 120 de prestígio', need: 120 },
    { id: 'heirs', t: 'Ter 2 herdeiros', need: 2 },
    { id: 'techs', t: 'Dominar as 5 tecnologias', need: 5 }
  ];
  D.EVENTS = [
    { id: 'merc', name: 'Mercador viajante', text: 'Um mercador oferece 6 mandioca por 4 colares de conchas.', a: { t: 'Aceitar', cost: { shell: 4 }, gain: { manioc: 6 } }, b: { t: 'Recusar' } },
    { id: 'seca', name: 'Seca', text: 'A seca castiga a região. Você pode racionar os estoques (-4 mandioca) para manter o povo unido, ou ignorar e perder reputação.', a: { t: 'Racionar', cost: { manioc: 4 }, rep: 2 }, b: { t: 'Ignorar', rep: -3 } },
    { id: 'cheia', name: 'Cheia fértil', text: 'O rio deixou a terra fértil. Aproveitar rende comida e madeira.', a: { t: 'Aproveitar', gain: { manioc: 5, wood: 6 } }, b: { t: 'Deixar' } },
    { id: 'festa', name: 'Festa da colheita', text: 'O povo pede uma festa (-5 colares). Eleva a reputação e o prestígio.', a: { t: 'Fazer a festa', cost: { shell: 5 }, rep: 5, prest: 3 }, b: { t: 'Adiar', rep: -1 } },
    { id: 'viajante', name: 'Viajante ferido', text: 'Um viajante ferido pede abrigo e comida (-2 carne).', a: { t: 'Ajudar', cost: { meat: 2 }, rep: 3, gain: { shell: 6 } }, b: { t: 'Seguir viagem' } },
    { id: 'pedra', name: 'Veio de pedra', text: 'Seus batedores encontram um bom veio de pedra.', a: { t: 'Explorar', gain: { stone: 10 } }, b: { t: 'Ignorar' } }
  ];
  D.enemyOf = function (val, dist) { return { hp: 80 + 60 * val + 40 * dist, atk: 12 + 8 * val + 6 * dist, def: 6 + 4 * val + 3 * dist }; };

  /* ---------- tecnologias (pesquisadas na Casa do Conselho) e eras ---------- */
  D.TECHS = [
    { id: 'agri', name: 'Roça aprimorada', cost: { shell: 4, wood: 10 }, desc: 'Cultivo 30% mais rápido e +1 mandioca por colheita.' },
    { id: 'armas', name: 'Armas de osso', cost: { shell: 5, stone: 10 }, desc: '+3 de dano para você e +4 para os guerreiros.' },
    { id: 'ervas', name: 'Ervas medicinais', cost: { shell: 5, berry: 10 }, desc: 'Regeneração de vida 60% maior e +10 de vida máxima.' },
    { id: 'comercio', name: 'Rotas de troca', cost: { shell: 6, manioc: 5 }, desc: '+20% nas vendas e +1 colar de tributo por aliado por dia.' },
    { id: 'lideranca', name: 'Conselho de anciãos', cost: { shell: 8, wood: 20 }, desc: '+2 vagas de trabalhadores e +2 de guerreiros.' }
  ];
  D.ERAS = ['Era da Sobrevivência', 'Era da Comunidade', 'Era dos Guerreiros', 'Era das Alianças', 'Era do Conhecimento', 'Era das Civilizações', 'Era dos Caminhos', 'Era das Linhagens', 'Era da Resistência', 'Era da União', 'Era da Ascensão'];

  /* ---------- povos vizinhos, presentes e comercio ---------- */
  D.TRIBES = [
    { id: 'itamar', name: 'Cacique Itamar', tribe: 'Povo do Alto Rio', x: 42, z: -34, cloth: [200, 150, 40], skin: 1 },
    { id: 'tuira', name: 'Cacique Tuíra', tribe: 'Povo da Serra', x: -46, z: 38, cloth: [70, 90, 160], skin: 2 },
    { id: 'tibirica', name: 'Cacique Tibiriçá', tribe: 'Povo do Cerrado', x: -102, z: -96, cloth: [190, 120, 50], skin: 3, ring: true },
    { id: 'potira', name: 'Cacique Potira', tribe: 'Povo da Várzea', x: 104, z: 94, cloth: [60, 140, 110], skin: 1, ring: true }
  ];
  D.GIFTS = [
    { item: 'manioc', n: 4, rel: 14 }, { item: 'grilled', n: 3, rel: 14 }, { item: 'cooked', n: 3, rel: 14 },
    { item: 'berry', n: 8, rel: 10 }, { item: 'wood', n: 12, rel: 8 }
  ];
  D.SELL = [
    { item: 'wood', n: 10, shells: 4 }, { item: 'stone', n: 8, shells: 4 }, { item: 'manioc', n: 4, shells: 5 },
    { item: 'grilled', n: 3, shells: 4 }, { item: 'meat', n: 4, shells: 3 }
  ];
  D.BUY = [
    { item: 'seed', n: 3, cost: 3 }, { item: 'cooked', n: 3, cost: 5 }, { item: 'berry', n: 8, cost: 3 }
  ];
  D.ALLY_REL = 60;        // relacao minima para propor alianca
  D.ALLY_COST = 8;        // colares de conchas
  D.ALLY_TRIBUTE = 2;     // colares por dia por aliado

  /* ---------- guerreiros e invasores ---------- */
  D.WARRIOR_COST = { wood: 6, stone: 4 };
  D.WARRIOR_MAX = 6; // 3 por campo de treino, ate este limite
  D.WARRIOR_NAMES = ['Aruã', 'Potira', 'Guaraci', 'Ybirá', 'Anhangá', 'Moema', 'Tibiriçá', 'Jandira'];
  D.RAID = { n: 5, hp: 46, dmg: 5, speed: 2.7, delay: 18 };

  /* ---------- habilidades: 1 ponto por nivel, ate 3 niveis cada ---------- */
  D.SKILL_MAX = 3;
  D.SKILLS = [
    { id: 'lenhador', name: 'Lenhador', icon: 'axe', desc: 'Corta árvores 25% mais rápido por nível.' },
    { id: 'minerador', name: 'Minerador', icon: 'pick', desc: 'Quebra pedras 25% mais rápido por nível.' },
    { id: 'coletor', name: 'Coletor', icon: 'berry', desc: '+1 fruta por colheita e +10% de chance de sementes por nível.' },
    { id: 'cacador', name: 'Caçador', icon: 'spear', desc: '+2 de dano por nível; no nível 3, +1 carne por caça.' },
    { id: 'pescador', name: 'Pescador', icon: 'fish', desc: '+8% de chance de fisgar por nível.' },
    { id: 'lavrador', name: 'Lavrador', icon: 'manioc', desc: '+1 mandioca por colheita e cultivo 15% mais rápido por nível.' },
    { id: 'resistente', name: 'Resistente', icon: 'heart', desc: '+8 de vida máxima por nível.' },
    { id: 'corredor', name: 'Corredor', icon: 'run', desc: 'Corre 4% mais rápido e gasta 20% menos energia por nível.' }
  ];

  /* ---------- trabalhadores da aldeia ---------- */
  D.WORKER_COST = { wood: 8 };
  D.WORKER_MAX = 6; // 2 por moradia pronta, ate este limite
  D.WORKER_TASKS = [
    { id: 'wood', name: 'Lenha', icon: 'axe', desc: 'Corta árvores e leva a madeira ao depósito.' },
    { id: 'stone', name: 'Pedra', icon: 'pick', desc: 'Quebra pedras e leva ao depósito.' },
    { id: 'berry', name: 'Frutas', icon: 'berry', desc: 'Colhe arbustos de frutas (e sementes, às vezes).' },
    { id: 'farm', name: 'Cultivo', icon: 'manioc', desc: 'Colhe a mandioca madura e replanta com sementes do depósito.' }
  ];
  D.WORKER_NAMES = ['Tainá', 'Araci', 'Itaê', 'Moacir', 'Jurema', 'Ubiratã', 'Iara', 'Cauã'];

  D.xpNeeded = function (level) { return Math.round(40 + level * level * 22); };

  /* ---------- icones vetoriais (canvas -> dataURL) ---------- */
  var cache = {};
  function poly(c, pts, fill, stroke) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) { c.lineTo(pts[i], pts[i + 1]); }
    c.closePath(); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
  }
  function circ(c, x, y, r, fill, stroke) {
    c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = fill; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
  }
  function line(c, x0, y0, x1, y1, col, w) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
  }
  var DRAW = {
    wood: function (c) {
      line(c, 12, 44, 50, 22, '#6b4423', 12); line(c, 12, 44, 50, 22, '#a8743c', 8);
      circ(c, 50, 22, 6, '#e0b878', '#6b4423'); circ(c, 50, 22, 2.4, '#b88848');
      line(c, 14, 28, 46, 46, '#6b4423', 12); line(c, 14, 28, 46, 46, '#94643a', 8);
      circ(c, 46, 46, 6, '#e0b878', '#6b4423'); circ(c, 46, 46, 2.4, '#b88848');
    },
    stone: function (c) {
      poly(c, [10, 44, 18, 22, 34, 14, 50, 24, 54, 44, 38, 52], '#8c8f96', '#3c3f46');
      poly(c, [18, 22, 34, 14, 36, 30, 22, 34], '#b6b9c0'); poly(c, [36, 30, 50, 24, 54, 44, 40, 44], '#6c6f76');
    },
    berry: function (c) {
      line(c, 32, 12, 30, 28, '#3b7a3a', 3); poly(c, [32, 14, 46, 10, 40, 22], '#4aa04a');
      circ(c, 22, 40, 11, '#c42b45', '#6e1226'); circ(c, 42, 42, 11, '#d63a54', '#6e1226'); circ(c, 32, 32, 10, '#b3203a', '#6e1226');
      circ(c, 19, 37, 3, 'rgba(255,255,255,.5)'); circ(c, 39, 39, 3, 'rgba(255,255,255,.5)');
    },
    meat: function (c) {
      circ(c, 28, 28, 18, '#b53a2c', '#5e1a12'); circ(c, 22, 22, 6, '#d9715f');
      line(c, 38, 38, 52, 52, '#efe3c8', 7); circ(c, 54, 54, 5, '#efe3c8', '#9c8c6a'); circ(c, 50, 56, 4, '#efe3c8');
    },
    cooked: function (c) {
      circ(c, 28, 28, 18, '#8a4a22', '#3e1e0a'); circ(c, 22, 22, 6, '#c27a42');
      line(c, 38, 38, 52, 52, '#efe3c8', 7); circ(c, 54, 54, 5, '#efe3c8', '#9c8c6a'); circ(c, 50, 56, 4, '#efe3c8');
      line(c, 26, 8, 26, 14, 'rgba(255,255,255,.7)', 3); line(c, 34, 6, 34, 12, 'rgba(255,255,255,.7)', 3);
    },
    axe: function (c) {
      line(c, 14, 54, 44, 14, '#6b4423', 6);
      poly(c, [34, 12, 56, 20, 50, 34, 40, 28], '#9a9ea8', '#3c3f46'); poly(c, [34, 12, 44, 15, 42, 28, 40, 28], '#c4c8d0');
    },
    pick: function (c) {
      line(c, 14, 54, 46, 20, '#6b4423', 6);
      c.beginPath(); c.moveTo(14, 24); c.quadraticCurveTo(38, 8, 58, 30); c.lineWidth = 7; c.strokeStyle = '#7e828c'; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.moveTo(16, 24); c.quadraticCurveTo(38, 11, 56, 30); c.lineWidth = 3; c.strokeStyle = '#b4b8c0'; c.stroke();
    },
    spear: function (c) {
      line(c, 10, 56, 46, 20, '#7a5230', 5); poly(c, [44, 8, 58, 6, 56, 20, 46, 22], '#b9bdc6', '#3c3f46');
    },
    fire: function (c) {
      line(c, 12, 54, 52, 46, '#6b4423', 7); line(c, 14, 46, 50, 54, '#8a5a30', 7);
      poly(c, [32, 6, 46, 26, 50, 40, 40, 50, 24, 50, 14, 40, 20, 26, 26, 30], '#e8641a');
      poly(c, [32, 20, 42, 34, 42, 44, 32, 48, 22, 44, 24, 32], '#f6b52a'); poly(c, [32, 32, 37, 42, 32, 46, 27, 42], '#fff2a0');
    },
    house: function (c) {
      poly(c, [10, 30, 32, 8, 54, 30], '#c9a24a', '#5a4010'); poly(c, [14, 30, 50, 30, 50, 54, 14, 54], '#a8743c', '#4a2c10');
      poly(c, [27, 54, 27, 38, 37, 38, 37, 54], '#3b2410');
    },
    seed: function (c) {
      c.save(); c.translate(22, 40); c.rotate(-0.6); c.beginPath(); c.ellipse(0, 0, 7, 12, 0, 0, 6.2832); c.fillStyle = '#b98a4a'; c.fill(); c.strokeStyle = '#5a3c14'; c.lineWidth = 2; c.stroke(); c.restore();
      c.save(); c.translate(40, 36); c.rotate(0.5); c.beginPath(); c.ellipse(0, 0, 7, 12, 0, 0, 6.2832); c.fillStyle = '#a8763a'; c.fill(); c.strokeStyle = '#5a3c14'; c.lineWidth = 2; c.stroke(); c.restore();
      c.save(); c.translate(32, 20); c.rotate(0.1); c.beginPath(); c.ellipse(0, 0, 6, 10, 0, 0, 6.2832); c.fillStyle = '#c99a58'; c.fill(); c.strokeStyle = '#5a3c14'; c.lineWidth = 2; c.stroke(); c.restore();
    },
    manioc: function (c) {
      poly(c, [10, 30, 46, 14, 56, 22, 20, 44], '#a8794a', '#4e3216'); poly(c, [20, 44, 56, 22, 58, 30, 26, 52], '#d8c49a', '#6b5320');
      line(c, 12, 22, 4, 10, '#3b7a3a', 3); line(c, 14, 20, 20, 6, '#4aa04a', 3); line(c, 16, 22, 30, 8, '#3b7a3a', 3);
    },
    fish: function (c) {
      c.beginPath(); c.ellipse(28, 32, 20, 11, 0, 0, 6.2832); c.fillStyle = '#6f9fbf'; c.fill(); c.strokeStyle = '#2a4a63'; c.lineWidth = 2; c.stroke();
      poly(c, [46, 32, 60, 20, 60, 44], '#5a88a8', '#2a4a63'); circ(c, 16, 29, 3, '#fff', '#222'); line(c, 24, 24, 24, 40, 'rgba(255,255,255,.35)', 2);
    },
    grilled: function (c) {
      c.beginPath(); c.ellipse(28, 32, 20, 11, 0, 0, 6.2832); c.fillStyle = '#c98a3e'; c.fill(); c.strokeStyle = '#5a3210'; c.lineWidth = 2; c.stroke();
      poly(c, [46, 32, 60, 20, 60, 44], '#a8702a', '#5a3210'); circ(c, 16, 29, 3, '#fff', '#222'); line(c, 22, 28, 38, 28, '#6a3c14', 2); line(c, 22, 36, 38, 36, '#6a3c14', 2);
      line(c, 26, 8, 26, 14, 'rgba(255,255,255,.7)', 3); line(c, 34, 6, 34, 12, 'rgba(255,255,255,.7)', 3);
    },
    rod: function (c) {
      line(c, 10, 56, 50, 10, '#7a5230', 4); c.beginPath(); c.moveTo(50, 10); c.quadraticCurveTo(60, 30, 52, 46); c.lineWidth = 1.5; c.strokeStyle = '#ddd'; c.stroke();
      circ(c, 52, 50, 4, '#d44', '#611');
    },
    hoe: function (c) {
      line(c, 14, 56, 44, 12, '#6b4423', 6); poly(c, [38, 8, 58, 18, 54, 28, 38, 20], '#8c8f96', '#3c3f46');
    },
    fence: function (c) {
      line(c, 6, 24, 58, 24, '#a8743c', 6); line(c, 6, 42, 58, 42, '#a8743c', 6);
      poly(c, [10, 14, 18, 14, 18, 56, 10, 56], '#8a5a30', '#4a2c10'); poly(c, [30, 14, 38, 14, 38, 56, 30, 56], '#8a5a30', '#4a2c10'); poly(c, [48, 14, 56, 14, 56, 56, 48, 56], '#8a5a30', '#4a2c10');
    },
    shell: function (c) {
      c.beginPath(); c.ellipse(32, 36, 22, 18, 0, 0, 6.2832); c.fillStyle = '#f1dcc0'; c.fill(); c.strokeStyle = '#8a6a44'; c.lineWidth = 3; c.stroke();
      line(c, 32, 20, 32, 54, '#c9a67a', 2); line(c, 20, 24, 24, 52, '#c9a67a', 2); line(c, 44, 24, 40, 52, '#c9a67a', 2);
      line(c, 12, 54, 20, 58, '#8a6a44', 3); line(c, 52, 54, 44, 58, '#8a6a44', 3);
    },
    heart: function (c) {
      c.beginPath(); c.moveTo(32, 54); c.bezierCurveTo(4, 34, 14, 10, 32, 24); c.bezierCurveTo(50, 10, 60, 34, 32, 54);
      c.fillStyle = '#d63a4a'; c.fill(); c.strokeStyle = '#6e1226'; c.lineWidth = 3; c.stroke();
    },
    drop: function (c) {
      c.beginPath(); c.moveTo(32, 6); c.bezierCurveTo(54, 32, 52, 56, 32, 56); c.bezierCurveTo(12, 56, 10, 32, 32, 6);
      c.fillStyle = '#3d9ad6'; c.fill(); c.strokeStyle = '#17496e'; c.lineWidth = 3; c.stroke(); circ(c, 24, 38, 4, 'rgba(255,255,255,.55)');
    },
    bolt: function (c) {
      poly(c, [36, 4, 14, 36, 30, 36, 24, 60, 50, 26, 34, 26], '#f1c232', '#7a5a08');
    },
    food: function (c) { DRAW.meat(c); },
    star: function (c) {
      poly(c, [32, 4, 40, 24, 60, 24, 44, 38, 50, 58, 32, 46, 14, 58, 20, 38, 4, 24, 24, 24], '#f1c232', '#7a5a08');
    },
    scroll: function (c) {
      poly(c, [12, 12, 52, 12, 52, 52, 12, 52], '#e6d3a1', '#6b4a1a');
      line(c, 20, 24, 44, 24, '#6b4a1a', 3); line(c, 20, 32, 44, 32, '#6b4a1a', 3); line(c, 20, 40, 36, 40, '#6b4a1a', 3);
    },
    bag: function (c) {
      c.beginPath(); c.moveTo(16, 24); c.bezierCurveTo(6, 40, 8, 58, 32, 58); c.bezierCurveTo(56, 58, 58, 40, 48, 24); c.closePath();
      c.fillStyle = '#9a6a38'; c.fill(); c.strokeStyle = '#4a2c10'; c.lineWidth = 3; c.stroke();
      poly(c, [18, 16, 46, 16, 48, 26, 16, 26], '#7a5028', '#4a2c10'); circ(c, 32, 40, 5, '#d4a84a', '#4a2c10');
    },
    hammer: function (c) {
      line(c, 14, 54, 40, 24, '#6b4423', 6); poly(c, [30, 10, 54, 20, 48, 34, 24, 24], '#8c8f96', '#3c3f46');
    },
    gear: function (c) {
      var i, a;
      for (i = 0; i < 8; i++) { a = i * Math.PI / 4; circ(c, 32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20, 6, '#c9a24a'); }
      circ(c, 32, 32, 19, '#c9a24a', '#6b5018'); circ(c, 32, 32, 8, '#2a2118', '#6b5018');
    },
    sword: function (c) {
      line(c, 14, 50, 46, 14, '#c4c8d0', 7); line(c, 14, 50, 46, 14, '#8c8f96', 2); line(c, 8, 44, 24, 56, '#c9a24a', 5); line(c, 10, 54, 6, 58, '#6b4423', 6);
    },
    map: function (c) {
      poly(c, [8, 14, 24, 10, 40, 14, 56, 10, 56, 50, 40, 54, 24, 50, 8, 54], '#e6d3a1', '#6b4a1a');
      line(c, 24, 10, 24, 50, '#6b4a1a', 2); line(c, 40, 14, 40, 54, '#6b4a1a', 2); circ(c, 32, 32, 4, '#c42b45');
    },
    hand: function (c) {
      circ(c, 32, 36, 16, '#d9a878', '#6b4a2a'); circ(c, 20, 18, 5, '#d9a878', '#6b4a2a'); circ(c, 30, 14, 5, '#d9a878', '#6b4a2a'); circ(c, 40, 16, 5, '#d9a878', '#6b4a2a');
    },
    run: function (c) {
      circ(c, 36, 10, 6, '#e8d9b0'); line(c, 36, 16, 30, 36, '#e8d9b0', 7); line(c, 30, 36, 18, 52, '#e8d9b0', 6); line(c, 30, 36, 44, 42, '#e8d9b0', 6);
      line(c, 44, 42, 46, 56, '#e8d9b0', 6); line(c, 34, 22, 48, 28, '#e8d9b0', 5); line(c, 34, 22, 22, 28, '#e8d9b0', 5);
    },
    check: function (c) { line(c, 12, 34, 26, 48, '#6fd46f', 9); line(c, 26, 48, 52, 16, '#6fd46f', 9); },
    cross: function (c) { line(c, 14, 14, 50, 50, '#e46a6a', 9); line(c, 50, 14, 14, 50, '#e46a6a', 9); },
    rotate: function (c) {
      c.beginPath(); c.arc(32, 32, 18, 0.4, 5.4); c.lineWidth = 7; c.strokeStyle = '#e8d9b0'; c.lineCap = 'round'; c.stroke();
      poly(c, [46, 8, 56, 26, 36, 24], '#e8d9b0');
    },
    lock: function (c) {
      c.beginPath(); c.arc(32, 26, 10, Math.PI, 0); c.lineWidth = 5; c.strokeStyle = '#9a9a9a'; c.stroke();
      poly(c, [16, 28, 48, 28, 48, 54, 16, 54], '#7a7a7a', '#3a3a3a');
    },
    talk: function (c) {
      c.beginPath(); c.moveTo(10, 14); c.lineTo(54, 14); c.lineTo(54, 42); c.lineTo(32, 42); c.lineTo(20, 54); c.lineTo(22, 42); c.lineTo(10, 42); c.closePath();
      c.fillStyle = '#e8d9b0'; c.fill(); c.strokeStyle = '#6b5018'; c.lineWidth = 3; c.stroke();
      circ(c, 22, 28, 3, '#6b5018'); circ(c, 32, 28, 3, '#6b5018'); circ(c, 42, 28, 3, '#6b5018');
    },
    bed: function (c) {
      poly(c, [8, 34, 56, 34, 56, 48, 8, 48], '#a8743c', '#4a2c10'); poly(c, [8, 26, 28, 26, 28, 36, 8, 36], '#e8d9b0', '#6b5018'); poly(c, [28, 30, 56, 30, 56, 36, 28, 36], '#b53a2c');
      line(c, 10, 48, 10, 56, '#4a2c10', 4); line(c, 54, 48, 54, 56, '#4a2c10', 4);
    }
  };
  D.icon = function (name) {
    if (cache[name]) { return cache[name]; }
    var fn = DRAW[name];
    var cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    var c = cv.getContext('2d');
    if (fn) { try { fn(c); } catch (e) { /* icone opcional */ } }
    var url = '';
    try { url = cv.toDataURL('image/png'); } catch (e2) { url = ''; }
    cache[name] = url;
    return url;
  };
  D.iconImg = function (name, cls) {
    return '<img class="ico ' + (cls || '') + '" alt="" src="' + D.icon(name) + '">';
  };
})();
