/**
 * One reaction to a press for every control, shown the moment the finger
 * or the mouse goes down (`:active`), 100 ms:
 * - PRESS: buttons and switches sink slightly (98 %, the same as the
 *   shared Button);
 * - PRESS_TEXT: text links dim (a link that shrinks would make the line
 *   wobble).
 */
export const PRESS = 'active:scale-[0.98] transition-[background-color,color,transform] duration-100';
export const PRESS_TEXT = 'active:opacity-60 transition-opacity duration-100';
