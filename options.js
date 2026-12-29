"use strict";
const $ = id => document.getElementById(id);
let host = "";
const lines = s => [...new Set(s.split("\n").map(x=>x.trim()).filter(Boolean))];
function selectors(text) {
  const values = lines(text);
  for(const s of values) {
    if(s.length > 2048) throw Error("Слишком длинный CSS-селектор.");
    document.querySelector(s);
  }
  return values;
}
function domains(text) {
  const values = lines(text.toLowerCase());
  if(!values.every(validDomain)) throw Error("Введите домены без протокола и пути.");
  return values;
}
function siteValue(s) { return s && typeof s==="object" && !Array.isArray(s) ? s : {}; }
async function load() {
  const h = $("host").value.trim().toLowerCase();
  if(!validDomain(h)) throw Error("Введите домен без протокола.");
  const d = await chrome.storage.local.get("sites");
  const site = Object.hasOwn(d.sites || {},h) ? siteValue(d.sites[h]) : {};
  host = h;
  $("hidden").value = (site.hidden || []).join("\n");
  $("css").value = site.css || "";
}
async function loadDomains() {
  const d=await chrome.storage.local.get("blockedDomains");
  $("domains").value=(d.blockedDomains||[]).join("\n");
}
const run=fn=>async()=>{
  try {await fn();$("status").textContent="Готово.";}
  catch(e){$("status").textContent=e.message || "Не удалось выполнить действие.";}
};
$("load").onclick=run(load);
$("save").onclick=run(async()=>{
  if(host!==$("host").value.trim().toLowerCase() || !validDomain(host)) throw Error("Сначала откройте домен.");
  const hidden=selectors($("hidden").value);
  const d=await chrome.storage.local.get("sites"), sites={...d.sites};
  Object.defineProperty(sites,host,{value:{...(Object.hasOwn(sites,host)?siteValue(sites[host]):{}),hidden,css:$("css").value},enumerable:true,writable:true,configurable:true});
  await chrome.storage.local.set({sites});
});
$("save-domains").onclick=run(async()=>{await chrome.storage.local.set({blockedDomains:domains($("domains").value)});});
$("export").onclick=run(async()=>{
  const d=await chrome.storage.local.get(["global","sites","enabled","blockedDomains"]);
  const url=URL.createObjectURL(new Blob([JSON.stringify(d,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="webcontrol-settings.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$("import").onchange=run(async()=>{
  const file=$("import").files[0];if(!file)return;
  try {
    const d=JSON.parse(await file.text());
    if(!d || typeof d!=="object" || Array.isArray(d) ||
      !["global","sites","enabled","blockedDomains"].some(k=>Object.hasOwn(d,k))) throw Error("Это не файл настроек WebControl.");
    if(d.sites!=null && (typeof d.sites!=="object" || Array.isArray(d.sites))) throw Error("Некорректные профили.");
    const sites=Object.create(null);
    for(const [h,s] of Object.entries(d.sites||{})){
      if(!validDomain(h) || !s || typeof s!=="object" || Array.isArray(s))throw Error("Некорректный профиль.");
      if(s.hidden!=null && (!Array.isArray(s.hidden) || !s.hidden.every(x=>typeof x==="string")))throw Error("Некорректные селекторы.");
      const hidden=selectors((s.hidden||[]).join("\n"));
      sites[h]={enabled:s.enabled!==false,values:Object.fromEntries(FEATURES.filter(f=>typeof s.values?.[f.key]==="boolean").map(f=>[f.key,s.values[f.key]])),hidden,css:typeof s.css==="string"?s.css:""};
    }
    const blocked=d.blockedDomains||[];
    if(!Array.isArray(blocked)||!blocked.every(x=>typeof x==="string"&&validDomain(x)))throw Error("Некорректные рекламные домены.");
    await chrome.storage.local.set({global:normalize(d.global),enabled:d.enabled!==false,sites,blockedDomains:[...new Set(blocked)]});
    if(host)await load();await loadDomains();
  } finally {$("import").value="";}
});
(async()=>{
  await loadDomains();
  const [tab]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
  const stored=await chrome.storage.local.get("optionsHost");
  const h=hostOf(tab?.url)||stored.optionsHost;
  if(validDomain(h)){$("host").value=h;await load();}
})().catch(()=>{$("status").textContent="Не удалось загрузить настройки.";});
