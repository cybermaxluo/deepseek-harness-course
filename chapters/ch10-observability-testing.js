window.DSH_CHAPTERS.push({
  id: 'ch10',
  num: '10',
  group: '5. 可靠性与可观测性',
  shortTitle: '可观测性与测试验证',
  sections: [
    { id: 'otel-telemetry', title: '10.1 OpenTelemetry 遥测与脱敏边界' },
    { id: 'testing-tiers', title: '10.2 分层测试策略（docs/testing.md）' },
    { id: 'snapshot-replay', title: '10.3 无密钥会话回放与 Snapshot' },
    { id: 'static-gates', title: '10.4 仓库静态检查与工程门禁' },
    { id: 'ch10-obs-takeaways', title: '10.5 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">5. 可靠性与可观测性 · 第 10 章</span>
      <span class="tag">OpenTelemetry · Snapshot 回放 · Vitest · 静态门禁</span>
    </div>
    <h1>可观测性与测试验证</h1>
    <p class="chapter-lead">
      对于包含非确定性 LLM 与数百个插件的 Agent Harness，仅靠单测覆盖率不足以保证发布质量。本章基于 <code>packages/session/session-telemetry-otel</code>、<code>docs/testing.md</code> 与 <code>scripts/verify-*.ts</code>，拆解 DSH 的遥测上报边界、分层测试策略、无密钥会话回放与自动化静态门禁。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>清楚 DSH OpenTelemetry 遥测的授权模式（<code>FEEDBACK_ONLY</code> / <code>DISABLED</code>）与脱敏责任归属。</li>
        <li>掌握 DSH 的 6 层测试分级，以及为何强调「单测全绿不代表产品可用」。</li>
        <li>理解无密钥 Snapshot 会话回放与 <code>scripts/verify-*.ts</code> 门禁如何把事故复盘固化为自动检查。</li>
      </ul>
    </div>

    <h2 id="otel-telemetry">10.1 OpenTelemetry 遥测与脱敏边界</h2>
    <p>
      <span class="source-cite">packages/session/session-telemetry-otel/README.md</span>
      <span class="source-cite">packages/telemetry/otel/</span>
      <span class="source-cite">packages/telemetry/host-environment/</span>
    </p>
    <p>
      <code>dsh-session-telemetry-otel</code> 复用共享的 <code>otel</code> 插件建立独立的 <code>session-log</code> 通道（不与产品埋点混在同一个 HTTP 请求里）。其关键设计约束如下：
    </p>
    <ul>
      <li><strong>两种模式，拒绝 <code>FULL</code></strong>：默认 <code>FEEDBACK_ONLY</code>——<strong>仅在用户提交新的显式反馈（评分、文本、备注编辑或撤回）后</strong>，才释放该会话到该反馈事件为止的规范前缀；设为 <code>DISABLED</code> 时不构造任何队列、处理器或导出器。直接调用 <code>ctx.sessionTelemetry.emit()</code> 在所有模式下均为空操作，无法绕过反馈授权。</li>
      <li><strong>父会话反馈不自动授权子会话</strong>：子会话需要独立的新反馈才能触发上报；模型请求、会话恢复、插件挂载与 HMR 均不触发捕获。</li>
      <li><strong>两种打包粒度</strong>：默认 <code>per-event</code>（每条事件一条 OTLP 日志记录），可选 <code>per-batch</code>（默认上限 128 条 / 1 MB，单请求 4 MB 压缩前上限，超限单条事件直接拒绝诊断而不截断）。</li>
      <li><strong>脱敏责任归部署方</strong>：上报载荷包含事件信封与 <code>event.data</code>，并附带缓存的宿主环境快照（<code>shell_impl</code>、<code>shell_version</code>、<code>sandbox_mode</code>、<code>sandbox_runner</code>）。<strong>脱敏规则由部署方自行挂载到遥测接口上</strong>，默认配置未内置全量密钥/JWT 正则擦除（加固建议见 <a href="#ch12/sec-hardening" data-goto-chapter="ch12" data-goto-anchor="sec-hardening">12.2 节</a>）。</li>
      <li><strong>关停超时与丢弃</strong>：<code>shutdownTimeoutMillis</code> 默认 3,000 ms；CLI 退出到期时仍在队列中的剩余批次会被直接丢弃。</li>
    </ul>

    <h2 id="testing-tiers">10.2 分层测试策略（<code>docs/testing.md</code>）</h2>
    <p>
      <span class="source-cite">docs/testing.md:7-42</span>
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>层级</th>
            <th>命令</th>
            <th>覆盖目标与关键规则</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>Unit（单测）</strong></td>
            <td class="col-nowrap"><code>pnpm run test</code></td>
            <td>Vitest 覆盖 <code>packages/**/tests</code> 与 <code>scripts/**/*.spec.ts</code>；每个注册表插件都要求包含 HMR 清理测试。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Coverage Gate</strong></td>
            <td class="col-nowrap"><code>pnpm run test:coverage</code></td>
            <td>CI 真正门禁，要求 <code>packages/*/*/src</code> <strong>按文件 100% 覆盖率</strong>（未覆盖行通常视为待删除死代码）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Real-API E2E</strong></td>
            <td class="col-nowrap"><code>pnpm run test:e2e</code></td>
            <td>真密钥实测 DeepSeek 与外部 Provider；无密钥时自动 skip，保证无密 CI 不阻塞。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Expected Output</strong></td>
            <td class="col-nowrap"><code>pnpm run test:expected</code></td>
            <td>无密钥验证组装后的 CLI / 进程期望输出，运行构建后的 <code>lib/</code> 产物而非 TSX 源码。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Benchmarks</strong></td>
            <td class="col-nowrap"><code>pnpm run test:bench</code></td>
            <td>Linux PR 必需门禁；在纯 Node 下运行合成输入，校验耗时、堆内存与扩展性预算。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Web Snapshot</strong></td>
            <td class="col-nowrap"><code>pnpm run test:web</code></td>
            <td>在 Chromium（及部分 WebKit）中比对 <code>snapshots/web/</code> 与 UI-only 期望输出；CI 强制只读 <code>DSH_SNAPSHOT=replay</code>。</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      <code>docs/testing.md</code> 强调三条反假绿灯原则：① <strong>只 mock 外部或非确定性边界</strong>（LLM 适配器、网络、时钟），下游循环、工具注册表与持久化尽量跑真实实现；② <strong>验证外部世界而非模型自述</strong>（重新读取磁盘文件或复跑命令，断言无关文件字节一致）；③ <strong>测试真实入口与构建产物</strong>（<code>lib/bin.js</code> 跑在纯 Node 下，防止 TSX 掩盖解析或启动竞态）。
    </p>

    <h2 id="snapshot-replay">10.3 无密钥会话回放与 Snapshot</h2>
    <p>
      <span class="source-cite">docs/testing.md:14-17, 53-55</span>
      <span class="source-cite">packages/test-support/session-snapshot/</span>
    </p>
    <ul>
      <li><strong>以录制日志作为双向夹具</strong>：运行 <code>pnpm run test:snapshot</code> 时，从最高代际 <code>session[.vN].jsonl</code>（子 Agent 为 <code>session.&lt;ordinal&gt;[.vN].jsonl</code>）读取用户输入与模型流式回复进行无密钥回放，再把生成的完整持久化日志与原录制比对。</li>
      <li><strong>独立校验工作区副作用</strong>：发生文件修改的场景额外比对完整的 <code>workspace.expected/</code> 目录树，且 <code>record</code> / <code>refresh</code> 不会自动重写该目录。</li>
      <li><strong>按端分目录管理</strong>：分别位于 <code>snapshots/session/</code>（headless）、<code>snapshots/sdk/</code>（TypeScript SDK）、<code>snapshots/acp/</code>（ACP）与 <code>snapshots/web/</code>（Web）。涉及 <code>agent-loop</code>、会话生命周期或 <code>SessionEventMap</code> 的改动需同步更新 TypeScript 与 Python SDK 期望输出。</li>
    </ul>

    <h2 id="static-gates">10.4 仓库静态检查与工程门禁</h2>
    <p>
      <span class="source-cite">AGENTS.md:38-114</span>
      <span class="source-cite">scripts/verify-*.ts</span>
      <span class="source-cite">lefthook.yml</span>
    </p>
    <p>
      DSH 把大量架构约束和历史 Postmortem 沉淀为 0 Token 静态检查脚本（并通过 <code>lefthook</code> 挂在 pre-commit 阶段）：
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>门禁 / 脚本</th>
            <th>强制约束</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><code>pnpm run typecheck</code></td>
            <td>5 路并行编译检查（Host Typert、host/client compiler 与 aggregate check），严格 <code>strict: true</code> + <code>noImplicitAny</code>。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>oxlint</code> / <code>lefthook</code></td>
            <td>提交前自动检查 70 条 lint 规则、尾随空白（<code>git diff --check</code>）与 vendor 清单保护。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-application-entrypoints.ts</code></td>
            <td>强制所有 Node 应用只能通过 <code>dsh</code> CLI + Profile 启动，禁止包私自暴露独立启动入口。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-cordis-config.ts</code></td>
            <td>校验 <code>cordis.yml</code> 中裸插件名必须出现在对应解析清单的 <code>dependencies</code> 中。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-no-unknown-casts.ts</code></td>
            <td>锁定存量 <code>as unknown</code> 基线（1169 处），禁止新增任何 <code>as unknown</code> 断言。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-export-jsdoc.ts</code></td>
            <td>要求每个包公开导出的符号与函数参数/返回值均具备 JSDoc 文档。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-empty-catch.ts</code></td>
            <td>禁止无说明的空 <code>catch</code> 块，且其 <code>try</code> 体保持单语句。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>verify-client-ui-i18n.ts</code></td>
            <td>拦截前端硬编码文案，强制所有产品文本走类型化 locale 词典。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="ch10-obs-takeaways">10.5 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>反馈驱动的遥测边界</strong>：会话遥测默认 <code>FEEDBACK_ONLY</code>，仅在用户显式反馈时上传前缀；但脱敏规则需由部署方显式挂载。</li>
        <li><strong>多层验证互补</strong>：每文件 100% 覆盖率清理死代码，无密钥 Snapshot 回放锁定协议与 transcript，真密钥 E2E 验证真实模型行为。</li>
        <li><strong>规则硬化优先于口头约定</strong>：<code>scripts/verify-*.ts</code> 与 <code>lefthook</code> 将入口规范、类型约束、JSDoc 和历史事故教训全部转为自动门禁。</li>
      </ul>
    </div>
  `,
});
