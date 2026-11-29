#!/usr/bin/env node
/* Browser regression of consent before traffic, acceptance and withdrawal.
 * Runs against local static site. All Google Analytics requests are mocked;
 * no data are sent to any real Google property or contact endpoint.
 */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function main() {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE || undefined, args: ['--no-sandbox']});
  const cases = [
    ['privacy-en.html', 'en'],
    ['privacy-hu.html', 'hu'],
    ['privacy-de-at.html', 'de-AT'],
    ['index.html', 'en'],
    ['hu.html', 'hu'],
    ['de-at.html', 'de-AT'],
    ['en-glicerin-99-5-food.html', 'en'],
    ['hu-glicerin-99-5-food.html', 'hu'],
    ['de-at-glicerin-99-5-food.html', 'de-AT'],
    ['sales-representation-distribution-partner-central-europe.html', 'en'],
    ['hu-ertekesitesi-kepviselet-disztribucios-partner.html', 'hu'],
    ['de-at-vertriebspartner-distribution-chemierohstoffe.html', 'de-AT'],
  ];
  try {
    for (const [route, language] of cases) {
      for (const width of [390, 1440]) {
        const context = await browser.newContext({viewport: {width, height: 900}, locale: language});
        const page = await context.newPage();
        let gaRequests = 0;
        page.on('request', req => {
          if (/google(?:tagmanager|-analytics)\.com/.test(req.url())) gaRequests++;
        });
        await context.route('**/*', r => {
          const url = new URL(r.request().url());
          return url.hostname === '127.0.0.1' ? r.continue() : r.abort();
        });
        await context.route('https://www.googletagmanager.com/**', async r =>
          r.fulfill({status: 200, body: '', contentType: 'application/javascript'}));
        await context.route('https://www.google-analytics.com/**', async r =>
          r.fulfill({status: 204, body: ''}));
        const response = await page.goto('http://127.0.0.1:8765/' + route,
                                         {waitUntil: 'domcontentloaded', referer: 'https://chatgpt.com/private?drop=1#drop'});
        assert.equal(response.status(), 200, route + ': HTML not served');
        const banner = page.locator('#cookieBanner');
        assert.equal(await banner.isVisible(), true, route + ': initial consent panel not visible');
        await page.waitForTimeout(400);
        const rect = await banner.boundingBox();
        assert.ok(rect && rect.y < 900 && rect.y + rect.height > 0,
                  route + ': consent panel is rendered outside viewport');
        assert.equal(gaRequests, 0, route + ': GA request before opt-in');
        await page.locator('[data-analytics-reject]').click();
        assert.equal(await page.evaluate(() => localStorage.getItem('rmt.analytics.consent.v1')), 'reject');
        assert.equal(await banner.isVisible(), false, route + ': reject did not hide panel');

        await page.locator('[data-cookie-settings]').click();
        assert.equal(await banner.isVisible(), true, route + ': settings cannot reopen consent panel');
        assert.equal(await page.locator('[data-analytics-reject]').evaluate(el => document.activeElement === el), true,
                     route + ': keyboard focus did not enter reopened consent choices');
        await page.locator('[data-analytics-accept]').click();
        assert.equal(await page.evaluate(() => localStorage.getItem('rmt.analytics.consent.v1')), 'accept');
        assert.equal(await page.evaluate(() => window.__rmtAnalyticsConsentGranted), true);
        assert.equal(await page.locator('[data-cookie-settings]').evaluate(el => document.activeElement === el), true,
                     route + ': keyboard focus was not restored to settings trigger');
        await page.waitForTimeout(150);
        assert.ok(gaRequests > 0, route + ': analytics did not start after explicit consent');
        const cfg = await page.evaluate(() => window.dataLayer.find(item => item[0] === 'config')[2]);
        assert.equal(cfg.page_referrer, 'https://chatgpt.com/');
        assert.equal(new URL(cfg.page_location).pathname, '/' + route);
        assert.equal(await page.evaluate(() => window['ga-disable-G-13022PNK14']), false);
        await page.evaluate(() => { document.cookie = '_ga=mock; path=/'; });

        await page.locator('[data-cookie-settings]').click();
        await page.locator('[data-analytics-reject]').click();
        assert.equal(await page.evaluate(() => localStorage.getItem('rmt.analytics.consent.v1')), 'reject');
        assert.equal(await page.evaluate(() => window.__rmtAnalyticsConsentGranted), false);
        assert.equal(await page.evaluate(() => window['ga-disable-G-13022PNK14']), true);
        assert.doesNotMatch(await page.evaluate(() => document.cookie), /_ga=/);
        gaRequests = 0;
        await page.reload({waitUntil: 'domcontentloaded'});
        await page.waitForTimeout(150);
        assert.equal(gaRequests, 0, route + ': analytics ran again after withdrawal');
        assert.equal(await banner.isVisible(), false, route + ': stored reject not honored');
        console.log('PASS', route, width, 'opt-in/out and re-open');
        if (route === 'index.html' && width === 390) {
          const other = await context.newPage();
          await other.goto('http://127.0.0.1:8765/hu.html');
          await other.locator('[data-cookie-settings]').click();
          await other.locator('[data-analytics-accept]').click();
          await page.waitForFunction(() => window.__rmtAnalyticsConsentGranted === true);
          await other.locator('[data-cookie-settings]').click();
          await other.locator('[data-analytics-reject]').click();
          await page.waitForFunction(() => window['ga-disable-G-13022PNK14'] === true);
          await other.close();
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(err => {console.error(err); process.exitCode = 1;});
