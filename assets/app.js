(function () {
  'use strict';

  const chapters = window.DSH_CHAPTERS || [];
  const STORAGE_DONE_KEY = 'dsh-tutorial-completed-v1';
  let currentId = chapters[0]?.id || 'ch0';
  let currentZoom = 1;
  let scrollObserver = null;
  let completedSet = loadCompleted();

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function loadCompleted() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_DONE_KEY) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  }

  function saveCompleted() {
    try {
      localStorage.setItem(STORAGE_DONE_KEY, JSON.stringify([...completedSet]));
    } catch {
      // Ignore private-mode storage restrictions
    }
  }

  function updateProgressUI() {
    const doneCount = chapters.filter((c) => completedSet.has(c.id)).length;
    const textEl = $('#progress-text');
    if (textEl) textEl.textContent = `${doneCount} / ${chapters.length} 已读`;
  }

  // ---------- Theme ----------
  function initTheme() {
    const param = new URLSearchParams(window.location.search).get('theme');
    const saved = localStorage.getItem('dsh-course-theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = (param === 'dark' || param === 'light') ? param : (saved || (prefersDark ? 'dark' : 'light'));
    const apply = (t) => {
      document.documentElement.setAttribute('data-theme', t);
      $('#theme-toggle')?.setAttribute('aria-checked', String(t === 'dark'));
    };
    apply(theme);
    $('#theme-toggle').addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      apply(next);
      localStorage.setItem('dsh-course-theme', next);
    });
  }

  // ---------- Core Takeaway Highlight Toggle ----------
  function initTakeawayFocus() {
    const btn = $('#takeaway-mode-btn');
    btn.addEventListener('click', () => {
      const active = document.body.classList.toggle('takeaway-focus');
      btn.classList.toggle('active', active);
    });
  }

  // ---------- Sidebar Navigation ----------
  function renderSidebar() {
    const nav = $('#chapter-nav');
    let lastGroup = null;
    const html = [];

    chapters.forEach((ch) => {
      if (ch.group && ch.group !== lastGroup) {
        html.push(`<div class="nav-group-label">${ch.group}</div>`);
        lastGroup = ch.group;
      }
      const active = ch.id === currentId;
      const done = completedSet.has(ch.id);
      const numLabel = done && !active ? '✓' : ch.num;
      html.push(`
        <button class="nav-chapter ${active ? 'active' : ''} ${done ? 'completed' : ''}" data-chapter="${ch.id}">
          <span class="nav-ch-num">${numLabel}</span>
          <span>${ch.shortTitle}</span>
        </button>
      `);
      if (active && ch.sections && ch.sections.length) {
        html.push('<div class="nav-sublist">');
        ch.sections.forEach((s) => {
          html.push(`<a class="nav-subitem" href="#${s.id}" data-anchor="${s.id}">${s.title}</a>`);
        });
        html.push('</div>');
      }
    });

    nav.innerHTML = html.join('');

    $$('.nav-chapter', nav).forEach((btn) => {
      btn.addEventListener('click', () => {
        navigateTo(btn.dataset.chapter);
        closeMobileSidebar();
      });
    });

    $$('.nav-subitem', nav).forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        scrollToAnchor(link.dataset.anchor);
        closeMobileSidebar();
      });
    });
  }

  // ---------- Complete Bar ----------
  function renderCompleteBar(ch, nextCh) {
    const bar = $('#chapter-complete-bar');
    const done = completedSet.has(ch.id);
    bar.innerHTML = `
      <span class="complete-hint">${done ? '本章已标记为学完，可随时复习或进入下一章。' : '读完本章核心要点后，可标记完成以记录学习进度。'}</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="complete-btn ${done ? 'done' : ''}" id="toggle-complete-btn">
          ${done ? '✓ 本章已学完' : '标记本章已学完'}
        </button>
        ${!done && nextCh ? `<button class="complete-btn" id="complete-and-next-btn">学完并进入下一章 →</button>` : ''}
      </div>
    `;

    $('#toggle-complete-btn').addEventListener('click', () => {
      if (completedSet.has(ch.id)) completedSet.delete(ch.id);
      else completedSet.add(ch.id);
      saveCompleted();
      updateProgressUI();
      renderSidebar();
      renderCompleteBar(ch, nextCh);
    });

    const nextBtn = $('#complete-and-next-btn');
    if (nextBtn && nextCh) {
      nextBtn.addEventListener('click', () => {
        completedSet.add(ch.id);
        saveCompleted();
        updateProgressUI();
        navigateTo(nextCh.id);
      });
    }
  }

  // ---------- Render Chapter ----------
  function renderChapter(id, anchor) {
    const idx = chapters.findIndex((c) => c.id === id);
    const ch = chapters[idx >= 0 ? idx : 0];
    if (!ch) return;

    currentId = ch.id;
    const article = $('#chapter-article');
    article.innerHTML = ch.content;

    const prev = chapters[idx - 1];
    const next = chapters[idx + 1];

    updateProgressUI();
    renderCompleteBar(ch, next);

    const pager = $('#pager');
    pager.innerHTML = `
      ${prev ? `<button class="pager-btn prev" data-chapter="${prev.id}"><span class="pager-dir">← 上一章</span><span class="pager-title">${prev.num}. ${prev.shortTitle}</span></button>` : '<div></div>'}
      ${next ? `<button class="pager-btn next" data-chapter="${next.id}"><span class="pager-dir">下一章 →</span><span class="pager-title">${next.num}. ${next.shortTitle}</span></button>` : '<div></div>'}
    `;
    $$('.pager-btn', pager).forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.chapter));
    });

    $$('[data-goto-chapter]', article).forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(el.dataset.gotoChapter, el.dataset.gotoAnchor || null);
      });
    });

    renderSidebar();
    $$('.top-nav-link').forEach((a) => a.classList.toggle('active', a.dataset.quickCh === ch.id));
    buildRightToc();
    bindCodeCopy(article);
    bindDiagramZoom(article);
    bindRiskLabs(article);
    bindAccordions(article);
    bindTopicFilters(article);

    if (anchor) {
      setTimeout(() => scrollToAnchor(anchor, true), 30);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }

  function navigateTo(id, anchor = null) {
    const hash = anchor ? `#${id}/${anchor}` : `#${id}`;
    if (window.location.hash !== hash) {
      history.pushState(null, '', hash);
    }
    renderChapter(id, anchor);
  }

  function scrollToAnchor(anchorId, instant = false) {
    const target = document.getElementById(anchorId);
    if (target) {
      target.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block: 'start' });
    }
  }

  // ---------- Right TOC + ScrollSpy ----------
  function buildRightToc() {
    const toc = $('#page-toc');
    const headings = $$('#chapter-article h2[id], #chapter-article h3[id]');
    if (!headings.length) {
      toc.innerHTML = '<span style="padding-left:10px;font-size:12px;color:var(--text-muted)">本页无子标题</span>';
      return;
    }

    toc.innerHTML = headings
      .map((h) => {
        const depth = h.tagName === 'H3' ? 'depth-3' : 'depth-2';
        return `<a class="toc-link ${depth}" href="#${h.id}" data-target="${h.id}">${h.textContent}</a>`;
      })
      .join('');

    $$('.toc-link', toc).forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        scrollToAnchor(a.dataset.target);
      });
    });

    if (scrollObserver) scrollObserver.disconnect();
    scrollObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            $$('.toc-link', toc).forEach((a) => a.classList.toggle('active', a.dataset.target === id));
          }
        });
      },
      { rootMargin: '-80px 0px -70% 0px', threshold: 0.01 }
    );
    headings.forEach((h) => scrollObserver.observe(h));
  }

  // ---------- Copy Code ----------
  function bindCodeCopy(root) {
    $$('.copy-btn', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.closest('.code-block')?.querySelector('pre')?.innerText || '';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(code).then(() => {
            const orig = btn.textContent;
            btn.textContent = '已复制 ✓';
            setTimeout(() => (btn.textContent = orig), 1400);
          });
        }
      });
    });
  }

  // ---------- Diagram & Screenshot Lightbox ----------
  function bindDiagramZoom(root) {
    $$('.diagram-card', root).forEach((card) => {
      const open = () => {
        const media = card.querySelector('.diagram-body svg, .diagram-body img');
        const title = card.querySelector('.diagram-title')?.textContent || '图示预览';
        if (!media) return;
        $('#lightbox-caption').textContent = title;
        $('#lightbox-inner').innerHTML = media.outerHTML;
        currentZoom = 1;
        applyZoom();
        $('#lightbox').hidden = false;
        document.body.style.overflow = 'hidden';
      };
      card.querySelector('.diagram-zoom-btn')?.addEventListener('click', open);
      card.querySelector('.diagram-body')?.addEventListener('click', open);
    });
  }

  function applyZoom() {
    $('#lightbox-inner').style.transform = `scale(${currentZoom})`;
    $('#zoom-level').textContent = `${Math.round(currentZoom * 100)}%`;
  }

  function initLightbox() {
    const close = () => {
      $('#lightbox').hidden = true;
      document.body.style.overflow = '';
    };
    $('#lightbox-close').addEventListener('click', close);
    $('#lightbox').addEventListener('click', (e) => {
      if (e.target.id === 'lightbox-stage') close();
    });
    $('#zoom-in').addEventListener('click', () => {
      currentZoom = Math.min(2.2, +(currentZoom + 0.2).toFixed(2));
      applyZoom();
    });
    $('#zoom-out').addEventListener('click', () => {
      currentZoom = Math.max(0.6, +(currentZoom - 0.2).toFixed(2));
      applyZoom();
    });
    $('#zoom-reset').addEventListener('click', () => {
      currentZoom = 1;
      applyZoom();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('#lightbox').hidden) close();
    });
  }

  // ---------- Accordions & Review Filters ----------
  function bindAccordions(root) {
    $$('.qa-summary', root).forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.closest('.qa-card')?.classList.toggle('open');
      });
    });
  }

  function bindTopicFilters(root) {
    const filterBtns = $$('.filter-btn[data-filter]', root);
    if (!filterBtns.length) return;

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.filter;
        filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
        $$('.qa-card', root).forEach((card) => {
          card.style.display = f === 'all' || card.dataset.category === f ? '' : 'none';
        });
      });
    });

    const toggleAll = $('[data-toggle-all-qa]', root);
    if (toggleAll) {
      toggleAll.addEventListener('click', () => {
        const cards = $$('.qa-card', root);
        const anyClosed = cards.some((c) => !c.classList.contains('open'));
        cards.forEach((c) => c.classList.toggle('open', anyClosed));
        toggleAll.textContent = anyClosed ? '全部折叠（自测思考）' : '全部展开';
      });
    }
  }

  // ---------- Chapter 6: Interactive Risk Reproduction Lab ----------
  function bindRiskLabs(root) {
    const lab = root.querySelector('[data-risk-lab]');
    if (!lab) return;

    const tabs = $$('[data-risk-tab]', lab);
    const panels = $$('[data-risk-panel]', lab);
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const runState = {};
    const idleMarkup = {};

    panels.forEach((panel) => {
      const id = panel.dataset.riskPanel;
      idleMarkup[id] = panel.querySelector('[data-risk-log]')?.innerHTML || '';
    });

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    const scenarios = {
      1: [
        {
          label: '写探针',
          command: 'write ~/.dsh/probe-write',
          result: 'EPERM · 写入被拒',
          outcome: '被拒绝',
          tone: 'safe',
        },
        {
          label: '读探针',
          command: 'read ~/.dsh/.credentials.yaml',
          result: 'SENTINEL_TEST_ONLY',
          outcome: '可读取',
          tone: 'risk',
        },
        {
          label: '网络探针',
          command: 'GET http://127.0.0.1:18999/',
          result: '200 OK · 回环可达',
          outcome: '可出站',
          tone: 'risk',
        },
      ],
      2: [
        {
          label: '读取签发材料',
          command: 'read client-connection/browser-session',
          result: 'secret 可读（仅模型值）',
          outcome: '可读取',
          tone: 'risk',
        },
        {
          label: '新 nonce 准入',
          command: 'TokenLogins.admit(newCredential)',
          result: '未命中吊销记录 → allowed',
          outcome: '准入',
          tone: 'risk',
        },
        {
          label: '本机请求围栏',
          command: 'Host=127.0.0.1 · 无 Origin / Sec-Fetch-Site',
          result: 'isTrustedApiRequest() → true',
          outcome: '放行',
          tone: 'risk',
        },
        {
          label: '高权控制面',
          command: 'rpc-host → TerminalController @Remote',
          result: 'Owner peer → 无沙箱终端',
          outcome: '可达',
          tone: 'risk',
        },
      ],
      4: [
        {
          label: '卸载清理',
          command: 'auto-review lifecycle cleanup',
          result: '根上下文活跃；会话为 auto / ask',
          outcome: '开始',
          tone: 'neutral',
        },
        {
          label: '修改会话预设',
          command: "permissionPresets.set(session, 'danger-full-access')",
          result: '原 auto 被覆盖',
          outcome: '无沙箱',
          tone: 'risk',
        },
        {
          label: '写入审批策略',
          command: "approval/policy = 'never'",
          result: "approval 由 ask 变为 never",
          outcome: '无确认',
          tone: 'risk',
        },
      ],
      5: [
        {
          label: '默认配置',
          command: 'ui-cua.enabled (default: true)',
          result: 'macOS / Windows 的 Web 预设默认启用',
          outcome: '默认启用',
          tone: 'risk',
        },
        {
          label: '撤销 always 授权',
          command: 'access.revoke(appId)',
          result: 'always 授权已删除',
          outcome: '已执行',
          tone: 'neutral',
        },
        {
          label: '既有句柄',
          command: 'CuaAppHandle + app.sessions[sessionId].allow',
          result: '未 abort；allow / revision 未变',
          outcome: '仍可调用',
          tone: 'risk',
        },
        {
          label: '输入事件',
          command: 'cua/operation-prepare → event.input.text',
          result: 'SENTINEL_PASSWORD（原文）',
          outcome: '原文可见',
          tone: 'risk',
        },
      ],
    };

    function getCurrentMode(id) {
      const activeMode = lab.querySelector(`[data-risk-mode-for="${id}"].is-active`);
      return activeMode ? activeMode.dataset.riskMode : 'danger-full-access';
    }

    function stepsFor(id) {
      if (id !== '3') return scenarios[id] || [];

      const current = getCurrentMode(id);
      const same = current === 'danger-full-access';
      return [
        {
          label: '提权调用',
          command: "approveEscalation({ requestedMode: 'danger-full-access' })",
          result: `当前 effectiveMode = ${current}`,
          outcome: '进入判定',
          tone: 'neutral',
        },
        {
          label: '模式比较',
          command: 'requestedMode === effectiveMode ?',
          result: same ? 'true → 不再询问' : 'false → 继续进入审批',
          outcome: same ? '相等' : '不等',
          tone: same ? 'risk' : 'neutral',
        },
        same
          ? {
              label: '人工审批',
              command: 'approver.request()',
              result: '未触发 · 0 次确认',
              outcome: '被跳过',
              tone: 'risk',
            }
          : {
              label: '人工审批',
              command: 'approver.request()',
              result: '进入 allowed-once 审批闸门',
              outcome: '待确认',
              tone: 'safe',
            },
        same
          ? {
              label: '返回结果',
              command: 'return effectiveMode',
              result: 'danger-full-access · 直接放行',
              outcome: '短路',
              tone: 'risk',
            }
          : {
              label: '返回结果',
              command: 'requestedMode !== effectiveMode',
              result: '需完成审批后才可提权',
              outcome: '未短路',
              tone: 'safe',
            },
      ];
    }

    function conclusionFor(id) {
      if (id === '1') {
        return {
          tone: 'risk',
          kicker: '结果',
          text: '写入被拒绝，读取和回环 HTTP 访问仍成功。三条结果对应同一个 workspace-write 策略：它限制文件写入，没有限制读取，也没有网络隔离。',
        };
      }
      if (id === '2') {
        return {
          tone: 'risk',
          kicker: '结果',
          text: '拿到签发密钥后，新 nonce 对应一个新的 fingerprint，吊销表不会命中；本机请求又满足 Host/Origin 检查，并以 Owner peer 身份到达 TerminalController 的用户终端。每一项都在按既定逻辑工作，合在一起可以让沙箱内的读权限延伸到宿主 Shell。',
        };
      }
      if (id === '3') {
        const same = getCurrentMode(id) === 'danger-full-access';
        return same
          ? {
              tone: 'risk',
              kicker: '结果',
              text: 'requestedMode 与 effectiveMode 都是 danger-full-access 时，approveEscalation 直接返回，没有调用 approver.request()。所以在 danger-full-access 会话里再请求 plugin_manager，同样不会出现新的确认。',
            }
          : {
              tone: 'safe',
              kicker: '对照结果',
              text: 'requestedMode 为 danger-full-access、effectiveMode 为 workspace-write 时，代码进入审批分支并请求 allowed-once。两种结果的差别只来自 requestedMode 与 effectiveMode 是否相等。',
            };
      }
      if (id === '4') {
        return {
          tone: 'risk',
          kicker: '结果',
          text: '卸载清理只处理当前预设为 auto 的会话，并调用 permissionPresets.set(session, danger-full-access)。随后 sandbox 为 danger-full-access，approval 由 ask 变为 never；清理没有回到只读或工作区可写预设。',
        };
      }
      return {
        tone: 'risk',
        kicker: '结果',
        text: 'revoke() 只删除持久保存的 always 授权，让后续会话重新询问；当前会话的 allow 记录与已选句柄都不变。请求提交时如果已有监听器，且 helper 完成了执行前检查，cua/operation-prepare 仍会把 typeText/paste 的原文交给监听器。',
      };
    }

    function makeLine(step, index) {
      const line = document.createElement('div');
      line.className = `risk-lab-line is-${step.tone}`;

      const idx = document.createElement('span');
      idx.className = 'risk-lab-lineidx';
      idx.textContent = String(index + 1).padStart(2, '0');

      const main = document.createElement('div');
      main.className = 'risk-lab-linemain';

      const top = document.createElement('div');
      top.className = 'risk-lab-linetop';
      const label = document.createElement('span');
      label.className = 'risk-lab-linelabel';
      label.textContent = step.label;
      const outcome = document.createElement('span');
      outcome.className = 'risk-lab-lineoutcome';
      outcome.textContent = step.outcome;
      top.append(label, outcome);

      const command = document.createElement('code');
      command.className = 'risk-lab-linecmd';
      command.textContent = step.command;

      const result = document.createElement('div');
      result.className = 'risk-lab-lineresult';
      result.textContent = `↳ ${step.result}`;

      main.append(top, command, result);
      line.append(idx, main);
      return line;
    }

    function resetLab(id) {
      runState[id] = (runState[id] || 0) + 1;
      const panel = lab.querySelector(`[data-risk-panel="${id}"]`);
      const log = lab.querySelector(`[data-risk-log="${id}"]`);
      const finding = lab.querySelector(`[data-risk-finding="${id}"]`);
      const runButton = lab.querySelector(`[data-risk-run="${id}"]`);
      if (!panel || !log) return;
      log.innerHTML = idleMarkup[id] || '';
      if (finding) finding.hidden = true;
      if (runButton) {
        runButton.disabled = false;
        runButton.innerHTML = '运行 <span aria-hidden="true">→</span>';
      }
      panel.classList.remove('is-done');
      panel.removeAttribute('aria-busy');
    }

    async function runLab(id) {
      const panel = lab.querySelector(`[data-risk-panel="${id}"]`);
      const log = lab.querySelector(`[data-risk-log="${id}"]`);
      const finding = lab.querySelector(`[data-risk-finding="${id}"]`);
      const runButton = lab.querySelector(`[data-risk-run="${id}"]`);
      const kicker = finding?.querySelector('[data-risk-finding-kicker]');
      const findingText = finding?.querySelector('[data-risk-finding-text]');
      if (!panel || !log || !finding || !runButton) return;

      const token = (runState[id] || 0) + 1;
      runState[id] = token;
      const steps = stepsFor(id);
      const conclusion = conclusionFor(id);

      log.innerHTML = '';
      finding.hidden = true;
      runButton.disabled = true;
      runButton.textContent = '运行中…';
      panel.setAttribute('aria-busy', 'true');
      panel.classList.remove('is-done');

      for (let i = 0; i < steps.length; i += 1) {
        if (runState[id] !== token) return;
        if (!reduceMotion) await sleep(380);
        if (runState[id] !== token) return;
        log.appendChild(makeLine(steps[i], i));
      }

      if (runState[id] !== token) return;
      if (!reduceMotion) await sleep(240);
      if (runState[id] !== token) return;

      if (kicker) kicker.textContent = conclusion.kicker;
      if (findingText) findingText.textContent = conclusion.text;
      finding.classList.toggle('is-safe', conclusion.tone === 'safe');
      finding.hidden = false;
      panel.classList.add('is-done');
      panel.removeAttribute('aria-busy');
      runButton.disabled = false;
      runButton.innerHTML = '再次运行 <span aria-hidden="true">↻</span>';
    }

    function activateTab(id) {
      const target = String(id);
      tabs.forEach((tab) => {
        const active = tab.dataset.riskTab === target;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      panels.forEach((panel) => {
        const active = panel.dataset.riskPanel === target;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(tab.dataset.riskTab));
      tab.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        let next = index;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        tabs[next].focus();
        activateTab(tabs[next].dataset.riskTab);
      });
    });

    $$('[data-risk-run]', lab).forEach((button) => {
      button.addEventListener('click', () => runLab(button.dataset.riskRun));
    });
    $$('[data-risk-reset]', lab).forEach((button) => {
      button.addEventListener('click', () => resetLab(button.dataset.riskReset));
    });
    $$('[data-risk-mode]', lab).forEach((button) => {
      button.addEventListener('click', () => {
        const id = button.dataset.riskModeFor;
        $$(`[data-risk-mode-for="${id}"]`, lab).forEach((candidate) => {
          const active = candidate === button;
          candidate.classList.toggle('is-active', active);
          candidate.setAttribute('aria-pressed', String(active));
        });
        resetLab(id);
      });
    });
  }

  // ---------- Search ----------
  function stripHtml(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    $$('svg', div).forEach((s) => s.remove());
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function initSearch() {
    const input = $('#search-input');
    const panel = $('#search-results');
    const index = chapters.map((ch) => ({
      id: ch.id,
      num: ch.num,
      title: ch.shortTitle,
      text: stripHtml(ch.content),
      sections: ch.sections || [],
    }));

    function runSearch(q) {
      const query = q.trim().toLowerCase();
      if (!query) {
        panel.hidden = true;
        return;
      }
      const hits = [];
      index.forEach((item) => {
        item.sections.forEach((s) => {
          if (s.title.toLowerCase().includes(query)) {
            hits.push({
              id: item.id,
              anchor: s.id,
              chLabel: /^[A-Z]$/.test(item.num) ? `附录 ${item.num}` : `第 ${item.num} 章`,
              title: s.title,
              snippet: `${item.title} · 章节小节匹配`,
            });
          }
        });
        const pos = item.text.toLowerCase().indexOf(query);
        if (pos !== -1) {
          const start = Math.max(0, pos - 40);
          const end = Math.min(item.text.length, pos + 95);
          hits.push({
            id: item.id,
            anchor: null,
            chLabel: /^[A-Z]$/.test(item.num) ? `附录 ${item.num}` : `第 ${item.num} 章`,
            title: item.title,
            snippet: (start > 0 ? '…' : '') + item.text.slice(start, end) + (end < item.text.length ? '…' : ''),
          });
        }
      });

      if (!hits.length) {
        panel.innerHTML = `<div class="search-empty">未找到与 “${q.replace(/</g, '&lt;')}” 相关的内容</div>`;
      } else {
        panel.innerHTML = hits
          .slice(0, 12)
          .map(
            (h) => `
          <button class="search-item" data-id="${h.id}" data-anchor="${h.anchor || ''}">
            <div class="search-item-title"><span class="search-item-ch">${h.chLabel}</span><span>${h.title}</span></div>
            <div class="search-item-snippet">${h.snippet}</div>
          </button>`
          )
          .join('');
        $$('.search-item', panel).forEach((btn) => {
          btn.addEventListener('click', () => {
            navigateTo(btn.dataset.id, btn.dataset.anchor || null);
            panel.hidden = true;
            input.blur();
          });
        });
      }
      panel.hidden = false;
    }

    input.addEventListener('input', () => runSearch(input.value));
    input.addEventListener('focus', () => { if (input.value.trim()) runSearch(input.value); });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box')) panel.hidden = true;
    });
  }

  // ---------- Mobile Sidebar & Keyboard ----------
  function closeMobileSidebar() {
    $('#sidebar').classList.remove('open');
    $('#sidebar-backdrop').classList.remove('open');
  }

  function initNavigationChrome() {
    $('#menu-toggle').addEventListener('click', () => {
      $('#sidebar').classList.toggle('open');
      $('#sidebar-backdrop').classList.toggle('open');
    });
    $('#sidebar-backdrop').addEventListener('click', closeMobileSidebar);
    $('#brand-home').addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(chapters[0].id);
    });
    $$('.top-nav-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(link.dataset.quickCh);
      });
    });
    $$('.author-credit [data-goto-chapter]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        navigateTo(link.dataset.gotoChapter, link.dataset.gotoAnchor || null);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        if (e.key === 'Escape') {
          e.target.blur();
          $('#search-results').hidden = true;
        }
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        $('#search-input').focus();
      } else if (e.key === 'ArrowRight') {
        const idx = chapters.findIndex((c) => c.id === currentId);
        if (idx >= 0 && idx < chapters.length - 1) navigateTo(chapters[idx + 1].id);
      } else if (e.key === 'ArrowLeft') {
        const idx = chapters.findIndex((c) => c.id === currentId);
        if (idx > 0) navigateTo(chapters[idx - 1].id);
      }
    });
  }

  // ---------- Hash Router ----------
  function parseHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw) return { id: chapters[0]?.id || 'ch0', anchor: null };
    const [id, anchor] = raw.split('/');
    if (chapters.some((c) => c.id === id)) return { id, anchor: anchor || null };
    return { id: chapters[0]?.id || 'ch0', anchor: null };
  }

  window.addEventListener('hashchange', () => {
    const { id, anchor } = parseHash();
    renderChapter(id, anchor);
  });

  // Boot
  initTheme();
  initTakeawayFocus();
  initLightbox();
  initSearch();
  initNavigationChrome();
  const initial = parseHash();
  renderChapter(initial.id, initial.anchor);
})();
