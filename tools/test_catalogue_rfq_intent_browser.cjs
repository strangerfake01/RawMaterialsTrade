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
      const spellings={en:['glycerin','glycerine'],hu:['glicerin'],'de-AT':['Glycerin']}[locale];
      const grid=page.locator('.catalogue-product-grid');
      const visible=grid.locator('.product-card:visible');
      const visibleLinks=()=>visible.locator('.product-detail-link').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
      const grade=locale.toLowerCase()+'-glicerin-99-5-food.html';
      const industrial=locale.toLowerCase()+'-glicerin-industrial.html';
      for(const name of spellings){
        for(const spec of ['99.5','99,5 %','99.50%']){
          await search.fill(name+' '+spec);
          assert.deepEqual(await visibleLinks(),[grade],locale+' '+name+' '+spec);
          assert.equal(await page.locator('#resultCount').textContent(),'1');
          assert.equal(await page.locator('#productSuggestions [role="option"]').count(),1);
          assert.equal(await grid.locator('.product-card').first().locator('.product-detail-link').getAttribute('href'),grade);
        }
        for(const spec of ['99,4%','99.55%','99.5 g/l']){
          await search.fill(name+' '+spec);
          assert.deepEqual(await visibleLinks(),[],locale+' '+name+' '+spec);
          assert.equal(await page.locator('#productSuggestions [role="option"]').count(),0);
        }
      }
      await search.fill('56-81-5');
      assert.deepEqual(new Set(await visibleLinks()),new Set([grade,industrial]));
      await search.fill('56-81-6');
      assert.deepEqual(await visibleLinks(),[]);
      await search.fill('1317-38-0');
      assert.equal((await visibleLinks()).length,1);
      assert.equal(await page.locator('.product-card').count(),127);
      assert.equal(await grid.locator('.product-card').count(),127);
      await search.press('Escape');
      assert.equal(await page.locator('#productSuggestions').isVisible(),false);
      await search.fill('');
      assert.equal(await visible.count(),127);
      assert.ok((await grid.locator('.product-card').first().locator('.product-detail-link').getAttribute('href')).includes('aceton'));
      await search.fill(spellings[0]+' 99.5');
      await page.locator('#productSuggestions [role="option"]').first().press('Enter');
      await page.waitForURL('**/'+grade);
      const quoteParam={en:'quotation',hu:'aj%C3%A1nlat','de-AT':'Angebot'}[locale];
      const gradeRfq=await page.locator('a[href*="docs='+quoteParam+'"]').first().getAttribute('href');
      await page.goto(new URL(gradeRfq,origin).href);
      assert.ok((await page.locator('#product').inputValue()).includes('56-81-5'));
      assert.match(await page.locator('#product').inputValue(),/99[.,]5/);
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
      console.log('PASS',locale,'CAS, graded search and near misses, grid/suggestions, keyboard/reset, exact quote prefill and fallback');
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
