window.DSH_CHAPTERS.push({
  id: 'ch8',
  num: '08',
  group: '4. 集成与接入层（L0 / L5）',
  shortTitle: 'RPC 传输与多端架构',
  sections: [
    { id: 'rpc-transport', title: '8.1 Typert RPC 网关与传输协议' },
    { id: 'multi-surface', title: '8.2 多端运行时拓扑与前后端一体化插件' },
    { id: 'hitl', title: '8.3 人机协同（HITL）' },
    { id: 'ch8-rpc-takeaways', title: '8.4 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">4. 集成与接入层 · 第 8 章</span>
      <span class="tag">L5 · Typert RPC · Web SPA · Electron · ACP · HITL</span>
    </div>
    <h1>RPC 传输与多端架构</h1>
    <p class="chapter-lead">
      本章覆盖最上层的 <strong>L5（接入与交互层）</strong>：先看底层负责前后端及跨进程通信的 Typert RPC 与 stdio JSON-RPC 传输协议，再看构建在其之上的 Web、Electron Desktop、CLI、SDK 与 ACP 多端形态，最后拆解人机协同（HITL）交互通道。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>掌握 DSH 的三种核心传输通道（HTTP Unary、多路复用 WebSocket、stdio NDJSON-RPC）及其适用端。</li>
        <li>理解「双面插件树（Dual-Face）」如何实现单个插件的前后端能力与 UI 同步加载与卸载。</li>
        <li>区分 <code>ctx.approval</code>、<code>ctx.userQuestions</code> 与 <code>ctx.commands</code> 三条人机协同通道的语义。</li>
      </ul>
    </div>

    <h2 id="rpc-transport">8.1 Typert RPC 网关与传输协议</h2>
    <p>
      DSH 不为不同客户端手写多套 REST 接口，而是把宿主服务统一暴露在强类型传输网关之上：
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>传输通道</th>
            <th>端点 / 载体</th>
            <th>主要消费方</th>
            <th>典型用途</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>Typert Unary</strong></td>
            <td class="col-nowrap"><code>POST /api</code></td>
            <td>Web SPA / Electron</td>
            <td>常规 RPC 调用、配置读写、Multipart 文件上传</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Typert Mux</strong></td>
            <td class="col-nowrap"><code>WS /api/remote.mux</code></td>
            <td>Web SPA / Electron</td>
            <td>双向长连接与 <code>$events</code> 多路复用（含会话实时流订阅）</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Stdio JSON-RPC</strong></td>
            <td class="col-nowrap">NDJSON over stdio</td>
            <td>TS / Python SDK、ACP、<code>cua-mcp</code></td>
            <td>进程外嵌入式调用、IDE 自动化接入（如 Zed）</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      <strong>Typert RPC 与前后端一体化插件（Dual-Face）</strong>：业务服务继承 <code>TypertRemoteService</code> 并打 <code>@Remote</code> 装饰器，构建期由 <code>dsh-typert-generator</code> 自动生成 Host/Client 双端 Zod 编解码器与描述符；Web 端同样运行一颗完整的浏览器侧 Cordis 树，Host 扫描所有带 <code>dsh.client</code> 的已启用插件，合并成 combo URL 下发到前端，实现“装一个插件，前后端能力与 UI 卡片同步出现、卸载同步消失”。
    </p>

    <h2 id="multi-surface">8.2 多端运行时拓扑与前后端一体化插件</h2>
    <p>
      所有客户端形态均共享同一个 <code>dsh</code> 启动器与 Host Node 插件树（Profile 装配规则见 <a href="#ch3/profiles-topology" data-goto-chapter="ch3" data-goto-anchor="profiles-topology">3.4 节</a>），差别仅在于前端载体与鉴权链路：
    </p>
    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 8-1 · 运行时多端拓扑与 Dual-Face 插件架构</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="372 0 564 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="运行时多端拓扑与 Dual-Face 架构图">
          <defs>
            <marker id="arr22" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="372" y="0" width="564" height="430" rx="10" fill="var(--svg-bg)"/>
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
      <div class="diagram-caption">Host 进程统一承载 Agent Core 与 RPC 网关；Electron Desktop 以 <code>ELECTRON_RUN_AS_NODE</code> 拉起 Host，复用同一套 Web 前端壳，并通过 GPU <code>SharedTexture</code> 实现零拷贝窗口预览。</div>
    </div>

    <h2 id="hitl">8.3 人机协同（HITL）</h2>
    <ul>
      <li><strong><code>ctx.approval</code>（<code>dsh-user-approval</code>）</strong>：严格一次性审批（<code>allowed-once | rejected | cancelled | unavailable</code>），全程写入成对的 <code>approval/asked</code> / <code>approval/decided</code> 审计事件。</li>
      <li><strong><code>ctx.userQuestions</code>（<code>dsh-user-questions</code> + <code>tool-ask-user</code>）</strong>：结构化提问通道，同时支撑 <code>ask_user</code> 工具、Plan 评审（取消评审调用 <code>exec.concludeTurn()</code> 正常结束当前回合）以及 CUA 应用授权弹窗；严禁子 Agent 调用。</li>
      <li><strong><code>ctx.commands</code>（<code>dsh-commands</code>）</strong>：斜杠命令（如 <code>/compact</code>、<code>/plan</code>、<code>/feedback</code>）直接路由到宿主服务执行，<strong>不消耗模型 Turn</strong>。</li>
    </ul>

    <h2 id="ch8-rpc-takeaways">8.4 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>代码生成收口契约</strong>：<code>@Remote</code> 装饰器配合 <code>dsh-typert-generator</code> 在构建期同步生成 Host/Client 双端 Zod 编解码器，避免手工维护接口文档与类型漂移。</li>
        <li><strong>浏览器端也是插件树</strong>：Web SPA 通过 <code>/plugins/??combo</code> 懒加载启用的前端插件模块，实现前后端能力的原子化启停。</li>
        <li><strong>控制命令不占模型回合</strong>：斜杠命令（<code>ctx.commands</code>）直接路由到宿主服务，审批（<code>ctx.approval</code>）与提问（<code>ctx.userQuestions</code>）均在会话日志留痕并禁止子 Agent 直接打断用户。</li>
      </ul>
    </div>
  `,
});
