window.DSH_CHAPTERS.push({
  id: 'ch7',
  num: '07',
  group: '4. 集成与接入层（L0 / L5）',
  shortTitle: '原生执行与 MCP 集成',
  sections: [
    { id: 'cua-native', title: '7.1 CUA 跨平台原生实现' },
    { id: 'release-signing', title: '7.2 跨平台打包与代码签名' },
    { id: 'mcp-bridge', title: '7.3 MCP 协议集成' },
    { id: 'ch7-native-takeaways', title: '7.4 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">4. 集成与接入层 · 第 7 章</span>
      <span class="tag">L0 · CUA · Native Helper · Code Signing · MCP</span>
    </div>
    <h1>原生执行与 MCP 集成</h1>
    <p class="chapter-lead">
      当 Agent 需要跨越 JavaScript 运行时操作操作系统桌面或连接外部工具生态时，DSH 通过两条路径扩展能力：底层是独立原生辅助进程驱动的 <strong>CUA（Computer Use）</strong> 与签名发布链路，上层是标准化的 <strong>MCP 协议</strong> 客户端集成。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>理解 macOS 与 Windows 原生 CUA 辅助进程的通信方式、后台输入与窗口截图机制。</li>
        <li>了解跨平台桌面端与原生辅助程序的打包与代码签名流程。</li>
        <li>掌握 DSH 的 MCP 传输支持（<code>stdio</code> / <code>streamable-http</code>）、Fiber 生命周期绑定与按需加载。</li>
      </ul>
    </div>

    <h2 id="cua-native">7.1 CUA 跨平台原生实现</h2>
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
        <span class="diagram-title">图 7-1 · CUA 跨平台数据流、四级干扰模型与零拷贝 GPU 帧转发架构</span>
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

    <h2 id="release-signing">7.2 跨平台打包与代码签名</h2>
    <ul>
      <li><strong>macOS 双重签名与内容寻址复用</strong>：<code>DSHComputerUse.app</code> 单独在自托管 ARM64 机编译、Developer ID 签名并完成 Apple Notarization 公证，按内容哈希 <code>build-key</code> 复用；Desktop 发布前强制拒收未公证构建。</li>
      <li><strong>Windows USB EV 硬件密钥互锁防锁卡</strong>：物理 SafeNet eToken USB 密钥存在 PIN 试错上限。<code>dsh</code> 在 <code>%USERPROFILE%/.dsh-desktop-signing/attempt.json</code> 实现了<strong>原子硬件互锁</strong>：每次调 <code>SignTool</code> 前获取锁，仅在验签通过后释放；任何失败或中断都永久保持互锁直到人工介入排查。同时配合<strong>内容寻址签名缓存</strong>和<strong>无凭据隔离副本 RFC 3161 时间戳</strong>（DigiCert），降低硬件调用次数与锁卡风险。</li>
    </ul>

    <h2 id="mcp-bridge">7.3 MCP 协议集成（<code>packages/mcp/*</code>）</h2>
    <ul>
      <li><strong>传输协议</strong>：仅支持 <strong><code>stdio</code></strong>（子进程启动前经 <code>scrubbedParentEnv()</code> 清洗环境变量）与 <strong><code>streamable-http</code></strong>（支持 PKCE OAuth 授权与临时回调路由）；<strong>未实现老旧独立 SSE 传输</strong>。</li>
      <li><strong>生命周期绑定</strong>：<code>mcp-manager</code> 统一纳管 Settings 里的 volatile 配置与插件注册的声明式 MCP 行，为每个启用的 Server 挂载一个子 Fiber（<code>dsh-mcp-client</code>）；支持 <code>500ms → 30s</code> 最多 10 次指数退避重连及 Streamable HTTP 会话过期重试。</li>
      <li><strong>防命名冲突与按需加载</strong>：工具注册到 <code>ctx.tools</code> 时自动加上 <code>mcp__&lt;server&gt;__&lt;rawName&gt;</code> 命名空间（超 64 字符附加 12 位 SHA-256）；支持 <code>toolLoading: 'on-demand'</code>，初始仅暴露 <code>mcp__&lt;server&gt;__load_tools</code> 避免几十个 MCP 工具占满上下文窗口。</li>
      <li><strong>动态资源可见性</strong>：<code>mcp-resources</code> 的 3 个资源工具（<code>list/templates/read_mcp_resource</code>）仅在当前 Agent 作用域确实存在至少一个 MCP Provider 时才暴露进系统提示。</li>
    </ul>

    <h2 id="ch7-native-takeaways">7.4 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>进程隔离的原生执行</strong>：CUA 使用独立原生辅助进程而非直接把高风险系统调用塞进 Node 主进程，兼顾崩溃隔离与操作系统权限边界。</li>
        <li><strong>MCP 传输收敛</strong>：仅支持 <code>stdio</code> 与 <code>streamable-http</code>（含 PKCE OAuth），未实现老旧独立 SSE；通过命名空间前缀与 <code>on-demand</code> 按需加载避免上下文膨胀。</li>
        <li><strong>安全边界衔接</strong>：CUA 默认启用策略、<code>revoke()</code> 行为与 <code>mcp</code> 子进程隔离的详细风险分析与补丁见 <a href="#ch11" data-goto-chapter="ch11">第 11–12 章</a>。</li>
      </ul>
    </div>
  `,
});
