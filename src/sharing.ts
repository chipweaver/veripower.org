import { demoPoster, pathFor, type Language, type Page } from './site';

export interface ShareCard {
  path: string;
  type: string;
  width: number;
  height: number;
  alt: string;
}

export function shareCards(lang: Language) {
  const zh = lang === 'zh';
  const artwork = {type:'image/png', width:1200, height:630};
  const home = {
    ...artwork, path: pathFor(`/images/share-${lang}.png`),
    alt: zh ? '两侧芯片之间的 VeriPower 字标：让 Coding agents 自主开发芯片。' : 'VeriPower between two chips: Autonomous chip design with coding agents.',
  };
  return {
    home,
    install: home,
    demo: {
      path: demoPoster(lang), type:'image/webp', width:1920, height:1080,
      alt: zh ? '芯片照片旁写着：芯片让 AI 成为可能。如果让 AI 来设计下一颗芯片呢？' : 'A chip beside the question: What happens when AI helps design the next chip?',
    },
    article: { ...artwork, path: pathFor('/images/share-article.png'), alt: '焊盘组成的 RTL 字样。VeriPower 技术博客：从写 RTL 到自主开发芯片。' },
    licenses: home,
    'not-found': null,
  } satisfies Record<Page, ShareCard | null>;
}
