window.DSH_CHAPTERS.push({
  id: 'ch2',
  num: '02',
  group: 'Agent 核心',
  shortTitle: 'Agent 核心子系统',
  sections: [
    { id: 'agent-map', title: '2.1 七个核心子系统与源码映射' },
    { id: 'input-prompt', title: '2.2 输入与提示词管线' },
    { id: 'main-loop', title: '2.3 Agent 主循环与状态机' },
    { id: 'context-compaction', title: '2.4 上下文、记忆、Spill 与压缩' },
    { id: 'tool-ptc', title: '2.5 工具管线、并发调度与 PTC' },
    { id: 'subagents-teams', title: '2.6 子 Agent、Teams 与 Workflow' },
    { id: 'persistence', title: '2.7 事件溯源持久化与迁移链' },
    { id: 'hitl', title: '2.8 人机交互 (HITL)' },
    { id: 'ch2-takeaways', title: '2.9 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag blue">Agent 核心 · 第 2 章</span>
      <span class="tag">七大通用子系统</span>
      <span class="tag">源码级逐层剖析</span>
    </div>
    <h1>Agent 核心子系统</h1>
    <p class="chapter-lead">
      去掉外围的 Web UI、Electron 壳和插件打包后，一个生产级 LLM Agent 的核心可以拆为七个子系统：<strong>输入与提示词管线、主循环驱动、上下文与记忆压缩、工具与代码执行、多 Agent 协作、事件溯源持久化、以及人机协作（HITL）</strong>。本章将每一块对应到 <code>dsh</code> 的插件包与源码文件。
    </p>

    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>追踪一次用户输入从进入 <code>Durable Inbox</code>、经 <code>agent/pre-step</code>、流式推理、并发工具执行到落盘 <code>turn/end</code> 的完整链路。</li>
        <li>说明进程中断或请求取消时，<code>claim.pending</code>、<code>assistant/attempt</code> 与 <code>ToolCallRecovery</code> 如何避免消息丢失或破坏 API 协议。</li>
        <li>解释 <code>Spill</code>、<code>TokenMeter</code>、<code>Pruner</code> 与摘要压缩如何衔接，以及 <code>PTC</code>（<code>run_code</code>）与 <code>Subagent</code> 的隔离边界。</li>
      </ul>
    </div>

    <h2 id="agent-map">2.1 七个核心子系统与源码映射</h2>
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

    <h2 id="input-prompt">2.2 输入与提示词管线（<code>Model-visible ⟺ logged</code>）</h2>
    <p>
      <code>dsh</code> 最核心的架构不变量之一写在 <code>docs/architecture.md:130</code>：<strong>凡是进入模型请求上下文的任何内容，都必须先作为持久化 SessionEvent 写入会话日志</strong>。模型看到的 <code>messages[]</code> 永远不是在内存数组里随意 <code>push</code> 拼出来的，而是由 <code>Session.deriveMessages()</code> 从不可变事件日志的有序 <strong>Surface</strong>（<code>system/message</code>、<code>developer/message</code>、<code>user/message</code>、<code>assistant/message</code>、<code>tool/result</code>）纯函数投影而成。
    </p>

    <h3>SystemPrompt 四表分层与 KV-Cache 稳定机制</h3>
    <p>
      <code>ctx.systemPrompt</code>（<code>packages/core/system-prompt/src/index.ts:461-868</code>）为每个作用域维护四张表：
    </p>
    <ul>
      <li><strong><code>sections</code>（有序段落）</strong>：按 <code>SECTION_ORDERS</code>（<code>-1000</code> 身份声明到 <code>10200</code> 部署后缀）排序，最近作用域且最晚注册胜出；当某段所有 owner 被卸载时发出 <code>retire: true</code> 退役通知；支持 <code>complete: true</code> 独占全量系统提示（同时激活超过 1 个直接报错）。</li>
      <li><strong><code>contexts</code>（动态运行态事实）</strong>：如当前工作目录 <code>WORKING_DIRECTORY=100</code>、沙箱策略 <code>SANDBOX_POLICY=110</code>、审批策略 <code>APPROVAL_POLICY=115</code>，每次请求前由 <code>refreshContext()</code> 轻量化重算，不重跑整套 <code>system-prompt/assemble</code> 瀑布流。</li>
      <li><strong><code>toolProviders</code>（工具 Schema 提供者）</strong>：每次组装用 <code>structuredClone</code> 深拷贝防篡改，并按 <code>toolOrder</code>（含 <code>&lt;unlisted-tools&gt;</code> 占位符）确定性排序，避免工具顺序抖动导致 KV-Cache 失效。</li>
      <li><strong><code>variables</code>（模板插值）</strong>：严格校验 <code>{{name}}</code>（仅 <code>/^[a-z][a-z0-9_]*$/</code>），引用未定义变量立即抛错而非静默渲染空串。</li>
    </ul>

    <div class="callout tip">
      <div class="callout-title">设计说明：System Prompt 增量准入与 KV-Cache</div>
      <p>
        很多自研 Agent 一旦工作目录、Skills 或插件发生变化，就直接改写 <code>messages[0]</code>（System Prompt 头部），导致整段长对话的 Provider Prompt Cache 全部失效、成本大幅上升。<code>dsh</code> 的 <code>assembleSystemAdmission()</code>（<code>packages/core/system-prompt/src/admission.ts:121-146</code>）默认采用<strong>追加增量 <code>system/message</code></strong> 的方式通告替换或退役；只有在 <code>compaction/summary</code> 触发 <code>needsRebuild = true</code> 之后，才同步清空旧增量并重建 0 号 System 节点。
      </p>
    </div>

    <h3>运行态上下文与 Skills 注入细节</h3>
    <ul>
      <li><strong>Runtime Context 去重</strong>：<code>RuntimeContextProjection</code>（<code>agent-loop/src/runtime-context.ts:37-93</code>）对比上次保留的 <code>source.kind === 'runtime-context'</code> 快照，仅在 <code>deepEqualJson</code> 有差异时才追加 <code>&lt;system-reminder&gt;</code>，并转义闭合标签 <code>&lt;/system-reminder&gt;</code> 防标签逃逸。</li>
      <li><strong>增量目录指令</strong>：<code>agent-instructions</code> 监听 <code>tools/result</code>，当模型读/写/改了子目录文件，自动采集该路径上的 <code>AGENTS.md</code>，在下一 Step 的 <code>agent/pre-step</code> 折叠注入。</li>
      <li><strong>Skills 安全隔离与摘要去重</strong>：<code>packages/skill/tool-skill/src/index.ts</code> 中，用户显式 <code>/skill-name</code> 手势<strong>只扫描 <code>source.kind === 'user'</code> 的消息</strong>（防止外部工具输出伪造斜杠指令触发 <code>disable-model-invocation</code> 技能）；技能目录按 SHA-256 哈希去重，未变更且未被压缩掉时不重复注入。</li>
    </ul>

    <h2 id="main-loop">2.3 Agent 主循环与状态机（<code>ReactLoopAgent</code>）</h2>
    <p>
      <code>dsh</code> 严格区分 <strong>Turn（回合）</strong> 与 <strong>Step（步）</strong>：一个 <strong>Step</strong> = 1 次 LLM 请求 + 它触发的本轮工具批次；一个 <strong>Turn</strong> = 0 到多个 Step，直到模型不再调用工具且没有新注入消息需要响应。<code>ReactLoopAgent</code> 仅有 3 个顶层阶段：<code>idle</code> | <code>maintenance</code>（初始化或手动 <code>/compact</code> 独占维护） | <code>running</code>。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 2-1 · Agent 主循环完整时序图（Turn / Step / Durable Inbox / Tool Pipeline / Recovery）</span>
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
      <li><strong>Durable Inbox 防丢消息机制（<code>inbox.ts:94-318</code>）</strong>：Inbox 本身是事件溯源投影（<code>agent/inbox/spliced</code>），分 <code>next-turn</code>（followup）和 <code>next-step</code>（steer/inject）两条队列。Step 尚未写入 <code>step/start</code> 前，认领的消息暂存于 <code>claim.pending</code>；若在 <code>prepareCall</code> 阶段被取消或异常退出，<code>returnClaims()</code> 会原样退回队头，崩溃重启后由 <code>restoreInterrupted()</code> 恢复。</li>
      <li><strong>取消安全点（Cancellation Safety）</strong>：<code>agent/request</code> 与 <code>prepareCall()</code> 若发生取消，会在提交任何 <code>system/message</code> 和 <code>user/message</code> 之前直接抛错，避免日志里残留“无头用户消息”。</li>
      <li><strong><code>assistant/message</code> vs <code>assistant/attempt</code> 分离</strong>：失败/重试/取消的流式尝试落盘为 <code>assistant/attempt</code>（供审计、遥测、调试，但<strong>不进入模型历史</strong>）；只有完整定稿或含部分内容的合法中断才写 <code>assistant/message</code>，且内嵌精确的紧凑时间流 <code>AssistantStreamRecord[]</code>，保证回放与 UI 渲染保持一致。</li>
      <li><strong><code>ToolCallRecovery</code> 协议完整性修复</strong>：主流 LLM API 严禁出现“有 <code>tool_call</code> 却缺少对应 <code>tool_result</code>”的残缺历史。一旦 Step 中途异常，<code>ToolCallRecovery</code> 自动为所有未结算调用补写合成错误 <code>tool/result</code>（<code>TOOL_OUTCOME_UNKNOWN</code> 或 <code>TOOL_NOT_STARTED</code>），让会话在崩溃或重试后依然能合法续跑。</li>
    </ol>

    <h2 id="context-compaction">2.4 上下文、记忆、Spill 与压缩</h2>
    <p>
      长程任务的稳定性依赖上下文治理。<code>dsh</code> 把上下文控制拆成了五个分工协作的插件：<code>dsh-token-meter</code>（计量）、<code>dsh-spill-policy</code>（大输出落盘）、<code>dsh-compaction-tool-result-pruner</code>（无模型裁剪）、<code>dsh-compaction-basic</code>（LLM 摘要压缩）与 <code>dsh-compaction-image-offload</code>（图片卸载）。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 2-2 · 上下文计量与多级压缩流程</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 920 350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="上下文窗口治理与三阶段压缩漏斗">
          <defs>
            <marker id="arr2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="920" height="350" rx="10" fill="var(--svg-bg)"/>

          <!-- Stage 0: Spill -->
          <rect x="20" y="28" width="185" height="120" rx="9" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.4"/>
          <text x="112" y="50" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">前置防爆：Spill Policy</text>
          <text x="32" y="74" font-size="11" fill="var(--svg-subtext)">• 挂在 tools/post-execute</text>
          <text x="32" y="92" font-size="11" fill="var(--svg-subtext)">• 超过 maxInlineTokens</text>
          <text x="32" y="110" font-size="11" fill="var(--svg-subtext)">  完整落盘 0600 临时文件</text>
          <text x="32" y="128" font-size="11" fill="var(--svg-subtext)">• 留首尾 + 文件路径指针</text>

          <line x1="205" y1="88" x2="233" y2="88" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr2)"/>

          <!-- Stage 1: TokenMeter -->
          <rect x="235" y="28" width="205" height="120" rx="9" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.4"/>
          <text x="337" y="50" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">水位计量：TokenMeter</text>
          <text x="247" y="74" font-size="11" fill="var(--svg-subtext)">• 锚定最新 assistant usage</text>
          <text x="247" y="92" font-size="11" fill="var(--svg-subtext)">• 保守下界: max(usage, 估算)</text>
          <text x="247" y="110" font-size="11" fill="var(--svg-subtext)">• 估算: 4 chars/tok + ΔSurface</text>
          <text x="247" y="128" font-size="11" fill="var(--svg-subtext)">• 阈值: min(0.8×W, W-out-64K)</text>

          <line x1="440" y1="88" x2="468" y2="88" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr2)"/>

          <!-- Stage 2: Pruner -->
          <rect x="470" y="28" width="205" height="120" rx="9" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.4"/>
          <text x="572" y="50" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">阶段一：无模型 Pruner</text>
          <text x="482" y="74" font-size="11" fill="var(--svg-subtext)">• 扫描全 Surface tool/result</text>
          <text x="482" y="92" font-size="11" fill="var(--svg-subtext)">• &gt;8192 字符即截断中段</text>
          <text x="482" y="110" font-size="11" fill="var(--svg-subtext)">  保留头 4096 + 尾 1024</text>
          <text x="482" y="128" font-size="11" fill="var(--svg-subtext)">• 若已低于阈值则跳过摘要</text>

          <line x1="675" y1="88" x2="703" y2="88" stroke="var(--svg-stroke-strong)" stroke-width="1.5" marker-end="url(#arr2)"/>

          <!-- Stage 3: LLM Summary -->
          <rect x="705" y="28" width="195" height="120" rx="9" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.4"/>
          <text x="802" y="50" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--svg-text)">阶段二：LLM 摘要压缩</text>
          <text x="717" y="74" font-size="11" fill="var(--svg-subtext)">• 保护 0 号 System Head</text>
          <text x="717" y="92" font-size="11" fill="var(--svg-subtext)">• 尾部保留 16% 且不拆工具对</text>
          <text x="717" y="110" font-size="11" fill="var(--svg-subtext)">• 复用原前缀触发 KV-Cache</text>
          <text x="717" y="128" font-size="11" fill="var(--svg-subtext)">• 校验摘要必须严格变小</text>

          <!-- Bottom Bar: Triggers & Post-Compaction -->
          <rect x="20" y="185" width="430" height="142" rx="9" fill="var(--svg-surface)" stroke="var(--svg-stroke-strong)" stroke-width="1.2"/>
          <text x="36" y="209" font-size="12.5" font-weight="700" fill="var(--svg-text)">四大触发入口（自动 / 手动 / 超窗恢复）</text>
          <text x="36" y="232" font-size="11.2" fill="var(--svg-subtext)">1. 切换模型前（agent/pre-step）：按目标窗口定价，失败阻断切换</text>
          <text x="36" y="253" font-size="11.2" fill="var(--svg-subtext)">2. 步边界水位（agent/pre-step）：超阈值触发，失败仅告警不中断</text>
          <text x="36" y="274" font-size="11.2" fill="var(--svg-subtext)">3. 超窗恢复（agent/request-error）：retainTokens=0，最多重试 1 次</text>
          <text x="36" y="295" font-size="11.2" fill="var(--svg-subtext)">4. 手动 /compact（runMaintenance）：需空闲态，retainTokens=0</text>
          <text x="36" y="315" font-size="11.2" fill="var(--svg-red-stroke)">* 图片超限由 compaction-image-offload 独立卸载最旧图片并重试</text>

          <rect x="470" y="185" width="430" height="142" rx="9" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="486" y="209" font-size="12.5" font-weight="700" fill="var(--svg-text)">提交后一致性与 System Head 重建</text>
          <text x="486" y="232" font-size="11.2" fill="var(--svg-subtext)">1. 写 compaction/summary + user/message (surfaceOp: replace)</text>
          <text x="486" y="253" font-size="11.2" fill="var(--svg-subtext)">   附完整 sourceEventSeqs 保持事件日志可审计不可变</text>
          <text x="486" y="274" font-size="11.2" fill="var(--svg-subtext)">2. 标记 sectionAdmissions.needsRebuild = true</text>
          <text x="486" y="295" font-size="11.2" fill="var(--svg-subtext)">3. 下次请求同步清除增量 system/message 并重建 0 号头</text>
          <text x="486" y="315" font-size="11.2" fill="var(--svg-subtext)">4. 记录新 request/header (startsSeries: true) 开启新缓存序列</text>
        </svg>
      </div>
      <div class="diagram-caption">源码对照：<code>packages/compaction/compaction-basic/src/{config,index,region,summarizer}.ts</code>、<code>packages/compaction/compaction-tool-result-pruner/src/index.ts</code>。</div>
    </div>

    <p>
      <strong>辅助工作记忆（Todo &amp; Plan）</strong>：<code>todo_write</code>（<code>packages/todo/tool-todo/src/index.ts:167</code>）将清单写为 log-only <code>todo/write</code> 事件，但投影在<strong>每次 <code>turn/start</code> 自动重置为 <code>null</code></strong>（仅限单回合内追踪）。<code>plan-mode</code>（<code>packages/plan/plan-mode/src/index.ts</code>）通过 <code>plan/mode</code> 事件记录协作态，进入后才渐进式为该 Agent 注册 <code>exit_plan_mode</code> 工具并在剩余会话内保留（同样为了不抖动工具目录缓存）。
    </p>

    <h2 id="tool-ptc">2.5 工具系统、并发屏障调度与 PTC（编程式工具调用）</h2>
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

    <h2 id="subagents-teams">2.6 子 Agent、Agent Teams、Workflow 与后台任务</h2>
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

    <h2 id="persistence">2.7 事件溯源持久化、投影缓存与不可变迁移链</h2>
    <ul>
      <li><strong>不可变事件流（<code>SESSION_FORMAT_VERSION = 4</code>）</strong>：所有事件具备严格连续 <code>seq (0..N-1)</code>、无损 JSON 校验（拒绝 <code>NaN</code>/<code>-0</code>/循环引用）。未识别的事件除非携带 <code>ignorable: true</code>，否则读取器 <strong>Fail-Closed 拒读</strong>。</li>
      <li><strong>邻接迁移链（Adjacent Migrations）</strong>：文件命名遵循 <code>session.jsonl[.zstd]</code>（v0）→ <code>session.vN.jsonl[.zstd]</code>（v1..v4）。老代际文件<strong>不覆盖、不重命名、不删除</strong>。只读打开在内存中串联 <code>v0→v1→v2→v3→v4</code> 流式迁移；写打开则先写入 <code>0600</code> 临时文件、逐条重放校验内嵌 <code>AssistantStreamRecord[]</code>、再原子独占发布新代际文件。</li>
      <li><strong>单写者租约与中断尾日志修复</strong>：进程内单写者映射 + 跨进程 <code>SessionWriteLease</code> 文件锁（借助原生 <code>flock</code> N-API 插件），200ms 批量合写，重启遇到未封口 Turn 自动补齐确定性 <code>tool/result</code> + <code>step/end</code> + <code>turn/end(interrupted)</code>。</li>
      <li><strong>Projection + 滞后缓存（<code>ctx.sessionProjectionCache</code>）</strong>：标题、Token 水位、Inbox、Plan、Todo 全部定义为纯函数 <code>ProjectionDefinition</code> 折叠事件。落盘缓存先 <code>flush</code> 主日志再写缓存——<strong>允许缓存落后于日志，不允许领先于日志</strong>。</li>
    </ul>

    <h2 id="hitl">2.8 人机交互（HITL）</h2>
    <ul>
      <li><strong><code>ctx.approval</code>（<code>dsh-user-approval</code>）</strong>：严格一次性审批（<code>allowed-once | rejected | cancelled | unavailable</code>），全程写入成对的 <code>approval/asked</code> / <code>approval/decided</code> 审计事件。</li>
      <li><strong><code>ctx.userQuestions</code>（<code>dsh-user-questions</code> + <code>tool-ask-user</code>）</strong>：结构化提问通道，同时支撑 <code>ask_user</code> 工具、Plan 评审（取消评审调用 <code>exec.concludeTurn()</code> 正常结束当前回合）以及 CUA 应用授权弹窗；严禁子 Agent 调用。</li>
      <li><strong><code>ctx.commands</code>（<code>dsh-commands</code>）</strong>：斜杠命令（如 <code>/compact</code>、<code>/plan</code>、<code>/feedback</code>）直接路由到宿主服务执行，<strong>不消耗模型 Turn</strong>。</li>
    </ul>

    <h2 id="ch2-takeaways">2.9 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>单一数据源（<code>Model-visible ⟺ logged</code>）</strong>：模型请求上下文永远从不可变事件日志的 Surface 纯函数投影生成，这是可回放、可分叉、无状态漂移的根基。</li>
        <li><strong>KV-Cache 优先的增量变更</strong>：System Prompt 默认增量追加而非改写 0 号节点，仅在 Compaction 摘要后同步重建头部；工具排序与目录保持稳定。</li>
        <li><strong>崩溃与取消的确定性恢复</strong>：<code>claim.pending</code> 保护未开步消息不丢失，<code>assistant/attempt</code> 隔离失败流，<code>ToolCallRecovery</code> 修复未结算工具调用，保障 API 协议完整性。</li>
        <li><strong>屏障并发与 PTC 双轨</strong>：常规工具按“串行 prepare → 有界并发 dispatch → 串行 complete”调度；大批量操作可经 PTC 沙箱代码折叠上下文 Token。</li>
        <li><strong>滞后缓存与不可变迁移</strong>：Projection 缓存必须先 flush 主日志再落盘；持久化格式升级通过邻接新代际文件实现零损毁演进。</li>
      </ul>
    </div>
  `,
});
