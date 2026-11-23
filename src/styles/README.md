# CSS del panel: BEM con prefijos

Cada clase dice qué es y dónde vive. Se sigue BEM (`bloque__elemento--modificador`) con un prefijo por capa:

| Prefijo | Capa | Dónde vive | Ejemplos |
|---|---|---|---|
| `o-` | **Objeto**: pieza reutilizable sin contexto de página | `src/index.css` | `o-card`, `o-btn--lime`, `o-badge--vendido`, `o-field__input`, `o-table` |
| `c-` | **Componente**: pertenece a un componente o página | el `.css` junto a su `.js` | `c-prop__title`, `c-detail__price`, `c-split__total`, `c-modal__foot` |
| `u-` | **Utilidad**: una sola regla, gana siempre | `src/index.css` | `u-sr-only` |
| `is-` | **Estado** temporal, siempre junto a otra clase | donde se usa | `is-active`, `is-inactive`, `is-dragging` |

## Reglas

- **Bloque**: un nombre por componente (`c-deal-form`). Sus partes son elementos: `c-deal-form__person`, nunca `c-deal-form__person__name` (un solo nivel de `__`).
- **Modificador** (`--`): variante del bloque o elemento, se usa junto a la clase base: `o-btn o-btn--navy`.
- **Estado** (`is-`): lo pone JavaScript (`className={... ${active ? 'is-active' : ''}}`) y se escribe encadenado: `.c-segmented__option.is-active`.
- Sin selectores de etiqueta ni de id para dar estilo, y sin anidar bloques: `.c-prop .o-badge` solo si el componente necesita ajustar un objeto que contiene.
- **Colores, radios y sombras** salen de los tokens de `:root` en `src/index.css` (`--color-navy`, `--radius-md`…). Un color nuevo se agrega como token antes de usarlo.
- Cada componente importa su propio `.css`. Un formulario puede reutilizar los elementos de otro (`ClientForm`, `DealForm`, `MovementForm` y `UserForm` usan las secciones de `PropertyForm.css`) en vez de copiarlos.
- **Antes de crear algo, busca un `o-` que ya lo haga** (tarjeta, KPI, tabla, filtros, insignia). Si dos componentes repiten la misma pieza, súbela a `o-` en `index.css`.
