importScripts("settings.js","ad-filters.js");

const CSS = {
  scrollbars: `* {scrollbar-width:auto!important;scrollbar-color:auto!important;} *::-webkit-scrollbar {display:block!important;width:12px!important;height:12px!important;}`,
  zoom: `html,body {touch-action:pan-x pan-y pinch-zoom!important;}`,
  overlays: `.newsletter-popup,.subscribe-popup,.advertisement-modal,.ad-overlay {display:none!important;}`,
  ads: `:is(${WC_AD_SELECTORS.join(",")}):not(html,body) {display:none!important;}`,
  selection: `*, *::before, *::after { -webkit-user-select: text !important; user-select: text !important; }
  input, textarea, button, select, [contenteditable], [contenteditable] *, [role="textbox"], [role="textbox"] * { -webkit-user-select: auto !important; user-select: auto !important; }`,
  cursor: `*, *::before, *::after { cursor: auto !important; }
  a[href], a[href] *, button, button *, summary, summary *, label[for], [role="button"], [role="button"] *, [role="link"], [role="link"] *, input[type="button"], input[type="submit"], input[type="checkbox"], input[type="radio"] { cursor: pointer !important; }
  textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], input[type="url"], [contenteditable="true"] { cursor: text !important; }
  :disabled, [aria-disabled="true"] { cursor: not-allowed !important; }`,
  overflow: `html { overflow: auto !important; overscroll-behavior: auto !important; } body {overflow:visible!important;overscroll-behavior:auto!important;}`,
  motion: `*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }`
};

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== "wc:sync" || sender.tab?.id == null || !sender.documentId) return;
  (async () => {
    const data = await chrome.storage.local.get(["global","sites","enabled","blockedDomains"]);
    const host = hostOf(sender.tab.url) || hostOf(sender.url);
    const profile = getProfile(data, host);
    const target = {tabId: sender.tab.id, documentIds: [sender.documentId]};
    const applied = [];
    const errors = [];
    const site = profile.site;
    const savedHidden = profile.enabled && sender.frameId === 0 && Array.isArray(site?.hidden) ? site.hidden.filter(x=>typeof x==="string") : [];
    const custom = profile.enabled && sender.frameId === 0 ? [
      ...savedHidden.map(s=>`${s} {display:none!important;}`),
      typeof site?.css === "string" ? site.css : ""
    ].join("\n") : "";
    let currentCustom = typeof message.custom === "string" ? message.custom : "";
    if(currentCustom !== custom){
      try {
        if(currentCustom) await chrome.scripting.removeCSS({target,css:currentCustom,origin:"USER"});
        currentCustom = "";
        if(custom.trim()) await chrome.scripting.insertCSS({target,css:custom,origin:"USER"});
        currentCustom = custom;
      } catch {errors.push("custom");}
    }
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
    respond({enabled:profile.enabled, values:profile.values, applied, errors, custom:currentCustom, hidden:savedHidden, blockedDomains:profile.values.ads ? (Array.isArray(data.blockedDomains) ? data.blockedDomains.filter(validDomain) : []) : []});
  })().catch(() => respond({error:true}));
  return true;
});

// Session rules match top-level tab profiles rather than the initiating iframe domain.
const RULE_ID = 1;
let ruleQueue = Promise.resolve();
let legacyCleared = false;
function adRules(data, tabs) {
  const tabIds = tabs.filter(tab => {
    const host = hostOf(tab.pendingUrl || tab.url);
    const profile = getProfile(data, host);
    return host && Number.isInteger(tab.id) && profile.enabled && profile.values.ads;
  }).map(tab => tab.id);
  const domains = [...new Set([...WC_AD_DOMAINS, ...(Array.isArray(data.blockedDomains) ? data.blockedDomains : [])])]
    .filter(x => typeof x === "string" && validDomain(x));
  if (!tabIds.length || !domains.length) return [];
  const resourceTypes=["script","image","stylesheet","font","media","xmlhttprequest","sub_frame","ping","other","object","websocket"];
  const rules=[{id:RULE_ID,priority:1,action:{type:"block"},condition:{tabIds,requestDomains:domains,resourceTypes}}];
  for(const [index,urlFilter] of WC_AD_URL_FILTERS.entries())rules.push({
    id:RULE_ID+index+1,priority:1,action:{type:"block"},condition:{tabIds,urlFilter,resourceTypes}
  });
  return rules;
}
function refreshRules() {
  ruleQueue = ruleQueue.catch(()=>{}).then(async()=>{
    const api = chrome.declarativeNetRequest;
    if (!legacyCleared) {
      const old = await api.getDynamicRules();
      if (old.length) await api.updateDynamicRules({removeRuleIds:old.map(r=>r.id)});
      legacyCleared = true;
    }
    const [data,tabs,current] = await Promise.all([
      chrome.storage.local.get(["global","sites","enabled","blockedDomains"]),
      chrome.tabs.query({}),api.getSessionRules()
    ]);
    const rules = adRules(data,tabs);
    await api.updateSessionRules({removeRuleIds:current.map(r=>r.id),addRules:rules});
  });
  return ruleQueue;
}
const scheduleRules = () => refreshRules().catch(console.error);
chrome.runtime.onInstalled.addListener(scheduleRules);
chrome.runtime.onStartup.addListener(scheduleRules);
chrome.tabs.onCreated.addListener(scheduleRules);
chrome.tabs.onRemoved.addListener(scheduleRules);
chrome.tabs.onUpdated.addListener((_id,change)=>{if(change.url || change.status)scheduleRules();});
chrome.storage.onChanged.addListener((c,a)=>{if(a==="local"&&["global","sites","enabled","blockedDomains"].some(k=>k in c))scheduleRules();});
let hideQueue=Promise.resolve();
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(m?.type!=='wc:hide'||!s.tab||typeof m.selector!=='string'||m.selector.length>2048)return;
 const host=hostOf(s.tab.url);if(!host || s.frameId!==0)return;
 hideQueue=hideQueue.catch(()=>{}).then(async()=>{const d=await chrome.storage.local.get(['sites','enabled']);const sites={...d.sites};const old=Object.hasOwn(sites,host)?sites[host]:{};if(!getProfile(d,host).enabled)throw Error('disabled');Object.defineProperty(sites,host,{value:{...old,hidden:[...new Set([...(old.hidden||[]),m.selector])]},enumerable:true});await chrome.storage.local.set({sites});});
 hideQueue.then(()=>reply({ok:true}),()=>reply({ok:false}));return true;
});
