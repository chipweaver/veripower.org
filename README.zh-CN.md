# veripower.org

[English](README.md) · 简体中文

这里是 [VeriPower](https://github.com/chipweaver/veripower) 官网的源码仓库。VeriPower 是一款帮助 Coding agents 开展芯片设计与验证的开源插件。网站提供安装说明、中英文配音演示，以及技术文章[《VeriPower：让 Coding agents 自主开发芯片》](src/content/veripower-zh.md)。

[插件](https://github.com/chipweaver/veripower) · [评测基准](https://github.com/chipweaver/veripower-bench) · [论文](https://arxiv.org/abs/2612.01084)

## 本地运行

网站使用 Astro 构建。建议使用 Node.js 24 和 npm 11。无需安装插件、EDA 工具或克隆其他仓库。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

打开终端显示的地址。英文首页位于 `/`，简体中文首页位于 `/zh/`。要预览静态版本，依次运行 `npm run build` 和 `npm run preview -- --host 127.0.0.1`。

## 参与维护

- 修改[首页](src/components/Home.astro)和[安装说明](src/components/Install.astro)时，请同步检查中英文。公共链接和平台名称在 [site.ts](src/site.ts) 中维护。
- 编辑[技术文章](src/content/veripower-zh.md)时，请保留已有的章节和图号链接。目录在[文章模板](src/pages/zh/blog/veripower/index.astro)中定义。站点使用中文字体子集，请检查新增文字是否缺字。
- 分享图中的文字或插图有变化时，用 `npm run cards` 重新生成图片。

按顺序运行以下检查，验证排版、导航、视频播放、字幕及分享信息。测试不会执行插件安装命令。

```sh
npx playwright-core install chromium
npm run check
npm test
npm run test:sharing
```

Linux 缺少浏览器系统依赖时，可用 `npx playwright-core install --with-deps chromium` 安装。也可以设置 `CHROME_PATH`，指定已有的兼容浏览器。

## 发布

[Website 工作流](.github/workflows/pages.yml)会检查合并请求和推送到 `main` 的改动。发布到 GitHub Pages 时，需将仓库变量 `PAGES_PUBLISH` 设为 `true`，在 `main` 上手动运行工作流并勾选 `publish`。只部署通过测试的 `dist/`。

## 许可

网站程序代码采用 [MIT 许可](LICENSE)。文章、媒体、字体和标志不在该许可范围内，详见[素材来源与许可说明](NOTICES.md)。
