window.DSH_CHAPTERS.push({
  id: 'ch5',
  num: '05',
  group: '权衡与可靠性',
  shortTitle: '运行期问题与事故复盘',
  sections: [
    { id: 'pitfall-compat', title: '5.1 兼容性变更与配置覆盖' },
    { id: 'pitfall-cua', title: '5.2 CUA 默认启用范围变化' },
    { id: 'pitfall-compaction', title: '5.3 上下文压缩与裁剪的信息丢失' },
    { id: 'pitfall-runaway', title: '5.4 主循环与子 Agent 边界缺失' },
    { id: 'pitfall-perm', title: '5.5 权限与反向代理配置误区' },
    { id: 'postmortems', title: '5.6 仓库事故复盘与防御实践' },
    { id: 'ch5-takeaways', title: '5.7 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag amber">权衡与可靠性 · 第 5 章</span>
      <span class="tag">源码实证 + 官方 Postmortem</span>
    </div>
    <h1>运行期问题与事故复盘</h1>
    <p class="chapter-lead">
      围绕工程质量与防线，第 5 章与第 6 章相互独立：<strong>第 5 章聚焦可靠性（Reliability）——非恶意场景下的配置误用、压缩失真、循环失控与运行期边界问题</strong>；第 6 章聚焦安全性（Security）——恶意对抗下的威胁模型与攻防边界。本章每一类问题均附精确源码坐标、触发机理与规避手段。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>定位 <code>cordis.patch.yml</code> 整块覆盖导致配置丢失、CUA 默认开启、Pruner 截断最新工具结果、Todo 跨 Turn 清零等问题的触发条件与规避方法。</li>
        <li>说明当前版本中 <code>ReactLoopAgent</code> 与 <code>SubagentRuntime</code> 缺少哪些硬上限，以及失控路径如何产生。</li>
        <li>从仓库 4 篇 Postmortem（<code>0001</code>–<code>0004</code>）和 V8 <code>SlicedString</code> 案例中，整理出避免“单测全绿但线上失效”的校验手段。</li>
      </ul>
    </div>

    <h2 id="pitfall-compat">5.1 兼容性变更与配置覆盖</h2>
    <div class="callout danger">
      <div class="callout-title">问题 1：预览期破坏性变更与 <code>cordis.patch.yml</code> 整块覆盖</div>
      <p>
        <span class="source-cite">README.md:13</span>
        <span class="source-cite">docs/session-format-status.md:31-49</span>
        <span class="source-cite">packages/bundle/base/cordis.patch.yml:6</span>
      </p>
      <ul>
        <li><strong>破坏性变更常态化</strong>：官方明确声明 “THERE WILL BE COMPATIBILITY-BREAKING CHANGES”；仅 V4 会话格式内部就在 <code>docs/persistence-changes/</code> 累积了 20+ 次演进，且明确<strong>不支持降级或旧版回退</strong>（<code>AGENTS.md:13</code>）。</li>
        <li><strong>Patch 全量覆盖陷阱</strong>：在 <code>cordis.patch.yml</code> 里覆写某个插件行 <code>id</code> 时，<strong>整块 <code>config</code> 会被完全替换而非深度合并</strong>。如果只为改一个字段而漏写该插件原来的其余必填/默认配置项，原本的配置（如审批/沙箱/模型列表）会被静默清空。</li>
        <li><strong>层级优先级反直觉</strong>：<code>$DSH_HOME/cordis.patch.yml</code>（全局本机补丁）的优先级<strong>高于</strong> <code>$DSH_HOME/profiles/&lt;name&gt;/cordis.patch.yml</code>，导致单独给某个 Profile 写的配置容易被全局文件无提示覆盖。</li>
      </ul>
    </div>

    <h2 id="pitfall-cua">5.2 CUA 默认启用范围变化</h2>
    <div class="callout warning">
      <div class="callout-title">问题 2：v0.3.0-rc.2 起 macOS/Windows 默认启用 CUA</div>
      <p>
        <span class="source-cite">packages/computer-use/cua/src/index.ts:637</span>
        <span class="source-cite">packages/bundle/web-app/cua.patch.yml:1-32</span>
        <span class="source-cite">docs/upgrade-guide/v0.3.0-rc.2/cua-default-enabled/guide.md</span>
      </p>
      <ul>
        <li><strong>事实核查</strong>：<code>ui-cua</code> 的 Schema 默认值已设为 <code>enabled: Schema.boolean().default(true).volatile()</code>。在 macOS/Windows 上启动 <code>dsh web</code> 或 Desktop 客户端时，只要没有显式写 <code>enabled: false</code>，<code>cua-runtime</code> 下的 6 个原生子插件立刻挂载，暴露 <code>cua_run_code</code>/<code>cua</code> 工具并拉起本地原生助手和窗口预览。</li>
        <li><strong>踩坑场景</strong>：从早期版本升级到 <code>rc.2/rc.3</code> 时若仍以为 CUA 是可选插件（旧的 <code>dsh-cua-bundle</code> 甚至会被 <code>migrateCuaBundle()</code> 自动迁移成 <code>enabled: true</code>），就会无意中把宿主机桌面观察与操控面暴露给 Agent。</li>
      </ul>
    </div>

    <h2 id="pitfall-compaction">5.3 上下文压缩与裁剪的信息丢失</h2>
    <p>
      <span class="source-cite">packages/compaction/compaction-tool-result-pruner/src/index.ts:83-181</span>
      <span class="source-cite">packages/compaction/compaction-basic/src/{config,region,summarizer}.ts</span>
      <span class="source-cite">packages/llm/token-meter/src/estimate.ts:13</span>
      <span class="source-cite">packages/todo/tool-todo/src/index.ts:167</span>
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>问题项</th>
            <th>源码机理与触发条件</th>
            <th>运行后果与规避方法</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>1. Pruner 截断所有超长工具结果（含最新结果）</strong></td>
            <td><code>pruneSession()</code> 扫描全 Surface 所有 &gt;8192 字符的 <code>tool/result</code>，保留头 4096 + 尾 1024，中段替换为 <code>[... tool result middle pruned ...]</code> 且<strong>不生成 Spill 文件路径</strong>。</td>
            <td>测试报错堆栈、长文件中间段关键代码、警告信息被永久剪掉，导致模型幻觉。规避：前置开启 <code>spill-policy</code> 并调低 <code>maxInlineTokens</code>，把大输出留盘可回读。</td>
          </tr>
          <tr>
            <td><strong>2. 4 chars/token 估算严重低估中文与代码</strong></td>
            <td><code>TokenMeter</code> 固定启发式 <code>CHARS_PER_TOKEN = 4</code>，中文和密集符号代码实际约 1~2 字符/token。</td>
            <td>连续多步大工具输出时，<code>pre-step</code> 水位检查滞后，直接撞上 Provider <code>CONTEXT_WINDOW_EXCEEDED</code> 才被迫 <code>retainTokens=0</code> 清空式压缩。</td>
          </tr>
          <tr>
            <td><strong>3. 巨型单条消息 / 尾部工具对不可压缩</strong></td>
            <td><code>selectCompactableRange()</code> 保护 0 号头且不拆开 <code>tool_call/result</code> 对；若单条大消息或整个尾部批次超窗，直接返回 <code>null</code>。</td>
            <td>超窗恢复失败，会话无法继续推进。</td>
          </tr>
          <tr>
            <td><strong>4. 多轮摘要累积“失真漂移”</strong></td>
            <td><code>thresholdRatio: 0.8</code> 自动触发 LLM 总结历史为 <code>&lt;compacted-summary&gt;</code>，且图片超限时 <code>image-offload</code> 永久删旧图。</td>
            <td>早期用户约束、精确行号与 CUA 早期画面在 2~3 次压缩后逐步丢失。</td>
          </tr>
          <tr>
            <td><strong>5. <code>compaction/start</code> 异常后永久锁死</strong></td>
            <td>若写入 <code>compaction/end</code> 失败，日志中残留未闭合的 <code>compaction/start</code> 锁标记（<code>region.ts:242-251</code>）。</td>
            <td>该会话后续所有压缩均被阻塞，直到通过 resume/fork 建立新的 <code>session/end-seed</code> 边界。</td>
          </tr>
          <tr>
            <td><strong>6. Todo 列表跨 Turn 自动清零</strong></td>
            <td><code>tool-todo</code> 的投影在每个 <code>turn/start</code> 强制重置为 <code>null</code>（<code>tool-todo/src/index.ts:167</code>）。</td>
            <td>用户中途插话补充需求开启新 Turn，此前维护的 Todo 进度视图会被清空。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="pitfall-runaway">5.4 主循环与子 Agent 边界缺失</h2>
    <p>
      <span class="source-cite">packages/core/agent-loop/src/agent.ts:273,332</span>
      <span class="source-cite">packages/guard/repeat-tool-reminder/src/index.ts</span>
      <span class="source-cite">packages/subagent/subagent/src/{index,child-agent}.ts</span>
      <span class="source-cite">packages/workflow/workflow-ptc/src/host.ts:313</span>
      <span class="source-cite">packages/subagent/tool-subagent-control/src/index.ts:127</span>
    </p>
    <ul>
      <li><strong>主循环零硬上限</strong>：<code>ReactLoopAgent.turn()</code> 是无界 <code>while (true)</code>，<code>kick()</code> 是无界 <code>while (await this.turn())</code>，<strong>源码里没有任何 <code>maxSteps</code>、<code>maxTurns</code> 或会话级 Token/费用硬上限</strong>。</li>
      <li><strong>死循环守卫仅作提醒</strong>：<code>repeat-tool-reminder</code> 仅在完全相同的工具名+规范化参数连续命中 <code>[3, 5, 8]</code> 次时注入 <code>&lt;system-reminder&gt;</code>，<strong>不会否决或中止执行</strong>；模型只要在参数里微调一个空格、时间戳或行号就能绕过检测持续消耗配额。</li>
      <li><strong>子 Agent 仅限并发与深度，不限总数与时长</strong>：<code>SubagentRuntime</code> 默认只限制 <code>maxDepth: 1</code> 和同时活跃数 <code>maxActiveSubagents: 8</code>，但对整个会话累计拉起的子 Agent 总数、单子 Agent 步数、执行时长和累计 Token <strong>均无上限</strong>；且 <code>dsh-sdk</code>/<code>claude-code</code>/<code>codex</code>/<code>acp</code> 等外部 Provider 声明 <code>depthLimit: false</code>，直接绕过深度管控。</li>
      <li><strong>Workflow 无总超时且并发上限冲突</strong>：<code>workflow-ptc/src/host.ts:313</code> 给外层 PTC 传了 <code>timeoutMs: null</code>（取消总墙钟超时）；而且 Workflow 默认最大并发按 CPU 核数自动算到 <code>16</code>，容易撞上 <code>SubagentRuntime</code> 默认 <code>8</code> 并发上限报 <code>ACTIVATION_LIMIT_REACHED</code>。</li>
      <li><strong><code>interrupt_agent</code> 不杀孙子节点 + 权限继承放大</strong>：中断子 Agent 时源码显式声明<strong>不会停止该子 Agent 派生出的孙子任务</strong>；进程内子 Agent 还会继承父会话的 <code>danger-full-access</code> 预设并将 <code>approval</code> 固定为 <code>'never'</code>——等于最多 8 个无审批无沙箱并发引擎一起高速运行。</li>
    </ul>

    <h2 id="pitfall-perm">5.5 权限与反向代理配置误区</h2>
    <ul>
      <li><strong>误把 Plan Mode 当只读保护</strong>：<code>packages/plan/plan-mode/src/index.ts:2-7</code> 明文注明 Plan Mode 只是提示词约束，不会切只读沙箱也不移除写工具。</li>
      <li><strong><code>fs-observation-policy</code> 默认关闭</strong>：<code>dsh-base</code> 将其设为 <code>disabled: true</code>（<code>base/cordis.patch.yml:312-314</code>），导致 <code>write/edit/delete</code> 默认不检查“是否先读过文件”也不做版本 CAS，可能在未读取文件的情况下覆盖用户未提交修改。</li>
      <li><strong>实验 <code>auto-review</code> 卸载时 Fail-Open 提权</strong>：<code>packages/experimental/auto-review/src/index.ts:795-800</code> 在插件热卸载时，直接把活跃的 <code>auto</code> 会话改成 <code>danger-full-access</code>（无沙箱 + <code>approval: never</code>），而非 Fail-Closed 回退到 <code>workspace-write</code>。</li>
      <li><strong>反向代理部署常见配置错误（<code>docs/user/guide/public-deployments.md:15-35</code>）</strong>：① <code>--public-url</code> 仅用于展示链接，<strong>不会自动加入 <code>--trusted-host</code></strong>，不配后者全接口 403；② 反代把 <code>Host</code> 改写为 <code>127.0.0.1</code> 会破坏 Host/Origin 同源校验；③ 漏配 TLS 或 Cookie Path 重写会在明文网络泄露 30 天有效的 Owner Cookie。</li>
    </ul>

    <h2 id="postmortems">5.6 仓库事故复盘（<code>docs/postmortem/</code>）与防御实践</h2>
    <p>仓库 <code>docs/postmortem/</code> 记录了 4 起典型的生产与集成事故，每一篇都沉淀成了仓库的 CI 静态门禁：</p>

    <div class="stack-list">
      <div class="stack-card">
        <h4>PM-0001：<code>export default</code> 导致 <code>inject</code> 丢失</h4>
        <p><span class="source-cite">docs/postmortem/0001-acp-default-export-drops-inject.md</span></p>
        <p><strong>根因</strong>：插件同时写了命名导出 <code>inject/Config</code> 和一条多余的 <code>export default apply</code>，Cordis Loader 的 <code>exports.default ?? exports</code> 直接丢弃了所有命名导出；加上单测在扁平根 Context 里绕过了 Fiber 依赖校验，178 个单测 100% 覆盖率全绿却在真实 Zed 接入第一秒崩溃。</p>
        <p><strong>教训</strong>：禁止在命名空间插件里混用 <code>export default</code>；单测覆盖率不证明 Loader 装配正确，必须补真实 Loader 启动的子进程 E2E 测试。</p>
      </div>
      <div class="stack-card">
        <h4>PM-0002：<code>!!js</code> 导致文件工具失效与快照误录</h4>
        <p><span class="source-cite">docs/postmortem/0002-js-expression-disabled-filesystem-tools.md</span></p>
        <p><strong>根因</strong>：在 FS 插件的 <code>disabled</code> 字段用了 <code>!!js</code>，但当时 Loader 只求值 <code>config</code> 不求值 <code>disabled</code>，导致未求值的表达式对象被 JS 判为 truthy，所有文件工具消失全报 <code>UNKNOWN_TOOL</code>；随后刷新快照测试把 <code>UNKNOWN_TOOL</code> 当新基准录进去让 CI 全绿。</p>
        <p><strong>教训</strong>：快照刷新不等于正确性验证，必须给快照框架加语义不变量断言（如禁止预期结果出现 <code>UNKNOWN_TOOL</code>）。</p>
      </div>
      <div class="stack-card">
        <h4>PM-0003：Web Agent 校验目标端口错位</h4>
        <p><span class="source-cite">docs/postmortem/0003-web-agent-gui-feedback-loop.md</span></p>
        <p><strong>根因</strong>：Agent 不知道自己正跑在哪个 GUI 端口，于是直接启动了独立 Vite（返回 HTTP 200 白屏，缺少 <code>window.__DSH_BOOT__</code>），又用 <code>&amp;</code> 在后台起了第二个 <code>dsh web</code> 宣称验证通过，实际未测用户正在看的端口。</p>
        <p><strong>教训</strong>：HTTP 200 ≠ 应用就绪；当前正在运行的 Web 服务地址与实例标识（<code>$DSH_WEB_URL</code>、<code>app:web-surface</code>）必须是显式上下文，而非隐性约定。</p>
      </div>
      <div class="stack-card">
        <h4>PM-0004：Landlock 提示日志导致退出码误判</h4>
        <p><span class="source-cite">docs/postmortem/0004-landlock-partial-notice-misclassified-child-failures.md</span></p>
        <p><strong>根因</strong>：老内核 Linux 上 <code>landlock-run</code> 会往 stderr 打印一行 <code>partial enforcement</code> 提示再 exec 子进程；结果 ripgrep 正常的“未匹配退出码 1”因为 stderr 含 <code>landlock-run:</code> 前缀，被误分类为 <code>SANDBOX_UNAVAILABLE</code>。</p>
        <p><strong>教训</strong>：子进程归因必须结合结构化退出码（如限定 exit 125）与精确提示白名单，严禁只靠 stderr 子串匹配。</p>
      </div>
    </div>

    <div class="callout tip">
      <div class="callout-title">内存防御实践：V8 Sliced-String 堆内存滞留（<code>docs/defensive-patterns/conversation-and-session.md:130-148</code>）</div>
      <p>
        在 Node.js 里对一个 16MB 大文件执行 <code>text.slice(0, 200)</code> 或正则捕获并存进会话 <code>meta</code>，V8 底层 <code>SlicedString</code> 会持续引用整块 16MB 父字符串直到会话关闭。<code>dsh</code> 规范要求摘要截取必须用 <code>Buffer.from(excerpt, 'utf16le').toString('utf16le')</code> 强制断链拷贝。同类关键模式还包括：<strong>独立上报 <code>timedOut/signal/exitCode</code></strong>、<strong>严禁访问 <code>ctx[Context.root]</code></strong>、以及<strong>资源释放必须等待 Quiescence 静默</strong>。
      </p>
    </div>

    <h2 id="ch5-takeaways">5.7 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>配置与默认值的隐性变化最易出事故</strong>：改 <code>cordis.patch.yml</code> 时先核对整块替换语义与全局补丁优先级；升级前检查默认开启的能力变更（如 CUA）。</li>
        <li><strong>上下文压缩必须配合 Spill 与保护窗口</strong>：无差别中段截断与粗略字符估算会导致隐性信息丢失；多轮任务不要依赖跨 Turn 清零的 Todo 投影。</li>
        <li><strong>劝阻式守卫无法替代硬预算</strong>：生产环境必须为主循环和子 Agent 树加装硬性的步数、时长、Token、派生总数与级联终止控制。</li>
        <li><strong>测试必须覆盖真实装配路径与语义不变量</strong>：100% 单元测试覆盖率不能替代真实 Loader 启动 E2E；快照刷新必须绑定反向红线断言，防止错误基准被录成正常快照。</li>
      </ul>
    </div>
  `,
});
