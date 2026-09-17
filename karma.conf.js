// Karma configuration for `ng test`.
//
// Chrome is resolved in this order (first hit wins):
//   1. CHROME_BIN environment variable (CI / custom installs).
//   2. BROWSER_CACHE_DIR environment variable: a puppeteer/browsers cache
//      directory scanned programmatically via the @puppeteer/browsers API
//      (same result as `npx @puppeteer/browsers list --path <dir>`).
//   3. karma-chrome-launcher default discovery (standard install locations).
//
// Local setup (one-time, kept out of git - copy .env.example to .env
// and set either variable there).
const fs = require('fs');
const path = require('path');
const { Browser, Cache } = require('@puppeteer/browsers');

require('dotenv').config();

function findCachedChrome(cacheDir) {
  let installed = [];
  try {
    installed = new Cache(cacheDir).getInstalledBrowsers();
  } catch {
    return undefined;
  }

  const candidates = installed
    .filter((item) => item.browser === Browser.CHROME)
    .sort((a, b) => (a.buildId < b.buildId ? 1 : -1));

  for (const item of candidates) {
    if (item.executablePath && fs.existsSync(item.executablePath))
      return item.executablePath;
  }

  return undefined;
}

function resolveChromeBinary() {
  if (process.env.CHROME_BIN)
    return { binary: process.env.CHROME_BIN, source: 'CHROME_BIN' };

  if (process.env.BROWSER_CACHE_DIR) {
    const binary = findCachedChrome(process.env.BROWSER_CACHE_DIR);
    if (binary)
      return { binary, source: 'BROWSER_CACHE_DIR' };
  }

  return undefined;
}

const resolved = resolveChromeBinary();
if (resolved) {
  process.env.CHROME_BIN = resolved.binary;
  console.log(`ng test: using Chrome from ${resolved.source}: ${resolved.binary}`);
}

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine'],
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
    ],
    client: {
      clearContext: false,
    },
    jasmineHtmlReporter: {
      suppressAll: true,
    },
    coverageReporter: {
      dir: path.join(__dirname, './coverage/sky-formations'),
      subdir: '.',
      reporters: [{ type: 'html' }, { type: 'text-summary' }],
    },
    reporters: ['progress', 'kjhtml'],
    browsers: ['ChromeHeadlessNoSandbox'],
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: ['--no-sandbox', '--headless', '--disable-gpu', '--disable-dev-shm-usage'],
      },
    },
    restartOnFileChange: true,
  });
};
