window.DSH_CHAPTERS.push({
  id: 'ch4',
  num: '04',
  group: '权衡与可靠性',
  shortTitle: '设计权衡与选型',
  sections: [
    { id: 'to-1', title: '4.1 取舍 1：全插件 Cordis IoC vs 硬编码主循环' },
    { id: 'to-2', title: '4.2 取舍 2：事件溯源日志 vs 关系型 CRUD 状态库' },
    { id: 'to-3', title: '4.3 取舍 3：严格 One-Shot 审批 vs 会话级权限缓存' },
    { id: 'to-4', title: '4.4 取舍 4：OS 写隔离沙箱 vs 容器/MicroVM 全隔离' },
    { id: 'to-5', title: '4.5 取舍 5：PTC 编程式调工具 vs 原生 Function Calling' },
    { id: 'to-6', title: '4.6 取舍 6：独立原生守护进程 vs N-API 原生模块' },
    { id: 'to-7', title: '4.7 取舍 7：Plan Mode 软提示 vs 硬工具摘除/只读锁' },
    { id: 'decision-matrix', title: '4.8 按部署场景的选型对比' },
    { id: 'ch4-takeaways', title: '4.9 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag amber">权衡与可靠性 · 第 4 章</span>
      <span class="tag">收益 · 代价 · 适用边界</span>
    </div>
    <h1>架构设计权衡与选型</h1>
    <p class="chapter-lead">
      本章分析 <code>dsh</code> 在 7 个关键设计点上的方案权衡：说明其选型依据、收益与代价，并给出不同部署场景下的替代选型。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>针对 DSH 的 7 项设计选择（全插件 IoC、事件溯源、一次性审批、写隔离沙箱、PTC、独立原生进程、Plan 软约束），逐一说出其收益与代价。</li>
        <li>当部署场景从“单机本地开发”切换到“多租户云端或不可信仓库”时，判断哪几项方案需要替换以及替代路径是什么。</li>
      </ul>
    </div>

    <h2 id="to-1">4.1 取舍 1：全插件 Cordis IoC vs 硬编码核心</h2>
    <p><strong>dsh 的选择</strong>：采用“Everything is a Plugin”，连 <code>agent-loop</code>、<code>llm</code>、<code>tools</code>、<code>session-persistence</code> 全都是可替换 Cordis 插件，并用 5 层 YAML Patch 拼装 232 个条目。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li>扩展性强：同一代码库可基于同一套代码产出 CLI / Web / Electron / ACP / SDK / CUA-MCP 七种形态。</li>
          <li>能力热插拔：支持 <code>dsh-hmr</code> 局部热重载与 <code>.volatile()</code> 无重启改配。</li>
          <li>生态开放：第三方插件与官方功能站在完全平等的扩展点上（无特权内核）。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li>理解与调试复杂度上升：控制流分散在 3 域事件和 Waterfall 里，需要专门维护 <code>gen-doc-graphs</code> 才能看清事件拓扑。</li>
          <li>装配期隐蔽故障：单测绕过 Loader 容易漏掉 <code>export default</code> 吞掉 <code>inject</code>（见 PM-0001）或 <code>!!js</code> 误评（PM-0002）。</li>
          <li>缺乏插件间安全隔离：所有插件同跑在一个 Node 进程，一个恶意插件即拥有全部宿主权限。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-2">4.2 取舍 2：事件溯源与邻接迁移链 vs 可变 CRUD 数据库</h2>
    <p><strong>dsh 的选择</strong>：会话主日志采用不可变 JSONL（可选 Zstd 压缩）事件流，格式升级不原地改写老文件，而是 <code>session.vN.jsonl</code> 邻接生成新代际；所有状态视图由纯函数 <code>Projection</code> 折叠而成。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li>100% 可回放与可分叉：<code>forkAsOf</code> 只需截取事件前缀；CI 可跑无 API Key 的录制快照回归测试。</li>
          <li>零升级损毁风险：迁移失败时老代际文件完好无损，写前还逐条重放校验内嵌流。</li>
          <li>压缩不丢原始审计账：<code>surfaceOp: replace</code> 仅替换模型可见 Surface，历史原事件永久可查。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li>长会话冷启动重放开销大：不得不引入 <code>session-projection-cache</code> 滞后缓存层和 <code>session-query-sqlite</code> 辅助 FTS 索引来弥补查询性能。</li>
          <li>维护成本持续累积：每个历史版本都要永久保留一个独立邻接迁移包（<code>v0→v1→v2→v3→v4</code>）。</li>
          <li>无法廉价做隐私擦除（Right to be Forgotten）：一旦凭据或敏感信息误写入 JSONL，难以原地脱敏。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-3">4.3 取舍 3：严格 One-Shot 审批 vs 会话级命令白名单</h2>
    <p><strong>dsh 的选择</strong>：<code>ApprovalService</code>（<code>packages/interaction/user-approval</code>）刻意<strong>不做任何 “Allow for session / Always allow” 缓存</strong>，也不做 Bash 命令 AST 白名单，每次需要提权都必须单次确认（<code>allowed-once</code>）；日常流畅度靠 <code>workspace-write</code> 沙箱免审批来保证。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li>避免 Bash 白名单绕过（如 <code>git status && rm -rf /</code>、子命令替换 <code>$(...)</code>、环境变量劫持）。</li>
          <li>避免权限在无感知下持续扩大：用户不会因为曾经点过一次“总是允许 bash”，导致后面被提示注入静默执行破坏操作。</li>
          <li>策略状态简单明确，只有两个独立配置项 <code>(sandbox, approval)</code>。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li>一旦任务频繁触及沙箱外操作（如改 <code>~/.ssh</code>、装全局包），用户会被连续弹窗造成“审批疲劳”。</li>
          <li>审批疲劳会反向诱导用户一键切到 <code>danger-full-access</code>，结果隔离防护完全失效。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-4">4.4 取舍 4：OS 写隔离沙箱 vs 容器 / MicroVM 全隔离</h2>
    <p><strong>dsh 的选择</strong>：内置 <code>bwrap</code> / <code>Landlock</code> / <code>Seatbelt</code> / <code>Windows-ACL</code> 四套宿主原生写沙箱，但<strong>保留宿主全盘读与全网访问</strong>（不设 <code>--unshare-net</code>，不隔离读目录）。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li>无容器依赖、开箱即用：一条 <code>npx @deepseek-ai/dsh web</code> 即可运行，无需安装配置 Docker Desktop 或虚拟化。</li>
          <li>本地开发体验好：Agent 可直接复用本机编译器、Git 配置、依赖缓存与内网测试服务，毫秒级启动。</li>
          <li>防止“误改宿主机系统文件”的完整性边界清晰。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li><strong>无法防御数据外泄（Data Exfiltration）</strong>：提示注入可经由全盘读 + 全网出站直接偷走 <code>.credentials.yaml</code>、<code>~/.ssh</code>、<code>~/.aws</code>（详见第 6 章攻击链）。</li>
          <li>跨平台语义不对称：Linux <code>bwrap</code> 有私有 <code>tmpfs /tmp</code>，而 macOS Seatbelt / Landlock 共享宿主 <code>/tmp</code>；Windows ACL 还受 NTFS 硬链接限制。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-5">4.5 取舍 5：PTC 编程式工具调用 vs 原生 JSON Function Calling</h2>
    <p><strong>dsh 的选择</strong>：双轨并存——<code>standard</code> 走原生多工具 + <code>cua_run_code</code>，<code>ptc</code> preset 将所有工具折叠为唯一工具 <code>run_code</code> + TS SDK 定义，在持久化 Node Worker 沙箱里用代码编排多步调用。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li>大幅节省上下文 Token 与 LLM 轮次：循环读几十个文件、正则过滤、聚合统计全在 Worker 本地完成，只把精简结果还给模型。</li>
          <li>省去数十个工具 JSON Schema 占位，提升复杂批量数据处理精度。</li>
          <li>保留策略一致性：每次 <code>await tools.xxx()</code> 依然经由 Host 审批、Guard 与日志审计。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li>模型能力门槛高：较弱模型容易写出语法错误或死循环脚本，且持久化 REPL 状态在重启时丢失会造成状态错位（需 <code>ptc-runtime/state-lost</code> 提醒）。</li>
          <li>调试与审批体验变复杂：单次 <code>run_code</code> 内部可能瞬间触发多轮子调用与中途审批挂起，超时与背压管理成本高。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-6">4.6 取舍 6：独立原生守护进程 vs Node N-API 扩展</h2>
    <p><strong>dsh 的选择</strong>：POSIX <code>flock</code> 这种极小系统调用做成 N-API 扩展（<code>native/system</code>）；而复杂的 CUA 桌面观察/点击/截图拆成独立原生进程（<code>DSHComputerUse.app</code> Swift / <code>dsh-cua-windows.exe</code> .NET 10），走 Unix Socket / Named Pipe 通信。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li><strong>故障域隔离</strong>：macOS Accessibility / SkyLight / ScreenCaptureKit 或 Windows UIA/WGC 易因目标 App 异常卡死或 Segfault，独立进程崩溃不会导致 Node Host 与运行中的会话一起退出。</li>
          <li><strong>OS 权限身份清晰</strong>：macOS 辅助功能/录屏权限直接授予签名公证后的独立 <code>.app</code> Bundle，而不是模糊的 <code>node</code> 二进制；WSL 下还能直接 <code>--bridge</code> 跨子系统调 Windows 原生助手。</li>
          <li><strong>避免 Node ABI 版本绑定</strong>：升级 Node 主版本无需重新编译所有桌面原生代码。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li>打包与签名链路复杂：CI 需要维护自托管 macOS ARM64 公证流水线与 Windows EV 硬件 USB 签名流水线，并在打包 npm 前回填两个平台的原生制品。</li>
          <li>跨进程 IPC 与生命周期维护复杂：需要文件锁防版本冲突、UID 鉴权（<code>getpeereid</code>）、以及为视频预览单独建 C++ GPU 零拷贝通道。</li>
        </ul>
      </div>
    </div>

    <h2 id="to-7">4.7 取舍 7：Plan Mode 软提示约束 vs 硬摘除写工具 / 只读沙箱</h2>
    <p><strong>dsh 的选择</strong>：<code>packages/plan/plan-mode/src/index.ts:2-7</code> 明确选择<strong>仅通过系统提示段落约束模型不修改代码</strong>，不摘除 <code>write/edit/bash</code> 工具，也不切换 <code>sandboxPolicy</code> 到 <code>read-only</code>；且 <code>exit_plan_mode</code> 一旦注入便在本会话永久保留。</p>
    <div class="versus-grid">
      <div class="versus-col pro">
        <div class="versus-title">收益</div>
        <ul>
          <li><strong>稳定的 KV-Cache 命中率</strong>：进入和退出 <code>/plan</code> 时工具定义目录基本不动，不会导致整条对话缓存重建。</li>
          <li>允许模型在规划阶段依然用 <code>bash</code> 跑只读检查命令（如 <code>git log</code>、<code>rg</code>）收集事实。</li>
        </ul>
      </div>
      <div class="versus-col con">
        <div class="versus-title">代价</div>
        <ul>
          <li><strong>无安全强制力</strong>：模型如果偏离指令或遭遇间接提示注入，在 Plan Mode 下仍可直接改文件、跑写命令，容易让用户产生虚假安全预期。</li>
        </ul>
      </div>
    </div>

    <h2 id="decision-matrix">4.8 按部署场景的选型对比</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>架构维度</th>
            <th>适合直接采用 dsh 路线（本地开发者工具）</th>
            <th>建议反转选型（企业级 / 多租户云端生产）</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>内核扩展方式</strong></td>
            <td>需要一套底座产出多端形态与开放插件生态 → 选全插件 IoC</td>
            <td>业务形态单一、要求可控与审计简单 → 选固定核心 + 有限 Hook</td>
          </tr>
          <tr>
            <td><strong>隔离边界</strong></td>
            <td>信任本地仓库与本机开发流、零安装门槛优先 → OS 写沙箱</td>
            <td>处理不可信外部代码/网页、多租户防数据外泄 → 无网 MicroVM / 一次性容器</td>
          </tr>
          <tr>
            <td><strong>审批与 Plan</strong></td>
            <td>个人开发追求高缓存命中率与低打扰 → 写沙箱免审 + Plan 软约束</td>
            <td>合规审计/高危变更场景 → Plan 绑定 <code>tools/pre-execute</code> 硬拦截写工具</td>
          </tr>
          <tr>
            <td><strong>工具调用方式</strong></td>
            <td>通用对话与中小模型为主 → 原生 Function Calling</td>
            <td>强代码模型 + 大规模批量检索/数据聚合 → 开启 PTC 折叠上下文</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="ch4-takeaways">4.9 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>每一项设计收益都有对应的工程代价</strong>：全插件带来多端复用，也带来装配期复杂性；写沙箱带来零配置体验，也留下机密性缺口；Plan 软约束保住 KV-Cache，却牺牲了强制只读保证。</li>
        <li><strong>善用 Capability Seam 实现平滑演进</strong>：本地阶段可以接受轻量方案，只要把边界抽成统一能力接口（如 <code>ctx.sandbox</code>、<code>ctx.fs</code>、<code>ctx.subprocess</code>），未来迁往强隔离容器或云端时便无需推倒重来。</li>
        <li><strong>选型的核心依据是威胁前提与部署场景</strong>：先问清楚“是否多租户、输入是否可信、是否允许外联”，再决定每一层的取舍落点。</li>
      </ul>
    </div>
  `,
});
