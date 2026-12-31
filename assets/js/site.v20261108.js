/* Raw Materials Trade Kft. — static, crawlable catalogue enhancement */
const FORM_ENDPOINT = (window.RMT_FORM_CONFIG&&window.RMT_FORM_CONFIG.endpoint)||'https://muddy-voice-db90.6ymnrwgnv9.workers.dev/api/contact';
function getLang(){const path=window.location.pathname.toLowerCase();const file=path.split('/').pop()||'';if(file==='hu.html'||file.startsWith('hu-')||file==='ai-profile-hu.html'||path.match(/\/hu\//))return'hu';if(file==='de-at.html'||file.startsWith('de-at-')||file==='ai-profile-de-at.html'||path.match(/\/de-at\//))return'de-at';return'en'}
const FORM_TEXT={
  en:{gdpr:'Please acknowledge the privacy notice.',disc:'Please acknowledge the product documentation disclaimer.',sending:'Sending…',sent:'Thank you — your enquiry has been sent.',mailto:'Your email client has been opened with a pre-filled message.',fail:'The form could not be sent. Your entries have been kept. Please try again or email',robot:'Please complete the security calculation correctly.',fast:'Please wait a few seconds before sending the form.'},
  hu:{gdpr:'Kérjük, erősítse meg az adatkezelési tájékoztató tudomásulvételét.',disc:'Kérjük, vegye tudomásul a termékdokumentációs nyilatkozatot.',sending:'Küldés…',sent:'Köszönjük — megkeresése elküldve.',mailto:'Az e-mail-kliens előre kitöltött üzenettel megnyílt.',fail:'Az űrlapot nem sikerült elküldeni. A megadott adatok megmaradtak. Próbálja újra, vagy írjon e-mailt:',robot:'Kérjük, adja meg helyesen a biztonsági számítás eredményét.',fast:'Kérjük, várjon néhány másodpercet az űrlap elküldése előtt.'},
  'de-at':{gdpr:'Bitte bestätigen Sie, dass Sie die Datenschutzerklärung zur Kenntnis genommen haben.',disc:'Bitte bestätigen Sie den Produktdokumentations-Hinweis.',sending:'Wird gesendet…',sent:'Vielen Dank — Ihre Anfrage wurde gesendet.',mailto:'Ihr E-Mail-Programm wurde mit einer vorausgefüllten Nachricht geöffnet.',fail:'Das Formular konnte nicht gesendet werden. Ihre Eingaben bleiben erhalten. Bitte versuchen Sie es erneut oder schreiben Sie an',robot:'Bitte lösen Sie die Sicherheitsrechnung korrekt.',fast:'Bitte warten Sie einige Sekunden, bevor Sie das Formular senden.'}
};
function initNav(){
  const t=document.getElementById('navToggle');
  const n=document.getElementById('siteNav');
  const h=document.querySelector('.site-header');
  if(h){h.classList.remove('header-hidden','is-hidden');h.removeAttribute('data-hidden');}
  if(!t||!n)return;
  const setOpen=(open)=>{
    n.classList.toggle('open',!!open);
    t.classList.toggle('active',!!open);
    t.setAttribute('aria-expanded',open?'true':'false');
    document.documentElement.classList.toggle('nav-open',!!open);
  };
  const isMobileNav=()=>window.matchMedia('(max-width: 900px)').matches;
  t.addEventListener('click',(e)=>{e.preventDefault();if(!isMobileNav()){setOpen(false);return;}setOpen(!n.classList.contains('open'));});
  n.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>setOpen(false)));
  document.addEventListener('click',e=>{if(!t.contains(e.target)&&!n.contains(e.target))setOpen(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')setOpen(false);});
  window.addEventListener('resize',()=>{if(!isMobileNav())setOpen(false);}, {passive:true});
  window.addEventListener('orientationchange',()=>setTimeout(()=>{if(!isMobileNav())setOpen(false);},160), {passive:true});
  window.addEventListener('scroll',()=>{if(h){h.classList.remove('header-hidden','is-hidden');h.removeAttribute('data-hidden');}}, {passive:true});
}
function initCookieBanner(){/* Managed by analytics-consent.v20260713.js */}
function initFAQ(){document.querySelectorAll('.faq-item').forEach(item=>{const button=item.querySelector('.faq-q');if(!button)return;button.setAttribute('aria-expanded',item.classList.contains('open')?'true':'false');button.addEventListener('click',()=>{const o=item.classList.contains('open');document.querySelectorAll('.faq-item').forEach(i=>{i.classList.remove('open');i.querySelector('.faq-q')?.setAttribute('aria-expanded','false');});if(!o){item.classList.add('open');button.setAttribute('aria-expanded','true');}});});}
function initCatalogue(){
  const search=document.getElementById('productSearch');
  const chips=[...document.querySelectorAll('.filter-chip')];
  const cards=[...document.querySelectorAll('.product-card')];
  const accordions=[...document.querySelectorAll('.category-accordion')];
  const result=document.getElementById('resultCount');
  const no=document.getElementById('noResults');
  let filter='all';

  const lang=getLang();
  const labels={
    en:{suggest:'Closest product matches',empty:'No close product name found. Try a shorter word, CAS number or category.'},
    hu:{suggest:'Legközelebbi terméktalálatok',empty:'Nem találtunk közeli terméknevet. Próbáljon rövidebb szót, CAS-számot vagy kategóriát.'},
    'de-at':{suggest:'Naheliegende Produkttreffer',empty:'Kein naher Produktname gefunden. Versuchen Sie ein kürzeres Wort, eine CAS-Nummer oder eine Kategorie.'}
  }[lang]||{suggest:'Closest product matches',empty:'No close product name found. Try a shorter word, CAS number or category.'};

  function normalize(str){
    return String(str||'')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .replace(/[–—−]/g,'-')
      .replace(/[^a-z0-9%]+/g,' ')
      .replace(/\s+/g,' ')
      .trim();
  }
  function levenshtein(a,b){
    a=normalize(a);b=normalize(b);
    if(a===b)return 0;
    if(!a.length)return b.length;
    if(!b.length)return a.length;
    if(a.length>b.length){const t=a;a=b;b=t;}
    let prev=Array.from({length:a.length+1},(_,i)=>i);
    for(let j=1;j<=b.length;j++){
      const cur=[j];
      for(let i=1;i<=a.length;i++){
        cur[i]=Math.min(cur[i-1]+1,prev[i]+1,prev[i-1]+(a[i-1]===b[j-1]?0:1));
      }
      prev=cur;
    }
    return prev[a.length];
  }
  function titleOf(card){
    return (card.querySelector('.product-title-block h3,.product-title,.product-summary h3,h3')?.textContent||card.dataset.name||'').trim();
  }
  function hrefOf(card){
    return card.querySelector('a.product-detail-link,a[href$=".html"]')?.getAttribute('href')||'';
  }
  const casPattern=/\b[0-9]{2,7}-[0-9]{2}-[0-9]\b/g;
  const exactCAS=raw=>String(raw||'').trim().match(/^(?:CAS(?:\s*(?:No\.?|Nr\.?))?\s*:?\s*)?([0-9]{2,7})\s*[-–—−]\s*([0-9]{2})\s*[-–—−]\s*([0-9])$/i)?.slice(1).join('-')||'';
  const inCategory=card=>filter==='all'||(card.dataset.categories||'').split(/\s+/).includes(filter);
  // Keep exact numeric specifications separate from words and typo matching.
  // A bare decimal (e.g. "glycerin 99.5") can match an explicitly stated
  // percentage or a decimal without a unit, never an explicitly different unit.
  const specPattern=()=>/(?<![\p{L}\p{N}.,-])(\d+(?:[.,]\d+)?)(?:\s*(%|(?:mm|cm|g\s*\/\s*l|mg\s*\/\s*l|kg|ppm)(?![\p{L}\p{N}]))|(?![\p{L}\p{N}-]|[.,]\d))/giu;
  function splitSpecs(value){
    const specs=[];
    const words=String(value||'').replace(specPattern(),(original,number,unit)=>{
      if(!unit&&!/[.,]/.test(number))return original;
      const [whole,fraction='']=number.replace(',','.').split('.');
      const digits=fraction.replace(/0+$/,'');
      const value=whole.replace(/^0+(?=\d)/,'')+(digits?'.'+digits:'');
      specs.push({number:value,unit:(unit||'').toLowerCase().replace(/\s/g,'')});
      return ' ';
    });
    return {words:normalize(words),specs};
  }
  function nameTerms(words){
    return words.split(' ').filter(Boolean).map(word=>
      /^(?:glycerine?|glycerol|glicerin|glyzerin)$/.test(word)?'glycerol':word);
  }
  function queryInfo(raw){
    const {words,specs}=splitSpecs(raw);
    return {cas:exactCAS(raw),words,terms:nameTerms(words),specs};
  }
  function productInfo(card,index){
    const title=titleOf(card);
    const {words,specs}=splitSpecs(title);
    return {card,index,title,href:hrefOf(card),words,terms:nameTerms(words),specs,
      context:normalize(card.dataset.name||'').split(' '),
      cas:new Set((card.querySelector('.cas-pill')?.textContent||card.dataset.name||'').match(casPattern)||[])};
  }
  const products=cards.map(productInfo);
  const grid=search?.closest('.catalogue-page-content')?.querySelector('.catalogue-product-grid');
  function scoreProduct(info,q){
    if(q.cas)return info.cas.has(q.cas)?0:Infinity;
    if(q.specs.some(wanted=>!info.specs.some(known=>
      known.number===wanted.number&&(wanted.unit?known.unit===wanted.unit:!known.unit||known.unit==='%'))))return Infinity;
    if(!q.terms.length)return q.specs.length?0:Infinity;
    if(info.words===q.words)return 0;
    const named=q.terms.every(term=>info.terms.some(word=>word===term||
      (term.length>=3&&!/\d/.test(term)&&word.startsWith(term))));
    if(named)return 1;
    // Do not infer identity or a grade from applications, or from a typo.
    if(q.specs.length)return Infinity;
    // Keep literal application/category search, but only below name matches.
    if(q.terms.every(term=>info.context.includes(term)))return 3;
    const distances=q.terms.map(term=>{
      if(info.terms.includes(term))return 0;
      if(term.length<4||/\d/.test(term))return Infinity;
      return Math.min(...info.words.split(' ').filter(word=>word.length>=4&&!/\d/.test(word)).map(word=>levenshtein(term,word)));
    });
    if(distances.every((d,i)=>d<=(q.terms[i].length>=7?2:1)))return 4+distances.reduce((a,b)=>a+b,0)/10;
    return Infinity;
  }
  function rankedMatches(raw){
    const q=queryInfo(raw);
    return products.filter(info=>inCategory(info.card))
      .map(info=>({info,score:scoreProduct(info,q)}))
      .filter(match=>Number.isFinite(match.score))
      .sort((a,b)=>a.score-b.score||a.info.index-b.info.index)
      .map(match=>match.info);
  }
  function closeAll(){accordions.forEach(cat=>{cat.open=false;});}
  function openOnly(target){accordions.forEach(cat=>{cat.open=(cat===target);});}
  function ensureSuggestionBox(){
    if(!search)return null;
    let box=document.getElementById('productSuggestions');
    if(box)return box;
    box=document.createElement('div');
    box.id='productSuggestions';
    box.className='product-suggestions';
    box.setAttribute('role','listbox');
    box.setAttribute('aria-label',labels.suggest);
    const tools=search.closest('.catalogue-tools');
    if(tools)tools.querySelector('.filter-chips')?.after(box);
    if(!box.isConnected)search.parentElement?.after(box);
    return box;
  }
  function renderSuggestions(q,matchesForQuery){
    const box=ensureSuggestionBox();
    if(!box)return;
    const nq=normalize(q);
    if(nq.length<2){box.classList.remove('visible');box.innerHTML='';return;}
    const matches=(matchesForQuery||rankedMatches(q)).slice(0,8);
    box.innerHTML='';
    const help=document.createElement('div');
    help.className='suggestion-help';
    help.textContent=labels.suggest;
    box.appendChild(help);
    if(!matches.length){
      const empty=document.createElement('div');
      empty.className='product-suggestion-empty';
      empty.textContent=labels.empty;
      box.appendChild(empty);
      box.classList.add('visible');
      return;
    }
    matches.forEach(info=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='product-suggestion-item';
      btn.setAttribute('role','option');
      const name=document.createElement('span');
      name.className='product-suggestion-name';
      name.textContent=info.title;
      const meta=document.createElement('span');
      meta.className='product-suggestion-meta';
      meta.textContent=(info.card.dataset.name||'').replace(/\s+/g,' ').trim();
      btn.appendChild(name);btn.appendChild(meta);
      btn.addEventListener('click',()=>{
        if(info.href){window.location.href=info.href;return;}
        search.value=info.title;
        applyVisibility();
        box.classList.remove('visible');
      });
      box.appendChild(btn);
    });
    box.classList.add('visible');
  }
  function applyVisibility(){
    const q=(search?.value||'').trim();
    const matches=normalize(q)?rankedMatches(q):products.filter(info=>inCategory(info.card));
    const visibleCards=new Set(matches.map(info=>info.card));
    cards.forEach(card=>card.classList.toggle('hidden',!visibleCards.has(card)));
    if(grid){
      const inGrid=info=>info.card.parentElement===grid;
      const ordered=(q?[...matches,...products.filter(info=>!visibleCards.has(info.card))]:products)
        .filter(inGrid).map(info=>info.card);
      // DOM order also controls keyboard and screen-reader navigation order.
      ordered.forEach((card,i)=>{if(grid.children[i]!==card)grid.insertBefore(card,grid.children[i]||null);});
    }
    const visible=matches.length;
    accordions.forEach(cat=>{
      const hasVisible=!!cat.querySelector('.product-card:not(.hidden)');
      cat.style.display=hasVisible?'':'none';
      if(!hasVisible) cat.open=false;
    });
    if(result) result.textContent=visible;
    if(no) no.classList.toggle('visible',visible===0);
    renderSuggestions(q,matches);
    return {q,visible};
  }
  function run(source='init'){
    const {q}=applyVisibility();
    if(normalize(q)){
      accordions.forEach(cat=>{cat.open=cat.style.display!=='none';});
      return;
    }
    if(source==='init') closeAll();
    if(source==='filter'){
      const box=document.getElementById('productSuggestions');
      if(box)box.classList.remove('visible');
      if(filter==='all'){closeAll();return;}
      const target=accordions.find(cat=>(cat.dataset.category||'')===filter && cat.style.display!=='none');
      if(target){openOnly(target);target.scrollIntoView({behavior:'smooth',block:'nearest'});} else closeAll();
      return;
    }
    if(source==='search'){
      closeAll();
    }
  }
  search?.addEventListener('input',()=>run('search'));
  search?.addEventListener('focus',()=>renderSuggestions(search.value));
  document.addEventListener('click',e=>{
    const box=document.getElementById('productSuggestions');
    if(box && search && !box.contains(e.target) && !search.contains(e.target)) box.classList.remove('visible');
  });
  search?.addEventListener('keydown',e=>{if(e.key==='Escape'){document.getElementById('productSuggestions')?.classList.remove('visible');}});
  chips.forEach(btn=>btn.addEventListener('click',()=>{
    chips.forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    filter=btn.dataset.cat||'all';
    run('filter');
  }));
  accordions.forEach(acc=>acc.addEventListener('toggle',()=>{
    if(acc.open&&!normalize(search?.value)) accordions.forEach(other=>{if(other!==acc)other.open=false;});
  }));
  run('init');
}
function setDocsValue(docsSelect, requested){
  if(!docsSelect||!requested)return;
  const d=String(requested).toLowerCase();
  const wantsAll=(d.includes('sds')&&d.includes('tds')&&d.includes('coa'))||d.includes('all')||d.includes('mindegyik')||d.includes('alle');
  if(wantsAll){
    const options=[...docsSelect.options];
    const all=options.find(o=>o.dataset.docsGroup==='sds-tds-coa')||options.find(o=>o.value&&/^(multiple|all|több|mindegyik|mehrere|alle)\b/i.test(o.text.trim()));
    if(all){docsSelect.value=all.value||all.text;return;}
  }
  const tokens=d.split(/[\/,+;|]/).map(x=>x.trim()).filter(Boolean);
  for(const token of tokens){
    const opt=[...docsSelect.options].find(o=>o.text.toLowerCase().includes(token)||String(o.value).toLowerCase().includes(token));
    if(opt){docsSelect.value=opt.value||opt.text;return;}
  }
}
function buildPrefillMessage(lang, product, docs){
  const key=String(docs||'').trim().toLowerCase();
  const intent=/^(availability|elérhetőség|verfügbarkeit)$/.test(key)?'availability':
    /^(quotation|ajánlat|angebot)$/.test(key)?'quote':
    /(?:sds|tds|coa|gmp)/i.test(key)?'documents':'general';
  const labels={
    en:{general:'Inquiry regarding product',quote:'Request for quotation',availability:'Request to confirm availability',documents:'Request for documentation',docs:'Requested documentation'},
    hu:{general:'Érdeklődés a következő termékkel kapcsolatban',quote:'Ajánlatkérés',availability:'Elérhetőség egyeztetése',documents:'Dokumentáció kérése',docs:'Igényelt dokumentáció'},
    'de-at':{general:'Anfrage zum Produkt',quote:'Angebotsanfrage',availability:'Anfrage zur Verfügbarkeit',documents:'Anfrage zu Unterlagen',docs:'Benötigte Dokumentation'}
  }[lang];
  return `${labels[intent]}: ${product}${intent==='documents' ? '\n'+labels.docs+': '+docs : ''}`;
}
function initProductPrefill(){document.querySelectorAll('.product-prefill').forEach(a=>a.addEventListener('click',()=>{const p=a.dataset.product||'';const d=a.dataset.docs||'';setTimeout(()=>{const product=document.getElementById('product');const docs=document.getElementById('docs');const msg=document.getElementById('message');const lang=getLang();if(product&&p)product.value=p;if(docs&&d)setDocsValue(docs,d);if(msg&&!msg.value&&p){msg.value=buildPrefillMessage(lang,p,d);}},60);}));}
function initLanguagePreference(){
  document.querySelectorAll('.lang-switcher a[lang]').forEach(a=>a.addEventListener('click',()=>{try{localStorage.setItem('rmtLangSelected',a.getAttribute('lang')||'en')}catch(_){}}));
  const path=window.location.pathname||'/';
  const isEnglishHome=path==='/'||/\/index\.html$/i.test(path)||/\/en\.html$/i.test(path);
  if(!isEnglishHome)return;
  let selected='';try{selected=localStorage.getItem('rmtLangSelected')||''}catch(_){}
  if(selected)return;
  const langs=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||'']).map(v=>String(v).toLowerCase());
  const preferred=langs.find(v=>v.startsWith('hu')||v.startsWith('de'))||'';
  if(!preferred)return;
  const isHu=preferred.startsWith('hu');
  const target=isHu?'/hu.html':'/de-at.html';
  const copy=isHu
    ?{text:'Szeretné magyarul megnyitni az oldalt?',open:'Magyar oldal',stay:'Maradok angolul'}
    :{text:'Möchten Sie die Website auf Deutsch öffnen?',open:'Deutsche Website',stay:'Auf Englisch bleiben'};
  const bar=document.createElement('aside');
  bar.className='language-suggestion';
  bar.setAttribute('role','region');
  bar.setAttribute('aria-label',isHu?'Nyelvi javaslat':'Sprachvorschlag');
  bar.innerHTML=`<p>${copy.text}</p><div><a class="language-suggestion-primary" href="${target}">${copy.open}</a><button type="button">${copy.stay}</button></div>`;
  bar.querySelector('a').addEventListener('click',()=>{try{localStorage.setItem('rmtLangSelected',isHu?'hu':'de-at')}catch(_){}});
  bar.querySelector('button').addEventListener('click',()=>{try{localStorage.setItem('rmtLangSelected','en')}catch(_){}bar.remove();});
  document.body.appendChild(bar);
}

function normalizeQuotationProduct(lang, product){
  return lang==='hu'&&product==='Réz(II)-oxid feed / 1317-38-0'
    ?'Réz(II)-oxid (takarmányipari alapanyag) / 1317-38-0'
    :product;
}

function initInquiryLanguageSwitch(){
  if(!document.getElementById('inquiryFormPanel')||location.hash!=='#contact')return;
  const query=new URLSearchParams(location.search);
  const lang=getLang();
  const product=normalizeQuotationProduct(lang,query.get('product')), docs=(query.get('docs')||'').toLowerCase().trim();
  const intent=/^(quotation|ajánlat|angebot)$/.test(docs)?0:/^(availability|elérhetőség|verfügbarkeit)$/.test(docs)?1:docs==='sds / tds / coa'?2:-1;
  if(!product||intent<0||query.has('type'))return;
  const byLang={
    en:['quotation','availability','SDS / TDS / CoA'],
    hu:['ajánlat','elérhetőség','SDS / TDS / CoA'],
    'de-at':['Angebot','Verfügbarkeit','SDS / TDS / CoA']
  };
  const endpoints={en:'/','hu':'/hu.html','de-at':'/de-at.html'};
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),3500);
  const mapping=fetch('/data/quotation-context.json',{signal:abort.signal})
    .then(res=>res.ok?res.json():null)
    .then(data=>Array.isArray(data?.products)?data.products.find(row=>row[lang]===product):null)
    .catch(()=>null).finally(()=>clearTimeout(timer));
  document.querySelectorAll('.lang-switcher a[lang]').forEach(link=>{
    const linkLocale=String(link.lang).toLowerCase();
    const target=linkLocale==='de'?'de-at':linkLocale;
    if(!Object.hasOwn(byLang,target))return;
    const fallback=link.href;
    const href=mapping.then(row=>{
      if(!row||typeof row[target]!=='string'||!row[target])return fallback;
      const url=new URL(endpoints[target],location.origin);
      url.searchParams.set('product',row[target]);
      url.searchParams.set('docs',byLang[target][intent]);
      url.hash='contact';
      link.href=url.href;
      return url.href;
    });
    let pending=true;
    href.finally(()=>{pending=false;});
    link.addEventListener('click',e=>{
      if(!pending||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      href.then(to=>location.assign(to));
    });
  });
}

