const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const ejs = require('ejs');
const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/home.ejs'), 'utf8');

function home(testimonials) {
  return ejs.render(template, {
    page: { lang: 'zh-CN' }, site: { data: { testimonials, downloads: {} } },
    url_for: (path) => '/' + path,
  });
}

test('feedback section has a clear empty state without invented endorsements', () => {
  const output = home([]);
  assert.match(output, /期待听到你的使用故事/);
  assert.doesNotMatch(output, /testimonial-card/);
});

test('real feedback renders in a scrolling track and escapes supplied text', () => {
  const output = home([{ author: 'A', quote: '<great>' }, { author: 'B', quote: 'Useful' }]);
  assert.match(output, /testimonial-track is-scrolling/);
  assert.match(output, /&lt;great&gt;/);
  assert.doesNotMatch(output, /<great>/);
  assert.equal((output.match(/class="testimonial-card" aria-hidden="true"/g) || []).length, 2);
});
