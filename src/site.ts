export type Language = 'en' | 'zh';
export type Page = 'home' | 'install' | 'demo' | 'article' | 'licenses' | 'not-found';

export const pathFor = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}${path}`;
export const homeFor = (lang: Language) => pathFor(lang === 'zh' ? '/zh/' : '/');
export const demoPoster = (lang: Language) => pathFor(lang === 'zh' ? '/media/cover-zh.webp' : '/media/cover.webp');
export const articleUrl = pathFor('/zh/blog/veripower/');
export const repo = 'https://github.com/chipweaver/veripower';
export const paper = 'https://arxiv.org/abs/2612.01084';
export const paperTitle = 'VeriPower: A Spiral Approach to Agentic Chip Design and Verification';
export const team: ReadonlyArray<{ name: string; homepage?: string }> = [
  { name: 'Haocheng Ma', homepage: 'https://mahaocheng.me/' },
  { name: 'Guanyuan Chen' },
  { name: 'Yier Jin' },
];
export const docs = (lang: Language) => `${repo}/blob/main/docs/USER-MANUAL${lang === 'zh' ? '.zh' : ''}.md`;

export const platforms = [
  { id: 'claude-code', name: 'Claude Code', icon: '/images/claude.webp', guide: `${repo}/blob/main/.claude/README.md` },
  { id: 'codex', name: 'Codex', icon: '/images/codex.webp', guide: `${repo}/blob/main/.codex-plugin/README.md` },
  { id: 'deepseek-harness', name: 'DeepSeek Harness', icon: '/images/harness.webp', guide: `${repo}/blob/main/.dsh/README.md` },
  { id: 'opencode', name: 'OpenCode v2', icon: '/images/opencode.svg', guide: `${repo}/blob/main/.opencode/README.md` },
] as const;

export const labels = {
  zh: {
    home: '首页', skip: '跳到主要内容', menu: '菜单', nav: '主导航', docs: '文档', paper: '论文',
    blog: '技术博客', projects: '开源项目', licenses: '素材许可', top: '返回顶部',
    locale: 'EN', switch: 'English', backToSite: 'English homepage',
  },
  en: {
    home: 'Home', skip: 'Skip to content', menu: 'Menu', nav: 'Main navigation', docs: 'Docs', paper: 'Paper',
    blog: 'Blog', projects: 'Open source', licenses: 'Licenses', top: 'Back to top',
    locale: '中文', switch: '简体中文', backToSite: '中文首页',
  },
};