function initForm(){
  const form=document.getElementById('inquiryForm'),status=document.getElementById('formStatus');
  if(!form)return;
  const lang=getLang(),t=FORM_TEXT[lang]||FORM_TEXT.en;
  const endpoint=FORM_ENDPOINT;
  form.action=endpoint;
  form.dataset.endpoint='cloudflare-worker';
  const started=document.getElementById('formStartedAt');
  const aField=document.getElementById('challengeA');
  const bField=document.getElementById('challengeB');
  const answer=document.getElementById('humanAnswer');
  const question=document.getElementById('humanQuestion');
  const turnstileBox=document.getElementById('turnstileContainer');
  const submitButton=form.querySelector('button[type="submit"]');
  let widgetId=null;
  let turnstileReady=false;
  let turnstileStarted=false;
  let submitting=false;
  let retrySecurity=null;

  const retrySecurityText={
    en:'Retry security check',
    hu:'Biztonsági ellenőrzés újraindítása',
    'de-at':'Sicherheitsprüfung erneut starten'
  }[lang]||'Retry security check';

  const unconfirmedText={
    en:'We could not confirm receipt of your enquiry. Your entries have been kept. Before resending, please check with',
    hu:'Nem tudtuk visszaigazolni a megkeresés beérkezését. A megadott adatok megmaradtak. Újraküldés előtt kérjük, érdeklődjön ezen a címen:',
    'de-at':'Wir konnten den Eingang Ihrer Anfrage nicht bestätigen. Ihre Eingaben bleiben erhalten. Bitte fragen Sie vor einem erneuten Versand nach bei'
  }[lang];

  const turnstileText={
    en:'Please complete the Cloudflare security check.',
    hu:'Kérjük, végezze el a Cloudflare biztonsági ellenőrzést.',
    'de-at':'Bitte führen Sie die Cloudflare-Sicherheitsprüfung durch.'
  }[lang]||'Please complete the Cloudflare security check.';

  function show(type,msg){if(!status)return;status.className='form-status '+type;status.textContent=msg;}
  function newMathChallenge(){
    const a=Math.floor(Math.random()*7)+2,b=Math.floor(Math.random()*8)+1;
    if(aField)aField.value=String(a);if(bField)bField.value=String(b);if(answer)answer.value='';
    if(question)question.textContent=`${a} + ${b} =`;if(started)started.value=String(Date.now());
  }
  async function requestJson(url,options,timeoutMs){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    try{
      const response=await fetch(url,Object.assign({},options,{signal:controller.signal}));
      const payload=await response.json().catch(()=>null);
      if(controller.signal.aborted)throw new Error('request_timed_out');
      return {response,payload};
    }finally{clearTimeout(timer);}
  }
  async function loadScript(src){
    if(document.querySelector(`script[src="${src}"]`))return;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const failed=()=>{clearTimeout(timer);script.remove();reject(new Error('turnstile_script_unavailable'));};
      const timer=setTimeout(failed,10000);
      script.src=src;script.async=true;script.defer=true;
      script.onload=()=>{clearTimeout(timer);resolve();};
      script.onerror=failed;
      document.head.appendChild(script);
    });
  }
  const turnstileScript='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  function resetTurnstile(){
    turnstileReady=false;
    try{if(window.turnstile&&widgetId!==null)window.turnstile.reset(widgetId);}
    catch(_){console.warn('RMT security widget reset failed');}
  }
  async function initTurnstile(){
    if(turnstileStarted||!turnstileBox)return;
    turnstileStarted=true;
    const retryFocused=retrySecurity===document.activeElement;
    const restoreFocus=target=>{
      if(retryFocused&&(document.activeElement===retrySecurity||document.activeElement===document.body))target?.focus();
    };
    if(retrySecurity)retrySecurity.disabled=true;
    try{
      const {response,payload:cfg}=await requestJson(`${endpoint}/config`,{headers:{Accept:'application/json'},cache:'no-store',credentials:'same-origin'},8000);
      if(!response.ok||!cfg||cfg.ok!==true||!cfg.siteKey)throw new Error('turnstile_config_unavailable');
      await loadScript(turnstileScript);
      await new Promise((resolve,reject)=>{let tries=0;const wait=()=>{if(window.turnstile)return resolve();if(++tries>100)return reject(new Error('turnstile_load_timeout'));setTimeout(wait,50)};wait()});
      turnstileBox.hidden=false;
      widgetId=window.turnstile.render(turnstileBox,{sitekey:cfg.siteKey,action:cfg.action||'contact_form',theme:'light',size:'flexible',language:lang==='de-at'?'de':lang,'refresh-expired':'auto','refresh-timeout':'auto',callback:()=>{turnstileReady=true;if(status?.textContent===turnstileText)show('','')},'expired-callback':()=>{turnstileReady=false},'error-callback':()=>{turnstileReady=false;show('error',turnstileText)}});
      if(submitButton)submitButton.disabled=false;
      if(retrySecurity){
        show('','');
        retrySecurity.hidden=true;
        retrySecurity.disabled=false;
        restoreFocus(form.querySelector('input:not([type="hidden"]):not([tabindex="-1"])'));
      }
    }catch(err){
      console.error('Turnstile initialization failed',err);
      turnstileStarted=false;
      turnstileReady=false;
      if(!window.turnstile)document.querySelector(`script[src="${turnstileScript}"]`)?.remove();
      turnstileBox.hidden=true;
      if(submitButton)submitButton.disabled=true;
      show('error',`${t.fail} office@rawmaterialstrade.com`);
      if(!retrySecurity&&status){
        retrySecurity=document.createElement('button');
        retrySecurity.type='button';
        retrySecurity.className='btn btn-outline btn-sm';
        retrySecurity.dataset.rmtRetrySecurity='';
        retrySecurity.textContent=retrySecurityText;
        retrySecurity.addEventListener('click',()=>initTurnstile());
        status.after(retrySecurity);
      }
      if(retrySecurity){
        retrySecurity.hidden=false;
        retrySecurity.disabled=false;
        restoreFocus(retrySecurity);
      }
    }
  }
  newMathChallenge();
  if(submitButton)submitButton.disabled=true;
  const formPanel=document.getElementById('inquiryFormPanel');
  const formToggle=document.getElementById('inquiryFormToggle');
  const formLauncher=document.getElementById('inquiryFormLauncher');
  const openForm=({focus=false}={})=>{
    if(formPanel)formPanel.hidden=false;
    if(formLauncher)formLauncher.hidden=true;
    if(formToggle){formToggle.setAttribute('aria-expanded','true');formToggle.hidden=true;}
    initTurnstile();
    if(focus){const first=form.querySelector('input:not([type="hidden"]):not([tabindex="-1"])');if(first)requestAnimationFrame(()=>first.focus());}
  };
  if(formToggle){
    if(formLauncher)formLauncher.hidden=false;
    formToggle.hidden=false;
    formToggle.addEventListener('click',()=>openForm({focus:true}));
  }
  const supplierForm=!!form.closest('#supplier-contact');
  if(supplierForm){
    document.querySelectorAll('a[href="#supplier-contact"]').forEach(link=>link.addEventListener('click',()=>openForm({focus:true})));
  }else{
    if(location.hash==='#contact'||new URLSearchParams(location.search).has('product'))openForm();
    document.querySelectorAll('a[href="#contact"],a[href$="#contact"]').forEach(link=>link.addEventListener('click',()=>openForm()));
  }

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(submitting)return;
    if(!form.checkValidity()){form.reportValidity();return;}
    const gdpr=document.getElementById('consentGdpr'),disc=document.getElementById('consentDisclaimer');
    if(gdpr&&!gdpr.checked){show('error',t.gdpr);return;}if(disc&&!disc.checked){show('error',t.disc);return;}
    const expected=Number(aField?.value||0)+Number(bField?.value||0);
    if(!answer||Number(answer.value)!==expected){show('error',t.robot);answer?.focus();return;}
    if(Date.now()-Number(started?.value||Date.now())<4000){show('error',t.fast);return;}
    const token=form.querySelector('input[name="cf-turnstile-response"]')?.value||'';
    if(!turnstileReady||!token){show('error',turnstileText);return;}
    submitting=true;
    show('info',t.sending);if(submitButton)submitButton.disabled=true;
    try{
      const data=new FormData(form);
      data.set('submitted_at',new Date().toISOString());data.set('page_url',window.location.origin+window.location.pathname);data.set('page_title',document.title||'');data.set('language',lang);data.set('form_source','rawmaterialstrade.com');
      const {response,payload}=await requestJson(endpoint,{method:'POST',body:data,headers:{Accept:'application/json'},credentials:'same-origin'},20000);
      if(!response.ok||!payload||payload.ok!==true)throw new Error(`unconfirmed_http_${response.status}`);
      show('success',(payload.confirmationSent===true?form.dataset.successMsg:form.dataset.successBasicMsg)||t.sent);
      try{
        const requestType=data.get('request_type');
        const formRole=requestType==='buyer'?'buyer':requestType==='supplier_partnership'?'supplier':null;
        if(formRole&&window.__rmtAnalyticsConsentGranted&&typeof window.gtag==='function'){
          window.gtag('event','rfq_submission_acknowledged',{form_role:formRole,form_language:lang});
        }
      }catch(_){console.warn('RMT analytics event not recorded');}
      form.reset();newMathChallenge();resetTurnstile();
    }catch(err){
      console.error('RMT form receipt not confirmed',err);
      show('error',`${unconfirmedText} office@rawmaterialstrade.com`);
      resetTurnstile();
    }finally{submitting=false;if(submitButton)submitButton.disabled=false;}
  });
}

