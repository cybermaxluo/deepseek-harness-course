window.DSH_CHAPTERS.push({
  id: 'ch0',
  num: '00',
  group: '概览与架构',
  shortTitle: '导读与项目概览',
  sections: [
    { id: 'why-dsh', title: '0.1 研究背景与问题域' },
    { id: 'repo-metrics', title: '0.2 源码规模与实测指标' },
    { id: 'course-map', title: '0.3 文档结构与模块划分' },
    { id: 'how-to-study', title: '0.4 阅读路线' },
    { id: 'ch0-takeaways', title: '0.5 本章要点' },
    { id: 'about-author', title: '0.6 关于作者与开源许可' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">概览与架构</span>
      <span class="tag">第 0 章</span>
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

    <h2 id="course-map">0.3 文档结构与模块划分</h2>
    <p>
      文档按 Agent 系统的架构层次划分为六个相互独立的模块：<strong>概览与架构 → Agent 核心 → Harness 运行时 → 权衡与可靠性 → 安全设计 → 专题自检</strong>。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 0-1 · 文档模块结构图</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 920 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="文档模块结构图">
          <defs>
            <marker id="arr0" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="920" height="430" rx="8" fill="var(--svg-bg)"/>

          <!-- Domain 1: Overview & Reference Model -->
          <rect x="24" y="18" width="872" height="72" rx="6" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="42" y="40" font-size="12.5" font-weight="700" fill="var(--svg-text)">1. 概览与架构（Overview &amp; Reference Model）</text>
          <text x="42" y="61" font-size="11.2" fill="var(--svg-subtext)">Ch 00 导读与项目概览   │   Ch 01 五层参考架构与设计原则</text>
          <text x="42" y="79" font-size="10.2" fill="var(--svg-blue-stroke)">目标：先建立脱离具体框架的 Agent + Harness 参考架构</text>

          <path d="M 240 90 L 240 120" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>
          <path d="M 680 90 L 680 120" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>

          <!-- Domain 2 & 3: Agent Core + Harness Runtime -->
          <rect x="24" y="122" width="424" height="106" rx="6" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="40" y="145" font-size="12.5" font-weight="700" fill="var(--svg-text)">2. Agent 核心（Agent Core）</text>
          <text x="40" y="166" font-size="11.2" font-weight="600" fill="var(--svg-text)">Ch 02 · Agent 核心子系统</text>
          <text x="40" y="185" font-size="10.8" fill="var(--svg-subtext)">• Prompt 管线 · Turn/Step 主循环 · Durable Inbox</text>
          <text x="40" y="202" font-size="10.8" fill="var(--svg-subtext)">• 三级上下文压缩 · 工具并发屏障/PTC · 多 Agent · 事件溯源</text>
          <text x="40" y="218" font-size="10.2" fill="var(--svg-subtext)">关注：推理循环、上下文一致性、状态持久化与 HITL</text>

          <rect x="472" y="122" width="424" height="106" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <text x="488" y="145" font-size="12.5" font-weight="700" fill="var(--svg-text)">3. Harness 运行时（Harness Runtime）</text>
          <text x="488" y="166" font-size="11.2" font-weight="600" fill="var(--svg-text)">Ch 03 · 插件内核、能力抽象（Capability Seam）、MCP 与 CUA</text>
          <text x="488" y="185" font-size="10.8" fill="var(--svg-subtext)">• Cordis IoC · Waterfall 中间件 · 三角色 Capability Seam</text>
          <text x="488" y="202" font-size="10.8" fill="var(--svg-subtext)">• 5 层 Profile 与多端拓扑 · MCP · 跨平台 CUA 与 GPU 零拷贝</text>
          <text x="488" y="218" font-size="10.2" fill="var(--svg-subtext)">关注：系统装配、可插拔扩展、跨进程/OS 执行接入与发布</text>

          <path d="M 240 228 L 240 258" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>
          <path d="M 680 228 L 680 258" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr0)"/>

          <!-- Domain 4 & 5: Engineering Quality + Security Architecture -->
          <rect x="24" y="260" width="424" height="96" rx="6" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.3"/>
          <text x="40" y="283" font-size="12.5" font-weight="700" fill="var(--svg-text)">4. 权衡与可靠性（Trade-offs &amp; Reliability）</text>
          <text x="40" y="305" font-size="11" fill="var(--svg-subtext)">• Ch 04：7 项子系统设计权衡与场景选型</text>
          <text x="40" y="324" font-size="11" fill="var(--svg-subtext)">• Ch 05：运行期常见问题 + 4 篇仓库 Postmortem</text>
          <text x="40" y="343" font-size="10.2" fill="var(--svg-subtext)">关注：工程决策边界与非恶意故障防控</text>

          <rect x="472" y="260" width="424" height="96" rx="6" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.4"/>
          <text x="488" y="283" font-size="12.5" font-weight="700" fill="var(--svg-red-stroke)">5. 安全设计（Security Architecture）</text>
          <text x="488" y="305" font-size="11" fill="var(--svg-subtext)">• Ch 06：4 道信任边界 · 审批与提权流 · 现有安全控制</text>
          <text x="488" y="324" font-size="11" fill="var(--svg-subtext)">• 9 项风险分析与 5 条风险路径 · 加固建议与检查表</text>
          <text x="488" y="343" font-size="10.2" fill="var(--svg-red-stroke)">关注：恶意对抗下的威胁模型与纵深防御</text>

          <!-- Domain 6: Cross-layer Review -->
          <path d="M 240 356 L 380 378" stroke="var(--svg-stroke-strong)" stroke-width="1.3" marker-end="url(#arr0)"/>
          <path d="M 680 356 L 540 378" stroke="var(--svg-stroke-strong)" stroke-width="1.3" marker-end="url(#arr0)"/>

          <rect x="140" y="380" width="640" height="36" rx="6" fill="var(--svg-surface-2)" stroke="var(--svg-stroke-strong)" stroke-width="1.3"/>
          <text x="460" y="403" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">6. 专题自检（Ch 07：12 个跨层架构与安全专题）</text>
        </svg>
      </div>
      <div class="diagram-caption">全书共含 9 张矢量架构图，任意图表均可点击放大缩放；顶栏「要点」按钮可高亮各章学习目标与要点。</div>
    </div>

    <h2 id="how-to-study">0.4 阅读路线</h2>
    <div class="card-grid">
      <div class="info-card">
        <h4>路线 A：按顺序通读（推荐）</h4>
        <p>直接按章节顺序 <a href="#ch1" data-goto-chapter="ch1">Ch 01</a> → <a href="#ch2" data-goto-chapter="ch2">Ch 02</a> → <a href="#ch3" data-goto-chapter="ch3">Ch 03</a> → <a href="#ch4" data-goto-chapter="ch4">Ch 04~06</a> 逐层下钻，先立五层参考模型再读源码实现，最后结合 <a href="#ch7" data-goto-chapter="ch7">Ch 07</a> 专题自检。</p>
      </div>
      <div class="info-card">
        <h4>路线 B：关注 Agent 编排与上下文</h4>
        <p>优先精读 <a href="#ch2" data-goto-chapter="ch2">Ch 02（Agent Core）</a> 与 <a href="#ch5" data-goto-chapter="ch5">Ch 05（运行期问题与事故复盘）</a>，聚焦主循环、上下文压缩、PTC 与多 Agent 治理。</p>
      </div>
      <div class="info-card">
        <h4>路线 C：关注运行时、插件与多端</h4>
        <p>重点精读 <a href="#ch1" data-goto-chapter="ch1">Ch 01（参考架构）</a>、<a href="#ch3" data-goto-chapter="ch3">Ch 03（Harness Runtime）</a> 与 <a href="#ch4" data-goto-chapter="ch4">Ch 04（工程权衡与选型）</a>。</p>
      </div>
      <div class="info-card">
        <h4>路线 D：关注威胁模型与安全审计</h4>
        <p>直接阅读 <a href="#ch6" data-goto-chapter="ch6">Ch 06（安全设计）</a>，对照威胁建模矩阵、5 条风险路径与 P0/P1/P2 加固建议完成安全复盘。</p>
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

    <h2 id="about-author">0.6 关于作者与开源许可</h2>
    <div class="stack-list">
      <div class="stack-card">
        <h4>关于 Max Luo</h4>
        <p>
          <strong>Max Luo</strong>（GitHub：<a href="https://github.com/cybermaxluo" target="_blank" rel="noopener">@cybermaxluo</a>），从事网络安全工作十余年，曾在加密货币交易所负责 AI 安全工程团队，也曾负责 SHEIN 的全球应用安全与 AI 安全工作。主要关注 Agent 安全架构、Web3 安全架构，以及 AI Agent 在企业安全体系建设中的工程落地。
        </p>
        <p>
          其他开源项目与写作：
          <a href="https://github.com/teloa-ai/teloa" target="_blank" rel="noopener">Teloa</a>、
          <a href="https://github.com/teloa-ai/agent-baseline-assessor" target="_blank" rel="noopener">Teloa 智能体安全基线</a>、
          <a href="https://xeye.io/key" target="_blank" rel="noopener">Xeye Key</a>（<a href="https://xeye.io/" target="_blank" rel="noopener">Xeye Labs</a>）、
          <a href="https://github.com/cybermaxluo/AISecOps" target="_blank" rel="noopener">《AISecOps》</a>、
          <a href="https://github.com/cybermaxluo/web3-quant-course" target="_blank" rel="noopener">《量化交易入门实验课》</a>与
          <a href="https://github.com/cybermaxluo/crypto-exchange-security-research" target="_blank" rel="noopener">Web3 交易所安全研究</a>。
        </p>
        <p>
          <strong>致谢与开源许可</strong>：感谢 DeepSeek 团队开源 <code>deepseek-ai/deepseek-harness</code>，以及仓库内公开维护的架构设计文档、防御模式规范（<code>docs/defensive-patterns/</code>）与真实事故复盘（<code>docs/postmortem/</code>），为社区提供了完整的生产级 Agent Harness 参考实现。本文档为社区独立学习档案，非 DeepSeek 官方文档或背书；“DeepSeek Harness” 商标及标识归 DeepSeek 所有。原创正文与架构图示采用 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> 许可，基于 <code>v0.3.0-rc.3</code>（commit <code>d87fa15e</code>）源码整理，引用源码与原项目规范遵循各自开源协议。
        </p>
      </div>
    </div>
  `,
});
