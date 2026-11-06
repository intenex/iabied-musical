/**
 * Is the keyboard working this control, or did a click just leave focus on it? A click on a button leaves focus there, and
 * Space would then press that button again (full screen off, the same chapter again) when the viewer means pause. So a
 * film's Space plays and pauses unless the keyboard itself came to the control (Tab).
 */
let viaPointer = false;
if (typeof addEventListener !== 'undefined') {
  addEventListener('pointerdown', () => { viaPointer = true; }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Tab') viaPointer = false; }, true);
}
export const keyboardOnControl = (el: Element | null) => !viaPointer && !!el?.closest('button, a, summary, [role="slider"], [role="radio"]');
/** controls whose own arrow keys mean something (they stop the key themselves, or the browser moves through them) */
export const takesArrows = (el: Element | null) => !!el?.closest('[role="slider"], select, details > summary');
