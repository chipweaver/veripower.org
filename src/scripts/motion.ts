// The end state is always the live layout. Animations merely carry the
// existing marks from their previous positions to the new positions.
export type View = 'home' | 'install' | 'demo';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const playing = new Set<Animation>();
const easing = 'cubic-bezier(.18,.75,.23,1)';

function cancel() {
  for (const effect of playing) effect.cancel();
  playing.clear();
}
reduce.addEventListener('change', cancel);
window.addEventListener('resize', cancel);
function run(el: Element, frames: Keyframe[], duration: number, delay = 0) {
  if (reduce.matches || !el.animate) return;
  const animation = el.animate(frames, { duration, delay, easing, fill: 'backwards' });
  playing.add(animation);
  animation.onfinish = animation.oncancel = () => playing.delete(animation);
}
function enter(el: Element, duration: number, delay = 0, offset = 10) {
  run(el, [{ opacity: 0, translate: `0 ${offset}px` }, { opacity: 1, translate: '0 0' }], duration, delay);
}
export function changeCommand(el: Element) {
  enter(el, 160, 0, 4);
}

export function beforeChange(stage: HTMLElement, from: View, to: View) {
  const get = (selector: string) => stage.querySelector<HTMLElement>(selector)!;
  const rail = (view: View) => get(view === 'home' ? '.access' : '[data-panel=install] nav');
  const centers = (view: View) => Array.from(rail(view).querySelectorAll('a'), el => {
    const r = el.getBoundingClientRect();
    return {el, x:r.left + r.width / 2, y:r.top + r.height / 2};
  });
  const swapRail = from !== 'demo' && to !== 'demo';
  const original = swapRail ? centers(from) : [];
  const bottom = stage.getBoundingClientRect().bottom;
  const oldScroll = scrollY;
  const chips = Array.from(stage.querySelectorAll<HTMLElement>('.edges img'), el => {
    const box = el.getBoundingClientRect();
    return { el, box, opacity: getComputedStyle(el).opacity };
  });
  cancel();
  return () => {
    if (reduce.matches) return;
    const near = Math.abs(oldScroll - scrollY) < 80;
    const slide = swapRail && near && innerWidth > 740 && original[0].y < innerHeight + 20;
    if (from === 'home' || to === 'home') {
      for (const {el, box, opacity} of chips) {
        if (!box.width) continue;
        const end = el.getBoundingClientRect();
        const back = to === 'home';
        if (innerWidth <= 740) {
          // The mobile artwork sits below the copy, not beside it. Never
          // draw it through the command panel, even for a single frame.
          if (back) enter(el,230,0,9);
          continue;
        }
        const dx = box.left - end.left;
        const dy = near ? box.top-end.top : 0;
        const x = back ? 0 : (el.classList.contains('west') ? -.78 : .78)*box.width;
        run(el, [
          { translate:`${x+dx}px ${dy}px`, opacity },
          { opacity:1, offset:back ? .16 : .82 },
          { translate:`${x}px 0px`, opacity:back ? 1 : 0 },
        ],280);
      }
    }
    if (slide) {
      const next = centers(to);
      const delta = original[0].y - next[0].y;
      run(rail(to), [{translate:`0 ${delta}px`}, {translate:'0 0'}], 280);
      next.forEach(({el,x}, i) => run(el, [{translate:`${original[i].x-x}px 0`}, {translate:'0 0'}], 280));
    }
    if (to === 'install') {
      enter(get('[data-panel=install] .task-head'), 230);
      enter(get('#install-heading'), 230);
      if (!slide) enter(rail(to), 220);
      enter(get('[data-panel=install] section:not([hidden])'), 225, slide ? 165 : 0, 14);
    } else if (to === 'home') {
      enter(get('.lead'), 230, slide ? 95 : 0, 9);
      if (!slide) enter(rail(to), 220);
    } else {
      enter(get('[data-panel=demo]'), 230, 0, 9);
    }
    const dy = bottom - stage.getBoundingClientRect().bottom;
    if (near && dy && Math.abs(dy) < 120) {
      for (const el of document.querySelectorAll('.below-stage,.foot')) {
        run(el,[{translate:`0 ${dy}px`},{translate:'0 0'}],280);
      }
    }
  };
}
