window.DSH_CHAPTERS.push({
  id: 'ch3',
  num: '03',
  group: 'Harness 运行时',
  shortTitle: 'Harness 运行时与扩展',
  sections: [
    { id: 'what-is-harness', title: '3.1 Agent 与 Harness 的职责划分' },
    { id: 'cordis-kernel', title: '3.2 Cordis 全插件内核与生命周期' },
    { id: 'capability-seams', title: '3.3 三角色 Capability Seam' },
    { id: 'profiles-topology', title: '3.4 Profile 分层拼装与多端拓扑' },
    { id: 'mcp-bridge', title: '3.5 MCP 集成架构' },
    { id: 'cua-native', title: '3.6 CUA 跨平台原生实现' },
    { id: 'release-signing', title: '3.7 跨平台打包与签名流程' },
    { id: 'ch3-takeaways', title: '3.8 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag teal">Harness 运行时 · 第 3 章</span>
      <span class="tag">Cordis IoC</span>
      <span class="tag">232 插件装配</span>
      <span class="tag">CUA 原生层</span>
    </div>
    <h1>Harness 运行时与扩展机制</h1>
    <p class="chapter-lead">
      本章说明 <strong>Harness 运行时层</strong>的实现机制：<code>dsh</code> 基于 Cordis IoC 容器将模型、工具、沙箱、会话、多端接入（CLI / Web / Electron / ACP / SDK）、MCP 与跨平台原生 CUA 组装为可替换的插件树。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>说明 Cordis 如何通过 <code>inject</code> 决定加载顺序、通过 <code>ctx.effect()</code> 卸载清理，以及通过 <code>waterfall</code> 在不改主循环的前提下插入策略。</li>
        <li>解释为什么替换 <code>ctx.fs</code> 与 <code>ctx.subprocess</code> 实现就能将 Bash、PTY、LSP 迁到 SSH 远端而无需重写上层工具。</li>
        <li>分清 5 层 Profile 补丁的覆盖优先级（特别是同 id 整块替换语义），并说明 macOS 与 Windows 原生 CUA 的通信和无光标操控机制。</li>
      </ul>
    </div>

    <h2 id="what-is-harness">3.1 Agent 与 Harness 的职责划分</h2>
    <div class="card-grid">
      <div class="info-card">
        <h4>Agent（智能体逻辑层）</h4>
        <p>关注“推理与决策循环”：Prompt 如何组装、Turn/Step 如何推进、工具何时并发、上下文何时压缩、子任务如何分派。</p>
      </div>
      <div class="info-card">
        <h4>Harness（运行时承载与装配层）</h4>
        <p>关注“如何把 Agent 接到真实世界并可持续演进”：依赖注入与生命周期、配置分层组合、多端 RPC/UI 传输、OS 沙箱与原生桌面对接、插件生态与热重载、发布与签名。</p>
      </div>
    </div>
    <p>
      在 <code>dsh</code> 里，<strong>不存在一个硬编码的“特权核心（Privileged Core）”</strong>：连 <code>agent-loop</code>、<code>llm</code>、<code>tools</code>、<code>session-persistence</code> 自己都只是挂载在 Cordis 上下文的普通插件。你可以在配置里把 <code>agent-loop</code> 整颗替换掉，或者把本地文件系统/子进程切换为 SSH 远端。
    </p>

    <h2 id="cordis-kernel">3.2 Cordis "Everything is a Plugin" 内核</h2>
    <p>
      <code>dsh</code> 源码内置了（Vendor 并重命名至 <code>@deepseek-ai/*</code>）<strong>Cordis v4</strong>（<code>4.0.0-rc.12</code>，配套论文 《A Programming Paradigm for Spatiotemporal Composability》）。并在 <code>vendor/</code> 上打了 20 余个工业级补丁（含重入卸载加固、Volatile 配置热更新、<code>!!js</code> YAML 补丁解析）。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 3-1 · Cordis 插件生命周期、依赖驱动激活与 Waterfall 中间件机制</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 940 390" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cordis插件生命周期与Waterfall机制">
          <defs>
            <marker id="arr21" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="940" height="390" rx="10" fill="var(--svg-bg)"/>

          <!-- Top half: Fiber Lifecycle -->
          <text x="26" y="30" font-size="13" font-weight="700" fill="var(--svg-text)">A. Cordis Fiber 生命周期与反向级联卸载（vendor/cordis/src/fiber.ts）</text>

          <rect x="26" y="48" width="122" height="54" rx="8" fill="var(--svg-surface)" stroke="var(--svg-stroke-strong)" stroke-width="1.4"/>
          <text x="87" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">PENDING</text>
          <text x="87" y="90" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">等待 inject 齐备</text>

          <line x1="148" y1="75" x2="188" y2="75" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr21)"/>

          <rect x="190" y="48" width="136" height="54" rx="8" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="258" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">LOADING</text>
          <text x="258" y="90" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">Schema 校验 + apply</text>

          <line x1="326" y1="75" x2="366" y2="75" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr21)"/>

          <rect x="368" y="48" width="166" height="54" rx="8" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.6"/>
          <text x="451" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">ACTIVE</text>
          <text x="451" y="90" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">提供服务 / .volatile() 原地更新</text>

          <line x1="534" y1="75" x2="574" y2="75" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr21)"/>

          <rect x="576" y="48" width="166" height="54" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="659" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">UNLOADING</text>
          <text x="659" y="90" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">先等所有下游依赖卸载完</text>

          <line x1="742" y1="75" x2="782" y2="75" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr21)"/>

          <rect x="784" y="48" width="130" height="54" rx="8" fill="var(--svg-surface-2)" stroke="var(--svg-stroke-strong)" stroke-width="1.4"/>
          <text x="849" y="72" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">DISPOSED</text>
          <text x="849" y="90" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">逆序回滚全部 Effects</text>

          <!-- Failed box -->
          <path d="M 258 102 L 258 134" stroke="var(--svg-red-stroke)" stroke-width="1.4" marker-end="url(#arr21)"/>
          <rect x="176" y="136" width="164" height="34" rx="7" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.2"/>
          <text x="258" y="157" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">FAILED（可经 update 恢复）</text>

          <!-- Divider -->
          <line x1="24" y1="190" x2="916" y2="190" stroke="var(--svg-stroke)" stroke-width="1"/>

          <!-- Bottom half: Waterfall + 5 Dispatch Modes -->
          <text x="26" y="216" font-size="13" font-weight="700" fill="var(--svg-text)">B. Waterfall 中间件模型（核心扩展方式：不改主循环加策略）</text>

          <rect x="26" y="232" width="540" height="136" rx="10" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <rect x="44" y="246" width="504" height="108" rx="8" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.2"/>
          <text x="58" y="264" font-size="11" font-weight="700" fill="var(--svg-text)">Listener 1 (prepend: 如 auto-review / spill-policy)</text>

          <rect x="86" y="274" width="420" height="70" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.2"/>
          <text x="100" y="292" font-size="11" font-weight="700" fill="var(--svg-text)">Listener 2 (策略拦截：调用 next() 放行，或不调 next() 直接拒绝短路)</text>

          <rect x="130" y="302" width="332" height="32" rx="6" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="296" y="322" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">Innermost Core（dispatchToolBody / llm.stream）</text>

          <!-- Right box: 5 modes -->
          <rect x="590" y="232" width="324" height="136" rx="10" fill="var(--svg-surface)" stroke="var(--svg-stroke-strong)" stroke-width="1.3"/>
          <text x="606" y="254" font-size="12" font-weight="700" fill="var(--svg-text)">Cordis 5 种强契约事件模式 (@mode)</text>
          <text x="606" y="276" font-size="11" fill="var(--svg-subtext)">• <tspan font-family="var(--font-mono)" font-weight="600">emit</tspan>：同步广播，隔离单个监听异常</text>
          <text x="606" y="295" font-size="11" fill="var(--svg-subtext)">• <tspan font-family="var(--font-mono)" font-weight="600">parallel</tspan>：并发 await Promise.allSettled</text>
          <text x="606" y="314" font-size="11" fill="var(--svg-subtext)">• <tspan font-family="var(--font-mono)" font-weight="600">serial</tspan>：串行 await 至首个非空返回值</text>
          <text x="606" y="333" font-size="11" fill="var(--svg-subtext)">• <tspan font-family="var(--font-mono)" font-weight="600">bail</tspan>：同步顺序执行至首个非空熔断</text>
          <text x="606" y="352" font-size="11" fill="var(--svg-text)">• <tspan font-family="var(--font-mono)" font-weight="700">waterfall</tspan>：环绕式中间件，改参/改返/短路</text>
        </svg>
      </div>
      <div class="diagram-caption">源码对照：<code>vendor/cordis/src/{context,reflect,events,fiber,registry}.ts</code>、<code>packages/boot/hmr/src/index.ts</code>。</div>
    </div>

    <div class="code-block">
      <div class="code-header">
        <span>Cordis 典型插件结构（显式 inject + 可逆 ctx.effect + Waterfall 策略拦截）</span>
        <button class="copy-btn">复制</button>
      </div>
      <pre><code>export const name = 'example-policy-plugin'
export const inject = ['tools'] as const          // 静态声明依赖，未就绪则停在 PENDING

export function apply(ctx: Context) {
  // 所有注册绑定到当前 Fiber 生命周期，卸载或热重载时自动逆序清理
  ctx.on('tools/pre-execute', (exec, next) =&gt; {
    if (exec.name === 'dangerous_op') {
      return { decision: 'ask', reason: '需要人工确认' }  // 短路否决/拦截
    }
    return next()                                 // 协同监听必须显式调用 next()
  })
}</code></pre>
    </div>

    <h3>Cordis 核心机制</h3>
    <ul>
      <li><strong>严格 <code>inject</code> 依赖校验</strong>：Context 本质是 <code>Proxy</code>，读取 <code>ctx.tools</code> 若未在插件 <code>inject</code> 中声明（且无父级提供），<code>ReflectService.locate()</code> 直接抛错——用静态依赖声明替代手动维护的启动顺序。</li>
      <li><strong><code>ctx.effect()</code> 可逆副作用</strong>：注册工具、Prompt 段、事件监听、文件锁、定时器全部包在 <code>ctx.effect()</code> 中返回清理器；插件热重载或 Agent 销毁时逆序自动卸载，不留悬空监听。</li>
      <li><strong><code>ctx.isolate(name)</code> 隔离域</strong>：允许多个 Preset 在同一进程挂载同名服务（如各自独立的 <code>planMode</code>/<code>compaction</code>），不污染根上下文；<code>agent-preset-registry</code> 在挂载时调用 <code>leakedServices()</code> 拦截任何泄漏到根域的服务。</li>
      <li><strong><code>.volatile()</code> 无重启热更新</strong>：DSH 自研补丁（P8）让 Schemastery 字段支持 <code>.volatile()</code>，配置变更时只原地替换引用而不重装整个 Fiber（例如开关 <code>ui-cua.enabled</code>、动态增删 MCP 服务器）。</li>
      <li><strong><code>dsh-hmr</code> 事务级模块热重载</strong>：依赖 Node <code>--expose-internals</code> 遍历 ESM <code>ModuleJob.linked</code> 图，通过 <code>AsyncLocalStorage</code> 串行化配置变更、文件变更与 Plugin Manager 事务，失败原子回滚。</li>
    </ul>

    <h2 id="capability-seams">3.3 三角色 Capability Seam</h2>
    <p>
      <code>dsh</code> 架构里最具普适价值的抽象叫 <strong>Capability Seam（能力抽象接口）</strong>（<code>docs/architecture.md:136-143</code>），每项能力强制拆成三个职责分离的角色：
    </p>
    <ol>
      <li><strong>Service Definition（服务定义）</strong>：仅声明接口契约与事件（如 <code>packages/fs/fs</code> 的 <code>ctx.fs</code>、<code>packages/subprocess/subprocess</code> 的 <code>ctx.subprocess</code>、<code>packages/sandbox/sandbox</code> 的 <code>ctx.sandbox</code>）。</li>
      <li><strong>Service Provider（服务实现）</strong>：实现具体底层（如本地组 <code>fs-local</code> + <code>subprocess-local</code> + <code>sandbox-local</code>，或远端组 <code>fs-ssh</code> + <code>subprocess-ssh</code> + <code>sandbox-ssh</code>）。</li>
      <li><strong>Consumer（消费方 / 模型工具）</strong>：面向模型的工具或 UI（如 <code>tool-bash</code>、<code>tool-fs</code>、<code>terminal-bash</code>、<code>lsp-stdio</code>），<strong>只依赖 Service Definition，严禁 import 具体 Provider</strong>。</li>
    </ol>
    <div class="callout note">
      <div class="callout-title">示例：切换执行环境而不重写 Bash / PTY / LSP</div>
      <p>
        因为 <code>tool-bash</code>、<code>terminal-bash</code>、<code>lsp-stdio</code> 全部只消费 <code>ctx.fs</code> 与 <code>ctx.subprocess</code> 接口抽象。当执行宿主切换到一台 SSH 远端机（<code>exec-host-ssh</code>）时，Harness 只需把这两个接口的 Provider 替换成 <code>fs-ssh</code> 和 <code>subprocess-ssh</code>，上层的 Bash 工具、持久化终端、代码搜索和 LSP 导航<strong>零代码分叉</strong>全部自动运行在远端机器上。
      </p>
    </div>

    <h2 id="profiles-topology">3.4 Profile 分层拼装与多端运行时拓扑</h2>
    <p>
      <code>dsh</code> 强制实行<strong>单一应用启动器（<code>dsh</code> CLI）</strong>策略（并由 CI 门禁 <code>verify-application-entrypoints</code> 强制检查），禁止各包私自暴露独立启动脚本。所有产品形态都只是 <code>dsh --profile &lt;name&gt;</code> 拼装出来的不同插件树：
    </p>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Profile</th>
            <th>Bundle 组合</th>
            <th>顶层插件规模</th>
            <th>HMR</th>
            <th>典型用途</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><code>web</code></td>
            <td class="col-nowrap"><code>dsh-base</code><br/>+ <code>dsh-web-app</code></td>
            <td><strong>232 项</strong>（base 104 + web 121 + cua 2 + 5 presets）</td>
            <td class="col-nowrap">开启</td>
            <td>本地 Web GUI 交互（默认 <code>127.0.0.1:3080</code>）</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>desktop</code></td>
            <td class="col-nowrap"><code>dsh-base</code><br/>+ <code>dsh-web-app</code><br/>+ <code>dsh-desktop-host</code></td>
            <td>233 项 + Electron 私有认证与 GPU 转发</td>
            <td class="col-nowrap">开启</td>
            <td>Electron 桌面客户端（独占 <code>$DSH_HOME/<wbr>profiles/<wbr>desktop</code>）</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>headless</code></td>
            <td class="col-nowrap"><code>dsh-base</code><br/>+ <code>dsh-headless</code></td>
            <td>106 项（禁用 HMR、账号与认证）</td>
            <td class="col-nowrap">关闭</td>
            <td>CI 与命令行一次性任务，推理走 stderr，结果走 stdout</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>sdk</code><br/><code>sdk-preset</code></td>
            <td class="col-nowrap"><code>dsh-base</code><br/>+ <code>dsh-sdk-app</code><br/>(+ <code>sdk-preset</code>)</td>
            <td>127 项（启用 <code>sdk-jsonrpc-server</code> + <code>plugin-manager</code>）</td>
            <td class="col-nowrap">关 / 开</td>
            <td>TypeScript / Python SDK 进程外 JSON-RPC 驱动</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>acp</code></td>
            <td class="col-nowrap"><code>dsh-base</code><br/>+ <code>dsh-acp-app</code></td>
            <td>106 项</td>
            <td class="col-nowrap">关闭</td>
            <td>Zed 等编辑器通过标准 ACP v1 stdio 接入</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>sdk-minimal</code></td>
            <td class="col-nowrap">仅 <code>dsh-sdk-minimal</code></td>
            <td>39 项（不叠 base，固定 <code>danger-full-access</code>）</td>
            <td class="col-nowrap">无</td>
            <td>轻量嵌入式 SDK 场景</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>cua-mcp</code></td>
            <td class="col-nowrap">仅 <code>dsh-cua-mcp</code></td>
            <td>27 项（不叠 base，无 LLM）</td>
            <td class="col-nowrap">无</td>
            <td>把 dsh 原生桌面操控能力独立暴露为 MCP Server</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 3-2 · Profile 5 层配置叠加优先级与多端运行时拓扑（Typert RPC / Web / Electron / SDK）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 940 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Profile分层组装与多端运行时拓扑图">
          <defs>
            <marker id="arr22" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="940" height="430" rx="10" fill="var(--svg-bg)"/>

          <!-- Left column: 5-layer Boot Composition -->
          <rect x="20" y="20" width="330" height="390" rx="10" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <rect x="20" y="20" width="330" height="32" rx="10" fill="var(--svg-blue-bg)"/>
          <text x="36" y="41" font-size="12.5" font-weight="700" fill="var(--svg-text)">5 层 Profile 补丁叠加（按行 id 后写全量覆盖）</text>

          <rect x="38" y="68" width="294" height="46" rx="7" fill="var(--svg-surface-2)" stroke="var(--svg-stroke-strong)"/>
          <text x="50" y="88" font-size="11.5" font-weight="700" fill="var(--svg-text)">Layer 1 · Bundles（package.json 顺序）</text>
          <text x="50" y="105" font-size="10.2" fill="var(--svg-subtext)">dsh-base (104) → dsh-web-app (121+cua+5 preset)</text>

          <rect x="38" y="128" width="294" height="44" rx="7" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)"/>
          <text x="50" y="147" font-size="11.5" font-weight="700" fill="var(--svg-text)">Layer 2 · Profile 级用户补丁</text>
          <text x="50" y="163" font-size="10.2" fill="var(--svg-subtext)">$DSH_HOME/profiles/&lt;name&gt;/cordis.patch.yml</text>

          <rect x="38" y="186" width="294" height="44" rx="7" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)"/>
          <text x="50" y="205" font-size="11.5" font-weight="700" fill="var(--svg-text)">Layer 3 · 本机全局用户补丁（高于 Profile）</text>
          <text x="50" y="221" font-size="10.2" fill="var(--svg-subtext)">$DSH_HOME/cordis.patch.yml</text>

          <rect x="38" y="244" width="294" height="44" rx="7" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)"/>
          <text x="50" y="263" font-size="11.5" font-weight="700" fill="var(--svg-text)">Layer 4 · 启动参数覆盖层</text>
          <text x="50" y="279" font-size="10.2" fill="var(--svg-subtext)">--patch &lt;file&gt;（按命令行参数顺序）</text>

          <rect x="38" y="302" width="294" height="44" rx="7" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)"/>
          <text x="50" y="321" font-size="11.5" font-weight="700" fill="var(--svg-text)">Layer 5 · 遥测环境变量覆盖</text>
          <text x="50" y="337" font-size="10.2" fill="var(--svg-subtext)">DSH_TELEMETRY_DISABLED / MODE</text>

          <text x="38" y="374" font-size="10.8" font-weight="600" fill="var(--svg-red-stroke)">⚠ 关键语义：同 id 行整块替换 config，不做 deep merge</text>
          <text x="38" y="394" font-size="10.5" fill="var(--svg-subtext)">启动前挂钩 Node ESM/CJS 解析器，不使用符号链接回退</text>

          <!-- Arrow from boot to Host -->
          <line x1="350" y1="215" x2="386" y2="215" stroke="var(--svg-stroke-strong)" stroke-width="1.8" marker-end="url(#arr22)"/>

          <!-- Right Area: Runtime Topology -->
          <rect x="388" y="20" width="532" height="390" rx="10" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <rect x="388" y="20" width="532" height="32" rx="10" fill="var(--svg-teal-bg)"/>
          <text x="404" y="41" font-size="12.5" font-weight="700" fill="var(--svg-text)">运行时多端拓扑与 Dual-Face（前后端一体化插件）架构</text>

          <!-- Host Node Process -->
          <rect x="408" y="70" width="232" height="318" rx="8" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="524" y="92" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">Host Node 进程（Cordis 宿主树）</text>

          <rect x="422" y="106" width="204" height="54" rx="6" fill="var(--svg-surface)" stroke="var(--svg-stroke)"/>
          <text x="524" y="126" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">Agent Core + Presets</text>
          <text x="524" y="144" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">standard / ptc / chat / cordis / minimal</text>

          <rect x="422" y="172" width="204" height="68" rx="6" fill="var(--svg-surface)" stroke="var(--svg-stroke)"/>
          <text x="524" y="192" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">Typert RPC Gateway</text>
          <text x="524" y="209" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">POST /api (Unary + Multipart)</text>
          <text x="524" y="225" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">WS /api/remote.mux ($events 复用)</text>

          <rect x="422" y="252" width="204" height="56" rx="6" fill="var(--svg-surface)" stroke="var(--svg-stroke)"/>
          <text x="524" y="272" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">client-modules 打包分发</text>
          <text x="524" y="290" text-anchor="middle" font-size="9.2" fill="var(--svg-subtext)">/plugins/??combo + __DSH_BOOT__</text>

          <rect x="422" y="320" width="204" height="54" rx="6" fill="var(--svg-surface)" stroke="var(--svg-stroke)"/>
          <text x="524" y="340" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">Stdio JSON-RPC 网关</text>
          <text x="524" y="358" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">sdk-jsonrpc-server / acp / cua-mcp</text>

          <!-- Arrows to clients -->
          <line x1="640" y1="196" x2="678" y2="112" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr22)"/>
          <line x1="640" y1="210" x2="678" y2="210" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr22)"/>
          <line x1="640" y1="346" x2="678" y2="335" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr22)"/>

          <!-- Client 1: Web Browser -->
          <rect x="680" y="70" width="222" height="92" rx="8" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="791" y="92" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Web 浏览器（浏览器插件端）</text>
          <text x="692" y="112" font-size="10.2" fill="var(--svg-subtext)">• 浏览器内跑完整前端 Cordis 树</text>
          <text x="692" y="128" font-size="10.2" fill="var(--svg-subtext)">• ~70+ dsh-client-ui-* 懒加载插件</text>
          <text x="692" y="144" font-size="10.2" fill="var(--svg-subtext)">• HMAC Cookie + Origin/Host 防线</text>

          <!-- Client 2: Electron Desktop -->
          <rect x="680" y="176" width="222" height="106" rx="8" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.3"/>
          <text x="791" y="198" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Electron Desktop 桌面端</text>
          <text x="690" y="218" font-size="8.9" fill="var(--svg-subtext)">• Main 以 ELECTRON_RUN_AS_NODE 启 Host</text>
          <text x="692" y="234" font-size="10.2" fill="var(--svg-subtext)">• Node IPC 传每轮密钥 + 临时端口 0</text>
          <text x="692" y="250" font-size="10.2" fill="var(--svg-subtext)">• 复用同一套 Web Cordis 前端壳</text>
          <text x="692" y="266" font-size="10.2" fill="var(--svg-subtext)">• 原生 GPU SharedTexture 零拷贝预览</text>

          <!-- Client 3: SDK / ACP / CLI -->
          <rect x="680" y="296" width="222" height="92" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.3"/>
          <text x="791" y="318" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">TS/Python SDK · ACP · CLI</text>
          <text x="692" y="338" font-size="10.2" fill="var(--svg-subtext)">• TS/Python SDK：stdio NDJSON-RPC</text>
          <text x="692" y="354" font-size="10.2" fill="var(--svg-subtext)">• Python 附带平台独立可执行 runtime</text>
          <text x="692" y="370" font-size="10.2" fill="var(--svg-subtext)">• ACP：Zed 等 IDE 自动化接入</text>
        </svg>
      </div>
      <div class="diagram-caption"><code>dsh-web-app</code> 把 22 个基础 Agent 平面插件在根层设为 <code>disabled</code>，转交 <code>agent-preset-registry</code> 按会话动态装配（<code>standard</code> 35 项、<code>ptc</code> 34 项、<code>cordis</code> 33 项、<code>minimal</code> 12 项、<code>chat</code> 9 项）。</div>
    </div>

    <p>
      <strong>Typert RPC 与前后端一体化插件（Dual-Face）</strong>：业务服务继承 <code>TypertRemoteService</code> 并打 <code>@Remote</code> 装饰器，构建期由 <code>dsh-typert-generator</code> 自动生成 Host/Client 双端 Zod 编解码器与描述符；Web 端同样运行一颗完整的浏览器侧 Cordis 树，Host 扫描所有带 <code>dsh.client</code> 的已启用插件，合并成 combo URL 下发到前端，实现“装一个插件，前后端能力与 UI 卡片同步出现、卸载同步消失”。
    </p>

    <h2 id="mcp-bridge">3.5 MCP 集成架构（<code>packages/mcp/*</code>）</h2>
    <ul>
      <li><strong>传输协议</strong>：仅支持 <strong><code>stdio</code></strong>（子进程启动前经 <code>scrubbedParentEnv()</code> 清洗环境变量）与 <strong><code>streamable-http</code></strong>（支持 PKCE OAuth 授权与临时回调路由）；<strong>未实现老旧独立 SSE 传输</strong>。</li>
      <li><strong>生命周期绑定</strong>：<code>mcp-manager</code> 统一纳管 Settings 里的 volatile 配置与插件注册的声明式 MCP 行，为每个启用的 Server 挂载一个子 Fiber（<code>dsh-mcp-client</code>）；支持 <code>500ms → 30s</code> 最多 10 次指数退避重连及 Streamable HTTP 会话过期重试。</li>
      <li><strong>防命名冲突与按需加载</strong>：工具注册到 <code>ctx.tools</code> 时自动加上 <code>mcp__&lt;server&gt;__&lt;rawName&gt;</code> 命名空间（超 64 字符附加 12 位 SHA-256）；支持 <code>toolLoading: 'on-demand'</code>，初始仅暴露 <code>mcp__&lt;server&gt;__load_tools</code> 避免几十个 MCP 工具占满上下文窗口。</li>
      <li><strong>动态资源可见性</strong>：<code>mcp-resources</code> 的 3 个资源工具（<code>list/templates/read_mcp_resource</code>）仅在当前 Agent 作用域确实存在至少一个 MCP Provider 时才暴露进系统提示。</li>
    </ul>

    <h2 id="cua-native">3.6 CUA 跨平台原生实现</h2>
    <p>
      如何在<strong>不抢占用户鼠标键盘</strong>的前提下，让 Agent 观察并操作指定应用窗口，还能在桌面端实时流畅直播预览？完整实现在 <code>packages/computer-use/*</code> 与 <code>packages/shared-texture/*</code> 的原生代码层中。
    </p>

    <div class="callout warning">
      <div class="callout-title">默认启用范围核查</div>
      <p>
        <code>dsh-base</code> / <code>headless</code> / <code>acp</code> / <code>sdk</code> 均<strong>不含 CUA</strong>；但 <strong><code>web</code> 与 <code>desktop</code> Profile 在 macOS 与 Windows 上默认开启后台 CUA</strong>（<code>packages/bundle/web-app/cua.patch.yml</code> + <code>packages/computer-use/cua/src/index.ts:637</code> 中 <code>enabled.default(true)</code>），同时默认开启 <code>blockSystemInput: true</code> 封锁全局系统键鼠，强制走后台窗口级操作。
      </p>
    </div>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">实拍 3-1 · 插件管理页（Cordis 内置插件配置、CUA 默认开启开关与实验性自动审查）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <img class="product-shot" src="assets/screenshots/dsh-web-plugins.png" alt="DeepSeek Harness v0.3.0-rc.3 插件管理页实拍" decoding="async" />
      </div>
      <div class="diagram-caption">隔离环境实拍（<code>dsh web v0.3.0-rc.3</code>）：可见「子智能体」「Agent 循环」「终端」「自动电脑操作（默认开启，<code>.volatile()</code> 实时切换）」及实验性「自动授权审查」均以平等的 Cordis 插件条目呈现。</div>
    </div>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 3-3 · CUA 跨平台数据流、四级干扰模型与零拷贝 GPU 帧转发架构</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 950 450" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CUA跨平台数据流与原生架构图">
          <defs>
            <marker id="arr23" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="950" height="450" rx="10" fill="var(--svg-bg)"/>

          <!-- Top: Agent & Auth Gate -->
          <rect x="24" y="20" width="220" height="84" rx="8" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="134" y="42" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Agent 工具入口</text>
          <text x="36" y="62" font-size="10.5" fill="var(--svg-subtext)">• standard: <tspan font-family="var(--font-mono)" font-weight="600">cua_run_code</tspan> (PTC)</text>
          <text x="36" y="79" font-size="10.5" fill="var(--svg-subtext)">• ptc preset: 原生 <tspan font-family="var(--font-mono)" font-weight="600">cua</tspan> 工具</text>
          <text x="36" y="95" font-size="10.5" fill="var(--svg-subtext)">• chat preset: 白名单排除</text>

          <line x1="244" y1="62" x2="288" y2="62" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr23)"/>

          <rect x="290" y="20" width="320" height="84" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="450" y="42" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">CUA 授权校验（ctx.cuaAccess / permission-store）</text>
          <text x="302" y="61" font-size="10" fill="var(--svg-subtext)">• 按应用 64-hex SHA-256 ID 审批（默认 30s 超时）</text>
          <text x="302" y="78" font-size="9.8" fill="var(--svg-subtext)">• 4 级干扰：L4 后台消息 &gt; L3 show &gt; L2 activate &gt; L1 系统</text>
          <text x="302" y="95" font-size="9.8" fill="var(--svg-subtext)">• 默认 blockSystemInput=true；子 Agent 禁用 L1 键鼠</text>

          <line x1="610" y1="62" x2="654" y2="62" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr23)"/>

          <rect x="656" y="20" width="270" height="84" rx="8" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.4"/>
          <text x="791" y="42" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Host → Native IPC（独立进程，非 N-API）</text>
          <text x="668" y="61" font-size="10.5" fill="var(--svg-subtext)">• macOS：Unix Domain Socket + getpeereid UID</text>
          <text x="668" y="78" font-size="10.5" fill="var(--svg-subtext)">• Windows：每用户私有 Named Pipe</text>
          <text x="668" y="95" font-size="10.5" fill="var(--svg-subtext)">• WSL：--bridge 经 stdio 桥接 Windows 管道</text>

          <!-- Split down to macOS & Windows -->
          <path d="M 730 104 L 245 140" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr23)"/>
          <path d="M 840 104 L 705 140" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr23)"/>

          <!-- macOS Box -->
          <rect x="24" y="142" width="442" height="176" rx="9" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <rect x="24" y="142" width="442" height="28" rx="9" fill="var(--svg-blue-bg)"/>
          <text x="40" y="161" font-size="12" font-weight="700" fill="var(--svg-text)">macOS 独立 Swift 守护进程（DSHComputerUse.app）</text>
          <text x="38" y="188" font-size="11" font-weight="700" fill="var(--svg-text)">1. 后台无光标点击（PIDEventPoster.swift）：</text>
          <text x="48" y="205" font-size="10.5" fill="var(--svg-subtext)">• 优先 AXUIElementPerformAction (AXPress)，零鼠标移动</text>
          <text x="48" y="221" font-size="10.5" fill="var(--svg-subtext)">• 坐标点击：dlopen SkyLight.framework 私有 SPI</text>
          <text x="58" y="237" font-size="10.2" fill="var(--svg-subtext)">CGEventSetWindowLocation + 字段 40(PID)/51,91,92(winID) + SLEventPostToPid</text>
          <text x="38" y="259" font-size="11" font-weight="700" fill="var(--svg-text)">2. 仅截目标窗口（WindowCapture.swift）：</text>
          <text x="48" y="276" font-size="10.5" fill="var(--svg-subtext)">• ScreenCaptureKit: SCContentFilter(desktopIndependentWindow:)</text>
          <text x="48" y="292" font-size="10.5" fill="var(--svg-subtext)">• SCScreenshotManager.captureImage (showsCursor=false, 无阴影/裁剪)</text>
          <text x="48" y="308" font-size="10.2" fill="var(--svg-subtext)">• 截图前后校验窗口几何，尺寸变化即报 WINDOW_CHANGED</text>

          <!-- Windows Box -->
          <rect x="484" y="142" width="442" height="176" rx="9" fill="var(--svg-surface)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <rect x="484" y="142" width="442" height="28" rx="9" fill="var(--svg-teal-bg)"/>
          <text x="500" y="161" font-size="12" font-weight="700" fill="var(--svg-text)">Windows 独立 C# / .NET 10 进程（dsh-cua-windows.exe）</text>
          <text x="498" y="188" font-size="11" font-weight="700" fill="var(--svg-text)">1. 后台无光标点击（PatternActions.cs / Input.cs）：</text>
          <text x="508" y="205" font-size="10.5" fill="var(--svg-subtext)">• 优先 UI Automation (Invoke/Toggle/Value/ScrollPattern)</text>
          <text x="508" y="221" font-size="10.5" fill="var(--svg-subtext)">• 坐标点击：ChildWindowFromPointEx 找最深子 HWND + ScreenToClient</text>
          <text x="508" y="237" font-size="10.2" fill="var(--svg-subtext)">• 直接 Win32.PostMessage(WM_MOUSEMOVE/LBUTTONDOWN/WM_CHAR)</text>
          <text x="498" y="259" font-size="11" font-weight="700" fill="var(--svg-text)">2. 仅截目标窗口（WindowCapture.cs）：</text>
          <text x="508" y="276" font-size="10.5" fill="var(--svg-subtext)">• Windows Graphics Capture (WGC) + Direct3D 11</text>
          <text x="508" y="292" font-size="10.5" fill="var(--svg-subtext)">• CreateForWindow(hwnd) + IsCursorCaptureEnabled=false → PNG</text>
          <text x="508" y="308" font-size="10.2" fill="var(--svg-subtext)">• 最小化窗口(IsIconic)显式拒截报 WINDOW_MINIMIZED</text>

          <!-- Bottom: Zero-copy GPU frame forwarding -->
          <path d="M 245 318 L 360 350" stroke="var(--svg-green-stroke)" stroke-width="1.5" marker-end="url(#arr23)"/>
          <path d="M 705 318 L 590 350" stroke="var(--svg-green-stroke)" stroke-width="1.5" marker-end="url(#arr23)"/>

          <rect x="24" y="352" width="902" height="80" rx="9" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.4"/>
          <text x="42" y="375" font-size="12.5" font-weight="700" fill="var(--svg-text)">零拷贝 GPU 实时预览管线（app-cast → frame-forwarding C++ Receiver → Electron SharedTexture）</text>
          <text x="42" y="396" font-size="10.5" fill="var(--svg-subtext)">• macOS：SCStream + Metal 双线性缩放 → IOSurface 经 Mach Port（256-bit 凭证 + Audit 校验）直传 Electron Main</text>
          <text x="42" y="415" font-size="10.5" fill="var(--svg-subtext)">• Windows：WGC D3D11 → Named Pipe 核验 PID + DuplicateHandle 共享 DXGI 纹理 → 渲染端 VideoFrame（不经 JS 堆）</text>
        </svg>
      </div>
      <div class="diagram-caption">补充：仓库里的 <code>native/system</code>（<code>@deepseek-ai/node-addon-system</code>）并非 CUA 插件，而是承载 POSIX 非阻塞 <code>flock</code> N-API 扩展和 Linux 静态 <code>landlock-run</code> 沙箱二进制。</div>
    </div>

    <h2 id="release-signing">3.7 跨平台打包与签名流程</h2>
    <ul>
      <li><strong>macOS 双重签名与内容寻址复用</strong>：<code>DSHComputerUse.app</code> 单独在自托管 ARM64 机编译、Developer ID 签名并完成 Apple Notarization 公证，按内容哈希 <code>build-key</code> 复用；Desktop 发布前强制拒收未公证构建。</li>
      <li><strong>Windows USB EV 硬件密钥互锁防锁卡</strong>：物理 SafeNet eToken USB 密钥存在 PIN 试错上限。<code>dsh</code> 在 <code>%USERPROFILE%/.dsh-desktop-signing/attempt.json</code> 实现了<strong>原子硬件互锁</strong>：每次调 <code>SignTool</code> 前获取锁，仅在验签通过后释放；任何失败或中断都永久保持互锁直到人工介入排查。同时配合<strong>内容寻址签名缓存</strong>和<strong>无凭据隔离副本 RFC 3161 时间戳</strong>（DigiCert），降低硬件调用次数与锁卡风险。</li>
    </ul>

    <h2 id="ch3-takeaways">3.8 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>时空可组合性（Spatiotemporal Composability）</strong>：Cordis 用显式 <code>inject</code>、<code>ctx.effect()</code>、<code>ctx.isolate()</code> 与 <code>.volatile()</code> 实现了依赖驱动激活、无泄漏级联卸载与运行时热配置。</li>
        <li><strong>三角色 Capability Seam</strong>：Service Definition / Provider / Consumer 三层分离是跨执行环境（本地 ↔ SSH ↔ 容器）直接复用的关键抽象。</li>
        <li><strong>单一启动器 + 5 层声明式装配</strong>：所有运行形态通过 <code>dsh --profile</code> 叠加 Bundle 与 Patch 生成，切记同 <code>id</code> 行覆盖是整块替换而非 deep merge。</li>
        <li><strong>进程故障隔离与 GPU 零拷贝</strong>：CUA 拆为独立 Swift/.NET 守护进程隔离 OS 崩溃域与权限身份，直播预览通过 IOSurface / DXGI 共享显存纹理绕过 Host JS 堆拷贝。</li>
      </ul>
    </div>
  `,
});
