const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { JSDOM } = require('jsdom');
const icons = require('../source/leaderboards/js/provider-icons.js');

const iconDir = path.join(__dirname, '../source/assets/providers');
const iconFiles = new Set(fs.readdirSync(iconDir));

test('产品标识优先于公司标识，且只认名字开头的标识', () => {
  const cases = [
    ['Anthropic', 'Claude Opus 5.5', 'claude-color'],
    ['Google', 'Gemini 4 Neon', 'gemini-color'],
    ['Google', 'Gemma 4 31B', 'google-color'],
    ['Alibaba / Qwen', 'Qwen4 Max', 'qwen-color'],
    ['other', 'Nemotron 3 Ultra', 'nvidia-color'],
    ['SpaceXAI', 'Grok 4.5', 'grok'],
    ['Moonshot AI', 'Kimi K3.1 Pro', 'kimi'],
    ['Zhipu AI', 'GLM-5.4 (Max)', 'zhipu-color'],
    ['Zhipu AI', 'ChatGLM3 6B', 'chatglm-color'],
    ['Tencent', 'Hy4', 'hunyuan-color'],
    ['Baidu', 'ERNIE 5.1', 'wenxin-color'],
    ['Meituan', 'LongCat-Flash-Chat', 'longcat'],
    ['iFlytek', 'Spark-X2.6', 'spark-color'],
    ['SparkLLM', 'Spark-X2.6-4B', 'spark-color'],
    ['Xiaomi', 'MiMo-V2.6-Pro', 'xiaomimimo'],
    ['01.AI', 'Yi Lightning', 'yi'],
    ['Microsoft', 'Phi-4', 'microsoft-color'],
    ['StepFun', 'Step 5 Preview', 'stepfun-color'],
    ['Mistral', 'Ministral 8B (2410)', 'mistral-color'],
    ['Cohere', 'Command A (03-2025)', 'cohere-color'],
    ['OpenAI', 'GPT-6.2 Astra', 'openai'],
    ['OpenAI', 'o3', 'openai'],
  ];
  for (const [provider, name, key] of cases) {
    assert.equal(icons.keyFor(provider, name), key, `${provider} / ${name}`);
  }
});

test('借别家基座的模型、没有图标的厂商都留给字母徽标', () => {
  const cases = [
    ['Meta', 'Muse Spark 1.3'],
    ['Meta', 'Muse Wonder'],
    ['llava', 'LLaVA-OneVision Qwen2 72B OV'],
    ['Other', 'GPT4All 13B Snoozy'],
    ['Amazon', 'Nova 2 Lite'],
    ['IBM', 'Granite 4.2 8B'],
    ['Ant Group', 'Ling 3.1 Flash'],
    ['ByteDance', 'Seed2.1 Pro Preview'],
    ['AllenAI', 'Olmo 3 32B Think'],
    ['opengvlab', 'InternVL2 26B'],
    ['Acme Labs', 'Sparkle One'],
    ['', ''],
  ];
  for (const [provider, name] of cases) {
    assert.equal(icons.keyFor(provider, name), null, `${provider} / ${name}`);
  }
});

test('映射用到的每个图标都镜像进了 source/assets/providers', () => {
  const keys = [...new Set(icons.keys())];
  assert.ok(keys.length >= 20);
  for (const key of keys) {
    assert.ok(iconFiles.has(`${key}.svg`), `缺少 ${key}.svg`);
    assert.equal(icons.url(key), `../assets/providers/${key}.svg`);
  }
});

test('chip 渲染成装饰性的白色底片，认不出品牌时返回 null', () => {
  const { document } = new JSDOM('').window;
  const chip = icons.chip(document, 'OpenAI', 'GPT-6 Astra');
  assert.equal(chip.className, 'provider-chip');
  const img = chip.querySelector('img');
  assert.equal(img.getAttribute('src'), '../assets/providers/openai.svg');
  assert.equal(img.getAttribute('alt'), '');
  assert.equal(img.getAttribute('width'), '16');
  assert.equal(icons.chip(document, 'Meta', 'Muse Wonder'), null);
});

test('首页跑马灯用镜像的品牌图标，不再有自造符号', () => {
  const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/home.ejs'), 'utf8');
  const output = ejs.render(template, {
    page: { lang: 'zh-CN' },
    site: { data: { testimonials: [], downloads: {}, highlights: { sections: [{ id: 'models', layout: 'feature', images: [], zh: { title: 't', lead: 'l' } }] } } },
    url_for: (path) => '/' + path,
    partial: () => '',
  });
  const used = [...new Set([...output.matchAll(/assets\/providers\/([^"'<>]+\.svg)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(used, ['claude-color.svg', 'deepseek-color.svg', 'gemini-color.svg', 'kimi.svg', 'openai.svg', 'qwen-color.svg']);
  for (const file of used) assert.ok(iconFiles.has(file), file);
  assert.doesNotMatch(output, /night-marquee-item[^>]*><i>/);
  assert.match(output, /class="night-sr"/);
});