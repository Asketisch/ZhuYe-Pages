const BASE = '/assets/providers/';

const NAME_RULES: ReadonlyArray<readonly [RegExp, string]> = [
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
  [/^(?:[\w.+-]+\/)?(?:gpt[-\s]\d|chatgpt\b)/i, 'openai'],
  [/^(?:[\w.+-]+\/)?phi[-\s]?\d/i, 'microsoft-color'],
  [/^(?:[\w.+-]+\/)?step[-\s]?\d/i, 'stepfun-color'],
  [/^(?:[\w.+-]+\/)?spark\b/i, 'spark-color'],
];

const PROVIDER_RULES: ReadonlyArray<readonly [RegExp, string]> = [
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
  [/minimax/i, 'minimax-color'],
];

export function keyFor(provider: unknown, name: unknown): string | null {
  const model = String(name || '').trim();
  const company = String(provider || '');
  for (const [pattern, key] of NAME_RULES) {
    if (pattern.test(model)) return key;
  }
  for (const [pattern, key] of PROVIDER_RULES) {
    if (pattern.test(company)) return key;
  }
  return null;
}

export function url(key: string): string {
  return `${BASE}${key}.svg`;
}

export function keys(): string[] {
  return [...NAME_RULES, ...PROVIDER_RULES].map((rule) => rule[1]);
}

export function chip(doc: Document | undefined, provider: unknown, name: unknown): HTMLSpanElement | null {
  const key = keyFor(provider, name);
  if (!key || typeof doc === 'undefined') return null;
  const wrap = doc.createElement('span');
  wrap.className = 'provider-chip';
  const img = doc.createElement('img');
  img.setAttribute('src', url(key));
  img.setAttribute('width', '16');
  img.setAttribute('height', '16');
  img.setAttribute('alt', '');
  img.setAttribute('loading', 'lazy');
  img.setAttribute('decoding', 'async');
  wrap.appendChild(img);
  return wrap;
}
