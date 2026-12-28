importScripts("settings.js");

const CSS = {
  scrollbars: `* {scrollbar-width:auto!important;} *::-webkit-scrollbar {display:block!important;width:12px!important;height:12px!important;}`,
  zoom: `html,body {touch-action:pan-x pan-y pinch-zoom!important;}`,
  overlays: `.newsletter-popup,.subscribe-popup,.advertisement-modal,.ad-overlay {display:none!important;}`,
  ads: `.ad-banner,.adsbygoogle,[data-ad-slot],.advertisement {display:none!important;}`,
  selection: `*, *::before, *::after { -webkit-user-select: text !important; user-select: text !important; }
  input, textarea, [contenteditable] { -webkit-user-select: auto !important; user-select: auto !important; }`,
  cursor: `*, *::before, *::after { cursor: auto !important; }
  a[href], a[href] *, button, button *, summary, summary *, label[for], [role="button"], [role="button"] *, [role="link"], [role="link"] *, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"] { cursor: pointer !important; }
  textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="url"], [contenteditable="true"] { cursor: text !important; }
  :disabled, [aria-disabled="true"] { cursor: not-allowed !important; }`,
  overflow: `html, body { overflow: auto !important; overscroll-behavior: auto !important; }`,
  motion: `*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }`
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "wc:sync" || sender.tab?.id == null || !sender.documentId) return;
  (async () => {
    const data = await chrome.storage.local.get(["global","sites","enabled"]);
    const host = hostOf(sender.tab.url) || hostOf(sender.url);
    const profile = getProfile(data, host);
    const target = {tabId: sender.tab.id, documentIds: [sender.documentId]};
    const applied = [];
    const custom = profile.enabled ? [ ...(Array.isArray(data.sites?.[host]?.hidden) ? data.sites[host].hidden : []).map(s=>`${s} {display:none!important;}`), typeof data.sites?.[host]?.css === "string" ? data.sites[host].css : "" ].join("\n") : "";
    if(message.custom !== custom){
      if(message.custom) await chrome.scripting.removeCSS({target,css:message.custom,origin:"USER"}).catch(()=>{});
      if(custom.trim()) await chrome.scripting.insertCSS({target,css:custom,origin:"USER"});
    }
    const errors = [];
    for (const [key, css] of Object.entries(CSS)) {
      const was = Array.isArray(message.applied) && message.applied.includes(key);
      const should = profile.enabled && profile.values[key];
      try {
        if (should && !was) await chrome.scripting.insertCSS({target,css,origin:"USER"});
        if (!should && was) await chrome.scripting.removeCSS({target,css,origin:"USER"});
        if (should) applied.push(key);
      } catch {
        if (was) applied.push(key);
        errors.push(key);
      }
    }
    respond({enabled:profile.enabled, values:profile.values, applied, errors, custom});
  })().catch(() => respond({error:true}));
  return true;
});

const AD_DOMAINS = ['doubleclick.net','googlesyndication.com','googleadservices.com','adnxs.com','adform.net','taboola.com','outbrain.com','criteo.com','criteo.net','adsrvr.org','rubiconproject.com','pubmatic.com','openx.net','advertising.com','media.net','bidswitch.net','smartadserver.com','adroll.com'];
let ruleQueue=Promise.resolve();
function refreshRules(){
  ruleQueue=ruleQueue.catch(()=>{}).then(async()=>{
    const data=await chrome.storage.local.get(['global','sites','enabled','blockedDomains']);
    const api=chrome.declarativeNetRequest;
    const old=await api.getDynamicRules();
    const rules=[]; let id=1;
    const global=data.enabled!==false && normalize(data.global).ads;
    const sites=Object.keys(data.sites||{});
    const enabled=sites.filter(h=>{const p=getProfile(data,h);return p.enabled&&p.values.ads;});
    const disabled=sites.filter(h=>!enabled.includes(h));
    const domains=[...new Set([...AD_DOMAINS,...(Array.isArray(data.blockedDomains)?data.blockedDomains:[])])].filter(x=>typeof x==='string'&&/^[a-z0-9.-]+$/.test(x));
    if(global||enabled.length){
      const condition={requestDomains:domains,resourceTypes:['script','image','stylesheet','font','media','xmlhttprequest','sub_frame','ping','other']};
      if(global&&disabled.length)condition.excludedInitiatorDomains=disabled;
      if(!global)condition.initiatorDomains=enabled;
      rules.push({id:id++,priority:1,action:{type:'block'},condition});
    }
    await api.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules:rules});
  });return ruleQueue;
}
chrome.runtime.onInstalled.addListener(()=>refreshRules().catch(console.error));
chrome.runtime.onStartup.addListener(()=>refreshRules().catch(console.error));
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&['global','sites','enabled','blockedDomains'].some(k=>k in c))refreshRules().catch(console.error);});
let hideQueue=Promise.resolve();
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m?.type!=='wc:hide'||!s.tab||typeof m.selector!=='string'||m.selector.length>2048)return;
 const host=hostOf(s.tab.url);if(!host)return;
 hideQueue=hideQueue.catch(()=>{}).then(async()=>{const d=await chrome.storage.local.get('sites');const sites={...d.sites};const old=Object.hasOwn(sites,host)?sites[host]:{};Object.defineProperty(sites,host,{value:{...old,hidden:[...new Set([...(old.hidden||[]),m.selector])]},enumerable:true});await chrome.storage.local.set({sites});});
 hideQueue.then(()=>reply({ok:true}),()=>reply({ok:false}));return true;
});