function initQueryPrefill(){
  const params=new URLSearchParams(window.location.search);
  const lang=getLang();
  const p=normalizeQuotationProduct(lang,params.get('product')||'');
  const d=params.get('docs')||'';
  const type=params.get('type')||'';
  if(!p&&!d&&!type)return;
  const product=document.getElementById('product');
  const docs=document.getElementById('docs');
  const msg=document.getElementById('message');
  if(product&&p) product.value=p;
  if(docs&&d) setDocsValue(docs,d);
  const requestType=document.getElementById('requestType');
  if(requestType&&type==='supplier') requestType.value='supplier_partnership';
  if(msg&&p&&!msg.value) msg.value=buildPrefillMessage(lang,p,d);
}


function initCertificateModals(){
  const triggers=[...document.querySelectorAll('[data-cert-src]')];
  if(!triggers.length)return;
  const labels={en:['Certificate preview','Close'],hu:['Tanúsítvány előnézete','Bezárás'],'de-at':['Zertifikatvorschau','Schließen']}[getLang()];
  const overlay=document.createElement('div');
  overlay.className='cert-modal';
  overlay.innerHTML='<div class="cert-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="rmt-certificate-title"><div class="cert-modal-header"><div class="cert-modal-title" id="rmt-certificate-title"></div><button type="button" class="cert-modal-close">×</button></div><div class="cert-modal-body"></div></div>';
  document.body.appendChild(overlay);
  const titleEl=overlay.querySelector('.cert-modal-title');
  const bodyEl=overlay.querySelector('.cert-modal-body');
  const closeBtn=overlay.querySelector('.cert-modal-close');
  closeBtn.setAttribute('aria-label',labels[1]);
  let opener=null, background=[];
  const close=()=>{
    if(!overlay.classList.contains('open'))return;
    overlay.classList.remove('open');
    bodyEl.replaceChildren();
    background.forEach(el=>{el.inert=false;});background=[];
    opener?.focus({preventScroll:true});opener=null;
  };
  const open=(trigger,src,title,alt)=>{
    opener=trigger;titleEl.textContent=title||labels[0];
    const isPdf=/\.pdf($|\?)/i.test(src);
    const media=document.createElement(isPdf?'iframe':'img');
    media.src=src;
    if(isPdf){media.title=alt||title||labels[0];media.tabIndex=-1;media.style.width='100%';media.style.minHeight='70vh';}
    else media.alt=alt||title||labels[0];
    bodyEl.replaceChildren(media);
    overlay.classList.add('open');closeBtn.focus({preventScroll:true});
    background=[...document.body.children].filter(el=>el!==overlay&&!el.inert&&!/^(SCRIPT|STYLE)$/.test(el.tagName));
    background.forEach(el=>{el.inert=true;});
  };
  triggers.forEach(btn=>btn.addEventListener('click',e=>{e.preventDefault();open(btn,btn.dataset.certSrc,btn.dataset.certTitle||btn.textContent.trim(),btn.dataset.certAlt||btn.dataset.certTitle);}));
  closeBtn.addEventListener('click',close);
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  document.addEventListener('keydown',e=>{
    if(!overlay.classList.contains('open'))return;
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.key==='Tab'){e.preventDefault();closeBtn.focus();}
  });
}


