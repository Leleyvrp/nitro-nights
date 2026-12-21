# Nitro Nights

Corrida de rua em 3D na madrugada, direto no navegador. Feito com Three.js, sem build e sem servidor.

## Como jogar

- **W / S** acelera e freia, **A / D** vira, **Espaço** freio de mão, **Shift** nitro
- **Q / E** troca a marcha na arrancada
- **C** troca a câmera, **P** pausa, **R** recomeça
- Controle de Xbox e PlayStation também funciona

## Modos

Circuito, Ponta a ponta, Resistência, Drift e Arrancada (402 m com troca de marcha manual).

- **Modo recorde:** os rivais viram fantasmas. Ganha metade do prêmio, mas bater o seu recorde paga o dobro.
- **Com amigos:** um cria a sala e passa o código de 4 letras; os outros entram com o código. A conexão é direta entre os navegadores (PeerJS), sem servidor próprio.
- Garagem com 9 carros, peças, ajuste, 20 pinturas e 5 desenhos. O progresso fica salvo no navegador.

## Rodar localmente

Qualquer servidor estático serve, por exemplo:

```
python -m http.server 8000
```

e abra http://localhost:8000.

## Publicar

O jogo é só arquivos estáticos: funciona no GitHub Pages (Settings → Pages → branch `main`, pasta raiz) ou em qualquer hospedagem.

## Créditos

Veja [sons/CREDITOS.txt](sons/CREDITOS.txt). Sons de motor e trilha sonora são CC0.
