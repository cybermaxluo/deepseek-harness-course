window.DSH_CHAPTERS.push({
  id: 'ch6',
  num: '06',
  group: '3. 执行与调度层（L4）',
  shortTitle: '执行循环与任务调度',
  sections: [
    { id: 'agent-map', title: '6.1 执行层子系统与源码映射' },
    { id: 'main-loop', title: '6.2 Agent 主循环与状态机' },
    { id: 'tool-ptc', title: '6.3 工具系统、并发屏障与 PTC' },
    { id: 'subagents-teams', title: '6.4 多 Agent 协作与异步任务调度' },
    { id: 'ch6-exec-takeaways', title: '6.5 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">3. 执行与调度层 · 第 6 章</span>
      <span class="tag">L4 · ReactLoopAgent · Barrier · PTC · Subagent · Team</span>
    </div>
    <h1>执行循环与任务调度</h1>
    <p class="chapter-lead">
      本章拆解 DSH 的核心执行与并发机制：从单 Agent 的 Turn/Step 主循环、<code>Durable Inbox</code> 防丢消息与崩溃恢复，到工具注册表、并发屏障调度与 PTC 代码执行，最后延伸至子 Agent、Agent Teams、Workflow 与后台任务。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>掌握 <code>ReactLoopAgent</code> 的状态机推进、取消安全点与 <code>claim.pending</code> 消息认领机制。</li>
        <li>理解常规工具「串行 prepare → 有界并发 dispatch → 串行 complete」屏障调度及 PTC 双轨模式。</li>
        <li>区分 Subagent、Agent Teams、Workflow 与 Jobs 的状态边界、并发限制与取消传播行为。</li>
      </ul>
    </div>

    <h2 id="agent-map">6.1 执行层子系统与源码映射</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>通用 Agent 子系统</th>
            <th>核心职责</th>
            <th>核心插件包与服务键</th>
            <th>关键源码（<code>packages/</code>）</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>1. 输入与提示词</strong></td>
            <td>系统提示组装、动态运行态上下文、附件/Skills 注入</td>
            <td><code>dsh-system-prompt</code> (<code>ctx.systemPrompt</code>)<br/><code>packages/context/*</code> · <code>packages/skill/*</code></td>
            <td><code>core/system-prompt/<wbr>src/{index,<wbr>admission,<wbr>projection}.ts</code><br/><code>context/agent-instructions/<wbr>src/index.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>2. 主循环驱动</strong></td>
            <td>Turn/Step 编排、Durable Inbox、流式推理、重试与恢复</td>
            <td><code>dsh-agent</code> (<code>ctx.agents</code>)<br/><code>dsh-agent-loop</code> · <code>dsh-llm-retry</code></td>
            <td><code>core/agent-loop/<wbr>src/{agent,<wbr>inbox,<wbr>assistant-stream}.ts</code><br/><code>llm/llm-retry/<wbr>src/index.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>3. 上下文与记忆</strong></td>
            <td>Token 计量、工具输出溢出落盘、三级压缩、Todo/Plan</td>
            <td><code>dsh-token-meter</code> · <code>dsh-compaction-basic</code><br/><code>dsh-compaction-<wbr>tool-result-pruner</code> · <code>dsh-spill-policy</code></td>
            <td><code>llm/token-meter/<wbr>src/{index,<wbr>estimate}.ts</code><br/><code>compaction/compaction-basic/<wbr>src/{index,<wbr>region,<wbr>summarizer}.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>4. 工具与 PTC</strong></td>
            <td>作用域隔离注册、并发屏障调度、审批/超时 Guard、代码调用</td>
            <td><code>dsh-tools</code> (<code>ctx.tools</code>) · <code>dsh-scope</code><br/><code>dsh-tool-registry-ptc</code> · <code>dsh-ptc-runtime-node</code></td>
            <td><code>core/tools/<wbr>src/{index,<wbr>batch,<wbr>pipeline,<wbr>step}.ts</code><br/><code>core/tool-registry-ptc/<wbr>src/ptc.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>5. 子 Agent 与编排</strong></td>
            <td>进程内/外多 Provider 派发、权限降级、Teams 任务板、Workflow</td>
            <td><code>dsh-subagent</code> (<code>ctx.subagents</code>)<br/><code>dsh-agent-team</code> · <code>dsh-workflow-ptc</code> · <code>dsh-jobs-local</code></td>
            <td><code>subagent/subagent/<wbr>src/{index,<wbr>manager,<wbr>child-agent,<wbr>depth}.ts</code><br/><code>team/agent-team/<wbr>src/task-board.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>6. 持久化与回放</strong></td>
            <td>Append-only 事件流、Surface 折叠、投影缓存、邻接迁移</td>
            <td><code>dsh-session</code> · <code>dsh-session-store</code><br/><code>dsh-session-persistence-jsonl</code> · <code>dsh-session-projection</code></td>
            <td><code>core/session-store/<wbr>src/surface.ts</code><br/><code>session/session-persistence-jsonl/<wbr>src/{generation,<wbr>storage}.ts</code></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>7. 人机交互 HITL</strong></td>
            <td>一次性工具审批、权限预设、提问工具、Plan 评审、斜杠命令</td>
            <td><code>dsh-user-approval</code> (<code>ctx.approval</code>)<br/><code>dsh-user-questions</code> · <code>dsh-plan-mode</code> · <code>dsh-commands</code></td>
            <td><code>interaction/user-approval/<wbr>src/index.ts</code><br/><code>plan/plan-mode/<wbr>src/index.ts</code></td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="main-loop">6.2 Agent 主循环与状态机（<code>ReactLoopAgent</code>）</h2>
    <p>
      <code>dsh</code> 严格区分 <strong>Turn（回合）</strong> 与 <strong>Step（步）</strong>：一个 <strong>Step</strong> = 1 次 LLM 请求 + 它触发的本轮工具批次；一个 <strong>Turn</strong> = 0 到多个 Step，直到模型不再调用工具且没有新注入消息需要响应。<code>ReactLoopAgent</code> 仅有 3 个顶层阶段：<code>idle</code> | <code>maintenance</code>（初始化或手动 <code>/compact</code> 独占维护） | <code>running</code>。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 6-1 · Agent 主循环完整时序图（Turn / Step / Durable Inbox / Tool Pipeline / Recovery）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 960 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Agent主循环完整时序图">
          <defs>
            <marker id="arr1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
            <marker id="arr1b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-blue-stroke)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="960" height="620" rx="10" fill="var(--svg-bg)"/>

          <!-- Swimlane headers -->
          <rect x="20" y="16" width="135" height="38" rx="7" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="87" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Durable Inbox</text>

          <rect x="195" y="16" width="150" height="38" rx="7" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <text x="270" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">ReactLoopAgent</text>

          <rect x="385" y="16" width="150" height="38" rx="7" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.4"/>
          <text x="460" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Hooks / Prompt</text>

          <rect x="575" y="16" width="155" height="38" rx="7" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.4"/>
          <text x="652" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Session Log + LLM</text>

          <rect x="770" y="16" width="170" height="38" rx="7" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="855" y="40" text-anchor="middle" font-size="12" font-weight="700" fill="var(--svg-text)">Tools Pipeline</text>

          <!-- Lifelines -->
          <line x1="87" y1="54" x2="87" y2="598" stroke="var(--svg-stroke)" stroke-width="1.3" stroke-dasharray="4 4"/>
          <line x1="270" y1="54" x2="270" y2="598" stroke="var(--svg-stroke)" stroke-width="1.3" stroke-dasharray="4 4"/>
          <line x1="460" y1="54" x2="460" y2="598" stroke="var(--svg-stroke)" stroke-width="1.3" stroke-dasharray="4 4"/>
          <line x1="652" y1="54" x2="652" y2="598" stroke="var(--svg-stroke)" stroke-width="1.3" stroke-dasharray="4 4"/>
          <line x1="855" y1="54" x2="855" y2="598" stroke="var(--svg-stroke)" stroke-width="1.3" stroke-dasharray="4 4"/>

          <!-- Turn Frame -->
          <rect x="14" y="68" width="932" height="516" rx="8" fill="none" stroke="var(--svg-blue-stroke)" stroke-width="1.2" stroke-dasharray="6 4"/>
          <rect x="22" y="60" width="172" height="20" rx="4" fill="var(--svg-blue-bg)"/>
          <text x="28" y="74" font-size="11" font-weight="700" fill="var(--svg-blue-stroke)">TURN LOOP (turn/start → end)</text>

          <!-- 1. turn/start + claim -->
          <line x1="270" y1="96" x2="646" y2="96" stroke="var(--svg-blue-stroke)" stroke-width="1.5" marker-end="url(#arr1b)"/>
          <text x="458" y="90" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">1. append durable event: turn/start { turn }</text>

          <line x1="270" y1="126" x2="93" y2="126" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr1)"/>
          <text x="178" y="120" text-anchor="middle" font-size="11" fill="var(--svg-text)">2. claim(next-step + 1 next-turn)</text>
          <rect x="25" y="134" width="124" height="30" rx="5" fill="var(--svg-surface)" stroke="var(--svg-blue-stroke)" stroke-width="1.1"/>
          <text x="87" y="153" text-anchor="middle" font-size="10.5" fill="var(--svg-subtext)">记入 claim.pending 防丢</text>

          <!-- 3. Snapshot + Pre-step -->
          <line x1="270" y1="184" x2="454" y2="184" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr1)"/>
          <text x="362" y="177" text-anchor="middle" font-size="11" fill="var(--svg-text)">3. Snapshot Model + ToolStep + assemble()</text>

          <line x1="270" y1="212" x2="454" y2="212" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr1)"/>
          <text x="362" y="206" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">4. waterfall: agent/pre-step (可改写/拒绝/压缩)</text>

          <line x1="460" y1="236" x2="276" y2="236" stroke="var(--svg-stroke-strong)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#arr1)"/>
          <text x="368" y="230" text-anchor="middle" font-size="10.5" fill="var(--svg-subtext)">enter(messages) | reject (直接 0-step 关闭 Turn)</text>

          <!-- 5. step/start + prepareCall -->
          <line x1="270" y1="268" x2="646" y2="268" stroke="var(--svg-blue-stroke)" stroke-width="1.5" marker-end="url(#arr1b)"/>
          <text x="458" y="262" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">5. step/start (清 claim.pending) → prepareCall() [取消安全点：尚未写消息]</text>

          <!-- 6. Admission + Derive + Stream -->
          <rect x="572" y="284" width="166" height="62" rx="6" fill="var(--svg-surface)" stroke="var(--svg-green-stroke)" stroke-width="1.2"/>
          <text x="655" y="302" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">6. 同步准入 &amp; 冻结请求</text>
          <text x="655" y="318" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">写 system/user/request/header</text>
          <text x="655" y="334" text-anchor="middle" font-size="10.2" fill="var(--svg-subtext)">deriveMessages() + deepFreeze</text>

          <line x1="270" y1="366" x2="646" y2="366" stroke="var(--svg-blue-stroke)" stroke-width="1.6" marker-end="url(#arr1b)"/>
          <text x="458" y="360" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">7. llm/stream → 瞬态 agent/assistant-stream (start / chunk* / end)</text>

          <!-- Retry branch -->
          <rect x="544" y="380" width="218" height="44" rx="6" fill="var(--svg-red-bg)" stroke="var(--svg-red-stroke)" stroke-width="1.1"/>
          <text x="653" y="398" text-anchor="middle" font-size="10.2" font-weight="700" fill="var(--svg-text)">失败/超窗 → assistant/attempt</text>
          <text x="653" y="414" text-anchor="middle" font-size="9.6" fill="var(--svg-subtext)">request-error → retry / 压缩 / 卸载图</text>

          <line x1="652" y1="444" x2="276" y2="444" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr1)"/>
          <text x="464" y="438" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">8. 成功落盘 assistant/message (内嵌紧凑 timed stream + usage)</text>

          <!-- 9. Tool Execution -->
          <line x1="270" y1="474" x2="849" y2="474" stroke="var(--svg-amber-stroke)" stroke-width="1.7" marker-end="url(#arr1)"/>
          <text x="560" y="468" text-anchor="middle" font-size="11" font-weight="700" fill="var(--svg-text)">9. 若含 tool-call：ctx.tools.execute() [顺序 prepare → 并发屏障 dispatch → 顺序 complete]</text>

          <rect x="760" y="484" width="186" height="34" rx="5" fill="var(--svg-surface)" stroke="var(--svg-amber-stroke)" stroke-width="1.1"/>
          <text x="853" y="505" text-anchor="middle" font-size="9.6" fill="var(--svg-subtext)">异常时 ToolCallRecovery 补齐结果</text>

          <line x1="855" y1="532" x2="276" y2="532" stroke="var(--svg-stroke-strong)" stroke-width="1.4" stroke-dasharray="4 3" marker-end="url(#arr1)"/>
          <text x="565" y="526" text-anchor="middle" font-size="10.5" fill="var(--svg-subtext)">返回 tool/result* + additionalContexts (写回 next-step) → append step/end</text>

          <!-- 10. Turn stopping & end -->
          <line x1="270" y1="556" x2="454" y2="556" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr1)"/>
          <text x="362" y="550" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--svg-text)">10. serial: agent/turn-stopping</text>

          <line x1="270" y1="576" x2="646" y2="576" stroke="var(--svg-blue-stroke)" stroke-width="1.5" marker-end="url(#arr1b)"/>
          <text x="458" y="571" text-anchor="middle" font-size="11" font-weight="600" fill="var(--svg-text)">11. 无待办 → returnClaims() → append turn/end (若 Inbox 非空自动起新 Turn)</text>
        </svg>
      </div>
      <div class="diagram-caption">源码对照：<code>packages/core/agent-loop/src/agent.ts:286-726</code>、<code>inbox.ts:94-318</code>、<code>packages/core/tools/src/batch.ts:54-234</code>。</div>
    </div>

    <div class="code-block">
      <div class="code-header">
        <span>docs/architecture.md:83-104 · Turn / Step 事件流契约（持久事件 vs 运行态扩展点）</span>
        <button class="copy-btn">复制</button>
      </div>
      <pre><code>turn/start                                       # 持久事件：开启新回合
  claim next-step + 1 next-turn                  # 记入 claim.pending（防中途丢消息）
  snapshot model + ToolStep + assemble()         # 锁定本步模型与工具定义快照
  -> [waterfall] agent/pre-step                  # 扩展点：改写 / 拒绝 / 自动压缩
     step/start                                  # 持久事件：清空 claim.pending
     prepareCall()                               # 取消安全点：此时尚未写入消息
     commit system/message &amp; user/message        # 同步准入并冻结 deriveMessages()
     -> [waterfall] llm/stream                   # 流式推理（瞬态 agent/assistant-stream）
     commit assistant/message | attempt          # 成功入历史；失败记 attempt 触发重试
     tool/call* -> tools/pre-execute -> execute -> post-execute -> tool/result*
     step/end                                    # 异常时 ToolCallRecovery 自动补齐缺失结果
  -> [serial] agent/turn-stopping                # 扩展点：决定是否续步
turn/end                                         # 持久事件：闭合回合</code></pre>
    </div>

    <h3>主循环的 4 项可靠性机制</h3>
    <ol>
      <li><strong>Durable Inbox 防丢消息机制（<code>inbox.ts:94-318</code>）</strong>：Inbox 本身是会话日志派生视图（<code>agent/inbox/spliced</code>），分 <code>next-turn</code>（followup）和 <code>next-step</code>（steer/inject）两条队列。Step 尚未写入 <code>step/start</code> 前，认领的消息暂存于 <code>claim.pending</code>；若在 <code>prepareCall</code> 阶段被取消或异常退出，<code>returnClaims()</code> 会原样退回队头，崩溃重启后由 <code>restoreInterrupted()</code> 恢复。</li>
      <li><strong>取消安全点（Cancellation Safety）</strong>：<code>agent/request</code> 与 <code>prepareCall()</code> 若发生取消，会在提交任何 <code>system/message</code> 和 <code>user/message</code> 之前直接抛错，避免日志里残留“无头用户消息”。</li>
      <li><strong><code>assistant/message</code> vs <code>assistant/attempt</code> 分离</strong>：失败/重试/取消的流式尝试落盘为 <code>assistant/attempt</code>（供审计、遥测、调试，但<strong>不进入模型历史</strong>）；只有完整定稿或含部分内容的合法中断才写 <code>assistant/message</code>，且内嵌精确的紧凑时间流 <code>AssistantStreamRecord[]</code>，保证回放与 UI 渲染保持一致。</li>
      <li><strong><code>ToolCallRecovery</code> 协议完整性修复</strong>：主流 LLM API 严禁出现“有 <code>tool_call</code> 却缺少对应 <code>tool_result</code>”的残缺历史。一旦 Step 中途异常，<code>ToolCallRecovery</code> 自动为所有未结算调用补写合成错误 <code>tool/result</code>（<code>TOOL_OUTCOME_UNKNOWN</code> 或 <code>TOOL_NOT_STARTED</code>），让会话在崩溃或重试后依然能合法续跑。</li>
    </ol>

    <h2 id="tool-ptc">6.3 工具系统、并发屏障调度与 PTC（编程式工具调用）</h2>
    <h3>Scoped Registry + ToolStep 快照</h3>
    <p>
      <code>dsh-scope</code> 为每个 Agent 实例创建独立的 Cordis 作用域节点，形成无环父子链：<strong>工具注册向下继承（Global → Ancestor → Own），事件分发向上冒泡</strong>。每步开始前，主循环调用 <code>ToolStep.capture(ctx.tools, this)</code> 把当前步可见的所有 <code>ToolDefinition</code> 冻结快照，避免“模型看到工具 A、执行时被热更新替换”的竞态。
    </p>

    <h3>Barrier + Bounded Rolling Pool 并发调度（<code>packages/core/tools/src/batch.ts:54-234</code>）</h3>
    <p>
      当 LLM 单步返回多个 <code>tool_call</code>（例如 4 个 <code>read</code> + 1 个 <code>edit</code> + 2 个 <code>read</code>）时，<code>dsh</code> 的调度器兼顾吞吐与确定性：
    </p>
    <ul>
      <li><strong>默认悲观（Fail-Closed）</strong>：除非工具显式声明 <code>isConcurrencySafe(args) === true</code>，否则一律归为 <code>exclusive</code>（独占屏障）。</li>
      <li><strong>三阶段拆分</strong>：① <code>prepare</code>（<code>tool/call</code> 入日志 + <code>tools/pre-execute</code> + 审批 + Guard）<strong>严格按模型输出顺序串行</strong>；② <code>dispatch</code>（真正执行工具体）对连续并发安全工具开启<strong>最大 10 并发的滑动池（<code>maxParallelToolCalls = 10</code>）</strong>，遇到 <code>exclusive</code> 立刻设立屏障等前面全提交完再单独执行；③ <code>complete</code>（<code>tools/post-execute</code> + <code>tool/result</code> 落盘）<strong>严格按原始连续顺序提交</strong>。</li>
      <li><strong>合作式超时 Guard</strong>：<code>packages/guard/timeout-policy</code> 包裹 <code>tools/execute</code>，通过 <code>deadline()</code> 注入子 <code>AbortSignal</code> 并<strong>等待工具合作式退出</strong>，避免孤儿 Promise 在后台泄漏。</li>
    </ul>

    <h3>PTC（Programmatic Tool Calling，<code>packages/core/tool-registry-ptc</code> + <code>packages/ptc-runtime</code>）</h3>
    <p>
      当 Agent 选用 <code>ptc</code> preset 时，<code>PtcToolRegistry</code> <strong>不再把几十个工具 Schema 直接塞给 LLM</strong>，而是只暴露唯一一个工具 <code>run_code</code>，同时把所有已绑定工具渲染成一份 TypeScript SDK 定义（<code>tools:sdk</code>）放进系统提示：
    </p>
    <ul>
      <li><strong>执行架构</strong>：模型写一段 JS/TS 代码，在独立的、受 <code>ctx.sandbox</code> 约束的 Node Worker 子进程（<code>NodePtcRuntime</code>，默认 <code>persistent-in-memory</code> REPL 模式，单进程 512MB 堆上限、64MiB 输出上限、默认 120s 超时）中运行，通过 JSON-RPC 调用 <code>await tools.&lt;name&gt;(args)</code>。</li>
      <li><strong>减少上下文体积</strong>：脚本内部可以循环读 50 个文件、做过滤聚合，所有子调用仍完整走 Host 侧的 <code>prepare</code>/审批/Guard/<code>tool/ptc-dispatch</code> 审计日志，但<strong>只有最终 <code>run_code</code> 的聚合返回值进入模型上下文</strong>，大幅减少 Token 消耗和往返轮次。</li>
      <li><strong>子调用预算与失效感知</strong>：按 <code>maxSubCallsPerMinute = 1024</code> 折算上限，并在沙箱模式或工作区根目录变化时立即中断在途脚本、发射 <code>ptc-runtime/state-lost</code> 通知。</li>
    </ul>

    <h2 id="subagents-teams">6.4 多 Agent 协作与异步任务调度</h2>
    <p>
      <code>ctx.subagents</code>（<code>packages/subagent/subagent</code>）通过统一接口支持 6 种差异较大的子 Agent Provider：
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Provider</th>
            <th>可续聊</th>
            <th>继承上下文</th>
            <th>深度限制受控</th>
            <th>隔离模型与实现方式</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><code>spawn</code><span class="cell-sub">subagent-spawn-in-process</span></td>
            <td class="col-nowrap">是</td>
            <td class="col-nowrap">否</td>
            <td class="col-nowrap">是 (<code>maxDepth</code>)</td>
            <td>同进程新 Session + 独立 <code>dsh-scope</code> + 可换 Preset</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>fork</code><span class="cell-sub">subagent-fork-in-process</span></td>
            <td class="col-nowrap">是</td>
            <td>是（父回合前缀）</td>
            <td class="col-nowrap">是 (<code>maxDepth</code>)</td>
            <td>同进程 <code>forkAsOf</code> 种子 Session，继承父 Preset 与工作区</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>dsh-sdk</code></td>
            <td class="col-nowrap">否</td>
            <td class="col-nowrap">否</td>
            <td class="col-nowrap">否（外部自管）</td>
            <td>独立 OS 进程（<code>dsh --profile sdk</code>），独立 <code>dshHome</code>，清洗 env</td>
          </tr>
          <tr>
            <td class="col-nowrap"><code>claude-code</code><br/><code>codex</code> / <code>acp</code></td>
            <td class="col-nowrap">否</td>
            <td class="col-nowrap">否</td>
            <td class="col-nowrap">否（外部自管）</td>
            <td>独立 OS 进程 + 清洗 env，固定无人工审批模式（<code>dontAsk</code>/<code>reject</code>）</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul>
      <li><strong>单向降权与深度单调</strong>：进程内子 Agent 将 <code>approval/policy</code> 固定为 <code>'never'</code>（无法弹窗打断用户，<code>ask_user</code> 也会因 <code>DELEGATED_CALLER</code> 拒掉），并把 <code>delegationDepth</code> 写入持久化 <code>SessionHeader</code> 防止恢复会话重置深度；但注意它会继承父会话的 <code>sandbox/mode</code> 与 <code>danger-full-access</code> 预设。</li>
      <li><strong>Agent Teams（<code>packages/team/agent-team</code>）</strong>：不另建复杂分布式数据库，直接把共享任务板（<code>team/task</code>、<code>team/member</code>）写进<strong>根 Session 日志</strong>，通过 <code>expectedRevision</code> 乐观锁（CAS）与 DAG 环检测保证多队友并发更新任务板不冲突（上限 256 任务）。</li>
      <li><strong>Workflow &amp; Jobs</strong>：<code>workflow-ptc</code> 复用了 PTC 沙箱，让模型用 JS 写 <code>parallel()</code> / <code>pipeline()</code> 编排多达 1000 个子 Agent；<code>jobs-local</code> 为 <code>bash</code> / <code>terminal</code> / <code>workflow</code> 提供按 Session 隔离的后台任务（每主会话最多 10 并发，256 KiB 环形输出缓冲）。</li>
    </ul>

    <h2 id="ch6-exec-takeaways">6.5 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>确定性恢复优先</strong>：<code>claim.pending</code> 保护未开步消息不丢失，<code>assistant/attempt</code> 隔离失败流，<code>ToolCallRecovery</code> 在崩溃重启后自动补齐未结算工具结果。</li>
        <li><strong>屏障并发与 PTC 双轨</strong>：读工具并发执行、写工具独占屏障、提交严格保序；大批量组合操作可通过 PTC 沙箱代码折叠中间 Token。</li>
        <li><strong>协作复用根日志</strong>：Agent Teams 直接把共享任务板写入根会话日志，通过 <code>expectedRevision</code> 乐观锁（CAS）与环检测解决并发冲突，不引入额外分布式数据库。</li>
      </ul>
    </div>
  `,
});
