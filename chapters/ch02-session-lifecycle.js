window.DSH_CHAPTERS.push({
  id: 'ch2',
  num: '02',
  group: '1. 架构基础',
  shortTitle: '会话生命周期',
  sections: [
    { id: 'lifecycle-hierarchy', title: '2.1 三级模型与三域事件' },
    { id: 'turn-flow', title: '2.2 单次 Turn 的跨层流转' },
    { id: 'session-ops', title: '2.3 创建、恢复、Fork 与关闭' },
    { id: 'ch2-lifecycle-takeaways', title: '2.4 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">1. 架构基础 · 第 2 章</span>
      <span class="tag">Session → Turn → Step · 跨层流转 · 生命周期</span>
    </div>
    <h1>会话生命周期</h1>
    <p class="chapter-lead">
      在深入各层实现之前，本章先用一条主线把五层架构串起来：说明 <strong>Session → Turn → Step</strong> 的三级嵌套关系，并追踪一次用户输入从进入系统、写入日志、调用模型与工具、再到返回界面的完整生命周期。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>区分 <code>Session</code>、<code>Turn</code> 与 <code>Step</code> 三个嵌套执行周期的边界。</li>
        <li>看清 DSH 三个事件域（持久会话事件、Agent 运行时扩展点、能力层事件）的分工。</li>
        <li>掌握单次 <code>Turn</code> 在 <code>L5 → L4 → L3 → L2 → L0</code> 之间的关键流转与取消安全点。</li>
      </ul>
    </div>

    <h2 id="lifecycle-hierarchy">2.1 三级模型与三域事件</h2>
    <p>
      <span class="source-cite">docs/architecture.zh.md:80-120</span>
      <span class="source-cite">packages/core/agent-loop/</span>
      <span class="source-cite">packages/core/session/</span>
    </p>
    <p>
      与传统 Web 服务「一次请求对应一次响应」不同，Agent 的一次交互通常是异步且多步的，可能横跨多次模型调用、工具执行、审批暂停甚至进程崩溃恢复。DSH 用三层嵌套周期描述这一过程：
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>层级</th>
            <th>含义</th>
            <th>起止边界与关键特征</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>Session（会话）</strong></td>
            <td>一次长期对话与状态的持久化容器</td>
            <td>由 <code>ctx.agents</code> 创建/恢复/Fork；对应一份只追加写的 <code>Session Log</code> 与单写者租约。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Turn（轮次）</strong></td>
            <td>对用户输入或待处理队列的一次完整响应</td>
            <td>包含 <strong>0 个或多个 Step</strong>；在领取首条输入前写入 <code>turn/start</code>，不再欠下工作时写入 <code>turn/end</code>。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Step（步骤）</strong></td>
            <td>一次模型请求加上它触发的工具调用</td>
            <td>以 <code>step/start</code> 与 <code>step/end</code> 界定；若工具返回结果欠下新一轮推理，或新消息到达，则继续下一个 Step。</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p>
      配合三级周期，DSH 把事件明确划分为三个作用域：
    </p>
    <ul>
      <li><strong>持久会话事件（<code>SessionEventMap</code>）</strong>：<code>turn/*</code>、<code>step/*</code>、<code>system/message</code>、<code>user/message</code>、<code>assistant/message</code>、<code>assistant/attempt</code>、<code>tool/*</code>。写入会话日志后即成为不可变事实，支撑恢复、Fork、遥测与回放。</li>
      <li><strong>瞬态流式事件（<code>agent/assistant-stream</code>）</strong>：仅在进程本地发布 <code>start / chunk* / end</code> 帧用于实时 UI 增量渲染（Web 端由 Session-follow adapter 订阅转发）；进程在结算前硬中断时不会留下持久 attempt 流。</li>
      <li><strong>Waterfall / Serial 拦截扩展点</strong>：<code>agent/pre-step</code>、<code>agent/request</code>、<code>llm/stream</code> 与 <code>tools/pre-execute</code> / <code>tools/execute</code> / <code>tools/post-execute</code> 是瀑布式（Waterfall）事件，监听器必须调用 <code>next()</code> 才能继续委托；<code>agent/turn-stopping</code> 是串行（Serial）事件，无 <code>next()</code>。</li>
    </ul>

    <h2 id="turn-flow">2.2 单次 Turn 的跨层流转</h2>
    <p>
      下图按真实执行顺序展示单次 <code>Turn</code> 如何穿过各层（详细状态机源码与重试边界见 <a href="#ch6/main-loop" data-goto-chapter="ch6" data-goto-anchor="main-loop">6.2 节</a>）：
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 2-1 · 单次 Turn 跨层流转时序图（L5 → L4 → L3 → L2 → L0）</span>
        <button class="diagram-zoom-btn">放大查看</button>
      </div>
      <div class="diagram-body">
        <svg viewBox="0 0 920 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="单次 Turn 跨层流转图">
          <defs>
            <marker id="arr-turn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--svg-stroke-strong)"/>
            </marker>
          </defs>
          <rect x="0" y="0" width="920" height="420" rx="8" fill="var(--svg-bg)"/>

          <!-- Stage boxes -->
          <rect x="24" y="24" width="160" height="58" rx="6" fill="var(--svg-purple-bg)" stroke="var(--svg-purple-stroke)" stroke-width="1.3"/>
          <text x="104" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">1. 客户端 / RPC</text>
          <text x="104" y="67" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">L5 · 提交输入至 Inbox</text>

          <line x1="184" y1="53" x2="210" y2="53" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="212" y="24" width="190" height="58" rx="6" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.3"/>
          <text x="307" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">2. turn/start &amp; 领取</text>
          <text x="307" y="67" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">L4 · 快照模型与 ToolStep</text>

          <line x1="402" y1="53" x2="428" y2="53" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="430" y="24" width="210" height="58" rx="6" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.3"/>
          <text x="535" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">3. agent/pre-step &amp; 准备</text>
          <text x="535" y="67" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">接纳 / 改写 / 拒绝输入</text>

          <line x1="640" y1="53" x2="666" y2="53" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="668" y="24" width="228" height="58" rx="6" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.3"/>
          <text x="782" y="48" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">4. 提交日志 &amp; 冻结历史</text>
          <text x="782" y="67" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">L3 · step/start · system/user</text>

          <!-- Down to Row 2 -->
          <line x1="782" y1="82" x2="782" y2="128" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <!-- Row 2 (right to left) -->
          <rect x="632" y="130" width="264" height="68" rx="6" fill="var(--svg-blue-bg)" stroke="var(--svg-blue-stroke)" stroke-width="1.3"/>
          <text x="764" y="155" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">5. 模型流式调用（llm/stream）</text>
          <text x="764" y="174" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">agent/assistant-stream 推送增量帧</text>
          <text x="764" y="189" text-anchor="middle" font-size="9.5" fill="var(--svg-blue-stroke)">L2 LLM Adapter</text>

          <line x1="632" y1="164" x2="604" y2="164" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="336" y="130" width="266" height="68" rx="6" fill="var(--svg-teal-bg)" stroke="var(--svg-teal-stroke)" stroke-width="1.3"/>
          <text x="469" y="155" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">6. 结算落盘</text>
          <text x="469" y="174" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">成功 → assistant/message（含紧凑流）</text>
          <text x="469" y="189" text-anchor="middle" font-size="9.5" fill="var(--svg-teal-stroke)">失败/取消 → assistant/attempt（不入历史）</text>

          <line x1="336" y1="164" x2="308" y2="164" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="24" y="130" width="282" height="68" rx="6" fill="var(--svg-amber-bg)" stroke="var(--svg-amber-stroke)" stroke-width="1.3"/>
          <text x="165" y="155" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">7. 工具调用与隔离执行</text>
          <text x="165" y="174" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">pre-execute → 审批/沙箱 → execute</text>
          <text x="165" y="189" text-anchor="middle" font-size="9.5" fill="var(--svg-amber-stroke)">L2/L0 · Barrier 并发 · 写 tool/result</text>

          <!-- Down to Row 3 -->
          <line x1="165" y1="198" x2="165" y2="246" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <!-- Row 3 -->
          <rect x="24" y="248" width="282" height="60" rx="6" fill="var(--svg-surface)" stroke="var(--svg-stroke-strong)" stroke-width="1.3"/>
          <text x="165" y="273" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">8. step/end &amp; 续步判定</text>
          <text x="165" y="292" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">有工具结果或新 steer 消息 → 回到步骤 2</text>

          <!-- Loop back arrow -->
          <path d="M 306 278 L 350 278 L 350 105 L 307 105 L 307 84" fill="none" stroke="var(--svg-blue-stroke)" stroke-width="1.3" stroke-dasharray="5,3" marker-end="url(#arr-turn)"/>
          <text x="358" y="232" font-size="9.8" fill="var(--svg-blue-stroke)">下一 Step</text>

          <line x1="306" y1="292" x2="438" y2="292" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="440" y="248" width="210" height="60" rx="6" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="545" y="273" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">9. agent/turn-stopping</text>
          <text x="545" y="292" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">Serial 事件 · 允许插件收尾</text>

          <line x1="650" y1="278" x2="678" y2="278" stroke="var(--svg-stroke-strong)" stroke-width="1.4" marker-end="url(#arr-turn)"/>

          <rect x="680" y="248" width="216" height="60" rx="6" fill="var(--svg-green-bg)" stroke="var(--svg-green-stroke)" stroke-width="1.3"/>
          <text x="788" y="273" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--svg-text)">10. turn/end &amp; 视图刷新</text>
          <text x="788" y="292" text-anchor="middle" font-size="10" fill="var(--svg-subtext)">L3/L5 · 更新派生视图与前端</text>

          <!-- Bottom note strip -->
          <rect x="24" y="338" width="872" height="58" rx="6" fill="var(--svg-surface-2)" stroke="var(--svg-stroke)"/>
          <text x="42" y="362" font-size="11" font-weight="700" fill="var(--svg-text)">取消安全点（Cancellation Safety）</text>
          <text x="42" y="382" font-size="10.2" fill="var(--svg-subtext)">• 在步骤 3（agent/pre-step）或 prepareCall 阶段取消：不会提交 system/message 与 user/message，已领取消息退回 Inbox 队头。</text>
        </svg>
      </div>
      <div class="diagram-caption">单次 Turn 的核心约束是「先提交日志、再冻结派生历史发给模型」；流式渲染走瞬态事件，持久状态只认结算事件。</div>
    </div>

    <div class="code-block">
      <div class="code-header">
        <span>docs/architecture.zh.md · Turn / Step 生命周期骨架</span>
        <button class="copy-btn" type="button">复制</button>
      </div>
      <pre><code>turn/start
  claim next-step input plus one queued message
  snapshot model selection; capture ToolStep; assemble sections + ToolStep schemas
  -&gt; agent/pre-step (reject | enter)
     step/start
     agent/request -&gt; prepareCall        # 在此之前取消不提交 system/user 消息
     commit system/message &amp; user/message
     log request/header &amp; request/context as needed
     derive and freeze model history from the log
     stream -&gt; llm/stream -&gt; agent/assistant-stream (start / chunk* / end)
     commit assistant/message | assistant/attempt
     tool/call* -&gt; tools/pre-execute -&gt; tools/execute -&gt; tools/post-execute -&gt; tool/result*
     step/end
  -&gt; agent/turn-stopping
turn/end</code></pre>
    </div>

    <h2 id="session-ops">2.3 创建、恢复、Fork 与关闭</h2>
    <p>
      <span class="source-cite">docs/architecture.zh.md:108-120</span>
      <span class="source-cite">packages/core/agent-loop/README.zh.md</span>
    </p>
    <ul>
      <li><strong>统一入口（<code>ctx.agents</code>）</strong>：创建、恢复（resume）和分叉（fork）全部通过 <code>ctx.agents</code> 委托给循环注册的工厂；底层 <code>SessionData</code> 从 <code>ctx.sessionData</code> 获取并由循环持有。</li>
      <li><strong>Fork 前先排空父写者</strong>：持久化后端在分叉前会先排空（drain）打开的父会话写者，避免子会话读到半截缓冲事件。</li>
      <li><strong>发布与回收顺序</strong>：<code>setup</code> 在 Session 进入 <code>SessionStore</code> 并触发 <code>session/created</code> 之后、<code>agent/created</code> 之前运行；关闭或销毁时，收尾事件（如中断 <code>turn/end</code>）先于对象移除提交。</li>
      <li><strong>中断后的尾日志修复</strong>：如果进程在工具执行中途崩溃，恢复会话时会补齐缺失的合成 <code>tool/result</code>、<code>step/end</code> 与 <code>turn/end(interrupted)</code>，保证下一次模型调用的 <code>tool_call / tool_result</code> 配对协议完整。</li>
    </ul>

    <h2 id="ch2-lifecycle-takeaways">2.4 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>三级周期解耦</strong>：<code>Session</code> 管持久化容器，<code>Turn</code> 管一次完整响应边界，<code>Step</code> 管单次「模型调用 + 工具执行」。</li>
        <li><strong>先落盘再推理</strong>：<code>prepareCall</code> 之前允许零脏写取消；一旦进入 <code>step/start</code> 后提交系统与用户消息，模型看到的永远是从会话日志冻结派生出的历史。</li>
        <li><strong>瞬态流与持久结算分离</strong>：实时 UI 靠进程内 <code>agent/assistant-stream</code> 推增量帧，但 Fork、恢复、遥测和压缩全部只依赖结算后的 <code>assistant/message</code> 或 <code>assistant/attempt</code>。</li>
      </ul>
    </div>
  `,
});
