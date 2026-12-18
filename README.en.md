# DeepSeek Harness Architecture Learning Document

[中文](README.md) | [English](README.en.md)

Read online: <https://cybermaxluo.github.io/deepseek-harness-course/>

This is an eight-chapter Chinese-language course built from the `deepseek-ai/deepseek-harness` `v0.3.0-rc.3` (`d87fa15e`) source tree. It starts with the reference architecture and goes through the agent core, the Harness runtime, design trade-offs, reliability incidents, security design and review questions.

The site reads like a GitBook: a chapter sidebar, a per-page table of contents, previous/next navigation, full-text search and a light/dark theme. Chapter 6 also includes an interactive risk demo that runs in the browser.

## Chapters

- [00 Overview](https://cybermaxluo.github.io/deepseek-harness-course/#ch0)
- [01 Reference architecture](https://cybermaxluo.github.io/deepseek-harness-course/#ch1)
- [02 Agent core](https://cybermaxluo.github.io/deepseek-harness-course/#ch2)
- [03 Harness runtime](https://cybermaxluo.github.io/deepseek-harness-course/#ch3)
- [04 Trade-offs](https://cybermaxluo.github.io/deepseek-harness-course/#ch4)
- [05 Reliability](https://cybermaxluo.github.io/deepseek-harness-course/#ch5)
- [06 Threat model and security design](https://cybermaxluo.github.io/deepseek-harness-course/#ch6)
- [07 Architecture review](https://cybermaxluo.github.io/deepseek-harness-course/#ch7)

## Preview locally

There is no build step; the repository root is the site root.

```sh
python3 -m http.server 4173
# open http://127.0.0.1:4173/
```

The chapter bodies live in `chapters/ch0-overview.js` through `chapters/ch7-review.js`. Styling and interaction live in `assets/`. All image paths are relative, so the same files work under the GitHub Pages subpath `/deepseek-harness-course/`.

## Security review companion

The five boundary findings referenced in chapter 6, their PoCs, screenshots and v6 patches are in a separate repository:

<https://github.com/cybermaxluo/deepseek-harness-security-review>

Official discussion: <https://github.com/deepseek-ai/deepseek-harness/discussions/15987>

## Notes

This is not official DeepSeek documentation. Source facts are tied to the cited commit; later `v0.3.0-rc.3` builds may need a fresh check.

Original documents and diagrams are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Quoted DeepSeek Harness source remains under the MIT license.
