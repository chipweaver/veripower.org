import { beforeChange, changeCommand, type View } from './motion';
import { initPlayer, resumeTime } from './player';
import type { ShareCard } from '../sharing';

// The static entries remain real URLs. Enhance only normal same-tab visits
// inside the introduction, installer and demo; article navigation stays native.
export function initStage(stage: HTMLElement) {
  const get = <T extends HTMLElement = HTMLElement>(s: string) => stage.querySelector<T>(s)!;
  const lead = get('.lead');
  const access = get('.access');
  const setup = get('[data-panel=install]');
  const demo = get('[data-panel=demo]');
  const homeLink = get<HTMLAnchorElement>('[data-overview]');
  const start = get<HTMLAnchorElement>('.actions .install');
  const watch = get<HTMLAnchorElement>('.watch');
  const language = document.querySelector<HTMLAnchorElement>('.lang')!;
  const links = Array.from(access.querySelectorAll('a'));
  const tabs = Array.from(setup.querySelectorAll<HTMLAnchorElement>('nav a'));
  const panels = Array.from(setup.querySelectorAll('section'));
  const titles = JSON.parse(stage.dataset.titles!) as Record<View,string>;
  const descriptions = JSON.parse(stage.dataset.descriptions!) as Record<View,string>;
  const routes = {home:homeLink.href, install:start.href, demo:watch.href};
  const alternates = {home:stage.dataset.homeHref!,install:stage.dataset.installHref!,demo:stage.dataset.demoHref!};
  const canonical = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
  const cardData = document.querySelector<HTMLMetaElement>('meta[data-cards]')?.dataset.cards;
  const cards = cardData && JSON.parse(cardData) as Record<'home'|'demo',ShareCard>;
  const zh = document.documentElement.lang.startsWith('zh');
  // Match the static page a recipient or crawler receives for this URL.
  // The selected platform is a fragment, not a separate published document.
  function updateHead(next:View) {
    function set(field:string, value:string) {
      const key = field.startsWith('og:') ? 'property' : 'name';
      document.querySelector<HTMLMetaElement>(`meta[${key}="${field}"]`)!.content = value;
    }
    document.title = titles[next];
    set('description',descriptions[next]);
    for (const prefix of ['og','twitter']) {
      set(`${prefix}:title`,titles[next]);
      set(`${prefix}:description`,descriptions[next]);
    }
    if (!canonical || !cards) return;
    const url = new URL(new URL(routes[next]).pathname,canonical.href).href;
    canonical.href = url;
    set('og:url',url);
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel=alternate][hreflang]')) {
      link.href = (link.hreflang==='zh-Hans')===zh ? url : new URL(alternates[next],url).href;
    }
    const card = next==='demo' ? cards.demo : cards.home;
    const image = new URL(card.path,url);
    set('og:image:type',card.type);
    set('og:image:width',String(card.width));
    set('og:image:height',String(card.height));
    for (const prefix of ['og','twitter']) {
      set(`${prefix}:image`,image.href);
      set(`${prefix}:image:alt`,card.alt);
    }
  }
  const platformKey = 'veripower.platform';
  let view = stage.dataset.view as View;
  let player: ReturnType<typeof initPlayer> | undefined;
  let origin: HTMLElement = start;
  let homeY = 0;
  let selected = '';
  const known = (id: string) => panels.some(p=>p.id===id);
  function platform() {
    const id = location.hash.slice(1);
    if (known(id)) return id;
    if (selected) return selected;
    try {
      const last = sessionStorage.getItem(platformKey);
      if (last && known(last)) return last;
    } catch { /* Tab storage may be disabled. */ }
    return panels[0].id;
  }
  function select(id: string, animate=false) {
    const changed = selected !== id;
    selected = id;
    try { sessionStorage.setItem(platformKey,id); } catch { /* In-memory choice remains. */ }
    setup.dataset.ready = '';
    panels.forEach((panel,i)=>{
      panel.hidden = panel.id !== id;
      if (panel.hidden) tabs[i].removeAttribute('aria-current');
      else {
        tabs[i].setAttribute('aria-current','location');
        if (changed && animate) changeCommand(panel.querySelector('code')!);
      }
    });
  }
  function syncLinks() {
    const fragment = view !== 'home' && selected ? '#' + selected : '';
    language.href = alternates[view];
    language.hash = view==='home' ? location.hash : (known(location.hash.slice(1)) ? fragment : '');
    const toDemo = get<HTMLAnchorElement>('[data-demo]');
    const toInstall = get<HTMLAnchorElement>('[data-install]');
    toDemo.hash = fragment;
    toInstall.hash = fragment;
  }
  function updateWatch() {
    const seconds = Math.floor(resumeTime());
    watch.classList.toggle('resume', seconds > 0);
    const label = seconds ? (zh ? '继续观看' : 'Resume demo') : (zh ? '观看演示' : 'Watch demo');
    const time = seconds ? `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}` : '1:03';
    watch.querySelector('[data-play-label]')!.textContent = label;
    watch.querySelector('time')!.textContent = time;
    watch.querySelector('time')!.dateTime = `PT${seconds||63}S`;
    get('[data-demo] [data-play-label]').textContent = label + (seconds ? ' '+time : '');
  }
  function mount() {
    if (player) return player;
    const template = demo.querySelector('template');
    if (template) template.replaceWith(document.importNode(template.content, true));
    player = initPlayer(get('.demo .player'));
    return player;
  }
  function show(next: View, initial=false) {
    const changed = view !== next;
    if (!initial && !changed) {
      if (view==='install') select(platform(),true);
      syncLinks();
      return;
    }
    const animate = changed && !initial ? beforeChange(stage,view,next) : undefined;
    if (view==='demo' && changed) player?.pause();
    view = next;
    stage.dataset.view = document.body.dataset.page = next;
    stage.dispatchEvent(new Event('vp:stagechange'));
    lead.hidden = access.hidden = next !== 'home';
    setup.hidden = next !== 'install';
    demo.hidden = next !== 'demo';
    if (changed) updateHead(next);
    if (next==='install') select(platform());
    if (next==='demo') {
      if (known(location.hash.slice(1))) selected = platform();
      mount();
    }
    syncLinks();
    updateWatch();
    if (!initial) {
      window.scrollTo({top:next==='home' ? homeY : 0, behavior:'instant'});
      const focus = next==='home' ? origin : next==='install' ? tabs.find(tab=>tab.hash==='#'+selected) : demo.querySelector<HTMLElement>('.toggle,video[controls]');
      focus?.focus({preventScroll:true});
      animate?.();
    }
  }
  // Browsers permit history changes between normal web routes. Extracted
  // file:// pages can only change the current file's query or fragment.
  function destination(next: View, id='') {
    const target = new URL(routes[next]);
    if (location.protocol==='file:' && target.pathname!==location.pathname) {
      target.pathname = location.pathname;
      target.searchParams.set('stage',next);
    }
    target.hash = id;
    return target;
  }
  function navigate(next:View, trigger:HTMLAnchorElement) {
    const id = trigger.hash.slice(1);
    const hash = known(id) ? id : next==='install' ? platform() : selected;
    if (view==='home') {
      origin=trigger;
      homeY=scrollY;
      history.replaceState({...history.state,stage:'home',homeY},'',location.href);
    }
    if (next==='home' && history.state?.fromHome) {history.back();return}
    const nextUrl = destination(next,next==='home' ? '' : hash);
    const state = {stage:next,fromHome:next!=='home' && (view==='home'||!!history.state?.fromHome),homeY};
    if (view==='home') history.pushState(state,'',nextUrl);
    else history.replaceState(state,'',nextUrl);
    show(next);
    if (next==='demo') mount().play();
  }
  function activate(link:HTMLAnchorElement, next:View) {
    link.addEventListener('click',event=>{
      if(event.defaultPrevented || event.button || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey || link.target==='_blank') return;
      if (view==='home' && next==='home') return;
      event.preventDefault();
      navigate(next,link);
    });
  }
  activate(start,'install');
  links.forEach(a=>activate(a,'install'));
  tabs.forEach(a=>activate(a,'install'));
  activate(get('[data-install]'),'install');
  activate(get('[data-demo]'),'demo');
  activate(watch,'demo');
  document.querySelectorAll<HTMLAnchorElement>('[data-overview],.logo,.foot .word').forEach(a=>activate(a,'home'));
  // Let the browser do the document navigation, including scroll restoration.
  // Only the article opened from this tab should offer a return to this view.
  const story = document.querySelector<HTMLAnchorElement>('.story')!;
  story.addEventListener('click', event=>{
    if (event.defaultPrevented || event.button || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    player?.pause();
    history.replaceState({...history.state,storyY:scrollY},'');
    try {
      sessionStorage.setItem('vp:from-story',JSON.stringify({view,time:Date.now(),article:story.href}));
    } catch { /* The article still has a regular home link. */ }
  });
  document.addEventListener('keydown',event=>{
    if (event.key!=='Escape'||event.defaultPrevented||view==='home'||document.fullscreenElement) return;
    if (document.querySelector('.compact[open]')) return;
    event.preventDefault();
    navigate('home',homeLink);
  });
  function current(): View {
    const url = new URL(location.href);
    const param = url.protocol === 'file:' ? url.searchParams.get('stage') : null;
    if (param==='home'||param==='install'||param==='demo') return param;
    return (Object.keys(routes) as View[]).find(key=>{
      const route = new URL(routes[key]);
      return route.pathname===url.pathname && route.searchParams.get('view')===url.searchParams.get('view');
    }) ?? 'home';
  }
  window.addEventListener('popstate',()=>show(current()));
  window.addEventListener('hashchange',syncLinks);
  window.addEventListener('vp:playback',updateWatch);
  window.addEventListener('pageshow',()=>{
    updateWatch();
    if (view==='install') select(platform());
    if (typeof history.state?.storyY==='number') {
      const {storyY,...state} = history.state;
      history.replaceState(state,'');
      requestAnimationFrame(()=>{
        window.scrollTo({top:storyY,behavior:'instant'});
        story.focus({preventScroll:true});
      });
    }
  });
  homeY = history.state?.homeY ?? 0;
  // A direct URL selects the right view, but never triggers playback or motion.
  show(current(),true);
}
