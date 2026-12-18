# DeepSeek Harness 架构学习文档

[中文](README.md) | [English](README.en.md)

在线阅读：[cybermaxluo.github.io/deepseek-harness-course](https://cybermaxluo.github.io/deepseek-harness-course/)

这是一本基于 `deepseek-ai/deepseek-harness` `v0.3.0-rc.3`（`d87fa15e`）源码整理的中文学习文档。全书按**前言 + 6 个架构分组（每组 2 章，共 12 章）+ 3 份附录**组织，自底向上涵盖架构基础、运行时与存储层、执行与调度层、集成与接入层、可靠性与可观测性、安全架构以及架构权衡与自检。

页面按 GitBook 式的阅读结构组织：左侧章节目录、右侧本页目录、章节翻页、全文搜索、深浅色主题。第 12 章包含可在浏览器中直接运行的交互式风险演示、动态验证记录与修复补丁。

## 章节目录

**前言**
- [00 导读](https://cybermaxluo.github.io/deepseek-harness-course/#ch0)

**1. 架构基础**
- [01 参考架构与设计约束](https://cybermaxluo.github.io/deepseek-harness-course/#ch1)
- [02 会话生命周期](https://cybermaxluo.github.io/deepseek-harness-course/#ch2)

**2. 运行时与存储层（L1–L3）**
- [03 插件容器与配置装配](https://cybermaxluo.github.io/deepseek-harness-course/#ch3)
- [04 会话日志与状态存储](https://cybermaxluo.github.io/deepseek-harness-course/#ch4)

**3. 执行与调度层（L4）**
- [05 提示词与上下文管理](https://cybermaxluo.github.io/deepseek-harness-course/#ch5)
- [06 执行循环与任务调度](https://cybermaxluo.github.io/deepseek-harness-course/#ch6)

**4. 集成与接入层（L0 / L5）**
- [07 原生执行与 MCP 集成](https://cybermaxluo.github.io/deepseek-harness-course/#ch7)
- [08 RPC 传输与多端架构](https://cybermaxluo.github.io/deepseek-harness-course/#ch8)

**5. 可靠性与可观测性**
- [09 故障模式与事故复盘](https://cybermaxluo.github.io/deepseek-harness-course/#ch9)
- [10 可观测性与测试验证](https://cybermaxluo.github.io/deepseek-harness-course/#ch10)

**6. 安全架构**
- [11 威胁建模与安全控制](https://cybermaxluo.github.io/deepseek-harness-course/#ch11)
- [12 风险验证与修复方案](https://cybermaxluo.github.io/deepseek-harness-course/#ch12)

**附录**
- [A 架构权衡与部署选型](https://cybermaxluo.github.io/deepseek-harness-course/#app-a)
- [B 专题自检](https://cybermaxluo.github.io/deepseek-harness-course/#app-b)
- [C 术语表与关于本书](https://cybermaxluo.github.io/deepseek-harness-course/#app-c)

## 本地预览

页面没有构建步骤。仓库根目录就是站点根目录：

```sh
python3 -m http.server 4173
# 打开 http://127.0.0.1:4173/
```

章节正文在 `chapters/ch00-preface.js` … `chapters/ch12-security-verification.js` 与 `chapters/app-{a,b,c}-*.js`，样式和交互在 `assets/`。图片路径全部是相对路径，因此从 GitHub Pages 的 `/deepseek-harness-course/` 子路径访问也能直接用。

## 安全复核材料

学习 DeepSeek Harness 的架构设计时，我注意到 `workspace-write` 沙箱只限制文件写入。沙箱里的进程仍能读文件、访问本机服务。我顺着这个权限边界往下查，确认了 5 个可以复现的问题，记录在第 12 章。

这次复核针对的是攻击者已经能以同一用户的身份在沙箱里跑命令的场景。其中，影响最直接的是 DSH-P2。如果还能读到 DSH 的数据目录，就能利用里面的凭据调用只有 Owner 才能用的只读 RPC。其他问题涉及插件审批、卸载 auto-review 时的清理、撤销 CUA 授权等环节。

完整的复核材料和修复补丁见[安全复核仓库](https://github.com/cybermaxluo/deepseek-harness-security-review)。反馈见[上游项目的讨论帖](https://github.com/deepseek-ai/deepseek-harness/discussions/15987)。

## 说明

这是一份独立的学习文档。文中的实现细节以引用的提交为准，后续版本可能需要重新对照源码。

原创文档与图示采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。引用的 DeepSeek Harness 源码采用 MIT 许可。
