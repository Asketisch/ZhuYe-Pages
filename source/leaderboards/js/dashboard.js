(function () {
  'use strict';
  var root = (window.__SITE_ROOT__ || '/').replace(/\/$/, '');
  var data = { models: [], plans: [], sources: [], kind: 'chat' };
  var lang = localStorage.getItem('zhuye-language') || localStorage.getItem('lb_lang') || ((navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en');
  var copy = {
    zh: {backHome:'← 返回烛夜首页',heroTitle:'把模型选择，<br>变得清晰一点。',heroCopy:'从综合能力到调用成本，用数据找到适合你的 AI 模型。',explore:'探索排行榜 ↘',overview:'数据概览',insights:'能力与价格，一起看',insightsDesc:'越靠左价格越低，越靠上综合能力越强。连线标出各价位的最优选择。',chartTitle:'能力 / 调用成本',frontier:'最优选择线',ratio:'输入比例',chartNote:'费用按每百万 token 的输入与输出价格加权估算，横轴按 log(1+费用) 展示，并非单次任务成本。仅展示有正式综合排名及完整价格的模型。',topModels:'综合能力 TOP 10',allModels:'查看完整排行榜 ↗',method:'综合分为多源相对评分，至少覆盖两个评测支柱才参与正式排名；不同覆盖范围可能影响可比性。',plans:'按预算比较订阅',plansDesc:'在相同月费档位里查看模型和套餐。用量限制与实际价格请以来源为准。',chat:'聊天',coding:'编程',other:'待分类',budget:'月费预算',allTiers:'全部档位',free:'免费',unknown:'价格未公开',plansNote:'数据源仅提供部分模型的低成本套餐记录，并非完整套餐目录；分类根据套餐名称推断。美元月费为上游折算值，部分套餐可能按年计费，换算依据不详；模型分数按归一化名称匹配，可能合并不同配置。',details:'查看完整数据',unavailable:'暂无可比较数据',limit:'用量及限制：未公开',perMonth:'/ 月',old:'部分数据源不可用或沿用旧数据',source:'来源',score:'综合能力',cost:'估算美元 / 百万 token',noRank:'暂无正式排名',original:'原价',sample:'样本日期',estimatedTokens:'上游估算每月用量',sourceDetails:'查看来源说明'},
    en: {backHome:'← Back to ZhuYe',heroTitle:'Choose models<br>with clarity.',heroCopy:'From capability to cost, find the right AI model with data.',explore:'Explore leaderboards ↘',overview:'Overview',insights:'Capability meets cost',insightsDesc:'Lower cost is left; higher capability is up. The line highlights the best available choices.',chartTitle:'Capability / API cost',frontier:'Best for the price',ratio:'Input share',chartNote:'Estimated cost per million tokens, weighted by input and output prices; the horizontal axis uses log(1+cost). This is not cost per task. Only ranked models with both prices are shown.',topModels:'Capability TOP 10',allModels:'Explore all models ↗',method:'The composite is a relative multi-source score. A model needs at least two evaluation pillars to be ranked; coverage varies.',plans:'Compare plans by budget',plansDesc:'Compare models and plans in the same monthly price bracket. Check the source for actual prices and limits.',chat:'Chat',coding:'Coding',other:'Unclassified',budget:'Monthly budget',allTiers:'All brackets',free:'Free',unknown:'Price not disclosed',plansNote:'The source provides a subset of low-cost model-plan records, not a complete directory; categories are inferred from plan names, and monthly USD values are source estimates; some plans may be billed annually and the conversion basis is undisclosed. Scores match normalized names and may combine variants.',details:'Explore the data',unavailable:'No comparable data available',limit:'Usage and limits: not disclosed',perMonth:'/ month',old:'Some sources are unavailable or use an older snapshot',source:'Source',score:'Capability',cost:'Estimated USD / million tokens',noRank:'No ranked models yet',original:'Original price',sample:'Sample date',estimatedTokens:'Source-estimated monthly tokens',sourceDetails:'Source details'}
  };
  function t(key) { return copy[lang][key] || key; }
  function el(tag, className, value) { var e = document.createElement(tag); if (className) e.className = className; if (value != null) e.textContent = value; return e; }
  function clear(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function translate() {
    document.querySelectorAll('[data-dash]').forEach(function (e) {
      var key = e.getAttribute('data-dash');
      if (key === 'heroTitle') e.innerHTML = t(key); else e.textContent = t(key);
    });
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    var home = new URL(window.__ZHUYE_HOME__ || 'https://zhuye.info/', window.location.href);
    document.getElementById('return-home').href = lang === 'en' ? new URL('en/', home).href : home.href;
  }
  function validNumber(n) { return typeof n === 'number' && Number.isFinite(n); }
  function ranked() { return data.models.filter(function (m) { return m.composite_rank != null && validNumber(m.composite_score); }).sort(function(a,b) { return a.composite_rank-b.composite_rank; }); }
  function drawTop() {
    var mount = document.getElementById('top-models'); clear(mount);
    var items = ranked().slice(0,10);
    if (!items.length) { mount.appendChild(el('p','dashboard-empty',t('noRank'))); return; }
    items.forEach(function (m, i) {
      var row = el('div','top-row'); var rank = el('span','top-rank',String(i+1).padStart(2,'0'));
      var name = el('div','top-name'); var icon = window.ProviderIcons.chip(document, m.provider, m.display_name);
      var text = el('span','top-text');
      text.appendChild(el('strong','',m.display_name)); text.appendChild(el('small','',m.provider || '—'));
      if (icon) name.appendChild(icon);
      name.appendChild(text);
      row.appendChild(rank); row.appendChild(name); row.appendChild(el('strong','top-score',m.composite_score.toFixed(1))); mount.appendChild(row);
    });
  }
  function svgEl(tag, attrs, title) { var e = document.createElementNS('http://www.w3.org/2000/svg',tag); Object.keys(attrs || {}).forEach(function(k) { e.setAttribute(k,attrs[k]); }); if (title) { var tip = document.createElementNS('http://www.w3.org/2000/svg','title'); tip.textContent = title; e.appendChild(tip); } return e; }
  var PROVIDER_COLORS = [
    [/anthropic|claude/i, '#D97757'],
    [/openai|chatgpt|\bgpt\b/i, '#10A37F'],
    [/google|gemini/i, '#4285F4'],
    [/deepseek/i, '#4D6BFE'],
    [/alibaba|qwen/i, '#FF6A00'],
    [/moonshot|kimi/i, '#1E88E5'],
    [/zhipu|glm|chatglm/i, '#3B82F6'],
    [/meta|\bllama\b/i, '#0668E1'],
    [/mistral|mixtral/i, '#FA520F'],
    [/\bxai\b|grok/i, '#9CA3AF'],
    [/baidu|ernie/i, '#2932E1'],
    [/amazon|nova/i, '#FF9900'],
    [/microsoft|\bphi\b/i, '#0067B8']
  ];
  function providerStyle(provider) {
    var name = String(provider || '');
    var color = '#66717D';
    for (var i = 0; i < PROVIDER_COLORS.length; i++) { if (PROVIDER_COLORS[i][0].test(name)) { color = PROVIDER_COLORS[i][1]; break; } }
    return { letter: (name.charAt(0) || '?').toUpperCase(), color: color };
  }
  function tipText(p) {
    var e = p.m.economics || {};
    return p.m.display_name + ' · ' + p.score.toFixed(1) + ' · $' + p.cost.toFixed(3) + ' · input: ' + (e.input_price_source || '—') + ' · output: ' + (e.output_price_source || '—');
  }
  function drawChart() {
    var mount = document.getElementById('cost-chart'); clear(mount);
    var frontierList = document.getElementById('frontier-list'); clear(frontierList);
    var ratio = Number(document.getElementById('input-ratio').value)/100;
    document.getElementById('ratio-value').textContent = Math.round(ratio*100)+'% / '+Math.round((1-ratio)*100)+'%';
    var pts = ranked().filter(function(m) { var e=m.economics||{}; return validNumber(e.input_usd_1m) && validNumber(e.output_usd_1m) && e.input_usd_1m>=0 && e.output_usd_1m>=0; }).map(function(m) { var e=m.economics; return {m:m, cost:window.LeaderboardMath.cost(e.input_usd_1m,e.output_usd_1m,ratio), score:m.composite_score}; }).sort(function(a,b) { return a.cost-b.cost || b.score-a.score; });
    if (!pts.length) { mount.appendChild(el('p','dashboard-empty',t('unavailable'))); return; }
    var width=760, height=370, left=55, right=25, top=20, bottom=55;
    var maxCost=Math.max.apply(null,pts.map(function(p){return p.cost;}));
    var scores=pts.map(function(p){return p.score;}); var minScore=Math.max(0,Math.floor(Math.min.apply(null,scores)/10)*10-10); var maxScore=Math.min(100,Math.ceil(Math.max.apply(null,scores)/10)*10+10); if (maxScore===minScore) maxScore=minScore+1;
    function px(c) { return left+(Math.log1p(c)/Math.log1p(maxCost || 1))*(width-left-right); }
    function py(s) { return top+(maxScore-s)/(maxScore-minScore)*(height-top-bottom); }
    var svg=svgEl('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':t('score')+' / '+t('cost')});
    for(var i=0;i<=4;i++) { var y=top+i*(height-top-bottom)/4; svg.appendChild(svgEl('line',{x1:left,y1:y,x2:width-right,y2:y,class:'chart-grid'})); var label=svgEl('text',{x:left-10,y:y+4,'text-anchor':'end',class:'chart-tick'}); label.textContent=(maxScore-i*(maxScore-minScore)/4).toFixed(0); svg.appendChild(label); }
    [0,0.25,0.5,0.75,1].forEach(function(f){ var value=Math.expm1(Math.log1p(maxCost||1)*f); var x=left+f*(width-left-right); var txt=svgEl('text',{x:x,y:height-bottom+23,'text-anchor':'middle',class:'chart-tick'}); txt.textContent='$'+(value<1?value.toFixed(2):value.toFixed(1)); svg.appendChild(txt); });
    var line=[]; var bestPoints=window.LeaderboardMath.frontier(pts);
    bestPoints.forEach(function(p){p.frontier=true;line.push(px(p.cost)+','+py(p.score));});
    if(line.length>1) svg.appendChild(svgEl('polyline',{points:line.join(' '),class:'frontier-line'}));
    var tip=el('div','chart-tip'); tip.hidden=true; mount.appendChild(tip);
    function showTip(p, target) {
      var e=p.m.economics||{};
      clear(tip); tip.appendChild(el('strong','',p.m.display_name));
      tip.appendChild(el('span','',p.score.toFixed(1)+' · $'+p.cost.toFixed(3)));
      tip.appendChild(el('small','',t('source')+': '+(e.input_price_source||'—')+' / '+(e.output_price_source||'—')));
      tip.hidden=false;
      var box=mount.getBoundingClientRect(), rect=target.getBoundingClientRect();
      var x=rect.left-box.left+rect.width/2+10, y=rect.top-box.top-10;
      if (x+tip.offsetWidth>box.width-4) x=rect.left-box.left-rect.width/2-tip.offsetWidth-10;
      if (x<4) x=4;
      if (y+tip.offsetHeight>box.height-4) y=box.height-4-tip.offsetHeight;
      if (y<4) y=4;
      tip.style.left=x+'px'; tip.style.top=y+'px';
    }
    function hideTip() { tip.hidden=true; }
    function bindTip(node, p) {
      node.addEventListener('mouseenter',function(){showTip(p,node);});
      node.addEventListener('mouseleave',hideTip);
      node.addEventListener('focus',function(){showTip(p,node);});
      node.addEventListener('blur',hideTip);
    }
    var placedLabels=[];
    pts.forEach(function(p) {
      if (!p.frontier) {
        var c=svgEl('circle',{cx:px(p.cost),cy:py(p.score),r:3.5,class:'chart-point',tabindex:'0'});
        bindTip(c,p); svg.appendChild(c); return;
      }
      var style=providerStyle(p.m.provider);
      var iconKey=window.ProviderIcons.keyFor(p.m.provider,p.m.display_name);
      var x=px(p.cost), y=py(p.score);
      var g=svgEl('g',{class:'chart-icon',tabindex:'0',role:'img','aria-label':tipText(p),transform:'translate('+x+' '+y+')'});
      if (iconKey) {
        // 品牌标放在白色圆角底片上，彩色与单色图标在深浅主题下都看得清。
        g.appendChild(svgEl('rect',{x:-9,y:-9,width:18,height:18,rx:5,class:'chart-chip'}));
        g.appendChild(svgEl('image',{href:window.ProviderIcons.url(iconKey),x:-6.5,y:-6.5,width:13,height:13}));
      } else {
        g.appendChild(svgEl('rect',{x:-7,y:-7,width:14,height:14,rx:3.5,fill:style.color}));
        var letter=svgEl('text',{x:0,y:3,'text-anchor':'middle'}); letter.textContent=style.letter; g.appendChild(letter);
      }
      var anchorStart=x<=width-150;
      var labelY=y+3;
      var side=anchorStart?1:-1;
      for(var i=0;i<placedLabels.length;i++){ if (Math.abs(placedLabels[i].y-labelY)<12 && placedLabels[i].side===side) labelY=placedLabels[i].y+12; }
      placedLabels.push({y:labelY,side:side});
      var label=svgEl('text',{class:'chart-label',x:side*11,y:labelY,'text-anchor':anchorStart?'start':'end'});
      label.textContent=p.m.display_name;
      g.appendChild(label);
      bindTip(g,p); svg.appendChild(g);
    });
    var xaxis=svgEl('text',{x:(left+width-right)/2,y:height-4,'text-anchor':'middle',class:'chart-axis'}); xaxis.textContent=t('cost'); svg.appendChild(xaxis); mount.appendChild(svg);
    pts.filter(function(p){return p.frontier;}).forEach(function(p){
      var item=el('div','frontier-item'), name=el('div','frontier-name'), style=providerStyle(p.m.provider), e=p.m.economics||{};
      var badge=window.ProviderIcons.chip(document,p.m.provider,p.m.display_name);
      if (!badge) { badge=el('span','frontier-badge',style.letter); badge.style.background=style.color; }
      var text=el('span','frontier-text');
      text.appendChild(el('strong','',p.m.display_name));
      text.appendChild(el('small','',t('source')+': '+(e.input_price_source||'—')+' / '+(e.output_price_source||'—')));
      name.appendChild(badge); name.appendChild(text);
      item.appendChild(name); item.appendChild(el('span','',p.score.toFixed(1)+' · $'+p.cost.toFixed(3)));
      frontierList.appendChild(item);
    });
  }
  function typeOfPlan(name) {
    if (/\bapi\b/i.test(name)) return 'api';
    if (/chatgpt|claude (pro|max)|google ai (pro|ultra)/i.test(name)) return 'chat';
    if (/coding|code\b|cursor|devin|droid/i.test(name)) return 'coding';
    return 'other';
  }
  function tierOf(price) { return window.LeaderboardMath.tier(price); }
  function drawPlans() {
    var mount=document.getElementById('plan-results'); clear(mount); var tier=document.getElementById('plan-tier').value;
    var records=data.plans.filter(function(p){var m=p.metrics||{},name=m.best_plan||''; return name && m.billing !== 'metered' && typeOfPlan(name)===data.kind && (tier==='all'||tier===tierOf(m.plan_monthly_usd));});
    if (!records.length) { mount.appendChild(el('p','dashboard-empty',t('unavailable'))); return; }
    records.sort(function(a,b) {var x=(a.metrics||{}).plan_monthly_usd, y=(b.metrics||{}).plan_monthly_usd; return (validNumber(x)?x:Infinity)-(validNumber(y)?y:Infinity);});
    records.forEach(function(p){
      var m=p.metrics||{},row=el('div','plan-row'),main=el('div','plan-main'),text=el('div','plan-text');
      var icon=window.ProviderIcons.chip(document,p.provider,p.model_name);
      if (icon) main.appendChild(icon);
      text.appendChild(el('strong','',m.best_plan));
      var match=ranked().find(function(model){return model.canonical_id===p.canonical_id;});
      text.appendChild(el('span','',p.model_name+(match?' · '+t('score')+' '+match.composite_score.toFixed(1):'')));
      main.appendChild(text);
      var info=el('div','plan-info');
      info.appendChild(el('strong','',validNumber(m.plan_monthly_usd)?'$'+m.plan_monthly_usd.toFixed(2)+' '+t('perMonth'):t('unknown')));
      if (validNumber(m.original_price) && m.original_currency) info.appendChild(el('small','',t('original')+': '+m.original_currency+' '+m.original_price));
      if(m.data_date) info.appendChild(el('small','',t('sample')+': '+m.data_date));
      if(validNumber(m.estimated_monthly_tokens)) info.appendChild(el('small','',t('estimatedTokens')+': '+Math.round(m.estimated_monthly_tokens).toLocaleString()));
      info.appendChild(el('small','',t('limit')));
      if(m.price_source) { var details=el('details','plan-source'); details.appendChild(el('summary','',t('sourceDetails'))); details.appendChild(el('small','',((lang==='en' && m.price_source_en)||m.price_source))); info.appendChild(details); }
      row.appendChild(main);row.appendChild(info);mount.appendChild(row);
    });
  }
  function showStale() {
    var stale=data.sources.filter(function(s){return s.status==='stale'||s.status==='error'||s.status==='empty';});
    var existing=document.getElementById('source-health'); if(existing) existing.remove(); if(!stale.length)return;
    var notice=el('p','source-health'); notice.id='source-health'; notice.textContent=t('old')+': '+stale.map(function(s){return (lang==='zh'?s.name_zh:s.name)+' ('+(s.status==='stale' ? (s.fetched_at||'—') : (lang==='zh'?'无可用数据':'no data'))+')';}).join(' · '); document.getElementById('status-strip').after(notice);
  }
  function render(){translate();drawTop();drawChart();drawPlans();showStale();}
  document.addEventListener('DOMContentLoaded',function(){
    document.getElementById('input-ratio').addEventListener('input',drawChart);
    document.getElementById('plan-tier').addEventListener('change',drawPlans);
    document.getElementById('plan-types').addEventListener('click',function(e){var button=e.target.closest('button[data-kind]');if(!button)return;data.kind=button.dataset.kind;document.querySelectorAll('#plan-types button').forEach(function(b){b.classList.toggle('active',b===button);});drawPlans();});
    document.getElementById('btn-lang').addEventListener('click',function(){lang=localStorage.getItem('zhuye-language')||localStorage.getItem('lb_lang')||'zh';render();});
    Promise.all([window.LeaderboardData.fetchJson('/api/v1/unified_models.json'),window.LeaderboardData.fetchJson('/api/v1/sources/tokenews_plans.json').catch(function(){return {entries:[]};}),window.LeaderboardData.fetchJson('/api/v1/manifest.json').catch(function(){return {sources:[]};})]).then(function(res){data.models=res[0].models||[];data.plans=res[1].entries||[];data.sources=res[2].sources||[];render();}).catch(function(){render();});
    translate();
  });
})();
