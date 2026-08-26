# SPEC 02 — Escape de fantasmas del pen

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-08-26
> **Objective:** Los fantasmas arrancan dentro del pen y salen uno a uno mediante un release escalonado con intervalos de ~1-2s, usando un camino abierto en el laberinto.

## Scope

**In:**

- Modificar el laberinto para abrir una abertura en el techo del pen (fila 12, columnas 13-14: pared → vacío) que conecte el interior del pen con la puerta.
- Agregar estado de release al juego: `ghostsReleased` (contador) y `ghostReleaseTimer` (temporizador).
- Implementar lógica de release escalonado: el primer fantasma sale rápido (~0.5s), los demás con intervalos de ~1-2s.
- Los fantasmas dentro del pen son invulnerables: Pac-Man no puede comerlos ni colisiona con ellos hasta que salgan por la puerta.
- Los fantasmas en el pen siguen moviéndose (dan vueltas) mientras esperan su turno de salida.

**Fuera de alcance (specs futuros):**

- Modo scatter (fantasmas dispersándose a sus esquinas).
- Velocidades diferenciadas por fantasma o por nivel.
- Power pellets y modo asustado (frightened).
- Release basado en puntos/pellets comidos (como el original).
- Animaciones de fantasmas.

## Data model

```js
// game.js — Estado de release de fantasmas (se agrega al objeto game)
const game = {
  // ... campos existentes ...
  ghostsReleased: 0,        // cuántos fantasmas han salido del pen
  ghostReleaseTimer: 0,     // frames desde la última liberación
  GHOST_RELEASE_INTERVAL: 72, // ~1.2s a 60fps (72 frames)
  GHOST_RELEASE_FIRST: 30,    // ~0.5s para el primer fantasma
};
```

No se introducen nuevas estructuras de datos. Se reutiliza el array `game.ghosts` y se agrega un contador y un timer al objeto game.

## Implementation plan

1. **Abrir el techo del pen en maze.js.** En `MAZE_STR`, fila 12, cambiar columnas 13 y 14 de `#` a espacio. Esto crea un camino vertical desde el interior del pen (fila 13) hasta la puerta (ya existente en fila 12). Verificar que el laberinto carga sin errores y que se ve la abertura.
2. **Agregar estado de release a createGame.** Inicializar `ghostsReleased: 0` y `ghostReleaseTimer: 0`. Definir constantes `GHOST_RELEASE_INTERVAL` y `GHOST_RELEASE_FIRST`. Verificar que el juego carga sin errores.
3. **Implementar lógica de release en update.** Si `ghostsReleased < 4`, incrementar `ghostReleaseTimer`. Cuando el timer alcanza el umbral (primero `GHOST_RELEASE_FIRST`, luego `GHOST_RELEASE_INTERVAL`), incrementar `ghostsReleased` y resetear el timer. Verificar que los fantasmas salen uno por uno con el timing correcto.
4. **Restringir movimiento a fantasmas no liberados.** En `moveGhost`, si el índice del fantasma es >= `ghostsReleased`, limitar su movimiento al área del pen (no puede cruzar la puerta hacia arriba). Los fantasmas liberados se mueven libremente por todo el mapa. Verificar que solo los fantasmas liberados salen del pen.
5. **Hacer invulnerables a fantasmas en el pen.** En la detección de colisiones de `update`, saltar la colisión para fantasmas cuyo índice es >= `ghostsReleased`. Verificar que Pac-Man puede pasar sobre fantasmas dentro del pen sin perder vida.
6. **Reset del estado de release al morir.** En `resetPositions`, resetear `ghostsReleased` a 0 y `ghostReleaseTimer` a 0. Todos los fantasmas regresan al pen. Verificar que al perder una vida, los fantasmas regresan al pen y el ciclo de release comienza de nuevo.

## Acceptance criteria

- [x] El juego carga sin errores en consola.
- [x] Se ve una abertura en el techo del pen (fila 12, columnas 13-14).
- [x] Los 4 fantasmas arrancan dentro del pen.
- [x] El primer fantasma sale del pen después de ~0.5s.
- [x] Los siguientes fantasmas salen con intervalos de ~1-2s.
- [x] Los fantasmas dentro del pen se mueven (dan vueltas) pero no salen hasta su turno.
- [x] Pac-Man no puede comer fantasmas dentro del pen (invulnerables).
- [x] Pac-Man sí puede comer fantasmas una vez que salieron del pen.
- [x] Al perder una vida, todos los fantasmas regresan al pen y el ciclo de release reinicia.
- [x] Ningún fantasma se atasca al salir del pen.

## Decisions

- **Sí:** Abrir el techo del pen en lugar de mover spawns o hacer puerta permeable. Es la solución más fiel al original y no requiere cambiar la lógica de `canMove`.
- **Sí:** Release rápido (~1-2s intervalo). Juego más dinámico,适合 para un clone casual.
- **Sí:** Invulnerabilidad en el pen. Fiel al original, evita que Pac-Man explote el pen.
- **Sí:** Fantasmas se mueven dentro del pen mientras esperan. Evita que se queden estáticos y se ve más natural.
- **No:** Release basado en puntos/pellets. Requiere un spec separado por complejidad.
- **No:** Modificar `canMove` para que fantasmas pasen por la puerta. El camino abierto en el laberinto es más limpio y no afecta la lógica existente.

## Risks

| Riesgo | Mitigación |
|--------|------------|
| Abrir el techo del pen puede crear paths no intencionados | La abertura es solo 2 celdas (columnas 13-14), simétrica al eje central del mapa. Verificar que no se crean atajos. |
| El timer de release puede no ser preciso a 60fps variable | Usar acumulador de frames. Si el framerate varía, el timing relativo se mantiene. |
| Fantasmas pueden atascarse al salir si `decideGhost` elige dirección incorrecta | Verificar que `decideGhost` prioriza la dirección hacia la puerta cuando el fantasma está en el pen. |

## Qué **no** está en este spec

- Modo scatter con esquinas fijas.
- Velocidades diferenciadas por fantasma o nivel.
- Power pellets y modo asustado.
- Release basado en puntos comidos.
- Animaciones de fantasmas.
- Sistema de niveles con dificultad creciente.
