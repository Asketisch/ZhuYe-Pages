const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../themes/zhuye/source/js/site.js'), 'utf8');

test('language preference and switch retain the current query and anchor', () => {
  const lang = { href: 'https://zhuye.info/en/', dataset: { language: 'en' }, addEventListener() {} };
  let redirected;
  const location = {
    href: 'https://zhuye.info/?from=docs#download', pathname: '/', search: '?from=docs', hash: '#download',
    replace(value) { redirected = value; },
  };
  const document = {
    documentElement: { lang: 'zh-CN', dataset: {} },
    querySelector(selector) {
      if (selector === '[data-language]') return lang;
      if (selector === '.brand') return { getAttribute: () => '/' };
      return null;
    },
  };
  vm.runInNewContext(source, { document, location, URL, localStorage: { getItem: () => 'en' } });
  assert.equal(lang.href, 'https://zhuye.info/en/?from=docs#download');
  assert.equal(redirected, lang.href);
});

test('desktop download actions lead to the corresponding language homepage', () => {
  const ejs = require('ejs');
  const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/product.ejs'), 'utf8');
  const product = { steps: [], features: [], name: 'Desktop', label: '', title: '', intro: '', imageAlt: '', imageCaption: '', example: '', prompt: '', result: '', start: '', startText: '', url: '#', link: '' };
  for (const [lang, expected] of [['zh-CN', '/#download'], ['en', '/en/#download']]) {
    const output = ejs.render(template, {
      page: { lang, product: 'desktop' },
      site: { data: { products: { desktop: { zh: product, en: product } }, product_examples: { desktop: 'build' } } },
      url_for: (path) => '/' + path, partial: () => '',
    });
    assert.ok(output.includes(`href="${expected}"`), `${lang} should link to ${expected}`);
  }
});

test('engine page renders the original runtime connection map', () => {
  const ejs = require('ejs');
  const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/product.ejs'), 'utf8');
  const product = { steps: [], features: [], name: 'ZhuYe', label: '', title: '', intro: '', example: '', prompt: '', result: '', start: '', startText: '', url: '#', link: '' };
  const partialCalls = [];
  const output = ejs.render(template, {
    page: { lang: 'zh-CN', product: 'engine' },
    site: { data: { products: { engine: { zh: product } }, product_examples: { python: '', typescript: '', rust: '' } } },
    url_for: (path) => '/' + path,
    partial: (name) => { partialCalls.push(name); return '<figure class="family-map">runtime map</figure>'; },
  });
  assert.deepEqual(partialCalls, ['_partial/family-map', '_partial/epigraph']);
  const mapIndex = output.indexOf('<figure class="family-map">runtime map</figure>');
  const flowIndex = output.indexOf('<figure class="product-runtime-flow">');
  assert.ok(mapIndex > -1);
  assert.ok(flowIndex > mapIndex);
});

test('bug report link points to the issues page of the current repository', () => {
  const ejs = require('ejs');
  const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/layout.ejs'), 'utf8');
  const render = (page) => ejs.render(template, {
    page, site: {}, config: {}, body: '', url_for: (path) => '/' + path,
  });
  const repos = [
    [{ lang: 'zh-CN' }, 'ZhuYe'],
    [{ lang: 'zh-CN', section: 'sponsors' }, 'ZhuYe'],
    [{ lang: 'zh-CN', product: 'engine' }, 'ZhuYe'],
    [{ lang: 'zh-CN', product: 'cli' }, 'ZhuYe-CLI'],
    [{ lang: 'zh-CN', product: 'desktop' }, 'ZhuYe-Desktop'],
  ];
  for (const [page, repo] of repos) {
    const output = render(page);
    assert.ok(
      output.includes(`href="https://github.com/Asketisch/${repo}/issues"`),
      `${repo} should link its bug report to its own issues page`,
    );
  }
  // 顶栏按站点语言给出中英文文案，页脚也提供同一个入口。
  assert.match(render({ lang: 'zh-CN' }), /报告 Bug/);
  assert.match(render({ lang: 'en' }), /Report a bug/);
});
