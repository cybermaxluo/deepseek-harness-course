window.DSH_CHAPTERS.push({
  id: 'ch5',
  num: '05',
  group: '3. 执行与调度层（L4）',
  shortTitle: '提示词与上下文管理',
  sections: [
    { id: 'input-prompt', title: '5.1 提示词构建与输入约束' },
    { id: 'context-compaction', title: '5.2 上下文压缩、Spill 与记忆裁剪' },
    { id: 'ch5-takeaways', title: '5.3 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">3. 执行与调度层 · 第 5 章</span>
      <span class="tag">L4 · SystemPrompt · KV-Cache · Compaction · Spill</span>
    </div>
    <h1>提示词与上下文管理</h1>
    <p class="chapter-lead">
      模型在每一步看到的上下文都直接由 <a href="#ch4" data-goto-chapter="ch4">第 4 章</a> 的会话日志派生而来。本章拆解提示词如何分层构建以保持 KV-Cache 前缀稳定，以及上下文接近窗口上限时如何通过 Spill、Pruner 与摘要压缩控制体积。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>掌握 <code>SystemPrompt</code> 四表分层与增量追加策略，理解为何默认不改写 0 号系统节点。</li>
        <li>理解运行态上下文与 Skills 的按需注入边界。</li>
        <li>掌握三级上下文压缩（Spill 落盘、Pruner 裁剪、LLM 摘要）的触发条件与协作关系。</li>
      </ul>
    </div>

    <h2 id="input-prompt">5.1 提示词构建与输入约束（<code>Model-visible ⟺ logged</code>）</h2>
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

    <h2 id="context-compaction">5.2 上下文压缩、Spill 与记忆裁剪</h2>
    <p>
      长程任务的稳定性依赖上下文治理。<code>dsh</code> 把上下文控制拆成了五个分工协作的插件：<code>dsh-token-meter</code>（计量）、<code>dsh-spill-policy</code>（大输出落盘）、<code>dsh-compaction-tool-result-pruner</code>（无模型裁剪）、<code>dsh-compaction-basic</code>（LLM 摘要压缩）与 <code>dsh-compaction-image-offload</code>（图片卸载）。
    </p>

    <div class="diagram-card">
      <div class="diagram-header">
        <span class="diagram-title">图 5-1 · 上下文计量与多级压缩流程</span>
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

    <h2 id="ch5-takeaways">5.3 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>KV-Cache 优先</strong>：系统提示词默认增量追加而非覆写头部，仅在压缩摘要完成后才同步重建 0 号系统节点。</li>
        <li><strong>先落盘再裁剪</strong>：大体积工具输出优先经 <code>spill-policy</code> 写入私有文件并保留路径引用，避免 Pruner 直接截断中段信息造成永久丢失（相关故障见 <a href="#ch9/pitfall-compaction" data-goto-chapter="ch9" data-goto-anchor="pitfall-compaction">9.2 节</a>）。</li>
        <li><strong>模型可见即已记录</strong>：所有注入模型的提示词增量、运行时上下文与压缩摘要均先落盘为会话日志事件，确保回放与分叉一致。</li>
      </ul>
    </div>
  `,
});
