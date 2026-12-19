type Player = { play: () => void; pause: () => void };
const players = new WeakMap<HTMLElement, Player>();

// Both language cuts are 63s. Keep the key independent of the deployment URL
// (the offline edition uses new blob URLs on each page).
const key = `vp:demo:${document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'}`;
const resumable = (time: number) => time >= 2 && time < 63 ? time : 0;
let memory: number | undefined;

export function resumeTime(): number {
  if (memory !== undefined) return memory;
  try { return resumable(Number(sessionStorage.getItem(key))); }
  catch { return 0; }
}

function save(time: number, exact = false) {
  const next = resumable(time);
  const previous = resumeTime();
  if (next === previous || (!exact && Math.floor(next) === Math.floor(previous))) return;
  try {
    if (next) sessionStorage.setItem(key, String(next));
    else sessionStorage.removeItem(key);
    memory = undefined;
  } catch { memory = next; }
  if (Math.floor(next) !== Math.floor(previous)) window.dispatchEvent(new CustomEvent('vp:playback'));
}

function clock(time: number) {
  return `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;
}

function label(button: HTMLButtonElement, text: string) {
  button.title = text;
  button.setAttribute('aria-label', text);
}

export function initPlayer(root: HTMLElement): Player {
  const existing = players.get(root);
  if (existing) return existing;

  const zh = root.lang === 'zh';
  const video = root.querySelector('video')! as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
  const track = video.querySelector('track')!.track;
  const screen = root.querySelector<HTMLElement>('.screen')!;
  const caption = root.querySelector<HTMLElement>('.caption')!;
  const transport = root.querySelector<HTMLElement>('.transport')!;
  const toggle = root.querySelector<HTMLButtonElement>('.toggle')!;
  const elapsed = root.querySelector<HTMLTimeElement>('.elapsed')!;
  const seek = root.querySelector<HTMLInputElement>('.seek')!;
  const subtitles = root.querySelector<HTMLButtonElement>('.subtitles')!;
  const sound = root.querySelector<HTMLButtonElement>('.sound')!;
  const expand = root.querySelector<HTMLButtonElement>('.expand')!;
  const frame = root.querySelector<HTMLElement>('.film-frame')!;
  const magnify = root.querySelector<HTMLButtonElement>('.magnify')!;
  const chapters = root.querySelector<HTMLElement>('.chapters')!;
  const buttons = Array.from(chapters.querySelectorAll('button'));

  function timeline() {
    const time = video.currentTime;
    seek.value = String(time);
    seek.style.setProperty('--played', `${100 * time / Number(seek.max)}%`);
    seek.setAttribute('aria-valuetext', `${clock(time)} / ${clock(Number(seek.max))}`);
    elapsed.textContent = clock(time);
    elapsed.dateTime = `PT${Math.floor(time)}S`;
    const active = buttons.findLast(button => Number(button.dataset.start) <= time);
    for (const button of buttons) {
      if (button === active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function state() {
    const playing = !video.paused && !video.ended;
    toggle.classList.toggle('playing', playing);
    if (video.ended) label(toggle, zh ? '重新播放' : 'Replay');
    else if (playing) label(toggle, zh ? '暂停' : 'Pause');
    else label(toggle, zh ? '播放' : 'Play');
  }

  function playFrom(at: number) {
    if (video.currentTime !== at) video.currentTime = at;
    // Stay in the activation task, including when the template was just mounted.
    video.play().catch(error => {
      state();
      if (error.name !== 'AbortError' && video.paused) toggle.focus({ preventScroll: true });
    });
  }

  function pause() {
    video.pause();
    state();
    if (video.readyState) save(video.currentTime, true);
  }

  function play() {
    if (video.paused) playFrom(resumeTime());
  }

  function togglePlay() {
    if (video.paused) playFrom(video.ended ? 0 : video.currentTime);
    else pause();
  }

  toggle.onclick = togglePlay;
  for (const button of buttons) button.onclick = () => playFrom(Number(button.dataset.start));
  seek.oninput = () => {
    if (!video.readyState) video.preload = 'metadata';
    video.currentTime = seek.valueAsNumber;
    timeline();
  };
  video.onloadedmetadata = () => {
    seek.max = String(video.duration);
    timeline();
  };
  video.ontimeupdate = () => {
    timeline();
    if (video.ended) state();
    if (video.readyState) save(video.currentTime);
  };
  video.onseeked = () => {
    state();
    timeline();
    save(video.currentTime, true);
  };
  video.onended = () => {
    state();
    save(0);
  };

  // Observe only during playback: an old, detached template must not retain
  // document listeners or overwrite a newer player's position on pagehide.
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting && !video.paused && !document.fullscreenElement && !video.controls) pause();
  }) : null;
  function visibility() { if (document.hidden) pause(); }
  video.onplay = () => {
    state();
    observer?.observe(screen);
    window.addEventListener('pagehide', pause);
    document.addEventListener('visibilitychange', visibility);
  };
  video.onpause = () => {
    state();
    observer?.disconnect();
    window.removeEventListener('pagehide', pause);
    document.removeEventListener('visibilitychange', visibility);
    if (video.readyState) save(video.currentTime, true);
  };

  function volume() {
    sound.classList.toggle('silent', video.muted);
    label(sound, video.muted ? (zh ? '取消静音' : 'Unmute') : (zh ? '静音' : 'Mute'));
  }
  sound.onclick = () => { video.muted = !video.muted; };
  video.onvolumechange = volume;

  // A hidden TextTrack still provides timed cues without painting on the film.
  // Only a native video-only fullscreen surface needs the browser's renderer.
  function showCue() {
    const cue = track.activeCues?.[0] as VTTCue | undefined;
    caption.textContent = !caption.hidden && cue ? cue.text : '';
  }
  function captions() {
    const enabled = subtitles.getAttribute('aria-pressed') === 'true';
    track.mode = !enabled ? 'disabled' : video.controls ? 'showing' : 'hidden';
    caption.hidden = !enabled || video.controls;
    showCue();
  }
  track.oncuechange = showCue;
  subtitles.onclick = () => {
    subtitles.setAttribute('aria-pressed', String(caption.hidden));
    captions();
  };

  function nativeControls(native: boolean) {
    video.controls = native;
    video.onclick = native ? null : togglePlay;
    transport.hidden = native;
    captions();
  }
  // In portrait the full frame is almost as small as it was inline. Give
  // readers a movable detail view, without ever cropping the default film.
  const portrait = matchMedia('(orientation: portrait)');
  function zoom(on: boolean) {
    screen.classList.toggle('zoom', on);
    magnify.setAttribute('aria-pressed',String(on));
    magnify.textContent = on ? (zh ? '查看全图' : 'Fit to screen') : (zh ? '放大画面' : 'Zoom in');
    frame.tabIndex = on ? 0 : -1;
    if (on) {
      // Initial framing only: centre the failed-run and triage pair during
      // diagnosis, then leave the viewport entirely under the viewer's control.
      const focus = track.activeCues?.[0]?.id === 'triage' ? .58 : .5;
      frame.scrollLeft = frame.scrollWidth * focus - frame.clientWidth / 2;
      frame.scrollTop = (frame.scrollHeight-frame.clientHeight)/2;
      frame.focus({preventScroll:true});
    } else frame.scrollTo(0,0);
  }
  magnify.onclick = () => zoom(!screen.classList.contains('zoom'));
  portrait.addEventListener('change',()=>{ if (screen.classList.contains('zoom')) zoom(false); });
  // Touch uses native scrolling. Keep click-to-pause available with a mouse.
  let drag: {x:number; y:number; left:number; top:number} | undefined;
  let moved = false;
  frame.onpointerdown = e=>{
    moved = false;
    if (e.pointerType!=='mouse' || e.button || !screen.classList.contains('zoom')) return;
    drag = {x:e.clientX, y:e.clientY, left:frame.scrollLeft, top:frame.scrollTop};
  };
  frame.onpointermove = e=>{
    if (!drag || !(e.buttons&1)) return;
    const x = drag.x-e.clientX, y = drag.y-e.clientY;
    if (!moved && Math.hypot(x,y)<4) return;
    frame.setPointerCapture(e.pointerId);
    moved = true;
    frame.scrollTo(drag.left+x,drag.top+y);
  };
  frame.onpointerup = frame.onpointercancel = frame.onlostpointercapture = () => {drag=undefined};
  frame.addEventListener('click',e=>{if (moved) e.stopPropagation()},true);
  function fullscreen() {
    const full = document.fullscreenElement === screen;
    if (!full && screen.classList.contains('zoom')) zoom(false);
    label(expand, full ? (zh ? '退出全屏' : 'Exit full screen') : (zh ? '全屏' : 'Full screen'));
  }
  expand.hidden = !screen.requestFullscreen && !video.webkitEnterFullscreen;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement === screen) await document.exitFullscreen();
      else if (screen.requestFullscreen) await screen.requestFullscreen();
      else video.webkitEnterFullscreen?.();
    } catch { nativeControls(true); }
  };
  screen.addEventListener('fullscreenchange', fullscreen);
  video.addEventListener('fullscreenchange', () => nativeControls(document.fullscreenElement === video));
  video.addEventListener('webkitbeginfullscreen', () => nativeControls(true));
  video.addEventListener('webkitendfullscreen', () => nativeControls(false));

  const position = resumeTime();
  if (position) video.currentTime = position;
  chapters.hidden = false;
  nativeControls(false);
  timeline();
  state();
  volume();
  fullscreen();

  const player = { play, pause };
  players.set(root, player);
  return player;
}
