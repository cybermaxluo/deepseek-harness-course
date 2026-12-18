# DeepSeek Harness Architecture Learning Document

[中文](README.md) | [English](README.en.md)

Read online: <https://cybermaxluo.github.io/deepseek-harness-course/>

This is a Chinese-language architecture book built from the `deepseek-ai/deepseek-harness` `v0.3.0-rc.3` (`d87fa15e`) source tree. It is organized into a **preface, 6 architectural parts (2 chapters each, 12 chapters total), and 3 appendices**, walking bottom-up through foundations, runtime and storage, execution and scheduling, integration and clients, reliability and observability, and security architecture.

The site reads like a GitBook: a chapter sidebar, a per-page table of contents, previous/next navigation, full-text search and a light/dark theme. Chapter 12 includes an interactive risk demo running in the browser, isolated dynamic verification notes, and remediation patches.

## Contents

**Preface**
- [00 Preface](https://cybermaxluo.github.io/deepseek-harness-course/#ch0)

**1. Foundations**
- [01 Reference Architecture and Design Constraints](https://cybermaxluo.github.io/deepseek-harness-course/#ch1)
- [02 Session Lifecycle](https://cybermaxluo.github.io/deepseek-harness-course/#ch2)

**2. Runtime and Storage Layer (L1–L3)**
- [03 Plugin Container and Configuration Assembly](https://cybermaxluo.github.io/deepseek-harness-course/#ch3)
- [04 Session Log and State Storage](https://cybermaxluo.github.io/deepseek-harness-course/#ch4)

**3. Execution and Scheduling Layer (L4)**
- [05 Prompts and Context Management](https://cybermaxluo.github.io/deepseek-harness-course/#ch5)
- [06 Execution Loop and Task Scheduling](https://cybermaxluo.github.io/deepseek-harness-course/#ch6)

**4. Integration and Access Layer (L0 / L5)**
- [07 Native Execution and MCP Integration](https://cybermaxluo.github.io/deepseek-harness-course/#ch7)
- [08 RPC Transport and Multi-Client Architecture](https://cybermaxluo.github.io/deepseek-harness-course/#ch8)

**5. Reliability and Observability**
- [09 Failure Modes and Postmortems](https://cybermaxluo.github.io/deepseek-harness-course/#ch9)
- [10 Observability and Verification](https://cybermaxluo.github.io/deepseek-harness-course/#ch10)

**6. Security Architecture**
- [11 Threat Modeling and Security Controls](https://cybermaxluo.github.io/deepseek-harness-course/#ch11)
- [12 Risk Verification and Remediation](https://cybermaxluo.github.io/deepseek-harness-course/#ch12)

**Appendices**
- [A Architectural Trade-offs and Deployment Selection](https://cybermaxluo.github.io/deepseek-harness-course/#app-a)
- [B Self-Check Topics](https://cybermaxluo.github.io/deepseek-harness-course/#app-b)
- [C Glossary and About](https://cybermaxluo.github.io/deepseek-harness-course/#app-c)

## Preview locally

There is no build step; the repository root is the site root.

```sh
python3 -m http.server 4173
# open http://127.0.0.1:4173/
```

The chapter bodies live in `chapters/ch00-preface.js` through `chapters/ch12-security-verification.js` and `chapters/app-{a,b,c}-*.js`. Styling and interaction live in `assets/`. All image paths are relative, so the same files work under the GitHub Pages subpath `/deepseek-harness-course/`.

## Security review companion

While studying the DeepSeek Harness architecture, I noticed that the `workspace-write` sandbox only restricts file writes. Processes inside the sandbox can still read files and reach local services. I looked into that boundary further and confirmed five reproducible issues, which I documented in Chapter 12.

The review assumes that an attacker can already run commands inside the sandbox under the same user account. DSH-P2 has the most direct impact. If the attacker can also read the DSH data directory, they can use the credentials there to make a read-only RPC call that requires the Owner role. Other findings involve areas such as plugin approval, cleanup when auto-review is uninstalled, and CUA authorization revocation.

The full review materials and patches are in the [security review repository](https://github.com/cybermaxluo/deepseek-harness-security-review). The findings were reported in an [upstream discussion](https://github.com/deepseek-ai/deepseek-harness/discussions/15987).

## Notes

This is an independent study guide. Its implementation details refer to the cited commit and may need to be checked again for later versions.

Original documents and diagrams are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Quoted DeepSeek Harness source remains under the MIT license.
