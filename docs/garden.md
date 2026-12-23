# The garden

One garden runs behind the whole site. Pages open windows onto it.

## Interface

- `<Garden scene={{ name }} />` (`src/components/garden/garden.tsx`) is the only thing pages use. It opens a window and closes it when it leaves the page.
- `garden` (`src/lib/garden.ts`) is the only state: season, time of day, wind, and the bell's count. The theme, the terminal, `/garden/` and the essay's demos all go through it.
- A scene is a `Spot`, registered in `spots.ts`. It builds its things, moves them, recolours them, answers the pointer, and says what it sounds like. It knows nothing about pages, windows or the renderer.

## Who owns what

| Piece                                                                 | Owner                            |
| --------------------------------------------------------------------- | -------------------------------- |
| The one renderer, camera, clock, wind, mist and walk between scenes   | `stage.ts`                       |
| Sun, moon and its phase, stars, clouds, mountains                     | `sky.ts`                         |
| Scanned and modelled pieces, one file per scene, listed in `spots.ts` | `models.ts`                      |
| Scanned moss and snow underfoot                                       | `turf.ts`                        |
| Sound, synthesised, off until asked for                               | `sound.ts`                       |
| Animals                                                               | `cat.ts`, `fox.ts`, on `clay.ts` |
| Which secrets exist                                                   | `src/lib/quirks.ts`              |

## Rules

- **One WebGL context.** Moving to another page moves the canvas; it is never rebuilt. A window that isn't the most visible one keeps a still picture.
- **Builds are generators.** A scene's `create` yields between steps, and the stage runs it in slices of a few milliseconds, so building never holds up scrolling or typing.
- **Gardens are ready before you ask.** With a mouse and a capable machine, the stage builds the menu's other scenes during idle time and keeps them. Elsewhere it keeps the last few. A scene with a model file is only fetched when someone goes there.
- **Mist hides every cut.** A scene that is still building, or changing season, is behind the mist until its shaders are compiled, and joins the stage only then: drawing it sooner would block on the compiler.
- `data-perf="low"` drops shadows, reflections, light shafts and most particles. Reduced motion draws single frames.
- The pictures in `static/assets/garden/` are screenshots of `/garden/`, 1200 by 630 with its controls hidden. Share cards and the static 404 use them.
