(function () {
  "use strict";

  var SITE_ROOT = (window.__SITE_ROOT__ || "/").replace(/\/$/, "");
  function apiUrl(path) {
    return window.LeaderboardData.url(path);
  }
  function fullUrl(path) {
    return apiUrl(path);
  }

  var PRIMARY_SUMMARY_COLS = [
    { id: "arena_text", zh: "Arena 文本", en: "Arena Text" },
    { id: "arena_coding", zh: "Arena 编程", en: "Arena Code" },
    { id: "livebench", zh: "LiveBench 2.0", en: "LiveBench" },
    { id: "llm2014_logic", zh: "LLM2014 逻辑", en: "LLM2014 Logic" },
    { id: "llm2014_code", zh: "LLM2014 编程", en: "LLM2014 Code" },
    { id: "rank_hle", zh: "HLE 终极考试", en: "HLE Exam" }
  ];

  var I18N = {
    zh: {
      siteTitle: "LLM Leaderboards Hub",
      siteSubtitle: "多源能力评测 · API 性价比 · 开放 JSON 数据",
      openApiBtn: "开放 JSON API",
      kpiSources: "采集子榜（综合 / 参考）",
      kpiModels: "跨榜对齐模型（正式排位）",
      kpiUpdated: "最近采集尝试 (UTC)",
      kpiCurrentJson: "当前视图直连 JSON",
      copyBtn: "复制",
      copiedBtn: "已复制",
      tabUnified: "自研综合能力榜",
      tabDirectory: "数据源去重说明与协议",
      searchPlaceholder: "搜索模型名称或标准 ID（如 gemini-4, claude-fable, gpt-6, qwen4, deepseek）...",
      allProviders: "全部厂商",
      apiModalTitle: "外网直连静态 JSON 接口列表",
      apiModalDesc: "所有接口均为构建期静态生成的标准 JSON，已配置 Access-Control-Allow-Origin: *，支持全球任意前端或脚本直接跨域拉取。",
      footerNote: "综合分来自多个评测维度的相对评分，来源覆盖和模型匹配存在差异；原始数据与使用条款请查看各来源。",
      colRank: "总排名",
      colModel: "基础模型",
      colProvider: "厂商",
      colComposite: "自研综合分",
      colPillars: "覆盖支柱",
      colApiPrice: "API 价格 ($/1M)",
      colSubPrice: "最优套餐实测 ($/1M)",
      colScore: "得分",
      colCI: "置信区间",
      colVotes: "对局数",
      emptyPendingTitle: "当前尚未执行首次线上数据拉取",
      emptyPendingHint: "该来源暂时没有可展示的数据，请稍后再来。",
      emptyFilterTitle: "没有匹配当前筛选条件的模型",
      badgePrimary: "计入自研综合分",
      badgeReference: "独立参考 / 价格库（不重复计入总分）",
      badgeExtOnly: "已剔除重复采集（0 请求）",
      upstreamLink: "访问原榜单 ↗",
      datasetLink: "数据来源 / 协议 ↗",
      rawJsonLink: "打开原始 JSON ↗",
      unrankedTag: "单源待定"
    },
    en: {
      siteTitle: "LLM Leaderboards Hub",
      siteSubtitle: "Multi-source capability · API value · Open JSON data",
      openApiBtn: "Open JSON API",
      kpiSources: "Synced Boards (Primary / Ref)",
      kpiModels: "Aligned Models (Ranked)",
      kpiUpdated: "Last collection attempt (UTC)",
      kpiCurrentJson: "Direct JSON Endpoint",
      copyBtn: "Copy",
      copiedBtn: "Copied!",
      tabUnified: "Deduplicated Composite",
      tabDirectory: "Deduplication & Licenses",
      searchPlaceholder: "Search model or canonical ID (e.g., gemini-4, claude-fable, gpt-6, qwen4)...",
      allProviders: "All Providers",
      apiModalTitle: "Public Static JSON Endpoints",
      apiModalDesc: "Every endpoint is pre-built static JSON served with Access-Control-Allow-Origin: * for zero-backend global access.",
      footerNote: "Composite scores are relative across multiple evaluation dimensions. Coverage and model matching vary; consult each source for data and reuse terms.",
      colRank: "Rank",
      colModel: "Base Model",
      colProvider: "Provider",
      colComposite: "Composite (0-100)",
      colPillars: "Pillars",
      colApiPrice: "API $/1M (In/Out)",
      colSubPrice: "Best Sub $/1M",
      colScore: "Score",
      colCI: "Interval",
      colVotes: "Votes",
      emptyPendingTitle: "Awaiting First Live Data Sync",
      emptyPendingHint: "No data is available for this source yet. Please check back later.",
      emptyFilterTitle: "No models match your current search or provider filter.",
      badgePrimary: "Included in composite",
      badgeReference: "Reference / Pricing Only (No Double-Count)",
      badgeExtOnly: "Deduplicated / Skipped (0 Requests)",
      upstreamLink: "Visit Leaderboard ↗",
      datasetLink: "Dataset / Policy ↗",
      rawJsonLink: "Open Raw JSON ↗",
      unrankedTag: "1-Pillar"
    }
  };

  var state = {
    lang: localStorage.getItem("zhuye-language") || localStorage.getItem("lb_lang") || ((navigator.language || "").toLowerCase().indexOf("zh") === 0 ? "zh" : "en"),
    view: "unified",
    search: "",
    provider: "all",
    sortKey: null,
    sortAsc: false,
    manifest: null,
    unified: null,
    sourceCache: {}
  };

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  }

  function applyStaticI18n() {
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });
  }

  function copyText(text, btn) {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(function () {
      var prev = btn.textContent;
      btn.textContent = t("copiedBtn");
      setTimeout(function () { btn.textContent = prev; }, 1400);
    });
  }

  function setCurrentEndpoint(relPath) {
    var codeEl = document.getElementById("current-json-url");
    codeEl.textContent = apiUrl(relPath);
    codeEl.title = fullUrl(relPath);
  }

  function updateProviderOptions(providers) {
    var select = document.getElementById("provider-select");
    var prev = state.provider;
    select.innerHTML = "";
    var allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = t("allProviders");
    select.appendChild(allOpt);

    providers.sort().forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = p;
      opt.textContent = p;
      select.appendChild(opt);
    });
    select.value = providers.indexOf(prev) >= 0 ? prev : "all";
    state.provider = select.value;
  }

  function renderEmptyState(isPending) {
    var emptyEl = document.getElementById("empty-state");
    emptyEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    var title = document.createElement("p");
    title.innerHTML = "<strong>" + (isPending ? t("emptyPendingTitle") : t("emptyFilterTitle")) + "</strong>";
    emptyEl.appendChild(title);
    if (isPending) {
      var hint = document.createElement("p");
      hint.textContent = t("emptyPendingHint");
      emptyEl.appendChild(hint);
    }
  }

  // 模型名前面放品牌标；认不出品牌的模型只显示文字。
  function modelCell(name, canonicalId, provider) {
    var td = document.createElement("td");
    td.className = "lb-model";
    var icon = window.ProviderIcons.chip(document, provider, name);
    if (icon) td.appendChild(icon);
    var text = document.createElement("span");
    text.innerHTML = "<strong></strong><br/><small style='color:var(--text-muted)'></small>";
    text.querySelector("strong").textContent = name;
    text.querySelector("small").textContent = canonicalId;
    td.appendChild(text);
    return td;
  }

  function renderUnifiedView() {
    setCurrentEndpoint("/api/v1/unified_models.json");
    document.getElementById("source-banner").classList.add("hidden");
    document.getElementById("directory-panel").classList.add("hidden");
    document.getElementById("leaderboard-panel").classList.remove("hidden");
    document.getElementById("table-toolbar").classList.remove("hidden");

    var models = ((state.unified && state.unified.models) || []).slice();
    var providers = [];
    models.forEach(function (m) {
      if (m.provider && providers.indexOf(m.provider) < 0) providers.push(m.provider);
    });
    updateProviderOptions(providers);

    var thead = document.getElementById("lb-thead");
    var tbody = document.getElementById("lb-tbody");
    thead.innerHTML = "";
    tbody.innerHTML = "";

    var headRow = document.createElement("tr");
    var cols = [
      { key: "rank", label: t("colRank") },
      { key: "model", label: t("colModel") },
      { key: "provider", label: t("colProvider") },
      { key: "composite", label: t("colComposite") },
      { key: "pillars", label: t("colPillars") }
    ];
    PRIMARY_SUMMARY_COLS.forEach(function (c) {
      cols.push({ key: c.id, label: state.lang === "zh" ? c.zh : c.en });
    });
    cols.push({ key: "api_price", label: t("colApiPrice") });
    cols.push({ key: "sub_price", label: t("colSubPrice") });

    cols.forEach(function (c) {
      var th = document.createElement("th");
      th.textContent = c.label;
      th.addEventListener("click", function () {
        if (state.sortKey === c.key) state.sortAsc = !state.sortAsc;
        else {
          state.sortKey = c.key;
          state.sortAsc = c.key === "rank" || c.key === "api_price" || c.key === "sub_price";
        }
        renderUnifiedView();
      });
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);

    if (!models.length) {
      renderEmptyState(true);
      return;
    }

    var q = state.search.toLowerCase();
    var filtered = models.filter(function (m) {
      if (state.provider !== "all" && m.provider !== state.provider) return false;
      if (!q) return true;
      return (
        (m.display_name || "").toLowerCase().indexOf(q) >= 0 ||
        (m.canonical_id || "").toLowerCase().indexOf(q) >= 0 ||
        (m.provider || "").toLowerCase().indexOf(q) >= 0
      );
    });

    if (state.sortKey) {
      var sk = state.sortKey;
      var dir = state.sortAsc ? 1 : -1;
      filtered.sort(function (a, b) {
        var va, vb;
        if (sk === "rank") {
          va = a.composite_rank != null ? a.composite_rank : 99999;
          vb = b.composite_rank != null ? b.composite_rank : 99999;
        } else if (sk === "model") {
          va = a.display_name; vb = b.display_name;
        } else if (sk === "provider") {
          va = a.provider; vb = b.provider;
        } else if (sk === "composite") {
          va = a.composite_score; vb = b.composite_score;
        } else if (sk === "pillars") {
          va = a.pillars_covered; vb = b.pillars_covered;
        } else if (sk === "api_price") {
          va = a.economics && a.economics.output_usd_1m;
          vb = b.economics && b.economics.output_usd_1m;
        } else if (sk === "sub_price") {
          va = a.economics && a.economics.best_sub_usd_1m;
          vb = b.economics && b.economics.best_sub_usd_1m;
        } else {
          va = a.scores && a.scores[sk];
          vb = b.scores && b.scores[sk];
        }
        if (va == null && vb == null) return 0;
        if (va == null) return 1;
        if (vb == null) return -1;
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
        return String(va).localeCompare(String(vb)) * dir;
      });
    }

    if (!filtered.length) {
      renderEmptyState(false);
      return;
    }
    document.getElementById("empty-state").classList.add("hidden");

    filtered.forEach(function (m) {
      var tr = document.createElement("tr");

      var tdRank = document.createElement("td");
      var spanRank = document.createElement("span");
      spanRank.className = "rank-pill";
      spanRank.textContent = m.composite_rank != null ? "#" + m.composite_rank : t("unrankedTag");
      tdRank.appendChild(spanRank);
      tr.appendChild(tdRank);

      var tdModel = modelCell(m.display_name, m.canonical_id, m.provider);
      tr.appendChild(tdModel);

      var tdProv = document.createElement("td");
      var spanProv = document.createElement("span");
      spanProv.className = "provider-tag";
      spanProv.textContent = m.provider;
      tdProv.appendChild(spanProv);
      tr.appendChild(tdProv);

      var tdComp = document.createElement("td");
      if (m.composite_score != null) {
        tdComp.className = "score-strong";
        tdComp.textContent = m.composite_score.toFixed(2);
      } else {
        tdComp.textContent = "—";
      }
      tr.appendChild(tdComp);

      var tdPil = document.createElement("td");
      tdPil.textContent = (m.pillars_covered || 0) + " / 4";
      tr.appendChild(tdPil);

      PRIMARY_SUMMARY_COLS.forEach(function (c) {
        var td = document.createElement("td");
        var sc = m.scores && m.scores[c.id];
        var rk = m.ranks && m.ranks[c.id];
        if (sc != null) {
          var scoreSpan = document.createElement("span");
          scoreSpan.textContent = sc;
          var rankSmall = document.createElement("small");
          rankSmall.style.color = "var(--text-muted)";
          rankSmall.textContent = " #" + rk;
          td.appendChild(scoreSpan);
          td.appendChild(rankSmall);
        } else {
          td.textContent = "—";
          td.style.color = "var(--text-muted)";
        }
        tr.appendChild(td);
      });

      var econ = m.economics || {};
      var tdApi = document.createElement("td");
      if (econ.input_usd_1m != null && econ.output_usd_1m != null) {
        tdApi.textContent = "$" + econ.input_usd_1m + " / $" + econ.output_usd_1m;
      } else {
        tdApi.textContent = "—";
        tdApi.style.color = "var(--text-muted)";
      }
      tr.appendChild(tdApi);

      var tdSub = document.createElement("td");
      if (econ.best_sub_usd_1m != null) {
        tdSub.textContent = "$" + econ.best_sub_usd_1m;
        if (econ.best_sub_plan) {
          tdSub.appendChild(document.createElement("br"));
          var planSmall = document.createElement("small");
          planSmall.style.color = "var(--text-muted)";
          planSmall.textContent = econ.best_sub_plan;
          tdSub.appendChild(planSmall);
        }
      } else {
        tdSub.textContent = "—";
        tdSub.style.color = "var(--text-muted)";
      }
      tr.appendChild(tdSub);

      tbody.appendChild(tr);
    });
  }

  function loadAndRenderSource(sourceId) {
    var relEndpoint = "/api/v1/sources/" + sourceId + ".json";
    setCurrentEndpoint(relEndpoint);
    document.getElementById("directory-panel").classList.add("hidden");
    document.getElementById("leaderboard-panel").classList.remove("hidden");
    document.getElementById("table-toolbar").classList.remove("hidden");

    var p = state.sourceCache[sourceId]
      ? Promise.resolve(state.sourceCache[sourceId])
      : window.LeaderboardData.fetchJson(relEndpoint).then(function (d) {
          state.sourceCache[sourceId] = d;
          return d;
        });

    p.then(function (snap) {
      var banner = document.getElementById("source-banner");
      banner.classList.remove("hidden");
      banner.innerHTML = "";

      var info = document.createElement("div");
      var titleText = state.lang === "zh" ? snap.name_zh : snap.name;
      info.innerHTML = "<strong></strong> · <span></span>";
      info.querySelector("strong").textContent = titleText;
      info.querySelector("span").textContent = snap.license_note || "";

      var links = document.createElement("div");
      links.style.display = "flex";
      links.style.gap = "14px";

      var aUp = document.createElement("a");
      aUp.href = snap.upstream_url;
      aUp.target = "_blank";
      aUp.rel = "noopener noreferrer";
      aUp.textContent = t("upstreamLink");

      var aJson = document.createElement("a");
      aJson.href = apiUrl(relEndpoint);
      aJson.target = "_blank";
      aJson.rel = "noopener noreferrer";
      aJson.textContent = t("rawJsonLink");

      links.appendChild(aUp);
      links.appendChild(aJson);
      banner.appendChild(info);
      banner.appendChild(links);

      var entries = snap.entries || [];
      var providers = [];
      entries.forEach(function (e) {
        if (e.provider && providers.indexOf(e.provider) < 0) providers.push(e.provider);
      });
      updateProviderOptions(providers);

      var metricKeys = [];
      entries.slice(0, 12).forEach(function (e) {
        Object.keys(e.metrics || {}).forEach(function (k) {
          if (metricKeys.indexOf(k) < 0 && metricKeys.length < 6) metricKeys.push(k);
        });
      });

      var hasCI = entries.some(function (e) { return Boolean(e.confidence_interval); });
      var hasVotes = entries.some(function (e) { return e.votes != null; });

      var thead = document.getElementById("lb-thead");
      var tbody = document.getElementById("lb-tbody");
      thead.innerHTML = "";
      tbody.innerHTML = "";

      var trHead = document.createElement("tr");
      var cols = [t("colRank"), t("colModel"), t("colProvider"), snap.metric_name || t("colScore")];
      if (hasCI) cols.push(t("colCI"));
      if (hasVotes) cols.push(t("colVotes"));
      metricKeys.forEach(function (mk) { cols.push(mk); });

      cols.forEach(function (label) {
        var th = document.createElement("th");
        th.textContent = label;
        trHead.appendChild(th);
      });
      thead.appendChild(trHead);

      if (!entries.length) {
        renderEmptyState(true);
        return;
      }

      var q = state.search.toLowerCase();
      var filtered = entries.filter(function (e) {
        if (state.provider !== "all" && e.provider !== state.provider) return false;
        if (!q) return true;
        return (
          (e.model_name || "").toLowerCase().indexOf(q) >= 0 ||
          (e.canonical_id || "").toLowerCase().indexOf(q) >= 0 ||
          (e.provider || "").toLowerCase().indexOf(q) >= 0
        );
      });

      if (!filtered.length) {
        renderEmptyState(false);
        return;
      }
      document.getElementById("empty-state").classList.add("hidden");

      filtered.forEach(function (e) {
        var tr = document.createElement("tr");

        var tdRank = document.createElement("td");
        var spanRank = document.createElement("span");
        spanRank.className = "rank-pill";
        spanRank.textContent = "#" + e.rank;
        tdRank.appendChild(spanRank);
        tr.appendChild(tdRank);

        var tdModel = modelCell(e.model_name, e.canonical_id, e.provider);
        tr.appendChild(tdModel);

        var tdProv = document.createElement("td");
        var sp = document.createElement("span");
        sp.className = "provider-tag";
        sp.textContent = e.provider;
        tdProv.appendChild(sp);
        tr.appendChild(tdProv);

        var tdScore = document.createElement("td");
        tdScore.className = "score-strong";
        tdScore.textContent = snap.higher_is_better === false ? "$" + e.score : String(e.score);
        tr.appendChild(tdScore);

        if (hasCI) {
          var tdCI = document.createElement("td");
          tdCI.textContent = e.confidence_interval || "—";
          tr.appendChild(tdCI);
        }
        if (hasVotes) {
          var tdVotes = document.createElement("td");
          tdVotes.textContent = e.votes != null ? e.votes.toLocaleString() : "—";
          tr.appendChild(tdVotes);
        }
        metricKeys.forEach(function (mk) {
          var tdM = document.createElement("td");
          var val = e.metrics && e.metrics[mk];
          tdM.textContent = val != null ? String(val) : "—";
          tr.appendChild(tdM);
        });

        tbody.appendChild(tr);
      });
    }).catch(function () {
      document.getElementById("lb-thead").innerHTML = "";
      document.getElementById("lb-tbody").innerHTML = "";
      var notice = document.getElementById("empty-state");
      notice.classList.remove("hidden");
      notice.textContent = state.lang === "zh" ? "该数据源暂时无法加载，请稍后重试。" : "This source could not be loaded. Please try again later.";
    });
  }

  function renderDirectoryView() {
    setCurrentEndpoint("/api/v1/manifest.json");
    document.getElementById("source-banner").classList.add("hidden");
    document.getElementById("leaderboard-panel").classList.add("hidden");
    document.getElementById("table-toolbar").classList.add("hidden");

    var grid = document.getElementById("directory-panel");
    grid.classList.remove("hidden");
    grid.innerHTML = "";

    var redist = (state.manifest && state.manifest.sources) || [];
    var extOnly = (state.manifest && state.manifest.external_reference_only) || [];

    redist.forEach(function (s) {
      var card = document.createElement("article");
      card.className = "dir-card";
      var h3 = document.createElement("h3");
      h3.textContent = state.lang === "zh" ? s.name_zh : s.name;
      var badge = document.createElement("span");
      badge.className = s.include_in_composite ? "dir-badge-ok" : "dir-badge-ext";
      badge.textContent = s.include_in_composite ? "★ " + t("badgePrimary") : "◇ " + t("badgeReference");
      var note = document.createElement("p");
      note.textContent = s.license_note;

      var links = document.createElement("div");
      links.className = "dir-links";
      var a1 = document.createElement("a");
      a1.href = s.upstream_url;
      a1.target = "_blank";
      a1.rel = "noopener noreferrer";
      a1.textContent = t("upstreamLink");
      var a2 = document.createElement("a");
      a2.href = apiUrl(s.endpoint);
      a2.target = "_blank";
      a2.rel = "noopener noreferrer";
      a2.textContent = t("rawJsonLink");

      links.appendChild(a1);
      links.appendChild(a2);
      card.appendChild(h3);
      card.appendChild(badge);
      card.appendChild(note);
      card.appendChild(links);
      grid.appendChild(card);
    });

    extOnly.forEach(function (s) {
      var card = document.createElement("article");
      card.className = "dir-card";
      var h3 = document.createElement("h3");
      h3.textContent = state.lang === "zh" ? s.name_zh : s.name;
      var badge = document.createElement("span");
      badge.className = "dir-badge-ext";
      badge.textContent = "✕ " + t("badgeExtOnly");
      var note = document.createElement("p");
      note.textContent = state.lang === "zh" ? s.reason_zh : s.reason;

      var links = document.createElement("div");
      links.className = "dir-links";
      var a1 = document.createElement("a");
      a1.href = s.upstream_url;
      a1.target = "_blank";
      a1.rel = "noopener noreferrer";
      a1.textContent = t("upstreamLink");
      var a2 = document.createElement("a");
      a2.href = s.policy_url;
      a2.target = "_blank";
      a2.rel = "noopener noreferrer";
      a2.textContent = t("datasetLink");

      links.appendChild(a1);
      links.appendChild(a2);
      card.appendChild(h3);
      card.appendChild(badge);
      card.appendChild(note);
      card.appendChild(links);
      grid.appendChild(card);
    });
  }

  function renderActiveView() {
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-view") === state.view);
    });
    if (state.view === "unified") renderUnifiedView();
    else if (state.view === "directory") renderDirectoryView();
    else loadAndRenderSource(state.view);
  }

  function populateApiModal() {
    var list = document.getElementById("api-endpoints-list");
    list.innerHTML = "";
    if (!state.manifest) return;

    var items = [
      { label: "Manifest", path: "/api/v1/manifest.json" },
      { label: "Deduplicated 4-Pillar Composite", path: "/api/v1/unified_models.json" },
      { label: "Skipped / External Directory", path: "/api/v1/external_sources.json" }
    ];
    (state.manifest.sources || []).forEach(function (s) {
      items.push({ label: state.lang === "zh" ? s.name_zh : s.name, path: s.endpoint });
    });

    items.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "api-row";
      var left = document.createElement("div");
      left.innerHTML = "<strong></strong><br/><code></code>";
      left.querySelector("strong").textContent = item.label;
      var urlStr = fullUrl(item.path);
      left.querySelector("code").textContent = urlStr;

      var copyBtn = document.createElement("button");
      copyBtn.className = "btn-mini";
      copyBtn.type = "button";
      copyBtn.textContent = t("copyBtn");
      copyBtn.addEventListener("click", function () { copyText(urlStr, copyBtn); });

      row.appendChild(left);
      row.appendChild(copyBtn);
      list.appendChild(row);
    });
  }

  function mountSourceTabs() {
    var mount = document.getElementById("source-tabs-mount");
    mount.innerHTML = "";
    ((state.manifest && state.manifest.sources) || []).forEach(function (s) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-btn";
      btn.setAttribute("data-view", s.id);
      btn.textContent = state.lang === "zh" ? s.name_zh : s.name;
      btn.addEventListener("click", function () {
        state.view = s.id;
        renderActiveView();
      });
      mount.appendChild(btn);
    });
  }

  function initEvents() {
    document.querySelectorAll(".view-tabs > .tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = btn.getAttribute("data-view");
        renderActiveView();
      });
    });

    document.getElementById("search-input").addEventListener("input", function (e) {
      state.search = e.target.value || "";
      renderActiveView();
    });

    document.getElementById("provider-select").addEventListener("change", function (e) {
      state.provider = e.target.value || "all";
      renderActiveView();
    });

    document.getElementById("btn-lang").addEventListener("click", function () {
      state.lang = state.lang === "zh" ? "en" : "zh";
      localStorage.setItem("lb_lang", state.lang);
      localStorage.setItem("zhuye-language", state.lang);
      applyStaticI18n();
      mountSourceTabs();
      populateApiModal();
      renderActiveView();
    });

    document.getElementById("btn-theme").addEventListener("click", function () {
      var html = document.documentElement;
      var cur = html.getAttribute("data-theme") || "auto";
      var effective = cur === "auto" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : cur;
      var next = effective === "dark" ? "light" : "dark";
      html.setAttribute("data-theme", next);
      localStorage.setItem("lb_theme", next);
      localStorage.setItem("zhuye-theme", next);
    });

    document.getElementById("btn-copy-current").addEventListener("click", function (e) {
      var rel = document.getElementById("current-json-url").textContent;
      copyText(rel, e.currentTarget);
    });

    var modal = document.getElementById("api-modal");
    var apiDrawer = document.getElementById("btn-api-drawer");
    apiDrawer.addEventListener("click", function () {
      populateApiModal();
      modal.showModal();
    });
    document.getElementById("btn-close-modal").addEventListener("click", function () {
      modal.close();
    });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) modal.close();
    });
    modal.addEventListener("close", function () {
      apiDrawer.focus();
    });
  }

  function bootstrap() {
    var savedTheme = localStorage.getItem("zhuye-theme") || localStorage.getItem("lb_theme");
    if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

    applyStaticI18n();
    initEvents();

    Promise.all([
      window.LeaderboardData.fetchJson("/api/v1/manifest.json"),
      window.LeaderboardData.fetchJson("/api/v1/unified_models.json")
    ]).then(function (res) {
      state.manifest = res[0];
      state.unified = res[1];

      var pCount = state.manifest.primary_composite_sources || 0;
      var totalCount = state.manifest.total_redistributable_sources || 0;
      document.getElementById("kpi-sources-count").textContent =
        pCount + " + " + (totalCount - pCount);

      var mTotal = state.unified.model_count || 0;
      var mRanked = state.unified.ranked_composite_count || 0;
      document.getElementById("kpi-models-count").textContent =
        mTotal + " (" + mRanked + ")";

      document.getElementById("kpi-last-sync").textContent = (
        state.manifest.generated_at || "—"
      ).replace("T", " ").replace("+00:00", "Z");

      mountSourceTabs();
      renderActiveView();
    }).catch(function () {
      var notice = document.getElementById("data-error");
      notice.classList.remove("hidden");
      notice.textContent = state.lang === "zh" ? "数据暂时无法加载，请稍后重试。" : "Data could not be loaded. Please try again later.";
    });
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
