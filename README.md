# veripower.org

English · [简体中文](README.zh-CN.md)

Source for the official website of [VeriPower](https://github.com/chipweaver/veripower), an open-source plugin that helps coding agents design and verify chips. The site includes installation instructions, a narrated demo in English and Chinese, and a [technical article in Chinese](src/content/veripower-zh.md).

[Plugin](https://github.com/chipweaver/veripower) · [Benchmarks](https://github.com/chipweaver/veripower-bench) · [Paper](https://arxiv.org/abs/2612.01084)

## Run locally

The site is built with Astro. Use Node.js 24 and npm 11. No plugin, EDA tools or other repositories are required.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the address printed in the terminal. English is at `/` and Simplified Chinese at `/zh/`. To preview the static build, run `npm run build` and then `npm run preview -- --host 127.0.0.1`.

## Contribute

- Edit the [homepage](src/components/Home.astro) and [installation instructions](src/components/Install.astro) in both languages. Shared links and platform names live in [site.ts](src/site.ts).
- Keep section and figure links stable when editing the [article](src/content/veripower-zh.md). Its [renderer](src/pages/zh/blog/veripower/index.astro) also defines the table of contents. Check new Chinese characters against the bundled font subset.
- Run `npm run cards` to regenerate the sharing images when their text or artwork changes.

Run the following checks in order. They test layout, navigation, video playback, captions and sharing metadata without running plugin installation commands.

```sh
npx playwright-core install chromium
npm run check
npm test
npm run test:sharing
```

On Linux, use `npx playwright-core install --with-deps chromium` if browser libraries are missing. You can also set `CHROME_PATH` to an existing compatible browser.

## Deployment

The [Website workflow](.github/workflows/pages.yml) checks pull requests and pushes to `main`. Publishing to GitHub Pages requires a manual run on `main` with `publish` selected and `PAGES_PUBLISH=true`. Only the tested `dist/` is deployed.

## License

The website code is [MIT-licensed](LICENSE). The article, media, fonts and logos are not covered by that license. See [credits and terms](NOTICES.md).
