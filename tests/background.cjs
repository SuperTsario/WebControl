"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=path.join(__dirname,".."), read=n=>fs.readFileSync(path.join(root,n),"utf8");
const hooks=()=>({handlers:[],addListener(fn){this.handlers.push(fn)}});
let cfg={}, tabs=[], session=[], legacy=[{id:1}], calls=[];
const chrome={
  runtime:{onMessage:hooks(),onInstalled:hooks(),onStartup:hooks()},
  storage:{local:{get:async()=>cfg,set:async patch=>Object.assign(cfg,patch)},onChanged:hooks()},
  tabs:{query:async()=>tabs,onCreated:hooks(),onRemoved:hooks(),onUpdated:hooks()},
  scripting:{insertCSS:async x=>calls.push(["insert",x]),removeCSS:async x=>calls.push(["remove",x])},
  declarativeNetRequest:{
    getDynamicRules:async()=>legacy,updateDynamicRules:async()=>{legacy=[]},
    getSessionRules:async()=>session,updateSessionRules:async x=>{session=x.addRules}
  }
};
const ctx=vm.createContext({chrome,URL,console});
ctx.importScripts=(...names)=>names.forEach(n=>vm.runInContext(read(n),ctx));
vm.runInContext(read("background.js"),ctx);
const evalCode=s=>vm.runInContext(s,ctx);
const sync=(message={},frameId=0)=>new Promise(resolve=>chrome.runtime.onMessage.handlers[0](
  {type:"wc:sync",...message},{tab:{id:5,url:"https://example.com"},url:"https://embedded.test",documentId:"doc",frameId},resolve
));
const json=x=>JSON.parse(JSON.stringify(x));
(async()=>{
  assert.equal(evalCode("FEATURES.length"),19);
  const cssKeys=evalCode("Object.keys(CSS)");
  assert.deepEqual(json(cssKeys.sort()),["ads","cursor","motion","overflow","overlays","scrollbars","selection","zoom"].sort());
  cfg={global:Object.fromEntries(cssKeys.map(k=>[k,true])),sites:{"example.com":{hidden:["#banner"],css:"p{color:red}"}}};
  const all=await sync();
  assert.equal(all.applied.length,cssKeys.length);assert.equal(calls.length,cssKeys.length+1);
  assert.ok(all.custom.includes("#banner"));assert.ok(calls.every(([,x])=>x.origin==="USER"));
  calls=[];await sync({applied:all.applied,custom:all.custom});assert.equal(calls.length,0);
  calls=[];const iframe=await sync({},2);assert.equal(iframe.custom,"");assert.equal(iframe.applied.length,cssKeys.length);
  calls=[];cfg.enabled=false;const off=await sync({applied:all.applied,custom:all.custom});
  assert.equal(off.applied.length,0);assert.equal(off.custom,"");assert.ok(calls.every(([type])=>type==="remove"));
  tabs=[{id:1,url:"https://example.com"},{id:2,url:"https://sub.example.com"},{id:3,url:"https://other.com"},{id:4,url:"chrome://settings"}];
  cfg={global:{ads:true},sites:{"example.com":{values:{ads:false}}},blockedDomains:["ads.example","bad domain"]};
  await evalCode("refreshRules()");
  assert.equal(legacy.length,0);assert.ok(session.length>1);
  assert.deepEqual(json(session[0].condition.tabIds),[2,3]);assert.ok(session[0].condition.requestDomains.includes("ads.example"));
  assert.ok(!session[0].condition.requestDomains.includes("bad domain"));assert.ok(session.every(r=>!r.condition.resourceTypes.includes("main_frame")));
  assert.ok(session[0].condition.requestDomains.includes("an.yandex.ru"));
  assert.ok(session.some(r=>r.condition.urlFilter==="||yastatic.net/s3/adv/"));
  assert.deepEqual(json(session.map(r=>r.condition.tabIds)),json(session.map(()=>[2,3])));
  cfg={global:{ads:false},sites:{"example.com":{values:{ads:true}}}};
  await evalCode("refreshRules()");assert.deepEqual(json(session[0].condition.tabIds),[1]);
  cfg.enabled=false;await evalCode("refreshRules()");assert.equal(session.length,0);
  console.log("OK: all 8 CSS switches, custom CSS scope, session ad rules, domain exceptions and legacy migration.");
})().catch(err=>{console.error(err);process.exitCode=1;});
