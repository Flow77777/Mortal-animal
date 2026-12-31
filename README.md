# 🐾 Mortal Animal — Fúria Selvagem

Jogo de luta 2D para celular com **animais humanizados** lutando em uma arena sombria estilo arcade retrô: rounds melhor-de-3, combos, golpes especiais, finalização **ANIMALITY** e um modo escadinha até o **Chefe Sombrio**.

> Baixe o APK pronto na aba **Releases** do GitHub (release `android-v1.1.0`) ou em **Actions → artefato `Mortal-Animal-APK`**.

## 📱 Como instalar no celular

1. Baixe o **`Mortal-Animal.apk`** da [Release android-v1.1.0](https://github.com/Flow77777/Mortal-animal/releases/tag/android-v1.1.0).
2. Toque no arquivo no celular e, se o Android pedir, permita **"instalar de fontes desconhecidas"** (o APK é debug-assinado, só para instalação direta).
3. Abra **Mortal Animal** e boa luta! 🦁🐺

## ⚔️ Os lutadores

| Lutador | Animal | Estilo | Especial |
|---|---|---|---|
| **LEORION** | Leão | O Rei da Selva — força bruta, socos devastadores | 🔥 Rugido de Fogo |
| **LUPUS** | Lobo | Assassino da Noite — garras e velocidade de sombra | 🌙 Garras do Crepúsculo |
| **TIGRA** | Tigresa | A Ninja Listrada — a mais rápida da arena | 🐾 Dança das Garras |
| **KONGOR** | Gorila | O Titã da Montanha — quase indestrutível | 💥 Terremoto Selvagem |

**Modo escadinha:** vença os 3 rivais (2 rounds cada) e enfrente a versão sombria do lutador mais forte. Vença o chefe para virar o **Campeão da Selva** 🏆 (o título fica salvo no aparelho).

## 🥊 Gameplay — luta de verdade, com movimento!

![Soco articulado](docs/gameplay-soco.jpg)

Os lutadores são **esqueletos animados** (quadril, peito, cabeça, cotovelos, punhos, joelhos e pés): o **soco estica o braço**, o **chute estica a perna**, tem ciclo de caminhada, guarda de defesa, reação de impacto, deslize ao apanhar, pulo com pernas dobradas e queda de K.O. — nada de imagem estática deslizando pela tela.

![Chute articulado](docs/gameplay-chute.jpg)

📱 A luta é sempre na **tela DEITADA (paisagem)**: o jogo trava a orientação no celular e mostra um aviso para virar o aparelho em modo retrato.

## 🎮 Controles

**Celular (touch):** `◀ ▶` mover • `⬆` pular • `🛡` defender (segurar) • `👊` soco • `🦵` chute • `🔥` especial (50 de energia)
**PC (teclado):** `A/D` mover • `W`/`Espaço` pular • `S` defender • `J` soco • `K` chute • `L` especial • `P`/`Esc` pausar

Dica: a luta trava a tela em paisagem automaticamente — é só virar o celular.

## 🎨 Arte e design (Canva)

- Personagens, arena e arte de menu foram produzidos em alta resolução digital (`art-src/`) e recortados com transparência por `tools/process_art.py` (chroma-key sobre fundo magenta).
- Os arquivos finais ficam em `www/assets/img/` e o ícone/splash do app são gerados por `tools/make_android_assets.py`.
- **No Canva** (conta do autor): pasta **"Mortal Animal — Arte do Jogo"** com os designs editáveis:
  - [Tela inicial (menu)](https://www.canva.com/design/DAHfTamOwtw/view) • [Arena de luta](https://www.canva.com/design/DAHfTRHTe_A/view)
  - [Leorion — Rei da Selva](https://www.canva.com/design/DAHfTQhUlZQ/view) • [Lupus — Assassino da Noite](https://www.canva.com/design/DAHfTXBrYBU/view)
  - [Tigra — Ninja Listrada](https://www.canva.com/design/DAHfTXxoiYY/view) • [Kongor — Titã da Montanha](https://www.canva.com/design/DAHfTZlU4hs/view)

## 🛠️ Tecnologias

- **Jogo:** HTML5 + CSS + JavaScript puro (Canvas 2D) — roda no navegador e no WebView.
- **App Android:** [Capacitor](https://capacitorjs.com/) (`com.mortalanimal.game`), projeto em `android/`.
- **Compilação do APK:** GitHub Actions (`.github/workflows/build-apk.yml`) — JDK 21 + Android SDK 35, publica o APK na Release automaticamente a cada execução.

### Compilar o APK você mesmo

**Pelo GitHub (recomendado):** aba **Actions → Build APK → Run workflow** (ou qualquer push nesta branch). Ao final, baixe o artefato `Mortal-Animal-APK` ou o APK da Release `android-v1.1.0`.

**Localmente:**
```bash
npm ci
npx cap sync android
cd android && ./gradlew assembleDebug   # APK em android/app/build/outputs/apk/debug/
```

**Rodar a versão web (sem APK):**
```bash
python3 -m http.server 8000 --directory www
# abra http://localhost:8000
```

## 📁 Estrutura

```
www/                 jogo web (index.html, css/, js/game.js, assets/img/)
art-src/             artes originais em alta (personagens, arena, keyart)
tools/               scripts de recorte das artes e assets Android
android/             projeto Android gerado pelo Capacitor
.github/workflows/   build do APK + publicação na Release
capacitor.config.json
```

## 📝 Notas

- Obra de fã, feita com personagens originais. Não é afiliada a Mortal Kombat/Warner Bros.
- Sons são sintetizados via WebAudio (nenhum arquivo de áudio é necessário).
- Progresso (campeão) e preferência de som ficam no `localStorage` do aparelho.

**LUTEM!** ⚔️
