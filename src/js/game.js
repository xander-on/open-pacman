// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const GHOST_RELEASE_FIRST = 30;    // ~0.5s para el primer fantasma
const GHOST_RELEASE_INTERVAL = 72; // ~1.2s entre cada fantasma
const FRIGHTENED_DURATION = 420;   // ~7s a 60fps
const FRIGHTENED_SPEED = 0.08;     // velocidad reducida de fantasmas frightened
const FRIGHTENED_RESTORE_SPEED = 0.15; // velocidad de ojos regresando al pen
const GHOST_EAT_SCORES = [ 200, 400, 800, 1600 ];

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  let powerPellets = 0;
  for ( const row of grid ) for ( const v of row ) {
    if ( v === 2 ) dots++;
    if ( v === 4 ) powerPellets++;
  }

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    powerPelletsRemaining: powerPellets,
    ghostsReleased: 0,
    ghostReleaseTimer: 0,
    frightenedTimer: 0,
    frightenedActive: false,
    eatMultiplier: 0,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
      frightened: false,
      eaten: false,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Comer power pellet.
    if ( grid[ p.y ][ p.x ] === 4 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 50;
      game.powerPelletsRemaining--;
      game.frightenedActive = true;
      game.frightenedTimer = FRIGHTENED_DURATION;
      game.eatMultiplier = 0;
      // Activar frightened en todos los fantasmas activos e invertir direccion.
      for ( let i = 0; i < game.ghostsReleased; i++ ) {
        const g = game.ghosts[ i ];
        if ( !g.eaten ) {
          g.frightened = true;
          g.dir = OPPOSITE[ g.dir ];
        }
      }
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function decideGhost( game, g ) {
  const grid = game.grid;
  const p = game.pacman;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // Fantasmas frightened eligen direccion aleatoria.
  if ( g.frightened ) {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    return;
  }

  // Fantasmas eaten (ojos) van directo a la puerta del pen.
  if ( g.eaten ) {
    const tx = 13;
    const ty = 12;
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const d = DIRS[ dir ];
      const nx = g.x + d.x;
      const ny = g.y + d.y;
      const dist = Math.abs( nx - tx ) + Math.abs( ny - ty );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    g.dir = best;
    return;
  }

  if ( g.kind === 'blinky' ) {
    const px = Math.round( p.x );
    const py = Math.round( p.y );
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const d = DIRS[ dir ];
      const nx = g.x + d.x;
      const ny = g.y + d.y;
      const dist = Math.abs( nx - px ) + Math.abs( ny - py );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    g.dir = best;
  } else if ( g.kind === 'pinky' ) {
    const px = Math.round( p.x );
    const py = Math.round( p.y );
    const d = DIRS[ p.dir ];
    let tx = px + d.x * 4;
    let ty = py + d.y * 4;
    // Bug classico: cuando Pac-Man mira arriba, tambien se desplaza -4 en x.
    if ( p.dir === 'up' ) tx -= 4;
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const dd = DIRS[ dir ];
      const nx = g.x + dd.x;
      const ny = g.y + dd.y;
      const dist = Math.abs( nx - tx ) + Math.abs( ny - ty );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    g.dir = best;
  } else if ( g.kind === 'inky' ) {
    const blinky = game.ghosts[ 0 ];
    const px = Math.round( p.x );
    const py = Math.round( p.y );
    const d = DIRS[ p.dir ];
    let ax = px + d.x * 2;
    let ay = py + d.y * 2;
    if ( p.dir === 'up' ) ax -= 4;
    // Duplicar la distancia desde Blinky hasta el punto intermedio.
    const tx = ax + ( ax - Math.round( blinky.x ) );
    const ty = ay + ( ay - Math.round( blinky.y ) );
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const dd = DIRS[ dir ];
      const nx = g.x + dd.x;
      const ny = g.y + dd.y;
      const dist = Math.abs( nx - tx ) + Math.abs( ny - ty );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    g.dir = best;
  } else if ( g.kind === 'clyde' ) {
    const px = Math.round( p.x );
    const py = Math.round( p.y );
    const dist = Math.abs( g.x - px ) + Math.abs( g.y - py );
    if ( dist > 8 ) {
      // Perseguir: mismo targeting que Blinky.
      let best = choices[ 0 ];
      let bestDist = Infinity;
      for ( const dir of choices ) {
        const dd = DIRS[ dir ];
        const nx = g.x + dd.x;
        const ny = g.y + dd.y;
        const d = Math.abs( nx - px ) + Math.abs( ny - py );
        if ( d < bestDist ) {
          bestDist = d;
          best = dir;
        }
      }
      g.dir = best;
    } else {
      g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    }
  } else {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
  }
}

function moveGhost( game, g, idx ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  // Seleccionar velocidad segun estado del fantasma.
  if ( g.eaten ) {
    g.speed = FRIGHTENED_RESTORE_SPEED;
  } else if ( g.frightened ) {
    g.speed = FRIGHTENED_SPEED;
  } else {
    g.speed = GHOST_SPEED;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );

    // Ojos llegaron a la puerta del pen: respawn.
    if ( g.eaten && g.y === 12 && ( g.x === 13 || g.x === 14 ) ) {
      const spawn = GHOST_STARTS[ idx ];
      g.x = spawn.x;
      g.y = spawn.y;
      g.eaten = false;
      g.frightened = false;
      g.dir = 'up';
      g.speed = GHOST_SPEED;
      return;
    }

    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
    // Fantasmas no liberados no pueden cruzar la puerta del pen.
    if ( idx >= game.ghostsReleased ) {
      const d = DIRS[ g.dir ];
      const nx = g.x + d.x;
      const ny = g.y + d.y;
      if ( ny === 12 && ( nx === 13 || nx === 14 ) ) return;
    }
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghostsReleased = 0;
  game.ghostReleaseTimer = 0;
  game.frightenedTimer = 0;
  game.frightenedActive = false;
  game.eatMultiplier = 0;
  game.ghostEatFlyout = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    g.speed = GHOST_SPEED;
    g.frightened = false;
    g.eaten = false;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  // Release escalonado de fantasmas del pen.
  if ( game.ghostsReleased < 4 ) {
    game.ghostReleaseTimer++;
    const threshold = game.ghostsReleased === 0
      ? GHOST_RELEASE_FIRST
      : GHOST_RELEASE_INTERVAL;
    if ( game.ghostReleaseTimer >= threshold ) {
      game.ghostsReleased++;
      game.ghostReleaseTimer = 0;
    }
  }

  // Decrementar frightenedTimer y terminar el modo frightened.
  if ( game.frightenedActive ) {
    game.frightenedTimer--;
    if ( game.frightenedTimer <= 0 ) {
      game.frightenedActive = false;
      game.eatMultiplier = 0;
      for ( const g of game.ghosts ) {
        if ( !g.eaten ) {
          g.frightened = false;
        }
      }
    }
  }

  movePacman( game );
  game.ghosts.forEach( ( g, i ) => moveGhost( game, g, i ) );

  for ( const [ i, g ] of game.ghosts.entries() ) {
    if ( i < game.ghostsReleased && collides( game.pacman, g ) ) {
      if ( g.frightened ) {
        // Pac-Man come al fantasma frightened.
        g.frightened = false;
        g.eaten = true;
        game.score += GHOST_EAT_SCORES[ game.eatMultiplier ] || GHOST_EAT_SCORES[ GHOST_EAT_SCORES.length - 1 ];
        game.eatMultiplier++;
        // Posicion del flyout de puntos.
        game.ghostEatFlyout = { x: g.x, y: g.y, score: GHOST_EAT_SCORES[ game.eatMultiplier - 1 ], timer: 60 };
      } else if ( !g.eaten ) {
        game.lives--;
        if ( game.lives <= 0 ) {
          game.state = 'lost';
          return;
        }
        resetPositions( game );
        break;
      }
    }
  }

  // Decrementar timer del flyout de puntos.
  if ( game.ghostEatFlyout && game.ghostEatFlyout.timer > 0 ) {
    game.ghostEatFlyout.timer--;
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
