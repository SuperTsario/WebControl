"use strict";
const $ = id => document.getElementById(id);
let scope = "site", host = null, tabId = null, data = {}, queue = Promise.resolve();
const keys = ["global","sites","enabled"];

function render() {
  const profile = getProfile(data, host);
  const local = scope === "site";
  const values = local ? profile.values : profile.global;
  $("site-tab").disabled = !host;
  $("site-tab").classList.toggle("selected",local);
  $("global-tab").classList.toggle("selected",!local);
  $("host").textContent = host || "Служебная страница браузера";
  $("status").textContent = host ? (profile.enabled ? "Активно" : "Выключено") : "";
  $("status").classList.toggle("off", !profile.enabled);
  $("master-label").textContent = local ? "Расширение на этом сайте" : "Расширение на всех сайтах";
  $("master-desc").textContent = local ? "Индивидуальные настройки домена" : "Общий переключатель и настройки по умолчанию";
  $("master").checked = local ? profile.enabled : data.enabled !== false;
  $("master").disabled = local && data.enabled === false;
  $("notice").hidden = !(local && data.enabled === false) && !!host;
  $("notice").textContent = !host ? "На внутренних страницах браузера расширения не работают." : "Расширение глобально выключено. Включите его во вкладке «Все сайты».";
  $("pick").disabled = !host || !profile.enabled;
  $("permanent").disabled = !host || !profile.enabled;
  $("undo").disabled = !host || !profile.enabled;
  $("reset").textContent = local ? "Сбросить настройки сайта" : "Сбросить общие настройки";
  $("reset").disabled = local && !profile.site;
  $("features").replaceChildren();
  let group, prev;
  for (const f of FEATURES) {
    if (f.group !== prev) {
      const title = document.createElement("h2"); title.textContent=f.group; title.className="group-title";
      group=document.createElement("div");group.className="group";
      $("features").append(title,group);prev=f.group;
    }
    const label=document.createElement("label");label.className="feature";
    const text=document.createElement("span");text.textContent=f.label;
    const sub=document.createElement("small");sub.textContent=f.desc;text.append(sub);
    const input=document.createElement("input");input.type="checkbox";input.className="switch";input.checked=values[f.key];input.disabled=local ? !profile.enabled : data.enabled===false;
    input.setAttribute("aria-label",f.label);
    input.addEventListener("change",()=>saveSetting(f.key,input.checked,scope));
    label.append(text,input); group.append(label);
  }
}
function change(mutator) {
  queue = queue.catch(()=>{}).then(async() => {
    const current = await chrome.storage.local.get(keys);
    const patch = mutator(current);
    if (patch) await chrome.storage.local.set(patch);
    data = await chrome.storage.local.get(keys);
    render();
  }).catch(()=>{$("feedback").textContent="Не удалось сохранить настройки.";});
}
function updateSite(current, transform) {
  const sites = {...current.sites};
  const old = Object.hasOwn(sites,host) ? sites[host] : {};
  Object.defineProperty(sites,host,{value:transform(old),enumerable:true,writable:true,configurable:true});
  return {sites};
}
function saveSetting(key,value,mode) {
  change(current => mode === "site" && host
    ? updateSite(current,old=>({...old,values:{...old.values,[key]:value}}))
    : {global:{...normalize(current.global),[key]:value}});
}
$("master").addEventListener("change",e=>{
  const value=e.target.checked, mode=scope;
  change(current => mode==="site" && host ? updateSite(current,old=>({...old,enabled:value})) : {enabled:value});
});
$("site-tab").addEventListener("click",()=>{scope="site";render()});
$("global-tab").addEventListener("click",()=>{scope="global";render()});
$("reset").addEventListener("click",()=>{
  const mode=scope;
  if(mode==="site" && host && data.sites?.[host] && (data.sites[host].hidden?.length || data.sites[host].css) && !window.confirm("Сбросить настройки сайта вместе с сохранёнными правилами скрытия и CSS?")) return;
  change(current=>{
    if(mode==="site" && host){const sites={...current.sites};delete sites[host];return {sites};}
    return {global:{...DEFAULTS},enabled:true};
  });
});
async function pageAction(type) {
  if (!host) return;
  try {
    const result = await chrome.tabs.sendMessage(tabId,{type},{frameId:0});
    if (result?.ok && ["wc:pick","wc:permanent"].includes(type)) window.close();
    else $("feedback").textContent=result?.ok?"Элемент восстановлен.":type==="wc:undo"?"Нет скрытых элементов.":"Обновите страницу и повторите.";
  } catch {$("feedback").textContent="Обновите страницу и повторите.";}
}
$("permanent").addEventListener("click",()=>pageAction("wc:permanent"));
$("options").addEventListener("click",async()=>{if(host)await chrome.storage.local.set({optionsHost:host});await chrome.runtime.openOptionsPage();});
$("pick").addEventListener("click",()=>pageAction("wc:pick"));
$("undo").addEventListener("click",()=>pageAction("wc:undo"));
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area==="local" && keys.some(k=>k in changes)) {data=await chrome.storage.local.get(keys);render();}
});
(async()=>{
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    host=hostOf(tab?.url);tabId=tab?.id;
    if(!host) scope="global";
    data=await chrome.storage.local.get(keys);
    render();
  } catch {$("feedback").textContent="Не удалось прочитать настройки."; }
})();
