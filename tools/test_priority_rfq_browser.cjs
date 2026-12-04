#!/usr/bin/env node
/* Exercises the real static routes with all external requests intercepted.
 * The test-only receipt, telemetry, and verification display never reach production. */
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const origin = 'http://127.0.0.1:8765';
const docsByLang = {en: 'quotation', hu: 'ajánlat', 'de-at': 'Angebot'};
const homeByLang = {en: '/', hu: '/hu.html', 'de-at': '/de-at.html'};
const enabledTelemetry = 'rfq_submission_acknowledged';
const cases = [['karbamid-ipari-kezeletlen-industrial','57-13-6'],['glicerin-99-5-food','56-81-5']];
const fixture = String.raw`
window.turnstile = {
  render(el, opts) {
    this.el = el; this.opts = opts;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Local verification fixture';
    b.addEventListener('click', () => {
      let token = document.querySelector('#inquiryForm input[name="cf-turnstile-response"]');
      if (!token) {
        token = document.createElement('input'); token.name = 'cf-turnstile-response'; token.type = 'hidden';
        document.querySelector('#inquiryForm').append(token);
      }
      token.value = 'local-browser-test-only'; opts.callback('local-browser-test-only');
    });
    el.append(b); return 1;
  },
  reset() {
    const field = document.querySelector('#inquiryForm input[name="cf-turnstile-response"]');
    if (field) field.value = '';
  }
};
`;
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_EXECUTABLE || undefined, args:['--no-sandbox']});
  try {
    for (const [lang, doc] of Object.entries(docsByLang)) {
      for (const [slug, cas] of cases) {
        const c = await browser.newContext({locale: lang === 'de-at' ? 'de-AT' : lang, viewport:{ width: slug.startsWith('karbamid') ? 390 : 1440, height: 900 }});
        const submissions = [];
        let ok = false;
        await c.route('**/*', async route => {
          const req = route.request(), url = new URL(req.url());
          if (url.origin === origin) return route.continue();
          if (url.hostname === 'challenges.cloudflare.com' && url.pathname === '/turnstile/v0/api.js') return route.fulfill({ contentType:'application/javascript', body:fixture });
          if (url.hostname === 'www.googletagmanager.com') return route.fulfill({ contentType:'application/javascript', body:'' });
          if (url.hostname.endsWith('.workers.dev') && ['/api/contact','/api/contact/config'].includes(url.pathname)) {
            const headers = {'access-control-allow-origin':origin};
            if (url.pathname.endsWith('/config') && req.method() === 'GET') return route.fulfill({headers,json:{ok:true,siteKey:'local-fixture-key'}});
            if (req.method() === 'POST') {
              submissions.push(req.postData() || '');
              return route.fulfill({status:ok ? 200 : 503, headers,json:ok ? {ok:true,confirmationSent:false} : {ok:false}});
            }
          }
          return route.abort();
        });
        const page = await c.newPage();
        const path = '/' + lang + '-' + slug + '.html';
        const raw = await c.request.get(origin + path);
        assert.equal(raw.status(), 200);
        const staticSource = await raw.text();
        const section = /<section class="product-dual-path"[^>]*>([\s\S]*?)<\/section>/.exec(staticSource)?.[1];
        const staticHref = /<a class="btn btn-primary" href="([^"]+)"/.exec(section || '')?.[1];
        assert.ok(staticHref, path);
        const target = new URL(staticHref.replace(/&amp;/g, '&'), origin + path);
        assert.equal(target.pathname, homeByLang[lang]);
        assert.equal(target.hash, '#contact');
        assert.equal(target.searchParams.get('docs'), doc);
        assert.ok(target.searchParams.get('product')?.includes(cas));
        await page.goto(origin+path);
        const accept = slug.startsWith('karbamid');
        await page.locator(accept ? '[data-analytics-accept]' : '[data-analytics-reject]').click();
        await page.locator('.product-dual-path .dual-path-card a.btn-primary').click();
        await page.waitForURL(u => u.pathname === homeByLang[lang] && u.searchParams.has('product') && u.hash === '#contact');
        const product = await page.locator('#product').inputValue();
        assert.equal(product, target.searchParams.get('product'));
        assert.ok((await page.locator('#message').inputValue()).includes(product));
        assert.equal(await page.locator('#requestType').inputValue(), 'buyer');
        assert.equal(await page.locator('#inquiryFormPanel').isVisible(), true);
        assert.equal(await page.locator('#docs').inputValue(), '');
        await page.locator('#name').fill('Example Buyer');
        await page.locator('#company').fill('Example Test Organisation');
        await page.locator('#email').fill('rfq-fixture@example.invalid');
        await page.locator('#country').fill('Test country');
        await page.locator('#quantity').fill('25 kg');
        await page.locator('#consentGdpr').check();
        await page.locator('#consentDisclaimer').check();
        const events = () => page.evaluate(name => (window.dataLayer || []).filter(e => e[0] === 'event' && e[1] === name).map(e => e[2]), enabledTelemetry);
        const publish = async () => {
          await page.getByRole('button',{name:'Local verification fixture'}).click();
          const prompt = await page.locator('#humanQuestion').textContent();
          const pair = prompt.match(/\b\d+\b/g).map(Number);
          assert.equal(pair.length,2);
          await page.locator('#humanAnswer').fill(String(pair[0]+pair[1]));
          await page.waitForFunction(() => Date.now()-Number(document.querySelector('#formStartedAt').value) >= 4100);
          await page.locator('#inquiryForm button[type=submit]').click();
        };
        assert.deepEqual(await events(), []);
        await publish();
        await page.waitForSelector('#formStatus.error');
        assert.equal(await page.locator('#product').inputValue(), product);
        assert.equal(await page.locator('#quantity').inputValue(), '25 kg');
        assert.deepEqual(await events(), []);
        ok = true;
        await publish();
        await page.waitForSelector('#formStatus.success');
        assert.deepEqual(await events(), accept ? [{form_role:'buyer',form_language:lang}] : []);
        assert.equal(submissions.length,2);
        for (const payload of submissions) {
          assert.ok(payload.includes(product));
          assert.ok(payload.includes(cas));
        }
        await c.close();
        console.log('PASS', path, 'static URL, prefill, failure preserved values, acknowledged success; analytics',accept ? 'opt-in' : 'refused');
      }
    }
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
