window.DSH_CHAPTERS.push({
  id: 'ch0',
  num: '00',
  group: '前言',
  shortTitle: '导读',
  sections: [
    { id: 'why-dsh', title: '0.1 研究背景与问题域' },
    { id: 'repo-metrics', title: '0.2 源码规模与实测指标' },
    { id: 'course-map', title: '0.3 文档结构与阅读地图' },
    { id: 'how-to-study', title: '0.4 阅读路线' },
    { id: 'ch0-takeaways', title: '0.5 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">概览与架构</span>
      <span class="tag">前言</span>
      <span class="tag">源码基准 v0.3.0-rc.3 (d87fa15e)</span>
    </div>
    <div class="doc-hero-title">
      <span class="doc-hero-badge" aria-hidden="true">
        <img src="assets/dsh-logo.svg" alt="" width="28" height="28" />
      </span>
      <h1>DeepSeek Harness (DSH) 架构学习文档</h1>
    </div>
    <p class="chapter-lead">
      这份文档是作者在开发 Agent 与 Harness 过程中的学习档案：围绕“如何把一个原型 <code>while</code> 循环做成可长期维护的生产级 Harness”这一问题，基于 <code>deepseek-ai/deepseek-harness</code>（<code>v0.3.0-rc.3</code>，commit <code>d87fa15e</code>）源码逐层拆解整理。感谢 DeepSeek 团队开源该项目及其设计文档与事故复盘。
    </p>
    <p>
      全书按 Agent 系统的架构层次展开：先抽象出脱离具体框架的五层参考模型，再分别拆解 Agent 核心子系统、Harness 运行时与原生层、设计权衡与运行期问题、安全威胁模型与加固方案，最后附跨层专题自检。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>分清一个模块该归属 Agent 编排层还是 Harness 运行时层，说明为什么简单 <code>while</code> 循环无法支撑长程任务。</li>
        <li>明确各核心机制在仓库中的位置：主循环看 <code>packages/core/</code>、沙箱看 <code>packages/sandbox/</code>、配置拼装看 <code>packages/bundle/</code>、桌面操控看 <code>packages/computer-use/</code>。</li>
        <li>结合自身关注点（编排循环、插件与运行时、或安全边界）选定优先阅读顺序。</li>
      </ul>
    </div>

    <h2 id="why-dsh">0.1 研究背景与问题域</h2>
    <p>
      大多数开源 Agent 示例仅停留在简单的 <code>while (tool_calls)</code> 循环，难以展现生产级系统面临的真实工程挑战。真正决定一个 Agent 系统能否可靠运行的，是下面六个核心工程问题：
    </p>
    <ul>
      <li><strong>状态与上下文一致性</strong>：如何让模型看到的每一帧上下文都可复现、可回放、可分叉，且不频繁导致 Provider KV-Cache 失效？</li>
      <li><strong>扩展性与架构解耦</strong>：如何在不修改核心循环的前提下，把本地文件系统/Shell 无需改写上层代码即可切换到远端 SSH、容器或不同客户端？</li>
      <li><strong>并发与故障恢复</strong>：多工具并发如何保证顺序语义？流式推理中断、工具超时、进程崩溃后如何做确定性修复？</li>
      <li><strong>扩展执行方式</strong>：除了普通 JSON Function Calling，如何工程化落地 PTC（编程式工具调用）与跨平台桌面操控（CUA）？</li>
      <li><strong>运行期可靠性与边界问题</strong>：上下文压缩为何会静默丢关键信息？为何 100% 单测覆盖率依然会在真实装配期崩溃？</li>
      <li><strong>安全边界与隔离设计</strong>：仅做“写隔离”的 OS 沙箱存在哪些隔离缺口？如何按威胁模型收敛攻击面？</li>
    </ul>
    <p>
      <code>dsh</code> 是少数把以上六个维度全部工程化落地、并附带完整设计规范与真实 Postmortem 事故复盘的开源仓库，适合作为学习生产级 Agent 架构的对照源码。
    </p>

    <h2 id="repo-metrics">0.2 源码规模与实测指标</h2>
    <div class="metric-grid">
      <div class="metric-card">
        <div class="metric-value">50+</div>
        <div class="metric-label">Capability 能力包组</div>
        <div class="metric-desc">packages/ 按能力族按职责拆分</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">104 → 232</div>
        <div class="metric-label">插件装配条目</div>
        <div class="metric-desc">dsh-base 104 / web 232 顶层项</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">3 域 · 5 模</div>
        <div class="metric-label">Cordis 事件总线</div>
        <div class="metric-desc">Session / Agent / Capability</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">4 平台</div>
        <div class="metric-label">OS 写隔离沙箱</div>
        <div class="metric-desc">bwrap / Landlock / Seatbelt / WinACL</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">V0 → V4</div>
        <div class="metric-label">邻接不可变迁移链</div>
        <div class="metric-desc">SESSION_FORMAT_VERSION = 4</div>
      </div>
      <div class="metric-card">
        <div class="metric-value">9 项风险</div>
        <div class="metric-label">源码审计风险项</div>
        <div class="metric-desc">含凭据外泄与本地 Cookie 伪造链</div>
      </div>
    </div>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">实拍 0-1 · dsh web v0.3.0-rc.3 运行态主界面（Web SPA + Preset 与权限预设入口）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <img class="product-shot" src="assets/screenshots/dsh-web-home.png" alt="DeepSeek Harness v0.3.0-rc.3 Web 主界面实拍" decoding="async" />
      </div>
      <div class="diagram-caption">隔离环境实拍（<code>dsh web v0.3.0-rc.3</code>）：输入框下方直接对应本书核心架构机制——工作区绑定、Agent Preset（<code>标准模式</code>）与 Permission Preset（默认 <code>工作区内修改</code> 写沙箱）。</div>
    </div>

    <h2 id="course-map">0.3 文档结构与阅读地图</h2>
    <p>
      全书按系统架构的依赖层次与质量属性自底向上组织：<strong>前言（导读）→ 6 个正交架构分组（每组 2 章，共 12 章）→ 3 份附录</strong>。导读与自检独立于架构分组之外，第 2–4 组严格对应 <code>L0–L5</code> 分层模型。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 0-1 · 全书目录结构图（6 组 × 2 章 + 3 附录）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 920 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="全书目录结构图">
          <defs>
            <marker id="arr0" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="920" height="400" rx="8" fill="var(--svg-bg)"/>

          <!-- Row 1: Foundations -->
          <rect x="24" y="18" width="872" height="62" rx="6" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="42" y="42" font-size="12.5" font-weight="700" fill="var(--svg-text)">1. 架构基础（Foundations）</text>
          <text x="42" y="63" font-size="11.2" fill="var(--svg-subtext)">Ch 01 参考架构与设计约束（L0–L5 模型与 packages/ 映射）   │   Ch 02 会话生命周期（Session → Turn → Step 跨层流转）</text>

          <line x1="165" y1="80" x2="165" y2="108" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>
          <line x1="460" y1="80" x2="460" y2="108" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>
          <line x1="755" y1="80" x2="755" y2="108" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>

          <!-- Row 2: Three Vertical Layer Groups -->
          <rect x="24" y="110" width="276" height="106" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <text x="40" y="133" font-size="12" font-weight="700" fill="var(--svg-text)">2. 运行时与存储层（L1–L3）</text>
          <text x="40" y="156" font-size="11" fill="var(--svg-subtext)">• Ch 03 插件容器与配置装配</text>
          <text x="40" y="176" font-size="11" fill="var(--svg-subtext)">• Ch 04 会话日志与状态存储</text>
          <text x="40" y="199" font-size="10" fill="var(--svg-teal-stroke)">Cordis · Seam · Profile · Session Log</text>

          <rect x="322" y="110" width="276" height="106" rx="6" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="338" y="133" font-size="12" font-weight="700" fill="var(--svg-text)">3. 执行与调度层（L4）</text>
          <text x="338" y="156" font-size="11" fill="var(--svg-subtext)">• Ch 05 提示词与上下文管理</text>
          <text x="338" y="176" font-size="11" fill="var(--svg-subtext)">• Ch 06 执行循环与任务调度</text>
          <text x="338" y="199" font-size="10" fill="var(--svg-blue-stroke)">Prompt · Compaction · Loop · PTC · Team</text>

          <rect x="620" y="110" width="276" height="106" rx="6" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)" stroke-width="1.4"/>
          <text x="636" y="133" font-size="12" font-weight="700" fill="var(--svg-text)">4. 集成与接入层（L0 / L5）</text>
          <text x="636" y="156" font-size="11" fill="var(--svg-subtext)">• Ch 07 原生执行与 MCP 集成</text>
          <text x="636" y="176" font-size="11" fill="var(--svg-subtext)">• Ch 08 RPC 传输与多端架构</text>
          <text x="636" y="199" font-size="10" fill="var(--svg-purple-stroke)">CUA · MCP · Typert RPC · Web / Electron</text>

          <!-- Row 3: Two Cross-Cutting Quality Groups -->
          <rect x="24" y="242" width="424" height="82" rx="6" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.3"/>
          <text x="40" y="265" font-size="12.2" font-weight="700" fill="var(--svg-text)">5. 可靠性与可观测性</text>
          <text x="40" y="287" font-size="11" fill="var(--svg-subtext)">• Ch 09 故障模式与事故复盘（Postmortem）</text>
          <text x="40" y="307" font-size="11" fill="var(--svg-subtext)">• Ch 10 可观测性与测试验证（OTel · Snapshot · 门禁）</text>

          <rect x="472" y="242" width="424" height="82" rx="6" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.4"/>
          <text x="488" y="265" font-size="12.2" font-weight="700" fill="var(--svg-red-stroke)">6. 安全架构</text>
          <text x="488" y="287" font-size="11" fill="var(--svg-subtext)">• Ch 11 威胁建模与安全控制（矩阵 · 边界 · 现有防护）</text>
          <text x="488" y="307" font-size="11" fill="var(--svg-subtext)">• Ch 12 风险验证与修复方案（复现 · 补丁 · 检查表）</text>

          <!-- Row 4: Appendices -->
          <rect x="24" y="344" width="872" height="40" rx="6" fill="var(--svg-surface-2)" stroke="var(--svg-stroke)"/>
          <text x="42" y="369" font-size="11.2" font-weight="600" fill="var(--svg-text)">附录：  A 架构权衡与部署选型（7 项 ADR）   │   B 专题自检（12 题与全书要点）   │   C 术语表与关于本书（作者 · 许可）</text>
        </svg>
      </div>
      <div class="diagram-caption">全书自底向上按 <code>L1–L3 → L4 → L0/L5</code> 展开，可靠性与安全作为独立横切分组收束。</div>
    </div>

    <h2 id="how-to-study">0.4 阅读路线</h2>
    <div class="card-grid">
      <div class="card">
        <h4>系统通读</h4>
        <p>按顺序 <a href="#ch1" data-goto-chapter="ch1">Ch 01</a> → <a href="#ch12" data-goto-chapter="ch12">Ch 12</a> 自底向上通读，先建立参考模型与会话生命周期，再逐层对照源码，最后完成 <a href="#app-b" data-goto-chapter="app-b">附录 B 专题自检</a>。</p>
      </div>
      <div class="card">
        <h4>Agent 编排方向</h4>
        <p>重点阅读 <a href="#ch2" data-goto-chapter="ch2">Ch 02（会话生命周期）</a>、<a href="#ch5" data-goto-chapter="ch5">Ch 05（提示词与上下文）</a>、<a href="#ch6" data-goto-chapter="ch6">Ch 06（执行循环与调度）</a> 与 <a href="#ch9" data-goto-chapter="ch9">Ch 09（故障复盘）</a>。</p>
      </div>
      <div class="card">
        <h4>运行时与架构方向</h4>
        <p>重点阅读 <a href="#ch3" data-goto-chapter="ch3">Ch 03（插件容器）</a>、<a href="#ch4" data-goto-chapter="ch4">Ch 04（会话日志与存储）</a>、<a href="#ch7" data-goto-chapter="ch7">Ch 07–08（集成与多端）</a> 与 <a href="#app-a" data-goto-chapter="app-a">附录 A（架构权衡）</a>。</p>
      </div>
      <div class="card">
        <h4>安全与审计方向</h4>
        <p>直接进入 <a href="#ch11" data-goto-chapter="ch11">Ch 11（威胁建模与安全控制）</a> 与 <a href="#ch12" data-goto-chapter="ch12">Ch 12（风险验证与修复方案）</a>，对照 5 条风险路径、动态实测与 5 项源码补丁。</p>
      </div>
    </div>

    <h2 id="ch0-takeaways">0.5 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>按架构层次组织内容</strong>：从参考模型出发，依次覆盖 Agent Core、Harness Runtime、工程权衡与可靠性、安全架构、跨层专题自检，六个域互不重叠。</li>
        <li><strong>区分 Agent 与 Harness 两层职责</strong>：Agent Core 聚焦推理循环、上下文治理与工具编排；Harness Runtime 聚焦插件内核、能力抽象（Capability Seam）、沙箱隔离与多端承载。</li>
        <li><strong>结论全部锚定源码</strong>：本文档中所有机制、配置默认值与安全结论均绑定具体文件路径与行号，建议配合本地源码仓库对照查阅。</li>
      </ul>
    </div>
  `,
});
