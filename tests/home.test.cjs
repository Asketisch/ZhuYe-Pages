const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const ejs = require('ejs');
const template = fs.readFileSync(require.resolve('../themes/zhuye/layout/home.ejs'), 'utf8');

function home(testimonials) {
  const partialCalls = [];
  const output = ejs.render(template, {
    page: { lang: 'zh-CN' }, site: { data: { testimonials, downloads: {} } },
    url_for: (path) => '/' + path,
    partial: (name) => { partialCalls.push(name); return '<figure class="family-map">runtime map</figure>'; },
  });
  return { output, partialCalls };
}

test('feedback section has a clear empty state without invented endorsements', () => {
  const { output, partialCalls } = home([]);
  assert.match(output, /期待听到你的使用故事/);
  assert.doesNotMatch(output, /testimonial-card/);
  assert.match(output, /class="family-map">runtime map/);
  assert.deepEqual(partialCalls, ['_partial/family-map']);
});

test('real feedback renders in a scrolling track and escapes supplied text', () => {
  const { output } = home([{ author: 'A', quote: '<great>' }, { author: 'B', quote: 'Useful' }]);
  assert.match(output, /testimonial-track is-scrolling/);
  assert.match(output, /&lt;great&gt;/);
  assert.doesNotMatch(output, /<great>/);
  assert.equal((output.match(/class="testimonial-card" aria-hidden="true"/g) || []).length, 2);
});
