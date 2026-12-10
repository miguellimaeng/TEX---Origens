# Compatibilidade

## O que foi comprovado (automatizado, Chromium moderno)
- Sintaxe 100 % ES5 em todos os scripts (`acorn --ecma5`).
- Nenhuma API pós-ES5 usada (busca por `includes`, `Promise`, `=>`, `fetch`, `Map`, etc.).
- Os 15 critérios de aceitação (teclado/mouse) e a bateria de toque (12 testes via eventos `touch` reais, viewport 667×375) passam.
- Os três perfis gráficos renderizam sem erro.

## O que NÃO foi comprovado
- **Nenhum teste foi feito em iPad/iPhone reais, nem em Safari/iOS 10.** Portanto **não se declara compatibilidade com iOS 10.** O que existe é um projeto construído para esse alvo.
- Desempenho (FPS) em hardware antigo.

## Medições de referência (NÃO são do iPad)
Chromium headless com renderização por software, 1024×576 de janela, tempo de desenho de um quadro:

| Perfil | Resolução interna | Faces/quadro | ms/quadro |
|---|---|---|---|
| Legado | 563×316 | ~1 700 | ~4,5 |
| Equilibrado | 870×489 | ~3 100 | ~9,0 |
| Avançado | 1024×576 | ~5 800 | ~16,8 |

Meta para o iPad: **≥ 24 FPS no perfil Legado**. O jogo reduz a resolução dinamicamente se o FPS cair abaixo de 24 por 3 s.

## Roteiro de teste no aparelho (iPad iOS 10 / iPhone 6s)
1. Abrir a URL de teste no Safari. Se a tela inicial aparecer, o JavaScript executou.
2. **Menu → Diagnóstico do dispositivo**: anotar Canvas 2D, WebGL, toque, armazenamento, FPS.
3. No Diagnóstico, tocar nos 8 quadrados: todos devem ficar verdes (prova que botões funcionam).
4. Novo jogo → andar com o joystick, girar a câmera, cortar árvore, coletar pedra.
5. Ajustes → Salvar agora → fechar a aba → reabrir → Continuar.
6. Se algo falhar, a faixa vermelha no topo mostra o erro (arquivo:linha). Fotografar e enviar.

## Salvaguardas já implementadas
Painel de erros na tela · detecção de capacidades · perfil Legado automático em iOS < 13 · resolução dinâmica · fallback de armazenamento · interface de diagnóstico · teste de toque.
