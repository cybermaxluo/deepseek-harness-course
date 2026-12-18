window.DSH_CHAPTERS.push({
  id: 'ch3',
  num: '03',
  group: '2. 运行时与存储层（L1–L3）',
  shortTitle: '插件容器与配置装配',
  sections: [
    { id: 'what-is-harness', title: '3.1 Agent 与 Harness 的职责划分' },
    { id: 'cordis-kernel', title: '3.2 Cordis 插件容器' },
    { id: 'capability-seams', title: '3.3 三角色 Capability Seam' },
    { id: 'profiles-topology', title: '3.4 Profile 分层配置与启动装配' },
    { id: 'ch3-takeaways', title: '3.5 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">2. 运行时与存储层 · 第 3 章</span>
      <span class="tag">L1–L2 · Cordis · Capability Seam · Profile</span>
    </div>
    <h1>插件容器与配置装配</h1>
    <p class="chapter-lead">
      本章覆盖五层参考模型中的 <strong>L1（插件运行时容器）</strong> 与 <strong>L2（能力抽象接口）</strong>：先界定 Agent 与 Harness 的职责边界，再拆解 Cordis IoC 容器、三角色 Capability Seam，以及 5 层 Profile 配置叠加机制。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>区分 Agent（编排策略）与 Harness（运行时机制）的边界。</li>
        <li>理解 Cordis 的 Fiber 作用域隔离、可逆 <code>ctx.effect()</code>、Waterfall 拦截链与热重载原理。</li>
        <li>掌握 <code>Service Definition / Provider / Consumer</code> 三角色拆分与 5 层 Profile 覆盖规则。</li>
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

    <h2 id="profiles-topology">3.4 Profile 分层配置与启动装配</h2>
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
        <span class="diagram-title">图 3-2 · Profile 5 层配置叠加优先级（按行 id 后写全量覆盖）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 370 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Profile 5 层配置叠加优先级图" style="max-width:460px;margin:0 auto;display:block">
          <rect x="0" y="0" width="370" height="430" rx="10" fill="var(--svg-bg)"/>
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
        </svg>
      </div>
      <div class="diagram-caption"><code>dsh-web-app</code> 把 22 个基础 Agent 平面插件在根层设为 <code>disabled</code>，转交 <code>agent-preset-registry</code> 按会话动态装配（<code>standard</code> 35 项、<code>ptc</code> 34 项、<code>cordis</code> 33 项、<code>minimal</code> 12 项、<code>chat</code> 9 项）。多端拓扑与 RPC 传输见 <a href="#ch8" data-goto-chapter="ch8">第 8 章</a>。</div>
    </div>

    <h2 id="ch3-takeaways">3.5 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>一切皆插件</strong>：Cordis 将模型适配器、工具注册表、会话日志和主循环统一为可热插拔插件，副作用必须经 <code>ctx.effect()</code> 登记以支持卸载自动清理。</li>
        <li><strong>三角色解耦</strong>：通过 <code>Capability Seam</code> 分离接口定义、实现提供方与消费方，使同一套 Agent 工具可在本地、SSH、容器与远端后端之间无缝切换。</li>
        <li><strong>整块替换而非深度合并</strong>：5 层 Profile 补丁按行 <code>id</code> 覆盖整个 <code>config</code> 对象；本机全局 <code>$DSH_HOME/cordis.patch.yml</code> 优先级高于单个 Profile 补丁。</li>
      </ul>
    </div>
  `,
});
