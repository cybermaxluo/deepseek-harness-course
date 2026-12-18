# DeepSeek Harness 架构学习文档

[中文](README.md) | [English](README.en.md)

在线阅读：[cybermaxluo.github.io/deepseek-harness-course](https://cybermaxluo.github.io/deepseek-harness-course/)

这是一本基于 `deepseek-ai/deepseek-harness` `v0.3.0-rc.3`（`d87fa15e`）源码整理的中文学习文档。它从总览和参考架构讲到 Agent 核心、Harness 运行时、设计权衡、运行期问题、安全设计和自检题。

页面按 GitBook 式的阅读结构组织：左侧章节目录、右侧本页目录、章节翻页、全文搜索、深浅色主题。第 6 章还有一个可以直接在浏览器里打开的交互式风险演示。

## 章节目录

- [00 导读与项目概览](https://cybermaxluo.github.io/deepseek-harness-course/#ch0)
- [01 参考架构与设计原则](https://cybermaxluo.github.io/deepseek-harness-course/#ch1)
- [02 Agent 核心子系统](https://cybermaxluo.github.io/deepseek-harness-course/#ch2)
- [03 Harness 运行时与扩展](https://cybermaxluo.github.io/deepseek-harness-course/#ch3)
- [04 设计权衡与选型](https://cybermaxluo.github.io/deepseek-harness-course/#ch4)
- [05 运行期问题与事故复盘](https://cybermaxluo.github.io/deepseek-harness-course/#ch5)
- [06 威胁模型与安全设计](https://cybermaxluo.github.io/deepseek-harness-course/#ch6)
- [07 架构专题与自检](https://cybermaxluo.github.io/deepseek-harness-course/#ch7)

## 本地预览

页面没有构建步骤。仓库根目录就是站点根目录：

```sh
python3 -m http.server 4173
# 打开 http://127.0.0.1:4173/
```

章节正文在 `chapters/ch0-overview.js` … `chapters/ch7-review.js`，样式和交互在 `assets/`。图片路径全部是相对路径，因此从 GitHub Pages 的 `/deepseek-harness-course/` 子路径访问也能直接用。

## 安全复核材料

第 6 章引用的五条边界复核、PoC、真实窗口截图和 v6 修复补丁另在一个仓库：

<https://github.com/cybermaxluo/deepseek-harness-security-review>

对应的官方反馈帖：<https://github.com/deepseek-ai/deepseek-harness/discussions/15987>

## 说明

这不是 DeepSeek 官方文档。源码事实以所引 commit 为准；`v0.3.0-rc.3` 后续的版本可能需要重新对照源码。

原创文档与图示采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。引用的 DeepSeek Harness 源码采用 MIT 许可。
