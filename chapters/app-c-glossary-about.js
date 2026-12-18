window.DSH_CHAPTERS.push({
  id: 'app-c',
  num: 'C',
  group: '附录',
  shortTitle: '术语表与关于本书',
  sections: [
    { id: 'glossary', title: 'C.1 核心术语对照表' },
    { id: 'about-author', title: 'C.2 关于作者与开源许可' },
  ],
  content: `
    <div class="chapter-kicker">
      <span class="tag">附录 C · 参考信息</span>
      <span class="tag">术语对照 · 作者 · 开源许可</span>
    </div>
    <h1>附录 C · 术语表与关于本书</h1>
    <p class="chapter-lead">
      本附录汇总全书高频出现的中英文工程术语及对应 DSH 源码位置，便于跨章节速查与阅读原始仓库代码，文末附作者信息、致谢与开源许可说明。
    </p>

    <h2 id="glossary">C.1 核心术语对照表</h2>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>术语（中文 / 英文）</th>
            <th>含义说明</th>
            <th>对应源码 / 章节</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="col-nowrap"><strong>Agent / Harness</strong></td>
            <td>Agent 负责编排、推理循环与上下文策略；Harness 负责插件容器、存储、工具接缝、沙箱与多端运行时承载。</td>
            <td><a href="#ch1" data-goto-chapter="ch1">Ch 01</a> · <a href="#ch3" data-goto-chapter="ch3">Ch 03</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Cordis / Fiber</strong></td>
            <td>DSH 底层 IoC 插件容器；Fiber 表示插件的作用域与生命周期节点，卸载时自动回收 <code>ctx.effect()</code> 登记的副作用。</td>
            <td><code>vendor/cordis</code> · <a href="#ch3/cordis-kernel" data-goto-chapter="ch3" data-goto-anchor="cordis-kernel">3.2</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Capability Seam</strong></td>
            <td>能力抽象接口的三角色拆分模式：<code>Service Definition</code>（接口定义）、<code>Provider</code>（具体实现）与 <code>Consumer</code>（消费方）。</td>
            <td><a href="#ch3/capability-seams" data-goto-chapter="ch3" data-goto-anchor="capability-seams">3.3</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Profile / Bundle</strong></td>
            <td>通过 5 层补丁叠加（<code>cordis.patch.yml</code>）拼装出的不同运行时插件树（如 <code>web</code>、<code>desktop</code>、<code>headless</code>、<code>sdk</code>、<code>acp</code>）。</td>
            <td><code>packages/bundle/*</code> · <a href="#ch3/profiles-topology" data-goto-chapter="ch3" data-goto-anchor="profiles-topology">3.4</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Session / Turn / Step</strong></td>
            <td>三级嵌套执行周期：Session 为持久化会话，Turn 为一次完整响应（0..N 步），Step 为单次模型调用及其工具执行。</td>
            <td><a href="#ch2/lifecycle-hierarchy" data-goto-chapter="ch2" data-goto-anchor="lifecycle-hierarchy">2.1</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>会话日志（<code>Session Log</code>）</strong></td>
            <td>只追加写的结构化会话记录，仅写入已结算事实；满足「模型可见即已记录」约束，支撑恢复、Fork 与回放。</td>
            <td><code>packages/core/session</code> · <a href="#ch4/session-log" data-goto-chapter="ch4" data-goto-anchor="session-log">4.1</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>派生视图（<code>Projection</code>）</strong></td>
            <td>通过纯函数顺序折叠会话日志计算出的只读状态视图（模型历史、Inbox、权限、标题等）；缓存必须落后于主日志落盘。</td>
            <td><code>packages/session/session-projection</code> · <a href="#ch4/derived-views" data-goto-chapter="ch4" data-goto-anchor="derived-views">4.2</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong><code>Durable Inbox</code></strong></td>
            <td>基于会话日志派生的待处理消息队列（<code>next-turn</code> / <code>next-step</code>）；未入 <code>step/start</code> 前挂在 <code>claim.pending</code> 防止取消丢消息。</td>
            <td><code>packages/core/agent-loop</code> · <a href="#ch6/main-loop" data-goto-chapter="ch6" data-goto-anchor="main-loop">6.2</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Spill</strong></td>
            <td>将超过内联阈值的工具输出落盘到私有临时文件，在会话日志中只保留摘要与路径引用，避免上下文爆炸。</td>
            <td><code>packages/spill/*</code> · <a href="#ch4/aux-storage" data-goto-chapter="ch4" data-goto-anchor="aux-storage">4.4</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>PTC</strong></td>
            <td>Programmatic Tool Calling（编程式工具调用）：让模型在沙箱内执行脚本批量组合调用工具，折叠中间 Token。</td>
            <td><code>packages/ptc-runtime/*</code> · <a href="#ch6/tool-ptc" data-goto-chapter="ch6" data-goto-anchor="tool-ptc">6.3</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>CUA</strong></td>
            <td>Computer Use Agent（桌面自动化）：通过独立原生辅助进程实现跨平台窗口观察、截图与键鼠输入。</td>
            <td><code>packages/computer-use/*</code> · <a href="#ch7/cua-native" data-goto-chapter="ch7" data-goto-anchor="cua-native">7.1</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>MCP</strong></td>
            <td>Model Context Protocol：外部工具接入协议；DSH 支持 <code>stdio</code> 与 <code>streamable-http</code> 传输及按需加载。</td>
            <td><code>packages/mcp/*</code> · <a href="#ch7/mcp-bridge" data-goto-chapter="ch7" data-goto-anchor="mcp-bridge">7.3</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Typert / Dual-Face</strong></td>
            <td>基于 <code>@Remote</code> 装饰器生成双端 Zod 编解码器的 RPC 框架；Dual-Face 指单个插件同时提供 Host 端与浏览器端 Cordis 模块。</td>
            <td><code>packages/typert/*</code> · <a href="#ch8/rpc-transport" data-goto-chapter="ch8" data-goto-anchor="rpc-transport">8.1</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>HITL</strong></td>
            <td>Human-in-the-Loop（人机协同）：涵盖一次性审批（<code>ctx.approval</code>）、结构化提问（<code>ctx.userQuestions</code>）与斜杠命令（<code>ctx.commands</code>）。</td>
            <td><code>packages/interaction/*</code> · <a href="#ch8/hitl" data-goto-chapter="ch8" data-goto-anchor="hitl">8.3</a></td>
          </tr>
          <tr>
            <td class="col-nowrap"><strong>Fail-Closed / Fail-Open</strong></td>
            <td>故障封闭（异常或缺失控制面时默认阻断/回退最小权限）与故障开放（异常时放行或拓宽权限）。</td>
            <td><a href="#ch11" data-goto-chapter="ch11">Ch 11</a> · <a href="#ch12" data-goto-chapter="ch12">Ch 12</a></td>
          </tr>
        </tbody>
      </table>
    </div>

    <h2 id="about-author">C.2 关于作者与开源许可</h2>
    <div class="stack-list">
      <div class="stack-card">
        <h4>关于 Max Luo</h4>
        <p>
          <strong>Max Luo</strong>（GitHub：<a href="https://github.com/cybermaxluo" target="_blank" rel="noopener">@cybermaxluo</a>），从事网络安全工作十余年，曾在加密货币交易所负责 AI 安全工程团队，也曾负责 SHEIN 的全球应用安全与 AI 安全工作。主要关注 Agent 安全架构、Web3 安全架构，以及 AI Agent 在企业安全体系建设中的工程落地。
        </p>
        <p>
          其他开源项目与写作：
          <a href="https://github.com/teloa-ai/teloa" target="_blank" rel="noopener">Teloa</a>、
          <a href="https://github.com/teloa-ai/agent-baseline-assessor" target="_blank" rel="noopener">Teloa 智能体安全基线</a>、
          <a href="https://xeye.io/key" target="_blank" rel="noopener">Xeye Key</a>（<a href="https://xeye.io/" target="_blank" rel="noopener">Xeye Labs</a>）、
          <a href="https://github.com/cybermaxluo/deepseek-harness-security-review" target="_blank" rel="noopener">DSH 安全复核与补丁仓库</a>、
          <a href="https://github.com/cybermaxluo/AISecOps" target="_blank" rel="noopener">《AISecOps》</a>、
          <a href="https://github.com/cybermaxluo/web3-quant-course" target="_blank" rel="noopener">《量化交易入门实验课》</a>与
          <a href="https://github.com/cybermaxluo/crypto-exchange-security-research" target="_blank" rel="noopener">Web3 交易所安全研究</a>。
        </p>
        <p>
          <strong>致谢与开源许可</strong>：感谢 DeepSeek 团队开源 <code>deepseek-ai/deepseek-harness</code>，以及仓库内公开维护的架构设计文档、防御模式规范（<code>docs/defensive-patterns/</code>）与真实事故复盘（<code>docs/postmortem/</code>），为社区提供了完整的生产级 Agent Harness 参考实现。本文档为社区独立学习档案，非 DeepSeek 官方文档或背书；“DeepSeek Harness” 商标及标识归 DeepSeek 所有。原创正文与架构图示采用 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> 许可，基于 <code>v0.3.0-rc.3</code>（commit <code>d87fa15e</code>）源码整理，引用源码与原项目规范遵循各自开源协议。
        </p>
      </div>
    </div>
  `,
});
