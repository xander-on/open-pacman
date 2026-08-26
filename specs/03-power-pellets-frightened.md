# SPEC 03 — Power pellets y modo frightened

> **Status:** Aprovado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-08-26
> **Objective:** Agregar 4 power pellets al laberinto que, al ser comidas, activan el modo frightened (~7s) donde Pac-Man puede comer fantasmas por puntos crecientes y los ojos de los fantasmas comidos regresan al pen.

## Scope

**In:**

- Agregar tile de power pellet (valor `4`) al sistema de tiles de `maze.js`.
- Colocar 4 power pellets en las esquinas del laberinto: (1,3), (26,3), (1,23), (26,23).
- Contar power pellets en `createGame` y restarlos al comerlos.
- Agregar estado de frightened al juego: `frightenedTimer`, `eatMultiplier`, `frightenedActive`.
- Agregar estado por fantasma: `frightened` (boolean), `eaten` (boolean).
- Al comer un power pellet: activar modo frightened, invertir dirección de todos los fantasmas activos (los que ya salieron del pen), reducir velocidad de fantasmas.
- Duración del modo frightened: ~7s (420 frames a 60fps).
- Fantasmas en modo frightened se mueven de forma aleatoria (no persiguen).
- Colisión con fantasma frightened: Pac-Man lo come, suma puntos crecientes (200, 400, 800, 1600) y el fantasma pasa a estado `eaten`.
- Fantasmas en estado `eaten`: solo se ven los ojos, se mueven rápido de regreso al pen, al llegar reaparecen en su posición de spawn.
- Parpadeo de advertencia: ~2s antes de que acabe el frightened, los fantasmas alternan azul/blanco.
- Power pellets parpadean (alternan visible/invisible) como en el original.
- Power pellets son más grandes que los dots normales.
- Cambiar color de fantasmas a azul (#2121de) cuando están frightened.
- Ocultar ojos de fantasmas comidos (solo se ven los ojos flotando).
- Puntaje por fantasma comido se muestra brevemente en la posición donde fue comido (flyout text).

**Fuera de alcance (specs futuros):**

- Modo scatter (fantasmas dispersándose a sus esquinas).
- Velocidades diferenciadas por fantasma o por nivel.
- Sistema de niveles con dificultad creciente.
- Cambio de velocidad de frightened por nivel (en el original se reduce cada nivel).
- Frutas bonus.
- Animaciones de fantasmas (ojos con movimiento fluido, transiciones).

## Data model

```js
// maze.js — Nuevo tile value para power pellet
// parseTile: '.' = 2 (dot), 'O' = 4 (power pellet)

// MAZE_STR — Power pellets en las 4 esquinas (fila 3: col 1 y 26, fila 23: col 1 y 26)
// Fila 3:  '#O####.#####.##.#####.####O#'
// Fila 23: '#O...##................##...O#'

// game.js — Estado de frightened (se agrega al objeto game)
const game = {
  // ... campos existentes ...
  dotsRemaining: 240,       // solo dots normales (sin power pellets)
  powerPelletsRemaining: 4, // power pellets que quedan
  frightenedTimer: 0,        // frames restantes del modo frightened (0 = inactivo)
  frightenedActive: false,   // true cuando el modo frightened está activo
  eatMultiplier: 0,          // cuántos fantasmas se han comido en este frightened (0-4)
  FRIGHTENED_DURATION: 420,  // ~7s a 60fps
  FRIGHTENED_SPEED: 0.08,    // velocidad reducida de fantasmas frightened
  FRIGHTENED_RESTORE_SPEED: 0.15, // velocidad de ojos regresando al pen
  GHOST_EAT_SCORES: [200, 400, 800, 1600], // puntos por fantasma comido en orden
};

// game.js — Estado por fantasma (se agrega al objeto ghost)
const ghost = {
  // ... campos existentes ...
  kind: 'blinky',
  frightened: false,   // está en modo frightened
  eaten: false,        // fue comido, solo ojos regresando al pen
};
```

Conventions:

- `frightenedTimer` se decrementa en 1 cada frame. Cuando llega a 0, el modo frightened termina.
- `eatMultiplier` se incrementa cada vez que Pac-Man come un fantasma durante un solo frightened. Se resetea a 0 cuando el frightened termina.
- Un fantasma `eaten` se mueve a `FRIGHTENED_RESTORE_SPEED` y solo dibuja los ojos.
- Un fantasma `frightened` se mueve a `FRIGHTENED_SPEED` y toma decisiones aleatorias en cada intersección.

## Implementation plan

1. **Agregar tile de power pellet a maze.js.** Modificar `parseTile` para que `'O'` se parsee como `4`. Agregar los 4 power pellets en `MAZE_STR` en las posiciones (1,3), (26,3), (1,23), (26,23). Verificar que el laberinto carga sin errores y que se ven4 puntos grandes en las esquinas.
2. **Contar power pellets en createGame.** En `game.js`, contar power pellets (tile `4`) durante la inicialización de `grid`. Agregar `powerPelletsRemaining: 4` al objeto game. Verificar que el conteo es correcto.
3. **Agregar estado de frightened al game y a cada fantasma.** Inicializar `frightenedTimer: 0`, `frightenedActive: false`, `eatMultiplier: 0`. Agregar `frightened: false` y `eaten: false` a cada objeto ghost en `GHOST_STARTS.map`. Verificar que el juego carga sin errores.
4. **Implementar activación de frightened al comer power pellet.** En `movePacman`, detectar cuando Pac-Man come un tile `4`: marcar como `0`, restar de `powerPelletsRemaining`, sumar puntos (50), activar `frightenedActive`, setear `frightenedTimer` a `FRIGHTENED_DURATION`, resetear `eatMultiplier` a 0, y marcar todos los fantasmas activos (index < `ghostsReleased`) como `frightened: true`. Invertir dirección de cada fantasma frightened. Verificar que al comer un power pellet los fantasmas cambian de dirección.
5. **Implementar comportamiento de fantasmas frightened.** En `decideGhost`, si el fantasma es `frightened`, elegir dirección aleatoria (no persecución). En `moveGhost`, si el fantasma es `frightened`, usar `FRIGHTENED_SPEED` en lugar de `GHOST_SPEED`. Verificar que los fantasmas frightened se mueven lento y de forma errática.
6. **Implementar colisión con fantasma frightened.** En `update`, modificar la lógica de colisión: si el fantasma es `frightened`, en lugar de restar vida, marcar el fantasma como `eaten: true` y `frightened: false`, sumar puntos según `GHOST_EAT_SCORES[eatMultiplier]`, incrementar `eatMultiplier`. Verificar que Pac-Man puede comer fantasmas frightened sin perder vida.
7. **Implementar regreso de ojos al pen.** En `moveGhost`, si el fantasma es `eaten`, usar `FRIGHTENED_RESTORE_SPEED` y targeting directo a la posición del pen (13,13 o 14,13). Cuando el fantasma llega a la puerta del pen (fila 12, cols 13-14), marcar como `eaten: false`, `frightened: false`, y reposicionar en su posición de spawn. Verificar que los ojos regresan al pen y el fantasma reaparece.
8. **Implementar decremento de frightenedTimer y fin de frightened.** En `update`, si `frightenedActive`, decrementar `frightenedTimer`. Cuando llega a 0, setear `frightenedActive: false`, marcar todos los fantasmas como `frightened: false` (excepto los que ya están `eaten`). Resetear `eatMultiplier` a 0. Verificar que los fantasmas vuelven a su comportamiento normal tras ~7s.
9. **Renderizar power pellets parpadeantes.** En `render.js`, crear función `drawPowerPellets` que dibuje tiles `4` como círculos grandes (~6px radio) que parpadean (alternan opacidad cada ~15 frames). Verificar que los power pellets parpadean.
10. **Renderizar fantasmas frightened (azul) y parpadeo de advertencia.** En `drawGhost`, si el fantasma es `frightened`, dibujarlo en azul (#2121de) sin ojos. Si `frightenedTimer < 120` (~2s), alternar entre azul y blanco cada ~15 frames. Verificar que los fantasmas se ven azules y parpadean antes de acabar el efecto.
11. **Renderizar ojos de fantasma comido.** En `drawGhost`, si el fantasma es `eaten`, dibujar solo los ojos (sin cuerpo) moviéndose hacia el pen. Verificar que solo se ven ojos flotando.
12. **Mostrar flyout de puntos al comer fantasma.** En `render.js` (o `game.js`), agregar un objeto de flyout text que muestre los puntos (200, 400, 800, 1600) en la posición donde se comió al fantasma, visible por ~1s. Verificar que aparece el texto de puntos al comer un fantasma.
13. **Reset de frightened al morir.** En `resetPositions`, resetear `frightenedTimer: 0`, `frightenedActive: false`, `eatMultiplier: 0`. Resetear todos los fantasmas: `frightened: false`, `eaten: false`. Verificar que al perder una vida se pierde el modo frightened.

## Acceptance criteria

- [ ] El juego carga sin errores en consola.
- [ ] Se ven4 power pellets grandes parpadeantes en las esquinas del laberinto.
- [ ] Al comer un power pellet, se activa el modo frightened.
- [ ] Los fantasmas cambian a color azul cuando el modo frightened está activo.
- [ ] Los fantasmas se mueven de forma errática y lenta durante el frightened.
- [ ] Pac-Man puede comer fantasmas frightened sin perder vida.
- [ ] Al comer un fantasma, aparece un flyout con los puntos (200, 400, 800 o 1600).
- [ ] Al comer un fantasma, solo se ven los ojos regresando al pen.
- [ ] Los ojos llegan al pen y el fantasma reaparece en su posición de spawn.
- [ ] ~2s antes de que acabe el frightened, los fantasmas parpadean azul/blanco.
- [ ] El modo frightened dura ~7s y luego los fantasmas vuelven a su comportamiento normal.
- [ ] Al comer los4 power pellets, no quedan más power pellets en el laberinto.
- [ ] Al perder una vida, se pierde el modo frightened y todos los fantasmas regresan al pen en estado normal.
- [ ] El puntaje por comer fantasmas es creciente: 200, 400, 800, 1600 por cada fantasma en un mismo frightened.
- [ ] Ningún fantasma se atasca al regresar al pen como ojos.

## Decisions

- **Sí:** Tile `4` para power pellets (separado de dot `2`). Permite distinguir visualmente y dar diferentes puntos sin hardcodear posiciones.
- **Sí:** 4 power pellets en las esquinas clásicas. Fiel al nivel 1 original.
- **Sí:** Ojos regresan al pen después de ser comidos. Fiel al original, agrega profundidad táctica.
- **Sí:** Parpadeo de advertencia (~2s antes). Fiel al original, da feedback visual al jugador.
- **Sí:** Puntos crecientes (200-400-800-1600). Incentivo táctico, fiel al original.
- **Sí:** Flyout de puntos al comer fantasma. Feedback inmediato del puntaje.
- **Sí:** Fantasmas frightened se mueven de forma aleatoria. Comportamiento errático, fiel al original.
- **Sí:** Velocidad reducida de frightened (0.08) y restauración de ojos rápida (0.15). Da tiempo al jugador pero no eterno.
- **No:** Modo scatter. Requiere timer y estados que van en otro spec.
- **No:** Velocidades diferenciadas por nivel. Simplificación, se puede agregar después.
- **No:** Frutas bonus. Feature separada.
- **No:** Cambio de duración de frightened por nivel. Simplificación inicial.

## Risks

| Riesgo | Mitigación |
|--------|------------|
| Fantasmas frightened pueden atascarse en el pen al regresar como ojos | Targeting directo a la puerta del pen (13,12) antes de entrar. Verificar que `canMove` permite ojos pasar por la puerta. |
| El modo frightened puede dejar fantasmas en estado inconsistente al morir | `resetPositions` limpia todos los estados: `frightened`, `eaten`, timers. Verificar que no quedan fantasmas azules tras reiniciar. |
| Power pellets pueden generar paths no intencionados | Las posiciones (1,3), (26,3), (1,23), (26,23) son esquinas transitables en el laberinto original. Verificar que no se crean atajos. |
| Flyout text puede acumularse si se comen varios fantasmas rápido | Cada flyout tiene posición propia y se renderiza por separado. No hay superposición de textos. |
| Parpadeo de advertencia puede no ser visible si el jugador está lejos del fantasma | El parpadeo dura ~2s (120 frames), suficiente para que sea perceptible sin importar la posición. |

## Qué **no** está en este spec

- Modo scatter con esquinas fijas.
- Velocidades diferenciadas por fantasma o nivel.
- Sistema de niveles con dificultad creciente.
- Frutas bonus.
- Cambio de duración de frightened por nivel.
- Animaciones de fantasmas (transiciones fluidas, ojos animados).
