const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const origin='http://127.0.0.1:8765';
const suppliers=['sales-representation-distribution-partner-central-europe.html','hu-ertekesitesi-kepviselet-disztribucios-partner.html','de-at-vertriebspartner-distribution-chemierohstoffe.html'];
const buyers=['index.html','hu.html','de-at.html'];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE || undefined, args:['--no-sandbox']});
 let passed=0;
 for(const isSupplier of [true,false]){
 for(const path of (isSupplier?suppliers:buyers)){
 for(const width of [390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:900}});
   const hits=[];
   await ctx.route('**/*',async r=>{
     const u=new URL(r.request().url()), method=r.request().method();
     assert.equal(method,'GET','No POST or production submit');
     if(u.origin===origin) return r.continue();
     hits.push({host:u.hostname,path:u.pathname,method});
     if(u.pathname.endsWith('/config')) return r.fulfill({status:200,headers:{'access-control-allow-origin':origin},json:{ok:true,siteKey:'fake-test-key',action:'contact_form'}});
     if(u.hostname==='challenges.cloudflare.com') return r.fulfill({status:200,contentType:'application/javascript',body:'window.turnstile={render:()=>1,reset:()=>{}}'});
     return r.fulfill({status:200,contentType:'application/javascript',body:''});
   });
   const p=await ctx.newPage();
   await p.goto(origin+'/'+path+(isSupplier?'#supplier-contact':''));
   await p.waitForTimeout(100);
   const reject=p.locator('[data-analytics-reject]'); if(await reject.isVisible())await reject.click();
   assert.equal(hits.filter(x=>x.path.endsWith('/config')||x.host==='challenges.cloudflare.com'||x.host==='www.googletagmanager.com').length,0,path+' unwanted requests before open');
   const toggle=p.getByRole('button',{name:isSupplier?(/Open manufacturer|Gyártói megkeresési űrlap megnyitása|Formular für Herstelleranfragen öffnen/):(/Open quotation|Ajánlatkérő űrlap|Anfrageformular/)});
   const panel=p.locator('#inquiryFormPanel');
   assert.equal(await panel.isVisible(),false,path+' form starts collapsed');
   assert.equal(await p.locator('#inquiryFormToggle').isVisible(),true,path+' button starts visible');
   if(isSupplier&&width===1440){await p.locator('nav a[href="#supplier-contact"]').click();}
   else {
    if(isSupplier){assert.equal(await toggle.count(),1);await toggle.focus();await toggle.press('Enter');}
    else await p.locator('#inquiryFormToggle').click();
   }
   await p.locator('#turnstileContainer').waitFor({state:'visible'});
   assert.equal(await panel.isVisible(),true,path+' opens');
   assert.equal(await p.locator('#inquiryFormToggle').getAttribute('aria-expanded'),'true');
   await p.waitForFunction(()=>document.activeElement?.id==='name');
   assert.equal(await p.locator('input[name="request_type"]').inputValue(),isSupplier?'supplier_partnership':'buyer');
   assert.equal(await p.locator('#consentGdpr').getAttribute('required'),'');
   assert.equal(hits.filter(x=>x.path.endsWith('/config')).length,1);
   assert.equal(hits.filter(x=>x.host==='challenges.cloudflare.com').length,1);
   const funnel=()=>p.evaluate(()=>(window.dataLayer||[]).filter(e=>e[0]==='event'&&['form_start','form_submit_attempt','rfq_submission_acknowledged'].includes(e[1])).map(e=>[e[1],e[2]]));
   assert.deepEqual(await funnel(),[],path+' refused focus must not start a measured enquiry');
   await p.locator('[data-cookie-settings]').click();
   await p.locator('[data-analytics-accept]').click();
   await p.waitForFunction(()=>window.__rmtAnalyticsConsentGranted===true);
   assert.deepEqual(await funnel(),[],path+' accepting alone must not start an enquiry');
   await p.locator('#name').fill('Private Test Name');
   await p.locator('#email').fill('private-fixture@example.invalid');
   await p.locator('#company').focus();
   const dimensions={page_language:path==='index.html'||path===suppliers[0]?'en':path.startsWith('hu')?'hu':'de-at',page_path:'/'+path,form_name:'b2b_inquiry',form_role:isSupplier?'supplier':'buyer'};
   assert.deepEqual(await funnel(),[['form_start',dimensions]],path+' count exactly the first permitted focus and only allowlisted metadata');
   const submitAttempt=()=>p.locator('#inquiryForm').evaluate(form=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
   await submitAttempt(); // unverified fixture: local handler must not send a request
   assert.deepEqual(await funnel(),[['form_start',dimensions],['form_submit_attempt',dimensions]],path+' an attempt is not a confirmed receipt');
   await p.locator('[data-cookie-settings]').click();
   await p.locator('[data-analytics-reject]').click();
   await submitAttempt();
   assert.deepEqual(await funnel(),[['form_start',dimensions],['form_submit_attempt',dimensions]],path+' withdrawal blocks further funnel events');
   await ctx.close();passed++;
 }}}
 // The prominent manufacturer CTAs must use the dedicated form, not the home page.
 for(const path of suppliers){
 for(const width of [390,1440]){
 for(const selector of ['main .hero a.btn-primary','main .dach-section a.btn-ghost']){
   const ctx=await browser.newContext({viewport:{width,height:900}});
   await ctx.route('**/*',r=>{
     const req=r.request(), u=new URL(req.url());
     if(req.method()!=='GET') return r.abort();
     if(u.origin===origin) return r.continue();
     if(u.pathname.endsWith('/config')) return r.fulfill({status:200,headers:{'access-control-allow-origin':origin},json:{ok:true,siteKey:'fake-test-key',action:'contact_form'}});
     if(u.hostname==='challenges.cloudflare.com') return r.fulfill({status:200,contentType:'application/javascript',body:'window.turnstile={render:()=>1,reset:()=>{}}'});
     return r.abort();
   });
   const p=await ctx.newPage();
   await p.goto(origin+'/'+path);
   const reject=p.locator('[data-analytics-reject]'); if(await reject.isVisible())await reject.click();
   const cta=p.locator(selector), panel=p.locator('#inquiryFormPanel');
   assert.equal(await panel.isVisible(),false,path+' form starts collapsed');
   assert.equal(await cta.getAttribute('href'),'#supplier-contact',path+' CTA must stay on the manufacturer page');
   if(width===390){await cta.focus();await cta.press('Enter');}
   else await cta.click();
   await panel.waitFor({state:'visible'});
   await p.waitForFunction(()=>document.activeElement?.id==='name');
   assert.equal(new URL(p.url()).pathname,'/'+path,path+' preserved producer route');
   assert.equal(await p.locator('input[name="request_type"]').inputValue(),'supplier_partnership');
   await ctx.close();passed++;
 }}}
 for(const path of suppliers){
  const ctx=await browser.newContext({javaScriptEnabled:false});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const p=await ctx.newPage(); await p.goto(origin+'/'+path);
  assert.equal(await p.locator('noscript a[href="mailto:office@rawmaterialstrade.com"]').isVisible(),true,path+' no-JS email');
  assert.equal(await p.locator('#inquiryFormToggle').isVisible(),false,path+' no fake button if no JS');
  assert.equal(await p.locator('#inquiryFormPanel').isVisible(),false,path+' no unsafe fallback');
  await ctx.close();passed++;
 }
 await browser.close(); console.log(passed+' regression cases passed; teardown; no POST');
})().catch(err=>{console.error(err);process.exit(1)});
