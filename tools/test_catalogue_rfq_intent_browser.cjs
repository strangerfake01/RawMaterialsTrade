#!/usr/bin/env node
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:8765';
const cases=[
  ['en','en-catalogue.html','Road salt','Request for quotation','Request to confirm availability','Request for documentation'],
  ['hu','hu-termekkatalogus.html','Útszóró só','Ajánlatkérés','Elérhetőség egyeztetése','Dokumentáció kérése'],
  ['de-AT','de-at-produktkatalog.html','Streusalz','Angebotsanfrage','Anfrage zur Verfügbarkeit','Anfrage zu Unterlagen'],
];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  try {
    for(const [locale, catalogue, product, quote, availability, docs] of cases){
      const ctx=await browser.newContext({locale, viewport:{width:locale==='en'?1440:390,height:900}});
      await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      const page=await ctx.newPage();
      await page.goto(origin+'/'+catalogue);
      const reject=page.locator('[data-analytics-reject]');
      if(await reject.isVisible())await reject.click();
      const search=page.locator('#productSearch');
      await search.fill('CAS: 7647–14–5');
      assert.equal(await page.locator('#resultCount').textContent(),'4');
      assert.equal(await page.locator('.product-card:visible').count(),4);
      assert.equal(await page.locator('.product-suggestion-item').count(),4);
      await search.fill('7647-14-6');
      assert.equal(await page.locator('#resultCount').textContent(),'0');
      assert.equal(await page.locator('.product-suggestion-item').count(),0);
      await search.fill('7647-14-5');
      await page.locator('[data-cat="food"]').first().click();
      assert.equal(await page.locator('#resultCount').textContent(),'1');
      assert.equal(await page.locator('.product-suggestion-item').count(),1);
      assert.equal((await page.locator('.product-suggestion-name').allTextContents()).some(t=>t.includes(product)),false);
      const typo={en:'glycerinee',hu:'glicerinn','de-AT':'glycerinn'}[locale];
      await page.locator('[data-cat="all"]').first().click();
      await search.fill(typo);
      assert.ok((await page.locator('.product-suggestion-name').allTextContents()).some(t=>/glyc|glic/i.test(t)),typo);
      const source='/'+locale.toLowerCase()+'-utszoro-so-deicing.html';
      await page.goto(origin+source);
      const links=await page.locator('a[href*="docs="]').evaluateAll(ls=>ls.map(a=>a.href));
      for(const [href, intent, hasDocs] of [[links[0],quote,false],[links[1],docs,true],[links[2],availability,false]]){
        await page.goto(href);
        assert.equal(await page.locator('#inquiryFormPanel').isVisible(),true);
        assert.ok((await page.locator('#product').inputValue()).includes('7647-14-5'));
        assert.ok((await page.locator('#message').inputValue()).startsWith(intent+':'));
        assert.equal(await page.locator('#docs').evaluate(el=>el.selectedOptions[0]?.dataset.docsGroup==='sds-tds-coa'),hasDocs);
        assert.equal(await page.locator('#requestType').inputValue(),'buyer');
      }
      await ctx.close();
      const fallback=await browser.newContext({javaScriptEnabled:false,locale});
      await fallback.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      const noJs=await fallback.newPage();
      await noJs.goto(origin+source);
      const cta=await noJs.locator('.product-dual-path .dual-path-card a.btn-primary').getAttribute('href');
      assert.ok(new URL(cta,origin).searchParams.get('product').includes('7647-14-5'));
      await noJs.goto(new URL(cta,origin).href);
      assert.equal(await noJs.locator('noscript a[href="mailto:office@rawmaterialstrade.com"]').count(),1);
      await fallback.close();
      console.log('PASS',locale,'exact CAS, result visibility, filter parity, tolerant name search, three form intents, HTML/email fallback');
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