function initCategoryVisualState(){
  document.querySelectorAll('.category-accordion').forEach(details=>{
    const summary=details.querySelector('.category-summary');
    const sync=()=>summary&&summary.classList.toggle('open',details.open);
    details.addEventListener('toggle',sync);
    sync();
  });
}


function initHeroHoverVideo(){
  const canHover = window.matchMedia && window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  if(!canHover) return;
  document.querySelectorAll('.hero[data-hero-hover="true"]').forEach(hero=>{
    const video = hero.querySelector('.hero-hover-video');
    if(!video) return;
    let prepared=false;
    const start=()=>{
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      hero.classList.add('hero-video-active');
      if(!prepared){ const image=hero.querySelector('.hero-poster img'); if(image && image.currentSrc) video.poster=image.currentSrc; video.load(); prepared=true; }
      const p=video.play();
      if(p && typeof p.catch==='function') p.catch(()=>{});
    };
    const stop=()=>{
      hero.classList.remove('hero-video-active');
      video.pause();
      try{ video.currentTime=0; }catch(e){}
    };
    hero.addEventListener('pointerenter', start, {passive:true});
    hero.addEventListener('pointerleave', stop, {passive:true});
    hero.addEventListener('focusin', start);
    hero.addEventListener('focusout', stop);
  });
}


