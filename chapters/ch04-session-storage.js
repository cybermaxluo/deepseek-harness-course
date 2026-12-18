window.DSH_CHAPTERS.push({
  id: 'ch4',
  num: '04',
  group: '2. 运行时与存储层（L1–L3）',
  shortTitle: '会话日志与状态存储',
  sections: [
    { id: 'session-log', title: '4.1 会话日志与「模型可见即已记录」' },
    { id: 'derived-views', title: '4.2 派生视图（Projection）与滞后缓存' },
    { id: 'persistence', title: '4.3 持久化后端与邻接版本迁移链' },
    { id: 'aux-storage', title: '4.4 附件、Spill、域存储与全文检索' },
    { id: 'ch4-storage-takeaways', title: '4.5 本章要点' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">2. 运行时与存储层 · 第 4 章</span>
      <span class="tag">L3 · Session Log · Projection · JSONL / SQLite · Spill</span>
    </div>
    <h1>会话日志与状态存储</h1>
    <p class="chapter-lead">
      本章覆盖五层参考模型中的 <strong>L3（状态与存储层）</strong>。DSH 并非传统的全量 Event Sourcing / CQRS 架构：它以只追加写的<strong>会话日志（Session Log）</strong>记录已结算的对话事实，按需折叠生成<strong>派生视图（Projection）</strong>，同时把附件、大输出 Spill、插件域数据、凭据和检索索引分别存放在独立存储中。
    </p>
    <div class="objectives-box">
      <div class="objectives-title">学习目标</div>
      <ul>
        <li>理解「模型可见即已记录（<code>Model-visible ⟺ logged</code>）」约束与会话日志的边界。</li>
        <li>掌握派生视图（<code>Projection</code>）与「允许落后、不允许领先」的滞后缓存设计。</li>
        <li>理解 <code>SESSION_FORMAT_VERSION = 4</code> 的邻接版本迁移链、单写者租约与独立辅助存储。</li>
      </ul>
    </div>

    <h2 id="session-log">4.1 会话日志与「模型可见即已记录」</h2>
    <p>
      <span class="source-cite">docs/architecture.zh.md:124-132</span>
      <span class="source-cite">packages/core/session/</span>
      <span class="source-cite">packages/core/session-store/</span>
    </p>
    <ul>
      <li><strong>核心约束</strong>：发往模型的每一次请求都必须能从会话日志完整重建。任何新增的模型可见输入（提示词增量、运行时上下文、工具结果）都必须先写入对应的会话事件。</li>
      <li><strong>只记已结算事实</strong>：每个 <code>assistant/message</code> 内嵌产生其内容的紧凑带时间流；失败、重试、取消或流错误的尝试写入 <code>assistant/attempt</code>（不进入模型历史）。未结算的实时流式分片仅走进程内 <code>agent/assistant-stream</code>，进程硬中断不会落盘。</li>
      <li><strong>为什么不叫「全量事件溯源」</strong>：DSH 没有独立的命令总线或聚合根，也没有把所有系统状态都塞进单一事件存储——插件配置与域数据走 <code>storage-*</code>，凭据走 <code>credentials</code>，大文件走附件/Spill，实时流不落盘。本质上更接近数据库的 <strong>WAL 日志 + 按需物化视图</strong>。</li>
    </ul>

    <h2 id="derived-views">4.2 派生视图（Projection）与滞后缓存</h2>
    <p>
      <span class="source-cite">packages/session/session-projection/</span>
      <span class="source-cite">packages/session/session-projection-cache/</span>
    </p>
    <ul>
      <li><strong>纯函数状态折叠</strong>：<code>dsh-session-projection</code> 提供 <code>ctx.sessionProjections</code>。会话标题、Token 水位、待处理队列（<code>inbox</code>）、轮次边界（<code>turnBoundaryOf</code>）、权限预设（<code>permissions</code>）、Plan 与 Todo 全部定义为纯函数 <code>ProjectionDefinition</code>，通过顺序折叠已提交事件得到当前内存视图。</li>
      <li><strong>滞后缓存铁律</strong>：<code>ctx.sessionProjectionCache</code> 负责把视图快照落盘加速冷启动。写入顺序强制为<strong>先 <code>flush</code> 主会话日志，再写缓存</strong>——允许缓存落后于日志（启动时增量追赶即可），绝不允许缓存领先于日志。</li>
      <li><strong>消息历史派生</strong>：<code>deriveMessages()</code> 从会话日志折叠出模型可见历史；修改既有消息内容的插件需注册纯消息投影，离线读取器也显式传入同一组处理器以保证线上与离线回放一致。</li>
    </ul>

    <h2 id="persistence">4.3 持久化后端与邻接版本迁移链</h2>
    <p>
      <span class="source-cite">packages/session/session-persistence/</span>
      <span class="source-cite">packages/session/session-persistence-jsonl/</span>
      <span class="source-cite">packages/session/session-persistence-sqlite/</span>
      <span class="source-cite">packages/session/session-format-v0-to-v1/ .. v3-to-v4/</span>
    </p>
    <ul>
      <li><strong>严格连续序号（<code>SESSION_FORMAT_VERSION = 4</code>）</strong>：所有事件具备严格连续 <code>seq (0..N-1)</code>，写入前做无损 JSON 校验（拒绝 <code>NaN</code>、<code>-0</code> 与循环引用）。读取器遇到未识别事件类型时，除非该信封显式携带 <code>ignorable: true</code>，否则 <strong>Fail-Closed 拒读</strong>。</li>
      <li><strong>可插拔后端</strong>：通过 <code>session-persistence</code> 抽象提供 <code>JSONL</code>（含可选 <code>.zstd</code> 压缩）与 <code>SQLite</code> 两种持久化实现，以及 <code>session-checkpoint-policy</code> 控制检查点策略。</li>
      <li><strong>邻接迁移链（Adjacent Migrations）</strong>：文件命名遵循 <code>session.jsonl[.zstd]</code>（v0）→ <code>session.vN.jsonl[.zstd]</code>（v1..v4）。老代际文件<strong>不覆盖、不重命名、不删除</strong>。只读打开时在内存中串联 <code>v0→v1→v2→v3→v4</code> 流式转换；写打开则先写入 <code>0600</code> 临时文件、逐条重放校验内嵌 <code>AssistantStreamRecord[]</code>，再原子独占发布新代际文件。</li>
      <li><strong>单写者租约与合写</strong>：进程内单写者映射 + 跨进程 <code>SessionWriteLease</code> 文件锁（借助原生 <code>flock</code> N-API 插件），200ms 批量合写；重启遇到未封口 Turn 自动补齐确定性 <code>tool/result</code> + <code>step/end</code> + <code>turn/end(interrupted)</code>。</li>
    </ul>

    <h2 id="aux-storage">4.4 附件、Spill、域存储与全文检索</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>存储组件</th>
            <th>源码包</th>
            <th>职责与特点</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>内容寻址附件</strong></td>
            <td class="col-nowrap"><code>packages/attachment/*</code></td>
            <td>保存截图、上传图片等二进制载荷；会话日志只存轻量引用 ID，不把 base64 塞进 JSONL。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>大输出 Spill</strong></td>
            <td class="col-nowrap"><code>packages/spill/*</code></td>
            <td>将超出内联阈值的工具输出落盘到私有临时文件，日志保留摘要与文件路径供后续按需回读。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>插件域存储</strong></td>
            <td class="col-nowrap"><code>packages/storage/{storage-json,storage-sqlite,storage-domain}</code></td>
            <td>供插件持久化独立键值/文档状态（如 CUA 应用授权记录），不污染会话日志。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>会话全文检索</strong></td>
            <td class="col-nowrap"><code>packages/session-query/session-query-sqlite</code></td>
            <td>基于 SQLite FTS 索引历史会话，支持跨会话列表、标题与关键词检索（<code>tool-session-list</code>）。</td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>日志导出</strong></td>
            <td class="col-nowrap"><code>packages/session-query/session-log-export</code></td>
            <td>把会话记录导出为标准可读/可迁移格式，复用于排障与备份。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="ch4-storage-takeaways">4.5 本章要点</h2>
    <div class="callout takeaway">
      <div class="callout-title">本章要点</div>
      <ul>
        <li><strong>日志与大对象分离</strong>：会话日志只保存结构化结算事件与轻量引用；图片附件、大输出 Spill 与插件域数据各走专用存储。</li>
        <li><strong>缓存不得领先日志</strong>：所有派生视图（<code>Projection</code>）缓存必须先 <code>flush</code> 主日志再落盘，确保崩溃后能用日志作为唯一真相追平。</li>
        <li><strong>不可变邻接迁移</strong>：格式升级只新增 <code>vN+1</code> 转换包并写入新代际文件，绝不原地覆写历史数据，降低升级损毁风险。</li>
      </ul>
    </div>
  `,
});
