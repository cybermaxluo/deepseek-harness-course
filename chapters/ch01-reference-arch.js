window.DSH_CHAPTERS.push({
  id: 'ch1',
  num: '01',
  group: '1. 架构基础',
  shortTitle: '参考架构与设计约束',
  sections: [
    { id: 'five-layer-model', title: '1.1 五层参考架构' },
    { id: 'eight-principles', title: '1.2 通用设计原则' },
    { id: 'design-blueprint', title: '1.3 架构设计落地步骤' },
    { id: 'ch1-takeaways', title: '1.4 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag success">1. 架构基础 · 第 1 章</span>
      <span class="tag takeaway">框架无关 · 可跨项目迁移</span>
    </div>
    <h1>参考架构与设计约束</h1>
    <p class="chapter-lead">
      本章剥离 <code>dsh</code> 与 Cordis 的具体实现，归纳通用的 <strong>Agent + Harness 五层参考架构</strong>与 <strong>8 条工程设计原则</strong>，用于指导同类 Agent 平台架构设计。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>不依赖具体框架名，画出五层 Agent + Harness 架构，并说明每层的职责与依赖方向。</li>
        <li>解释为什么“日志即模型输入”、“增量更新 System Prompt”与“三角色能力抽象”分别决定可回放性、缓存命中率与跨环境复用能力。</li>
        <li>按五步顺序，为一个新 Agent 项目确定事件模型、隔离边界与多端接入方案。</li>
      </ul>
    </div>

    <h2 id="five-layer-model">1.1 五层参考架构</h2>
    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 1-1 · Agent + Harness 五层参考架构</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 940 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="通用Agent+Harness五层参考架构总图">
          <rect x="0" y="0" width="940" height="500" rx="10" fill="var(--svg-bg)"/>

          <!-- Left Vertical Axis: Cross-cutting Control Plane -->
          <rect x="18" y="20" width="142" height="460" rx="9" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.5"/>
          <text x="89" y="48" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">通用基础层</text>
          <text x="89" y="66" text-anchor="middle" font-size="10.5" fill="var(--svg-subtext)">Infrastructure</text>

          <rect x="30" y="84" width="118" height="68" rx="6" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)"/>
          <text x="89" y="106" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">IoC / 插件容器</text>
          <text x="89" y="123" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">依赖注入 · 作用域隔离</text>
          <text x="89" y="138" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">可逆 Effect · 热重载</text>

          <rect x="30" y="166" width="118" height="68" rx="6" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)"/>
          <text x="89" y="188" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">事件总线</text>
          <text x="89" y="205" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Session 日志事件</text>
          <text x="89" y="220" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Agent / 能力拦截钩子</text>

          <rect x="30" y="248" width="118" height="68" rx="6" fill="var(--svg-surface)" stroke="var(--svg-red-stroke)"/>
          <text x="89" y="270" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">安全与审批控制</text>
          <text x="89" y="287" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Fail-Closed 策略引擎</text>
          <text x="89" y="302" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Auth / Origin / 凭据隔离</text>

          <rect x="30" y="330" width="118" height="68" rx="6" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)"/>
          <text x="89" y="352" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">可观测与回放</text>
          <text x="89" y="369" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">无密钥录制快照</text>
          <text x="89" y="384" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">OTel 遥测 + 脱敏管道</text>

          <rect x="30" y="412" width="118" height="54" rx="6" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)"/>
          <text x="89" y="434" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">分层配置组装</text>
          <text x="89" y="451" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Profile + Patch 覆盖</text>

          <!-- Layer 5: Surfaces -->
          <rect x="178" y="20" width="744" height="72" rx="9" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="196" y="44" font-size="13" font-weight="700" fill="var(--svg-text)">L5 · 交互与接入层（Surfaces &amp; Carrier）</text>
          <text x="196" y="64" font-size="11" fill="var(--svg-subtext)">CLI / Headless   |   Web SPA (浏览器插件树)   |   Electron Desktop (GPU 零拷贝)   |   ACP (IDE)   |   TS &amp; Python SDK</text>
          <text x="196" y="81" font-size="10.2" fill="var(--svg-blue-stroke)">通信协议：强类型 RPC Gateway (Unary + 多路复用 WS) / NDJSON-RPC over stdio · 统一从 Session Projection 派生视图</text>

          <!-- Layer 4: Agent Core -->
          <rect x="178" y="106" width="744" height="92" rx="9" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.5"/>
          <text x="196" y="130" font-size="13" font-weight="700" fill="var(--svg-text)">L4 · 智能体编排层（Agent Core &amp; Orchestration）</text>
          <rect x="196" y="140" width="166" height="46" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)"/>
          <text x="279" y="159" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">Turn/Step 主循环</text>
          <text x="279" y="176" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Durable Inbox · Recovery</text>

          <rect x="374" y="140" width="170" height="46" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)"/>
          <text x="459" y="159" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">上下文与压缩引擎</text>
          <text x="459" y="176" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">KV 增量头 · Pruner · 摘要</text>

          <rect x="556" y="140" width="170" height="46" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)"/>
          <text x="641" y="159" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">工具调度与 PTC</text>
          <text x="641" y="176" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">ToolStep · 屏障池 · run_code</text>

          <rect x="738" y="140" width="168" height="46" rx="6" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)"/>
          <text x="822" y="159" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">多 Agent &amp; HITL</text>
          <text x="822" y="176" text-anchor="middle" font-size="9.8" fill="var(--svg-subtext)">Subagent · Teams · Approval</text>

          <!-- Layer 3: State & Event Plane -->
          <rect x="178" y="212" width="744" height="74" rx="9" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.4"/>
          <text x="196" y="236" font-size="13" font-weight="700" fill="var(--svg-text)">L3 · 会话持久化与状态层（Session Log &amp; State）</text>
          <text x="196" y="256" font-size="11" fill="var(--svg-subtext)">Append-only Session Log（不可变事件流 + Surface 折叠） · 邻接不可变迁移链 (vN→vN+1) · 纯函数 Projection + 滞后缓存</text>
          <text x="196" y="274" font-size="10.2" fill="var(--svg-green-stroke)">核心约束：Model-visible ⟺ logged · 附件内容寻址存储 · Spill 私有落盘 · SQLite FTS 检索</text>

          <!-- Layer 2: Capability Seams -->
          <rect x="178" y="300" width="744" height="82" rx="9" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="196" y="324" font-size="13" font-weight="700" fill="var(--svg-text)">L2 · 能力抽象层（Capability Interfaces）</text>
          <text x="196" y="346" font-size="11" fill="var(--svg-subtext)">LLM Adapter Seam   |   FS Seam   |   Subprocess / Shell / PTY Seam   |   Sandbox Seam   |   Web Seam   |   MCP / Skill / LSP / CUA Seam</text>
          <text x="196" y="368" font-size="10.5" fill="var(--svg-subtext)">作用：工具/UI（Consumer）与底层实现（Provider）解耦，替换实现即可切换执行环境</text>

          <!-- Layer 1: Execution & OS World -->
          <rect x="178" y="396" width="744" height="84" rx="9" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.4"/>
          <text x="196" y="420" font-size="13" font-weight="700" fill="var(--svg-text)">L1 · 执行环境与宿主机（Execution &amp; Host OS）</text>
          <text x="196" y="441" font-size="11" fill="var(--svg-subtext)">OS 写沙箱 (bwrap / Landlock / Seatbelt / Windows ACL)  ·  SSH 远端机  ·  Node PTC Worker  ·  MCP 外部服务</text>
          <text x="196" y="462" font-size="11" fill="var(--svg-subtext)">原生桌面 CUA 助手 (macOS Swift/SkyLight/SCK · Windows .NET/UIA/WGC)  ·  宿主机文件系统 / 凭据 / 网络</text>
        </svg>
      </div>
      <div class="diagram-caption">说明：L5 多端接入、L4 智能体编排、L3 会话持久化与状态、L2 能力抽象层、L1 隔离执行环境，左侧以插件容器、事件总线、安全控制、可观测与分层配置贯穿全栈。</div>
    </div>

    <h2 id="eight-principles">1.2 通用设计原则</h2>
    <p>这 8 条原则完全独立于具体编程语言与框架，适用于任何生产级 LLM Agent 系统架构设计：</p>

    <div class="card-grid">
      <div class="info-card">
        <h4>1. 会话日志作为上下文来源</h4>
        <p><strong>核心</strong>：<code>Model-visible ⟺ logged</code>。不把对话历史当内存可变数组维护，而作为 Append-only 事件流存储，每次请求纯函数投影 <code>messages[]</code>。</p>
        <p><strong>收益</strong>：直接获得分叉（Fork）、断点恢复（Resume）、无密钥快照回归测试，以及可审计的压缩溯源。</p>
      </div>
      <div class="info-card">
        <h4>2. 缓存前缀优先</h4>
        <p><strong>核心</strong>：把 Prompt 前缀稳定性作为核心性能与成本指标——系统提示变更走增量追加而非改写 0 号节点；工具列表排序固定且模式切换不随意删减工具；摘要压缩复用原前缀触发缓存命中。</p>
        <p><strong>收益</strong>：长程多步任务推理成本和首字延迟（TTFT）显著下降。</p>
      </div>
      <div class="info-card">
        <h4>3. 三角色能力接口</h4>
        <p><strong>核心</strong>：把每项外部能力拆成「接口定义 + 底层实现 + 上层消费」三层，禁止工具直接耦合本地文件系统或特定厂商 SDK。</p>
        <p><strong>收益</strong>：从本地执行迁移到 Docker / MicroVM / SSH 远端或替换模型供应商时，上层工具与 UI 直接复用。</p>
      </div>
      <div class="info-card">
        <h4>4. 独立控制面</h4>
        <p><strong>核心</strong>：通过环绕式中间件（Waterfall）在 <code>pre-step</code>、<code>pre-execute</code>、<code>execute</code>、<code>post-execute</code>、<code>request-error</code> 等扩展点注入重试、压缩、审批、超时与 Spill 策略，不把逻辑硬塞进主循环。</p>
        <p><strong>收益</strong>：主循环精简稳定、边界清晰，策略可独立单测与热插拔。</p>
      </div>
      <div class="info-card">
        <h4>5. 策略默认拒绝（Fail-Closed）</h4>
        <p><strong>核心</strong>：凡安全与策略控制（审批、沙箱、权限、未识别持久化格式、Origin 校验），遇缺失、异常或超预期返回值必须拒绝执行，严禁静默降级为无保护模式。</p>
        <p><strong>反例</strong>：DSH 的实验插件 <code>auto-review</code> 卸载时反而降级到 <code>danger-full-access</code>，正是违反此原则的典型高危缺陷。</p>
      </div>
      <div class="info-card">
        <h4>6. 作用域隔离与可逆清理</h4>
        <p><strong>核心</strong>：多会话、多子 Agent 共存时，用层级 Scope 隔离工具集与配置；任何资源注册（监听、定时器、子进程、锁）必须绑定可逆清理器，且销毁时等待真正静默（Quiescence）。</p>
        <p><strong>收益</strong>：避免僵尸子进程、跨会话状态污染与内存泄漏。</p>
      </div>
      <div class="info-card">
        <h4>7. 屏障与有界并发</h4>
        <p><strong>核心</strong>：多工具批次默认独占，仅对显式声明无副作用的并发安全工具开有界并发池；同时 <code>prepare</code>（审批）与 <code>complete</code>（落盘）严格按模型输出顺序串行。</p>
        <p><strong>收益</strong>：在保证顺序语义与审批确定性的前提下提升 I/O 并发效率。</p>
      </div>
      <div class="info-card">
        <h4>8. 滞后缓存与显式配置</h4>
        <p><strong>核心</strong>：衍生缓存先落盘主日志再刷缓存（允许落后，不超前）；跨包边界的默认值在入口显式 <code>resolve(req): Spec</code>，不在执行深处隐藏 <code>?? default</code>。</p>
        <p><strong>收益</strong>：崩溃恢复不会读到脏缓存，安全与配置策略集中可见、便于审计。</p>
      </div>
    </div>

    <h2 id="design-blueprint">1.3 架构设计落地步骤</h2>
    <p>从零设计一个支持多端、长程任务与工具执行的 Agent 平台时，可按以下五个步骤确定架构：</p>
    <ol>
      <li><strong>Step 1 · 划清分层边界</strong>：明确分离 <strong>Agent 层</strong>（Turn/Step、上下文压缩、工具编排）与 <strong>Harness 底座</strong>（能力接口、持久化、沙箱、多端接入），禁止业务工具直接 import 底层执行实现。</li>
      <li><strong>Step 2 · 锁定会话日志契约</strong>：定义最小完备的 <code>SessionEvent</code> 集合与不可变存储格式，确立 <code>Model-visible ⟺ logged</code>，设计滞后投影缓存与中断尾日志修复规则（<code>claim.pending</code> + <code>ToolCallRecovery</code>）。</li>
      <li><strong>Step 3 · 设计缓存友好循环</strong>：在主循环上暴露独立的拦截扩展点，落实增量 System Admission、有序工具快照 <code>ToolStep</code>、Barrier 并发调度以及三级上下文治理（Spill → Pruner → Prefix 摘要）。</li>
      <li><strong>Step 4 · 建立能力接口与多端接入</strong>：通过统一能力接口适配本地、容器或远端执行环境，对外只暴露单一强类型 RPC/Projection 投影面，使 CLI、Web、Desktop、IDE 与 SDK 共享同一套状态语义。</li>
      <li><strong>Step 5 · 叠加纵深安全与硬预算上限</strong>：在执行层补齐读/写/网三项隔离，凭据移出沙箱，控制面全量 Fail-Closed，并为主循环与子 Agent 树设置硬性的步数、时长、Token 与并发上限。</li>
    </ol>

    <h2 id="ch1-takeaways">1.4 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>五层参考架构</strong>清晰解耦了交互接入层（L5）、编排逻辑（L4）、会话持久化（L3）、能力抽象（L2）与物理执行环境（L1），通用基础层保证所有策略可插拔且统一受控。</li>
        <li><strong>8 条设计原则对应四类工程目标</strong>：可复现性（原则 1/8）、推理经济性（原则 2）、演化与扩展性（原则 3/4/6）、以及并发与安全可靠性（原则 5/7）。</li>
        <li><strong>先定事件契约与隔离边界，再写循环细节</strong>：事件模型、能力接口（Capability Seam）和安全控制决定了系统上限，主循环本身保持精简稳定即可。</li>
      </ul>
    </div>
  `,
});
