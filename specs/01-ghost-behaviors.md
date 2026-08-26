# SPEC 01 — Comportamientos de los 4 fantasmas clásicos

> **Status:** Aprobado
> **Depends on:** —
> **Date:** 2026-08-26
> **Objective:** Implementar 4 fantasmas con comportamientos de targeting diferenciados siguiendo el patrón clásico de Pac-Man (Blinky, Pinky, Inky, Clyde).

## Scope

**In:**

- Agregar 2 fantasmas nuevos a `GHOST_STARTS` para tener 4 en total.
- Renombrar el tipo `hunter` a `blinky` y `random` a `clyde`.
- Implementar las 4 estrategias de targeting en `decideGhost`:
  - **Blinky:** persigue directamente la posición actual de Pac-Man.
  - **Pinky:** persigue 4 celdas adelante de la dirección de Pac-Man.
  - **Inky:** usa la posición de Blinky relativa a 2 celdas adelante de Pac-Man (doble distancia).
  - **Clyde:** persigue si está lejos (>8 celdas Manhattan), se mueve aleatorio si está cerca.
- Asignar colores visuales a cada fantasma: Blinky=rojo, Pinky=rosa, Inky=cyan, Clyde=naranja.
- Los 4 fantasmas arrancan dentro del pen.

**Fuera de alcance (specs futuros):**

- Power pellets y modo asustado (frightened).
- Modo scatter (fantasmas dispersándose a sus esquinas).
- Velocidades diferenciadas por fantasma o por nivel.
- Animaciones de fantasmas.

## Data model

```js
// maze.js — GHOST_STARTS se expande de 2 a 4
const GHOST_STARTS = [
  { x: 13, y: 13, kind: 'blinky' },
  { x: 14, y: 13, kind: 'pinky' },
  { x: 13, y: 15, kind: 'inky' },
  { x: 14, y: 15, kind: 'clyde' },
];

// game.js — Mapa de colores por tipo
const GHOST_COLORS = {
  blinky: '#ff0000',
  pinky: '#ffb8ff',
  inky: '#00ffff',
  clyde: '#ffb851',
};
```

No se introducen nuevas estructuras de datos. Se reutiliza el objeto ghost existente con su campo `kind`.

## Implementation plan

1. **Expandir GHOST_STARTS en maze.js.** Agregar los 4 fantasmas con posiciones dentro del pen. Verificar que el juego carga sin errores y muestra 4 fantasmas.
2. **Renombrar tipos en game.js.** Cambiar `hunter` → `blinky`, `random` → `clyde`. Actualizar la referencia en `decideGhost` y en `resetPositions` si aplica.
3. **Implementar targeting de Blinky.** Extraer la lógica actual de `hunter` a `blinky`: targeting directo a posición de Pac-Man. Verificar que Blinky persigue agresivamente.
4. **Implementar targeting de Pinky.** Targeting a 4 celdas adelante de la dirección de Pac-Man. Manejar overflow de dirección (arriba = offset negativo en y). Verificar que Pinky intenta emboscar.
5. **Implementar targeting de Inky.** Targeting complejo: calcular punto intermedio (2 celdas adelante de Pac-Man), duplicar la distancia desde Blinky hasta ese punto. Requiere pasar la referencia de Blinky a `decideGhost`. Verificar que Inky flanquea.
6. **Implementar targeting de Clyde.** Persigue si distancia Manhattan > 8, se mueve aleatorio si está <= 8. Verificar que Clyde alterna entre perseguir y huir.
7. **Asignar colores.** Crear mapa `GHOST_COLORS` y usarlo en `drawGhost` para colorear cada fantasma según su `kind`.

## Acceptance criteria

- [ ] El juego carga sin errores en consola.
- [ ] Se ven 4 fantasmas en el laberinto, cada uno de un color diferente.
- [ ] Blinky se dirige siempre hacia la posición actual de Pac-Man.
- [ ] Pinky se dirige a un punto 4 celdas adelante de la dirección de Pac-Man.
- [ ] Inky usa la posición de Blinky para calcular su target (flanqueo).
- [ ] Clyde persigue cuando está lejos (>8 celdas) y se mueve aleatorio cuando está cerca.
- [ ] Los 4 fantasmas arrancan dentro del pen y salen por la puerta.
- [ ] Ningún fantasma se atasca o atraviesa paredes.

## Decisions

- **Sí:** Nombres clásicos (Blinky, Pinky, Inky, Clyde). Identificables y fieles al original.
- **Sí:** Todos a la misma velocidad (`GHOST_SPEED`). La diferenciación viene del comportamiento, no de la velocidad.
- **Sí:** Targeting clásico de Inky con doble distancia desde Blinky. Fiel al original, aunque es más complejo de implementar.
- **No:** Modo scatter. Requiere timer y estados que van en otro spec.
- **No:** Power pellets / frightened. Otro spec.
- **No:** Velocidades diferenciadas. Decisión simplificadora, se puede agregar después.

## Risks

| Riesgo | Mitigación |
|--------|------------|
| Inky necesita referencia a Blinky | Pasar `game.ghosts[0]` (Blinky) a la función de targeting de Inky |
| Pinky puede "ver" a través de paredes con el offset de 4 celdas | El target es una coordenada abstracta, no un raycast — el fantasma camina hacia ahí usando las reglas de movimiento existentes |
| Clyde puede parecer errático en laberinto pequeño | Rango de 8 celdas Manhattan para alternar entre chase/scatter. Ajustar si es necesario |

## Qué **no** está en este spec

- Power pellets y modo asustado.
- Modo scatter con esquinas fijas.
- Velocidades diferenciadas.
- Animaciones de fantasmas.
- Sistema de niveles con dificultad creciente.
