window.DSH_CHAPTERS.push({
  id: 'ch7',
  num: '07',
  group: '专题自检',
  shortTitle: '架构专题与自检',
  sections: [
    { id: 'qa-guide', title: '7.1 专题筛选' },
    { id: 'qa-list', title: '7.2 12 个工程专题' },
    { id: 'master-summary', title: '7.3 全书要点汇总' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag takeaway">专题自检 · 第 7 章</span>
      <span class="tag">Agent 内核 · Harness 底座 · CUA 底层 · 安全攻防</span>
    </div>
    <h1>架构专题与自检（12 专题）</h1>
    <p class="chapter-lead">
      学完前六章后，本章将全书核心工程问题整理为 <strong>12 个跨章节综合专题</strong>。每个专题采用标准化四段式结构：「<strong>核心知识点 → 核心结论 → dsh 源码实证 → 工程延伸与架构演进</strong>」。建议先点击右侧<strong>“全部折叠（自测思考）”</strong>，自己独立推演一遍再展开对照，检验掌握程度。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>不回看正文，独立回答 12 个跨层架构与安全问题，说出结论、对应源码依据以及生产环境改造方向。</li>
        <li>定位回答卡壳的专题，回到对应章节对照源码补齐盲区。</li>
      </ul>
    </div>

    <div id="qa-guide" class="qa-toolbar">
      <button class="filter-btn active" data-filter="all">全部 12 专题</button>
      <button class="filter-btn" data-filter="agent">Agent 内核 (4)</button>
      <button class="filter-btn" data-filter="harness">Harness 底座 (3)</button>
      <button class="filter-btn" data-filter="cua">CUA 底层 (2)</button>
      <button class="filter-btn" data-filter="security">安全攻防 (3)</button>
      <button class="filter-btn" data-toggle-all-qa style="margin-left:auto">全部折叠（自测思考）</button>
    </div>

    <div id="qa-list">
      <!-- Topic 1 -->
      <div class="qa-card open" data-category="agent">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag blue">Agent 内核</span><span class="tag">专题 01</span></div>
            如何设计生产级 Agent 主循环，保证流式中断、崩溃重启与并发工具调用都不破坏状态一致性？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>Turn/Step 双层状态机、事件溯源取消安全点、Durable Inbox 认领回退、API 协议完整性修复、Barrier 并发调度。</p>
          <div class="qa-section-label">核心结论</div>
          <p>围绕三根支柱保一致性：① <strong>事件溯源 + 取消安全点</strong>（模型可见内容先写日志，准备阶段取消零脏写）；② <strong>Durable Inbox 认领回退</strong>（未入 <code>step/start</code> 前挂在 <code>claim.pending</code>，中断可退回）；③ <strong>ToolCallRecovery + 屏障并发</strong>（中途崩溃自动补齐合成 <code>tool/result</code>，读工具并发池、写工具独占屏障、提交严格保序）。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p>在 <code>packages/core/agent-loop/src/agent.ts</code> 中，失败/重试流写入 log-only 的 <code>assistant/attempt</code> 而非 <code>assistant/message</code>；工具批次在 <code>packages/core/tools/src/batch.ts</code> 中拆为串行 <code>prepare</code> → 有界并发 <code>dispatch</code>（<code>maxParallelToolCalls=10</code>）→ 严格顺序 <code>complete</code>，默认 fail-closed 为 <code>exclusive</code>。</p>
          <div class="qa-section-label extend">工程延伸与演进：子进程忽略 SIGTERM 时的超时处理</div>
          <p>参考 <code>packages/guard/timeout-policy</code> 实现<strong>合作式超时等待完全退出</strong>（不直接丢弃 Promise 制造孤儿进程），并遵循 <code>docs/defensive-patterns/general.md</code> 独立上报 <code>timedOut</code>、<code>signal</code>、<code>exitCode</code> 三个独立字段，不用 <code>exitCode === 0</code> 掩盖超时事实。</p>
        </div>
      </div>

      <!-- Topic 2 -->
      <div class="qa-card open" data-category="agent">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag blue">Agent 内核</span><span class="tag">专题 02</span></div>
            长程 Agent 如何统筹上下文压缩与 KV-Cache 命中率？压缩机制存在哪些信息丢失风险？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>Prompt Cache 前缀稳定性、混合 Token 水位计量、Spill → Pruner → LLM 摘要三级漏斗、压缩后头部重建。</p>
          <div class="qa-section-label">核心结论</div>
          <p>防失效靠：System Prompt 变更走增量追加而非改写 0 号节点、工具排序固定且模式切换不轻易删工具、摘要压缩复用原前缀触发缓存命中。压缩分三级：工具大输出前置 Spill 落盘 → 无模型 Pruner 裁剪 → 触发阈值再走 LLM 摘要，并用 <code>surfaceOp: replace</code> 保留原始审计账。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>TokenMeter</code> 采用「锚定最新 provider usage + 保守下界估算」混合计量；<code>compaction-basic</code> 在 <code>thresholdRatio=0.8</code> 触发，尾部保 <code>16%</code> 且保证不拆散 <code>tool_call/result</code> 对，提交后标记 <code>needsRebuild=true</code> 在下次请求同步重建 System Head。</p>
          <div class="qa-section-label extend">工程延伸与演进：如何改进 dsh 压缩的三个已知局限</div>
          <p>① <code>compaction-tool-result-pruner</code> 超过 8192 字符会无差别砍掉<strong>包括最新工具结果</strong>的中间段且不留 Spill 路径——应保护最近 N 步结果并优先走 Spill；② <code>CHARS_PER_TOKEN=4</code> 严重低估中文与代码，应换真实 tokenizer 或对非 ASCII 字符加权；③ <code>compaction/start</code> 写入后若 <code>end</code> 失败会锁死会话，需加租约/幂等恢复。</p>
        </div>
      </div>

      <!-- Topic 3 -->
      <div class="qa-card" data-category="agent">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag blue">Agent 内核</span><span class="tag">专题 03</span></div>
            PTC（Programmatic Tool Calling）的底层执行模型是什么？与原生 Function Calling 如何取舍？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>代码编排工具（CodeAct / PTC）、沙箱 Worker 进程通信、上下文折叠、策略一致透传。</p>
          <div class="qa-section-label">核心结论</div>
          <p>PTC 把几十个零散工具折叠成单一的 <code>run_code</code> 工具 + 强类型 SDK 定义，让模型写一段脚本在沙箱 Worker 里用循环/分支批量调用 <code>await tools.xxx()</code>，最后只把精炼聚合结果返还模型——<strong>用本地计算换 Token 带宽和 LLM 往返轮次</strong>。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>PtcToolRegistry</code> + <code>NodePtcRuntime</code> 默认用持久化 REPL Worker（512MB 堆上限、64MiB 输出上限、每分钟 1024 子调用上限），每次嵌套子调用仍通过 JSON-RPC 回到 Host 完整走审批、Guard 和 <code>tool/ptc-dispatch</code> 审计日志，只将外层输出放入模型 Surface。</p>
          <div class="qa-section-label extend">工程延伸与演进：PTC 生产落地的三个关键约束</div>
          <p>① <strong>状态丢失显式通告</strong>：沙箱模式或工作区根目录变更会终止持久化 Worker，必须注入 <code>ptc-runtime/state-lost</code> 通知模型变量已重置；② <strong>VM 禁 API 不等于安全边界</strong>：<code>node-api-policy.ts</code> 明确说明剔除全局对象不是隔离边界，必须依赖 OS 沙箱隔离；③ 适合强代码模型，生产可按任务复杂度动态切换 preset。</p>
        </div>
      </div>

      <!-- Topic 4 -->
      <div class="qa-card" data-category="agent">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag blue">Agent 内核</span><span class="tag">专题 04</span></div>
            多 Agent / Subagent 与 Agent Teams 如何避免上下文爆炸、权限膨胀与无限递归失控？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>子会话隔离与 <code>forkAsOf</code>、单调深度限制、共享根日志任务板 CAS/DAG、预算与级联取消。</p>
          <div class="qa-section-label">核心结论</div>
          <p>四维治理缺一不可：<strong>① 上下文隔离</strong>（独立 Session 仅回传摘要，按需 fork 前缀）；<strong>② 轻量协同</strong>（共享根日志任务板 + <code>expectedRevision</code> 乐观锁 + DAG 环检测）；<strong>③ 权限单向降级</strong>（子 Agent 禁止弹窗与系统输入，且默认不继承高危无沙箱预设）；<strong>④ 硬预算与级联终止</strong>（步数/Token/总派生数硬上限 + 取消必须递归传到孙子节点）。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>dsh</code> 的优点：<code>delegationDepth</code> 持久化在 <code>SessionHeader</code> 防恢复重置、子 Agent 固定 <code>approval='never'</code> 且禁 CUA 系统输入、Teams 用 CAS 防并发冲突。同时源码也暴露四处缺口：无总步数/总 Token 上限、外部 Provider <code>depthLimit: false</code>、<code>interrupt_agent</code> 不停孙子节点、以及子 Agent 会继承 <code>danger-full-access</code>。</p>
          <div class="qa-section-label extend">工程延伸与演进：Workflow 编排与子 Agent 池协同</div>
          <p>确定性 Fan-out/Pipeline 适合用 <code>workflow-ptc</code>，但外层不应设 <code>timeoutMs: null</code>，且 Workflow 并发度需与 <code>SubagentRuntime.maxActiveSubagents</code> 统一配额防冲突。</p>
        </div>
      </div>

      <!-- Topic 5 -->
      <div class="qa-card" data-category="harness">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag teal">Harness 底座</span><span class="tag">专题 05</span></div>
            如何通过插件容器与能力抽象（Capability Seam），让同一套核心同时支撑 CLI、Web、Desktop、IDE 和 SDK？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>Cordis IoC 与 Reversible Effects、三角色 Capability Seam、5 层声明式 Profile、前后端一体化插件（Dual-Face）与 Typert RPC。</p>
          <div class="qa-section-label">核心结论</div>
          <p>实现多端复用的核心在于<strong>三个统一</strong>：① <strong>统一启动与分层 Profile</strong>（底层 Base + 形态 Bundle + Patch 叠加）；② <strong>三角色 Capability Seam</strong>（Service Definition / Provider / Consumer 解耦）；③ <strong>统一 Projection 与强类型 RPC 网关</strong>（所有 UI/SDK 只是对同一套事件投影的不同前端形态）。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>dsh</code> 通过 <code>dsh-base</code>（104 项）叠加不同 Bundle 产出 7 种 Profile；Web 和 Electron Desktop 复用同一套前端 Cordis 壳和 Typert RPC；把 <code>ctx.fs</code>/<code>ctx.subprocess</code> 切换为 SSH 实现即可无需改写上层代码即可迁移 Bash/PTY/LSP。</p>
          <div class="qa-section-label extend">工程延伸与演进：全插件 IoC 装配期故障的系统化防控</div>
          <p>汲取 <strong>PM-0001 与 PM-0002</strong> 教训：单测绕过真实 Loader 会漏掉导出格式错误（<code>export default</code> 吞掉 <code>inject</code>）与配置表达式错误（<code>!!js</code>）。必须配套“无密钥真实 Loader 启动 E2E + CI 静态配置校验 + 快照语义红线门禁”。</p>
        </div>
      </div>

      <!-- Topic 6 -->
      <div class="qa-card" data-category="harness">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag teal">Harness 底座</span><span class="tag">专题 06</span></div>
            事件溯源用于 Agent 会话持久化有哪些架构收益与代价？如何安全演进存储格式？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>Append-only 日志、滞后投影缓存（Lagging Cache）、不可变邻接迁移链（v0→v4）、多进程写租约、V8 Sliced-String。</p>
          <div class="qa-section-label">核心结论</div>
          <p>收益在于<strong>可回放、可分叉、无状态漂移、直接支持无密钥快照测试</strong>；代价是冷启动重放慢、难以原地擦除敏感数据、多进程写互斥复杂。性能靠<strong>滞后投影缓存</strong>（先 flush 日志再写缓存，允许落后不领先）；格式安全演进靠<strong>不可变邻接迁移链</strong>（不覆盖老代际文件）。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>SESSION_FORMAT_VERSION=4</code>，按 <code>session.vN.jsonl[.zstd]</code> 分代存储；写打开先流式串联 <code>v0→v4</code> 写 <code>0600</code> 临时文件，逐条重放验证内嵌 <code>AssistantStreamRecord[]</code> 再原子独占发布；未识别事件缺 <code>ignorable: true</code> 时 Fail-Closed 拒读；多进程靠原生 <code>flock</code> 写租约互斥。</p>
          <div class="qa-section-label extend">工程延伸与演进：长会话内存卫生（V8 Sliced-String）</div>
          <p>在 Node.js 里对 16MB 大文件执行 <code>slice(0, 200)</code> 存入会话元数据会继续持有整块 16MB 父字符串堆内存，必须经 <code>Buffer.from(..., 'utf16le').toString('utf16le')</code> 显式断链拷贝。</p>
        </div>
      </div>

      <!-- Topic 7 -->
      <div class="qa-card" data-category="harness">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag teal">Harness 底座</span><span class="tag">专题 07</span></div>
            生产级 Harness 接入大量 MCP Server 时，如何处理命名冲突、上下文膨胀、生命周期与安全？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p><code>stdio</code> / <code>Streamable HTTP</code>、命名空间确定性前缀、按需加载（On-demand Tool Loading）、工具投毒防御。</p>
          <div class="qa-section-label">核心结论</div>
          <p>四步工程治理：① <strong>命名空间前缀</strong>（<code>mcp__&lt;server&gt;__&lt;tool&gt;</code> + 超长哈希）防冲突；② <strong>按需加载</strong>——初始只暴露一个 <code>load_tools</code> 元工具与目录摘要，按需动态挂载目标 Schema 避免占满上下文窗口；③ <strong>Fiber 级生命周期 + 指数退避重连</strong>；④ <strong>子进程环境清洗 + 沙箱约束</strong>。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>packages/mcp/mcp-client</code> 支持 <code>stdio</code> 与 <code>streamable-http</code>（含 PKCE OAuth、<code>\${credential:REF}</code> 模板与报错自动脱敏）、<code>toolLoading: 'on-demand'</code>、<code>tools/list</code> 原子换代；但当前 <code>StdioClientTransport</code> <strong>尚未接入 <code>ctx.sandbox</code> 隔离</strong>，生产化需要补齐。</p>
          <div class="qa-section-label extend">工程延伸与演进：防御 MCP Tool Poisoning（工具投毒）</div>
          <p>MCP Server 返回的工具描述与 <code>instructions</code>（<code>dsh</code> 限 32 KiB）会直接进入系统提示，恶意 MCP 可借此隐藏提示注入诱导数据外泄，生产必须结合可信源签名、Schema 哈希钉扎与能力隔离。</p>
        </div>
      </div>

      <!-- Topic 8 -->
      <div class="qa-card" data-category="cua">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag amber">CUA 底层</span><span class="tag">专题 08</span></div>
            CUA 如何在跨平台下做到“后台点击不抢占用户光标”且“仅截取目标应用窗口”？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>四级干扰操控模型、AX / UIA 语义动作、SkyLight 私有 SPI 与 Win32 PostMessage、ScreenCaptureKit / WGC 窗口捕获、GPU 零拷贝。</p>
          <div class="qa-section-label">核心结论</div>
          <p>按干扰最小优先分级：首选 OS 语义辅助树（macOS AX / Windows UIA）直接触发控件动作；必须坐标点击时，采用平台窗口定向事件投递而不移动全局 HID 光标；截图采用现代窗口级图形捕获 API，避免捕获遮挡在其上的私密窗口。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><strong>macOS（Swift 独立进程 <code>DSHComputerUse.app</code>，Unix Socket + <code>getpeereid</code> UID 鉴权）</strong>：语义走 <code>AXUIElementPerformAction</code>；坐标点击动态 <code>dlopen</code> <code>SkyLight.framework</code> 私有 SPI（<code>CGEventSetWindowLocation</code> + 字段 40/51/91/92 + <code>SLEventPostToPid</code>）；单窗截图用 <code>ScreenCaptureKit</code> 的 <code>SCContentFilter(desktopIndependentWindow:)</code>。<br/>
          <strong>Windows（C# .NET 10 进程，私有 Named Pipe / WSL stdio 桥）</strong>：语义走 UIA Patterns；坐标用 <code>ChildWindowFromPointEx</code> + <code>ScreenToClient</code> + <code>Win32.PostMessage</code>；单窗截图用 WGC + D3D11 <code>CreateForWindow(hwnd)</code>。</p>
          <div class="qa-section-label extend">工程延伸与演进：高帧率低 CPU 桌面预览</div>
          <p><code>app-cast</code> + <code>frame-forwarding</code> C++ 接收器通过 <strong>macOS <code>IOSurface</code> + Mach Port</strong> 与 <strong>Windows DXGI <code>DuplicateHandle</code> 共享显存纹理</strong>（带 256-bit 凭证），零拷贝直通 Electron <code>SharedTextureImported</code> → <code>VideoFrame</code>，绕过 Host JS 堆内存拷贝。</p>
        </div>
      </div>

      <!-- Topic 9 -->
      <div class="qa-card" data-category="cua">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag amber">CUA 底层</span><span class="tag">专题 09</span></div>
            为什么将 CUA 拆为独立 Swift/.NET 原生守护进程，而仅把 <code>flock</code> 做成 Node N-API 扩展？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>故障域隔离、OS 权限主体绑定、跨子系统（WSL）兼容、Node ABI 解耦、跨平台签名工程。</p>
          <div class="qa-section-label">核心结论</div>
          <p>按风险与生命周期划定原生集成边界：① <strong>故障域隔离</strong>（桌面图形/辅助 API 挂起或崩溃不会影响主 Node 进程）；② <strong>OS 权限身份清晰</strong>（macOS 辅助功能/录屏授权绑定公证过的独立 <code>.app</code> Bundle，而非泛化的 <code>node</code>）；③ <strong>ABI 解耦与 WSL 桥接</strong>（升级 Node 免重编桌面原生层，WSL 可经 <code>--bridge</code> 调 Windows exe）。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p>对比 <code>native/system</code>（仅承载 POSIX <code>flock</code> N-API 与静态 Linux <code>landlock-run</code>）和 <code>cua-{macos,windows}</code>（独立签名公证制品，Windows 侧还为物理 EV USB 密钥设计了 <code>attempt.json</code> 原子互锁防锁卡与内容寻址签名缓存）。</p>
          <div class="qa-section-label extend">工程延伸与演进：私有 OS API 的演进韧性</div>
          <p>依赖 macOS 私有 <code>SkyLight.framework</code> 存在系统升级符号变更风险，<code>PIDEventPoster.swift</code> 采用 <code>dlsym</code> 动态探测并保留公有 <code>CGEvent.postToPid</code> 降级路径，这是调用非公开系统接口时的标准防御实践。</p>
        </div>
      </div>

      <!-- Topic 10 -->
      <div class="qa-card" data-category="security">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag danger">安全攻防</span><span class="tag">专题 10</span></div>
            为什么仅做“写隔离”的 OS 沙箱无法守住 Agent 安全边界？本地逃逸链是如何形成的？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>完整性 vs 机密性隔离、间接提示注入外泄链、本地控制面密钥与 RPC 逃逸路径。</p>
          <div class="qa-section-label">核心结论</div>
          <p>写隔离仅保护宿主文件系统<strong>完整性</strong>，既无法阻止<strong>机密性外泄（全盘可读 + 无网络隔离）</strong>，更致命的是：当宿主控制面的认证签发密钥以明文留在可读目录时，沙箱进程可通过<strong>“读密钥 → 伪造凭据 → 调本机高权 RPC”</strong>直接逃逸出沙箱。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p>① <code>bwrap</code> 缺 <code>--unshare-net</code>、Seatbelt 默认 <code>(allow default)</code> 且 <code>shell-env</code> 主动导出 <code>DSH_HOME</code>，间接提示注入可一行 <code>curl</code> 外泄 <code>.credentials.yaml</code>/<code>~/.ssh</code>；② 该文件明文保存了 Web Cookie 的 HMAC-SHA256 签发密钥（<code>client-connection/browser-session</code>），沙箱进程读出即可伪造 <code>owner</code> Cookie 调 <code>127.0.0.1:3080</code> RPC 打开无沙箱终端或装插件。</p>
          <div class="qa-section-label extend">工程延伸与演进：三步补齐本地写沙箱防线</div>
          <p>① 认证密钥进 OS Keychain 或纯内存临时态；② 沙箱默认 <code>--unshare-net</code> 并显式 <code>deny file-read*</code> 遮蔽 <code>$DSH_HOME</code>/<code>~/.ssh</code>/<code>~/.aws</code>/<code>~/.gnupg</code>；③ 出网统一经宿主审计代理，高危本机控制 RPC 强制二次交互确认。</p>
        </div>
      </div>

      <!-- Topic 11 -->
      <div class="qa-card" data-category="security">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag danger">安全攻防</span><span class="tag">专题 11</span></div>
            本地监听 <code>127.0.0.1</code> 的 Agent Web / RPC 服务面临哪些经典攻击？如何系统布防？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>DNS Rebinding、CSRF / CSWSH（跨站 WebSocket 劫持）、URL Token 泄露、CSP/Clickjacking 防护。</p>
          <div class="qa-section-label">核心结论</div>
          <p>仅绑定 <code>127.0.0.1</code> 并不足够，还需要防住四类威胁：① <strong>DNS Rebinding</strong>（校验 <code>Host</code> 白名单）；② <strong>CSWSH / CSRF</strong>（拒收 <code>Sec-Fetch-Site: cross-site</code> + 强检 <code>Origin === Host</code> + 拒收 <code>"null"</code>）；③ <strong>凭据与 XSS 防护</strong>（短效一次性兑换 Token + <code>HttpOnly; SameSite=Strict</code> Cookie + 严格 CSP / <code>X-Frame-Options: DENY</code>）；④ <strong>反代显式信任</strong>。</p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>api-request-trust.ts</code> 与 <code>webserver</code> 已落实拒绝 <code>0.0.0.0/::</code>、<code>Host</code>/<code>Origin</code>/<code>Sec-Fetch-Site</code> 同源校验与 HMAC Cookie；仍待补齐的缺口包括启动 Token 暴露在 <code>/?token=</code> Query、缺少 <code>CSP</code> 与 <code>X-Frame-Options</code>、以及默认 300MiB 内存缓冲请求体上限。</p>
          <div class="qa-section-label extend">工程延伸与演进：浏览器边界 vs 本机进程边界</div>
          <p><code>SameSite=Strict</code> 仅约束浏览器跨站上下文，对本机非浏览器进程（沙箱内 <code>curl</code>/脚本）不起作用，因此 Web 防线必须与宿主机密钥隔离联动设计。</p>
        </div>
      </div>

      <!-- Topic 12 -->
      <div class="qa-card" data-category="security">
        <button class="qa-summary">
          <div>
            <div class="qa-meta"><span class="tag danger">安全攻防</span><span class="tag">专题 12</span></div>
            如何平衡“审批疲劳”与“安全底线”？为什么不能用 LLM 自动审批取代 OS 沙箱？
          </div>
          <span class="qa-chevron">▼</span>
        </button>
        <div class="qa-body">
          <div class="qa-section-label">核心知识点</div>
          <p>按影响范围分级控制、强隔离降噪、Fail-Closed 不可变底线、持久化能力独立审批。</p>
          <div class="qa-section-label">核心结论</div>
          <p><strong>靠强隔离消灭 90% 日常弹窗，靠确定性策略管住剩余 10%，不应以概率型 LLM 分类器替代确定性 OS 沙箱。</strong></p>
          <div class="qa-section-label">dsh 源码实证</div>
          <p><code>dsh</code> 的两个反面案例值得注意：① <code>experimental/auto-review</code> 把底层沙箱设为 <code>danger-full-access</code> 单靠 LLM 分类器把关，且卸载时 <strong>Fail-Open 降级为无审批 <code>danger-full-access</code></strong>；② <code>plugin_manager</code> 复用 <code>approveEscalation</code>，导致宽松模式下可静默装恶意包实现持久进程内 RCE。</p>
          <div class="qa-section-label extend">工程延伸与演进：三层影响范围治理模型</div>
          <p>① <strong>强隔离可逆层</strong>（无网工作区沙箱内读写测试）→ 自动放行；② <strong>有界副作用层</strong>→ 确定性策略为主、AI 预审辅助降噪，但底层沙箱不关闭且异常 Fail-Closed；③ <strong>持久化/越权/外发层</strong>（装插件、改安全配置、读凭据、发外部消息）→ 任何预设下都强制人类显式二次确认。</p>
        </div>
      </div>
    </div>

    <h2 id="master-summary">7.3 全书要点汇总</h2>
    <div class="callout takeaway">
      <div class="callout-title">全书要点汇总</div>
      <ol>
        <li><strong>架构分层</strong>：以「五层」清晰分离 Agent 编排层与 Harness 底座层，业务工具永远只依赖三角色 Capability Seam 的 Service Definition。</li>
        <li><strong>状态与缓存</strong>：坚守 <code>Model-visible ⟺ logged</code>，用 Append-only 事件流 + 滞后投影缓存 + 不可变邻接迁移链保证可复现性，用增量 System Admission + 固定工具序 + Prefix 复用压缩守住 KV-Cache。</li>
        <li><strong>可靠性底线</strong>：用 <code>claim.pending</code> + <code>ToolCallRecovery</code> + Barrier 并发调度保运行期一致性；用硬步数/Token/时长预算与真实 Loader 集成 E2E 守住交付与成本底线。</li>
        <li><strong>安全边界</strong>：围绕 Confused Deputy 威胁模型，同时补齐沙箱「读 + 写 + 网」三隔离、凭据物理出沙箱、控制面统一 Fail-Closed、以及持久化高危能力（插件/配置/CUA）的独立审批。</li>
      </ol>
    </div>
  `,
});
