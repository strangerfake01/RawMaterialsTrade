#!/usr/bin/env node
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:8765';
const langs=['en','hu','de-at'];
const home=['/','/hu.html','/de-at.html'];
const ref=['1317-38-0','7647-14-5'];
const feed=['en-feed-raw-materials.html','hu-takarmanyipari-alapanyagok.html','de-at-futtermittelrohstoffe.html'];
const copper=['en-copper-oxide-feed.html','hu-rez-oxid-feed.html','de-at-kupferoxid-futtermittel.html'];
const intent=[
  ['quotation','availability','SDS / TDS / CoA'],
  ['ajánlat','elérhetőség','SDS / TDS / CoA'],
  ['Angebot','Verfügbarkeit','SDS / TDS / CoA']
];
const docGroup='#docs option:checked';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox']});
  let switched=0;
  try {
    for(const width of [320,390,768,1440,2560]){
      for(let i=0;i<langs.length;i++){
        const locale=langs[i],next=(i+1)%3;
        const ctx=await browser.newContext({locale, viewport:{width,height:900},reducedMotion:'reduce'});
        await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        const page=await ctx.newPage();
        const missing=[];
        page.on('response',res=>{
          if(res.url().startsWith(origin+'/assets/')&&res.status()>=400) missing.push(res.url());
        });
        const go=async path=>{
          await page.goto(new URL(path,origin).href);
          const consent=page.locator('[data-analytics-reject]');
          if(await consent.isVisible())await consent.click();
          const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
          assert.ok(overflow<=2,`${width} ${locale} ${path} overflow ${overflow}`);
        };
        await go(feed[i]);
        assert.equal(await page.locator('#resultCount').textContent(),'22');
        await page.locator('#productSearch').fill(ref[0]);
        assert.equal(await page.locator('.product-card:visible a.product-detail-link[href="'+copper[i]+'"]').count(),1);
        await page.locator('.product-card:visible a.product-detail-link[href="'+copper[i]+'"]').click();
        await page.waitForURL(u=>u.pathname==='/'+copper[i]);
        await go(locale+'-utszoro-so-deicing.html');
        const hrefs=await page.locator('a[href*="docs="]').evaluateAll(ls=>ls.slice(0,3).map(a=>a.href));
        assert.equal(hrefs.length,3);
        for(const [j,href] of hrefs.entries()){
          const kind=[0,2,1][j];
          await go(href);
          await page.waitForFunction(()=>Boolean(document.querySelector('#product').value));
          const before=await page.locator('#product').inputValue();
          await page.locator('#email').fill('locale-test@example.invalid');
          await page.locator('#message').fill('Synthetic note: never include this text in a URL');
          const a=page.locator('.lang-switcher a').nth(next);
          await a.click();
          await page.waitForURL(u=>u.pathname===home[next]&&u.searchParams.get('docs')===intent[next][kind]);
          await page.waitForFunction(()=>Boolean(document.querySelector('#product').value));
          const after=await page.locator('#product').inputValue();
          assert.ok(before.includes(ref[1])&&after.includes(ref[1])&&before!==after);
          assert.doesNotMatch(page.url(),/example|Synthetic/i);
          assert.equal(await page.locator('#email').inputValue(),'');
          assert.doesNotMatch(await page.locator('#message').inputValue(),/Synthetic/);
          assert.equal(await page.locator(docGroup).getAttribute('data-docs-group'),kind===2?'sds-tds-coa':null);
          switched++;
        }
        await go(home[i]);
        const triggers=page.locator('[data-cert-src]');await triggers.first().focus();
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.cert-modal.open .cert-modal-close:focus').count(),1);
        await page.keyboard.press('Tab');
        assert.equal(await page.locator('.cert-modal.open .cert-modal-close:focus').count(),1);
        await page.keyboard.press('Shift+Tab');
        assert.equal(await page.locator('.cert-modal.open .cert-modal-close:focus').count(),1);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('.cert-modal.open').count(),0);
        assert.equal(await page.locator('[data-cert-src]:focus').count(),1);
        if(width<=900){
          const toggle=page.locator('#navToggle');
          await toggle.click();
          assert.equal(await toggle.getAttribute('aria-expanded'),'true');
          await page.keyboard.press('Escape');
          assert.equal(await toggle.getAttribute('aria-expanded'),'false');
        }
        if(width===390){
          await go(home[i]+'?product=unknown-synthetic-identifier&docs='+encodeURIComponent(intent[i][0])+'#contact');
          // Unknown URL parameters aren't part of the vetted public catalogue mapping.
          await page.locator('.lang-switcher a').nth(next).click();
          await page.waitForURL(u=>u.pathname===home[next]);
          assert.equal(new URL(page.url()).search,'');
        }
        assert.deepEqual(missing, [], `missing assets at ${width} ${locale}`);
        await ctx.close();
        console.log('PASS',width,locale,'feed membership, three translated RFQ intents, no personal data, menu and certificate focus');
      }
    }
    assert.equal(switched,45);
    const legacy=await browser.newContext({locale:'hu-HU'});
    await legacy.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const page=await legacy.newPage();
    const original='Réz(II)-oxid feed / 1317-38-0';
    const current='Réz(II)-oxid (takarmányipari alapanyag) / 1317-38-0';
    const uri=(p,name)=>origin+p+'?'+new URLSearchParams({product:name,docs:'ajánlat'})+'#contact';
    await page.goto(uri('/hu.html',original));
    await page.waitForFunction(value=>document.getElementById('product').value===value,current);
    const english=page.locator('.lang-switcher a[lang="en"]');
    await english.click();
    await page.waitForURL(u=>u.pathname==='/'&&u.searchParams.get('product')?.includes('1317-38-0')&&u.searchParams.get('docs')==='quotation');
    await page.goto(uri('/hu.html',original.replace('feed','Feed')));
    await page.waitForFunction(value=>document.getElementById('product').value===value,original.replace('feed','Feed'));
    const target=page.locator('.lang-switcher a[lang="en"]');
    await target.click();
    await page.waitForURL(u=>u.pathname==='/'&&u.search==='');
    await legacy.close();
    console.log('PASS exact legacy HU copper link, translated context and non-match guard');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