function initHeroParallax(){
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = window.matchMedia && window.matchMedia('(min-width: 900px)').matches;
  if(reduce || !desktop) return;
  const heroes=[...document.querySelectorAll('.hero, .product-hero-rich, .product-hero-detail, .ai-profile-hero')]
    .filter(el=>!el.closest('header, footer'));
  if(!heroes.length) return;
  heroes.forEach(el=>el.classList.add('hero-parallax-enabled'));
  let ticking=false;
  const update=()=>{
    const vh=window.innerHeight || document.documentElement.clientHeight || 900;
    heroes.forEach(el=>{
      const r=el.getBoundingClientRect();
      if(r.bottom < -80 || r.top > vh + 80) return;
      const center=r.top + r.height/2;
      const progress=(center - vh/2) / vh;
      const depth=el.classList.contains('has-hover-media') ? 34 : 22;
      const y=Math.max(-42, Math.min(42, progress * -depth));
      el.style.setProperty('--hero-parallax-y', y.toFixed(2)+'px');
    });
    ticking=false;
  };
  const request=()=>{ if(!ticking){ ticking=true; window.requestAnimationFrame(update); } };
  update();
  window.addEventListener('scroll', request, {passive:true});
  window.addEventListener('resize', request, {passive:true});
}


function initFloatingContact(){
  if(document.querySelector('.rmt-contact-fab'))return;
  const lang=getLang();
  const copy={
    en:{open:'Business enquiries',email:'Request a quotation by email',call:'Speak with our sales team',whatsapp:'WhatsApp business enquiry'},
    hu:{open:'Üzleti kapcsolatfelvétel',email:'Ajánlatkérés e-mailben',call:'Telefonos egyeztetés',whatsapp:'Üzleti megkeresés WhatsAppon'},
    'de-at':{open:'Geschäftsanfragen',email:'Angebot per E-Mail anfordern',call:'Direkt mit dem Vertrieb sprechen',whatsapp:'Geschäftsanfrage per WhatsApp'}
  }[lang]||{open:'Business enquiries',email:'Request a quotation by email',call:'Speak with our sales team',whatsapp:'WhatsApp business enquiry'};
  const root=document.createElement('div');
  root.className='rmt-contact-fab';
  const trigger=document.createElement('button');
  trigger.type='button';
  trigger.className='rmt-contact-trigger';
  trigger.textContent=copy.open;
  trigger.setAttribute('aria-expanded','false');
  trigger.setAttribute('aria-controls','rmt-contact-options');
  const panel=document.createElement('div');
  panel.id='rmt-contact-options';
  panel.className='rmt-contact-options';
  panel.hidden=true;
  const links=[
    {text:copy.email,href:'mailto:nikoletta.kadar@rawmaterialstrade.com'},
    {text:copy.call,href:'tel:+36205567917'},
    {text:copy.whatsapp,href:'https://wa.me/36205567917',external:true}
  ];
  links.forEach(item=>{
    const a=document.createElement('a');
    a.href=item.href;
    a.textContent=item.text;
    if(item.external){a.target='_blank';a.rel='noopener noreferrer';}
    panel.appendChild(a);
  });
  const close=()=>{
    panel.hidden=true;
    trigger.setAttribute('aria-expanded','false');
  };
  trigger.addEventListener('click',()=>{
    const opening=panel.hidden;
    panel.hidden=!opening;
    trigger.setAttribute('aria-expanded',String(opening));
  });
  document.addEventListener('pointerdown',event=>{if(!root.contains(event.target))close();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){close();trigger.focus();}});
  // Keep keyboard tab order logical: trigger first, then the revealed links.
  root.append(trigger,panel);
  document.body.appendChild(root);
  root.hidden=false;
  // Permanent visibility: do not hide on footer or cookie banner.
  // The contact action remains available while scrolling, at the footer and during consent.
  // The expanded panel still closes on outside interaction or Escape.
}

