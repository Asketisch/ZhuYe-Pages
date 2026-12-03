(function (root) {
  'use strict';
  var base = 'https://raw.githubusercontent.com/Asketisch/LLMLeaderboards/main/data';
  var proxy = 'https://gh-proxy.com/';
  function url(path) { return proxy + base + path; }
  async function fetchJson(path) {
    var urls = [url(path), base + path];
    for (var i = 0; i < urls.length; i++) {
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, 8000);
      try {
        var response = await fetch(urls[i], {signal: controller.signal, cache: 'no-cache'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        var data = await response.json();
        if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid JSON');
        if (path.endsWith('/manifest.json') && !Array.isArray(data.sources)) throw new Error('Invalid manifest');
        if (path.endsWith('/unified_models.json') && !Array.isArray(data.models)) throw new Error('Invalid models');
        if (path.indexOf('/sources/') !== -1 && !Array.isArray(data.entries)) throw new Error('Invalid source');
        return data;
      } catch (error) {
        if (i === urls.length - 1) throw error;
      } finally { clearTimeout(timer); }
    }
  }
  root.LeaderboardData = { url: url, fetchJson: fetchJson };
}(window));
