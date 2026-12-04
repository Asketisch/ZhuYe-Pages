(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProviderIcons = factory();
}(this, function () {
  'use strict';
  // 品牌图标镜像自 ZhuYe-Desktop 的供应商图标集，文件在 assets/providers/。
  // 榜单的 provider 是模型的研发方，先看模型名开头是不是产品标识（Claude、Gemini、Kimi），
  // 再按 provider 认公司；两步都对不上就返回 null，由调用处沿用字母徽标。
  var BASE = '../assets/providers/';

  // 只认名字开头的标识，并允许带 "厂商/" 前缀。“LLaVA-OneVision Qwen2” 这类
  // 借用别家基座的模型不会因此被认成 Qwen。
  var NAME_RULES = [
    [/^(?:[\w.+-]+\/)?claude/i, 'claude-color'],
    [/^(?:[\w.+-]+\/)?gemini/i, 'gemini-color'],
    [/^(?:[\w.+-]+\/)?kimi/i, 'kimi'],
    [/^(?:[\w.+-]+\/)?(?:qwen|qwq|qvq)/i, 'qwen-color'],
    [/^(?:[\w.+-]+\/)?deepseek/i, 'deepseek-color'],
    [/^(?:[\w.+-]+\/)?chatglm/i, 'chatglm-color'],
    [/^(?:[\w.+-]+\/)?glm/i, 'zhipu-color'],
    [/^(?:[\w.+-]+\/)?grok/i, 'grok'],
    [/^(?:[\w.+-]+\/)?(?:mistral|mixtral|codestral|magistral)/i, 'mistral-color'],
    [/^(?:[\w.+-]+\/)?(?:nvidia|nemotron)/i, 'nvidia-color'],
    [/^(?:[\w.+-]+\/)?minimax/i, 'minimax-color'],
    [/^(?:[\w.+-]+\/)?hunyuan/i, 'hunyuan-color'],
    [/^(?:[\w.+-]+\/)?ernie/i, 'wenxin-color'],
    [/^(?:[\w.+-]+\/)?longcat/i, 'longcat'],
    [/^(?:[\w.+-]+\/)?mimo/i, 'xiaomimimo'],
    [/^(?:[\w.+-]+\/)?internlm/i, 'internlm-color'],
    [/^(?:[\w.+-]+\/)?yi\b/i, 'yi'],
    // 分隔符是必须的：GPT4All 是 Nomic 的模型，不能因为前缀像 GPT 就认成 OpenAI。
    [/^(?:[\w.+-]+\/)?(?:gpt[-\s]\d|chatgpt\b)/i, 'openai'],
    [/^(?:[\w.+-]+\/)?phi[-\s]?\d/i, 'microsoft-color'],
    [/^(?:[\w.+-]+\/)?step[-\s]?\d/i, 'stepfun-color'],
    [/^(?:[\w.+-]+\/)?spark\b/i, 'spark-color']
  ];

  // provider 里的公司名。顺序敏感，特异词在前。
  var PROVIDER_RULES = [
    [/anthropic/i, 'anthropic'],
    [/openai/i, 'openai'],
    [/alibaba|dashscope|bailian|qwen|tongyi|通义/i, 'qwen-color'],
    [/moonshot/i, 'moonshot'],
    [/bigmodel|zhipu|智谱/i, 'zhipu-color'],
    [/z\.ai|\bzai\b/i, 'zai'],
    [/xai|x\.ai/i, 'xai'],
    [/google|deepmind/i, 'google-color'],
    [/nvidia/i, 'nvidia-color'],
    [/tencent|hunyuan/i, 'hunyuan-color'],
    [/xiaomi/i, 'xiaomimimo'],
    [/stepfun|阶跃/i, 'stepfun-color'],
    [/baidu|wenxin|文心/i, 'wenxin-color'],
    [/meituan/i, 'longcat'],
    [/iflytek|sparkllm|xfyun|讯飞/i, 'spark-color'],
    [/01\.ai|lingyi|零一/i, 'yi'],
    [/microsoft/i, 'microsoft-color'],
    [/mistral/i, 'mistral-color'],
    [/cohere/i, 'cohere-color'],
    [/perplexity/i, 'perplexity-color'],
    [/deepseek/i, 'deepseek-color'],
    [/minimax/i, 'minimax-color']
  ];

  function keyFor(provider, name) {
    var model = String(name || '').trim();
    var company = String(provider || '');
    for (var i = 0; i < NAME_RULES.length; i++) {
      if (NAME_RULES[i][0].test(model)) return NAME_RULES[i][1];
    }
    for (var j = 0; j < PROVIDER_RULES.length; j++) {
      if (PROVIDER_RULES[j][0].test(company)) return PROVIDER_RULES[j][1];
    }
    return null;
  }

  function url(key) { return BASE + key + '.svg'; }

  function keys() {
    return NAME_RULES.concat(PROVIDER_RULES).map(function (rule) { return rule[1]; });
  }

  // 榜单各处共用的小底片：白色圆角方块里放品牌标。彩色和单色图标都放在白底上，
  // 深色主题下纯黑的 OpenAI、StepFun 标识才看得见。图标只是装饰，名称仍在旁边的文字里。
  function chip(document, provider, name) {
    var key = keyFor(provider, name);
    if (!key || typeof document === 'undefined') return null;
    var wrap = document.createElement('span');
    wrap.className = 'provider-chip';
    var img = document.createElement('img');
    img.setAttribute('src', url(key));
    img.setAttribute('width', '16');
    img.setAttribute('height', '16');
    img.setAttribute('alt', '');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    wrap.appendChild(img);
    return wrap;
  }

  return { keyFor: keyFor, url: url, keys: keys, chip: chip };
}));