function initSmoothScroll(){document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href');if(id&&id.length>1){const el=document.querySelector(id);if(el){e.preventDefault();el.scrollIntoView({behavior:'smooth',block:'start'});}}}));}
function initAnalyticsEvents(){
  const send=(name,params={})=>{
    if(!window.__rmtAnalyticsConsentGranted||typeof window.gtag!=='function')return false;
    window.gtag('event',name,Object.assign({page_language:getLang(),page_path:location.pathname},params));
    return true;
  };
  const product=document.querySelector('.product-hero-rich h1,.product-hero-detail h1');
  if(product)send('view_item',{item_name:product.textContent.trim(),item_page:location.pathname});
  document.querySelectorAll('a[href*="#contact"],.inquiry-form-toggle,.rmt-contact-trigger').forEach(link=>link.addEventListener('click',()=>send('select_content',{content_type:'sales_cta',content_name:(link.textContent||'').trim().slice(0,100)})));
  const form=document.getElementById('inquiryForm');
  if(form){
    let started=false;
    const dimensions=()=>{
      const type=form.elements.namedItem('request_type')?.value;
      const role=type==='buyer'?'buyer':type==='supplier_partnership'?'supplier':null;
      return role?{form_name:'b2b_inquiry',form_role:role}:null;
    };
    form.addEventListener('focusin',()=>{
      if(started)return;
      const params=dimensions();
      if(params)started=send('form_start',params);
    });
    form.addEventListener('submit',()=>{
      const params=dimensions();
      if(params)send('form_submit_attempt',params);
    });
  }
}
document.addEventListener('DOMContentLoaded',()=>{initLanguagePreference();initNav();initCookieBanner();initFAQ();initCatalogue();initProductPrefill();initQueryPrefill();initInquiryLanguageSwitch();initCertificateModals();initCategoryVisualState();initHeroHoverVideo();initHeroParallax();initForm();initSmoothScroll();initFloatingContact();initAnalyticsEvents();});
