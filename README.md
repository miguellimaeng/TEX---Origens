# TEX ORIGINS — A Ascensão das Civilizações

RPG de sobrevivência, construção e estratégia em mundo aberto, ambientado numa história alternativa das Américas
(foco inicial: Brasil). Desenvolvedora: **TEX Engenharia & Inovação**. Idioma: português do Brasil.

> **Estado:** protótipo jogável v0.29 — campanha completa de 10 capítulos com 3 finais, mapa do Brasil, exército, economia, dinastia e vitória, tudo em modo single-player. Telegram e multiplayer ainda **não** foram feitos. Veja `docs/PROGRESSO.md`.
> **Compatibilidade com iPad/iOS 10 NÃO está comprovada** — depende de teste no aparelho real (`docs/COMPATIBILIDADE.md`).

## Como rodar

Não há build nem dependências: são arquivos estáticos (HTML + CSS + JavaScript ES5).

```bash
python3 -m http.server 8765   # na raiz do projeto
# abra http://localhost:8765
```

Qualquer hospedagem estática serve (Vercel, GitHub Pages, Netlify…).

## Controles

| Ação | Toque (celular/tablet) | Computador |
|---|---|---|
| Mover | Joystick virtual (esquerda) | W A S D |
| Correr | Botão **Correr** (liga/desliga) | Shift |
| Câmera | Arrastar a tela · pinça = zoom | Arrastar o mouse · roda = zoom · setas |
| Interagir (cortar, coletar, beber, conversar, construir, acender) | Botão grande **Interagir** (segurar repete) | E (segurar repete) |
| Atacar | Botão **Atacar** | F ou Espaço |
| Construir | Botão **Construir** → escolher → Confirmar/Girar | B · Enter confirma · R gira |
| Inventário / Fabricar / Diário | Botão **Mochila** (abas) | I / C / J |
| Menu e ajustes | Engrenagem | Esc |

## Estrutura

```
index.html            tela única; carrega os scripts em ordem (sem módulos ES)
css/style.css         interface (sem CSS grid, sem variáveis CSS, sem `gap` — compatível com iOS 10)
js/compat.js          polyfills mínimos, detecção de capacidades, painel de erros, armazenamento seguro, Telegram (condicional)
js/render.js          renderizador 3D low-poly sobre Canvas 2D (projeção em perspectiva, malhas, iluminação, névoa)
js/world.js           terreno, rio, geração procedural determinística, grade espacial
js/data.js            itens, receitas, construções, missões, povos, classes, ícones vetoriais (dados separados da lógica)
js/game.js            estado, sobrevivência, coleta, construção, missões, combate, IA, salvamento
js/scene.js           desenho do mundo: terreno, vegetação, personagens articulados, dia/noite, perfis gráficos
js/ui.js              HUD, menus, diálogos, minimapa, entrada (toque/teclado/mouse), laço principal
tests/                testes automatizados (Playwright): acceptance, touch, systems, capítulos II–X, mapa, exército, economia, dinastia
docs/                 decisões técnicas, compatibilidade, licenças, cultura, progresso
```

## Testes automatizados

Requer Node + Playwright (Chromium). Com o servidor local rodando:

```bash
node tests/acceptance.js ./out   # 15 critérios de aceitação com teclado/mouse reais
node tests/touch.js ./out        # critério 15: toque real (CDP) em viewport de iPhone 6s horizontal
node tests/systems.js ./out      # combate, culinária, NPCs, salvamento resiliente, perfis gráficos
for f in js/*.js; do npx acorn --ecma5 --silent "$f"; done   # garante sintaxe ES5 pura
```

Os demais arquivos de `tests/` seguem o mesmo uso. Estes testes rodam em Chromium moderno: **não substituem teste em iPad/iPhone reais.**
