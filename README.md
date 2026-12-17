# Street Tuning 3D v5 — Offline Race Edition (APK via GitHub)

Jogo de corrida 3D em **Three.js + Web Audio API + Capacitor**, empacotado com **Vite** para rodar **100% offline** no Android (sem depender de internet para carregar Three.js ou decodificadores Draco).

## Novidades da Versão 5
- **Curvas dinâmicas 3D na pista** com força centrífuga, opções *Retas / Curvas Pro / Curvas Extremas* e alerta lateral de direção (`↰ CURVA ESQUERDA` / `↱ CURVA DIREITA`).
- **Notificações 100% na lateral esquerda** — nada atrapalhando o centro da pista.
- **Qualidade Gráfica HD (Médio / Alto HD / Ultra 6x HD):** texturas procedurais de asfalto em **1024 px**, *bump map* de relevo, poças reflexivas, feixes de farol noturnos, luz de freio dinâmica e flashes de *backfire* no escapamento.
- **Carros 3D esculpidos (`ExtrudeGeometry`):** carrocerias aerodinâmicas com capô chanfrado, vidros com *clearcoat*, retrovisores, splitter, difusor, escapamento duplo cromado, discos e pinças de freio nas rodas de 5 raios — além de 3 slots `.glb` e importação direto do celular.
- **Som de motor aprimorado (Web Audio API):** 3 camadas de síntese com timbre específico por categoria (JDM, Muscle V8 grave, Hypercar/F1 agudo, Cyber), assobio do turbo escalando com o upgrade e estouros de escapamento (*backfire*).
- **Oficina de Peças, Loja de Moedas e Código VIP:**
  - Upgrades de Nível 1 a 5 para **Motor**, **Turbo**, **Nitro** e **Pneus**.
  - Prêmios em dinheiro por posição no pódio, dificuldade, raspões e recordes.
  - Pacotes de moedas offline + campo **Resgatar Código VIP** (`33554466` credita **+$10.000** imediatamente).
- **8 Cidades, 6 Layouts de Pista, 4 Dificuldades e Modo Corrida vs. 5 Rivais IA** (além do Passeio Livre com Velocidade Infinita).

## Como gerar o APK 100% offline pelo GitHub (Passo a passo)
1. Extraia este `.zip` e suba **todos os arquivos e pastas** (incluindo a pasta oculta `.github/workflows/build-apk.yml`) para a raiz do seu repositório no GitHub (branch `main`).
2. *(Opcional)* Se quiser embutir seus carros `.glb` no APK, coloque `carro1.glb`, `carro2.glb` e `carro3.glb` dentro de `public/assets/` antes do envio.
3. No GitHub, abra a aba **Actions** do repositório.
4. O workflow **Build Android APK (100% Offline)** iniciará automaticamente (ou clique em **Run workflow**).
5. Aguarde de 3 a 5 minutos até ficar verde ✅, abra a execução concluída e role até **Artifacts**.
6. Clique em **Street-Tuning-3D-v5-Offline-APK** para baixar o `.zip` contendo o `app-debug.apk`.
7. Transfira o `app-debug.apk` para o celular e instale normalmente.
