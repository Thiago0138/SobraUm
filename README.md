# Sobra Um (protótipo)
Abrir `index.html` por um servidor local (ex.: `npx serve`). Sem passo de compilação.
- `js/core.js`: números fáceis de afinar em `G.CFG` (entrada, vagas por prova, voto sim/não, aposta máxima, nível dos bots) e a divisão de moedas.
- `js/rounds.js`: as 5 provas (Dentro da luz, Salta a estrela, Bomba às costas, Trava na borda, A prensa) e a cabeça dos bots, sem gráficos. `js/match.js`: a partida, o pote, as apostas e o voto.
- `js/gfx.js`: materiais, texturas feitas por código e pós-processamento. `js/toy.js`: personagens de corpo mole (9 espécies esculpidas por código, ossos, molas, pelo, caras) e a lista `G.SKINS`. `js/view.js`: palco, câmara e cenários. `js/main.js`: ecrãs, pausa, definições, modo de teste e controlos. `js/sound.js`: mistura do som.
- `img/retratos.webp`: retratos das personagens. Se mudares o aspeto de alguma, corre `node tools/portraits.js`.
- No arranque, `warm()` em `js/main.js` compila tudo atrás da barra. Todos os cenários têm o mesmo número de luzes e nada muda esse número a meio: é isso que evita paragens.
- `tools/audio.py`: faz todos os sons e a música por síntese e grava `audio/sfx.js` e `audio/music.js` (precisa de numpy, scipy e ffmpeg). Só é preciso correr se quiseres mudar um som.
- Modo de teste: no menu, "Testar provas". Joga cada prova em separado, sozinho ou com bots, com qualquer personagem, sem gastar moedas.
- `node tests/sim.js 200 0.5`: simula 200 partidas com um jogador de nível 0,5 e confere que nenhuma moeda aparece ou desaparece nos potes.
- `tests/checks.js` e `tests/full.js`: testes no browser (Playwright).

## Vercel
Importar o repositório e carregar em Deploy. É um site estático: não há nada a compilar nem variáveis a definir (`vercel.json` já trata disso).

Os testes no browser precisam de `npm i --no-save playwright`.

`node tests/duel.js press 3 1` mede quanto vale jogar melhor numa só prova.

`vendor/three.bundle.js` é o three.js 0.188 (com RoundedBoxGeometry) junto num só ficheiro.
