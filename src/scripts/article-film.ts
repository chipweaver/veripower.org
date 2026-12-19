import { initPlayer } from './player';

export function initArticleFilm() {
  const dialog = document.querySelector<HTMLDialogElement>('#article-film');
  const link = document.querySelector<HTMLAnchorElement>('.article-demo');
  if (!dialog?.showModal || !link) return;
  let player: ReturnType<typeof initPlayer> | undefined;
  let origin = 0;
  const back = dialog.querySelector<HTMLButtonElement>('[data-back-to-article]')!;
  const open = () => {
    origin = scrollY;
    dialog.showModal();
    if (!player) {
      const template = dialog.querySelector('template')!;
      template.replaceWith(document.importNode(template.content, true));
      player = initPlayer(dialog.querySelector<HTMLElement>('.player')!);
    }
    back.focus({preventScroll:true});
    return player;
  };
  function dismiss() {
    if (dialog?.open) {
      player?.pause();
      dialog.close();
      link?.focus({preventScroll:true});
      requestAnimationFrame(()=>{
        if (dialog.open || history.state?.figure) return;
        // Chromium can apply a stale chapter anchor after popstate.
        if (document.activeElement !== link && document.activeElement !== document.body &&
            document.activeElement !== document.getElementById(location.hash.slice(1))) return;
        link?.focus({preventScroll:true});
        window.scrollTo({top:origin, behavior:'instant'});
      });
    }
  }
  link.setAttribute('aria-haspopup','dialog');
  link.addEventListener('click',event=>{
    if (event.button || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    history.pushState({film:true},'',location.href);
    open().play();
  });
  window.addEventListener('popstate',()=>{
    if (history.state?.film && !dialog.open) open();
    else if (!history.state?.film) dismiss();
  });
  if (history.state?.film) open();
  const leave = () => {
    player?.pause();
    if (history.state?.film) history.back(); else dismiss();
  };
  back.onclick = leave;
  dialog.oncancel = e => {e.preventDefault(); leave()};
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) leave();
  };
}
