"use strict";
const fs=require("node:fs"), vm=require("node:vm"), assert=require("node:assert/strict"), path=require("node:path");
const root=path.join(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const manifest=JSON.parse(read("manifest.json"));
assert.equal(manifest.manifest_version,3);
assert.equal(manifest.content_scripts[0].world,"MAIN");
for(const file of [...manifest.content_scripts.flatMap(s=>s.js),...Object.values(manifest.icons),manifest.action.default_popup,manifest.background.service_worker]) assert.ok(fs.existsSync(path.join(root,file)),file);
for(const file of ["main.js","bridge.js","background.js","settings.js","popup.js"]) new vm.Script(read(file),{filename:file});
const settings=vm.createContext({URL});
vm.runInContext(read("settings.js"),settings);
const evalSetting=script=>vm.runInContext(script,settings);
assert.equal(evalSetting("FEATURES.length"),19);
assert.equal(evalSetting("getProfile({},'example.com').values.copy"),true);
assert.equal(evalSetting("getProfile({},'example.com').values.scroll"),false);
assert.equal(evalSetting("getProfile({enabled:false},'example.com').enabled"),false);
assert.equal(evalSetting("getProfile({sites:{'example.com':{enabled:false}}},'example.com').enabled"),false);
assert.equal(evalSetting("getProfile({global:{cursor:true},sites:{'example.com':{values:{cursor:false}}}},'example.com').values.cursor"),false);
assert.equal(evalSetting("getProfile({global:{cursor:true},sites:{'example.com':{values:{cursor:false}}}},'other.com').values.cursor"),true);
assert.equal(evalSetting("hostOf('chrome://extensions')"),null);

// Minimal page-world mock for deterministic tests; not a real browser.
let clock=0, callbacks=new Map(), actions=[];
class EventTarget {
  addEventListener(type,fn){if(!callbacks.has(type))callbacks.set(type,[]);callbacks.get(type).push(fn);}
}
class Event {
  constructor(props){Object.assign(this,props)}
  stopImmediatePropagation(){this.stopped=true;}
  preventDefault(){this.prevented=true;}
}
class Element extends EventTarget {
  scroll(){actions.push("scroll")}
  scrollTo(){actions.push("scrollTo")}
  scrollBy(){actions.push("scrollBy")}
  scrollIntoView(){actions.push("scrollIntoView")}
  get scrollTop(){return this.top||0}
  set scrollTop(x){this.top=x}
  get scrollLeft(){return this.left||0}
  set scrollLeft(x){this.left=x}
  requestPointerLock(){actions.push("pointer");return Promise.resolve()}
  hasAttribute(){return false}
  querySelectorAll(){return []}
}
class HTMLElement extends Element {focus(){actions.push("focus")}}
class HTMLMediaElement extends HTMLElement {
  play(){actions.push("play");return Promise.resolve()}
  pause(){actions.push("pause")}
}
class MutationObserver {observe(){} disconnect(){}}
const window=new EventTarget();
window.scroll=()=>actions.push("windowScroll");
const document={querySelectorAll:()=>[],pointerLockElement:null};
const context=vm.createContext({EventTarget,Event,Element,HTMLElement,HTMLMediaElement,MutationObserver,window,document,performance:{now:()=>clock},DOMException});
vm.runInContext(read("main.js"),context);
function emit(type,props={}){
  const e=new Event(props);
  for(const fn of callbacks.get(type)||[]){fn(e);if(e.stopped)break;}
  return e;
}
const set=(values,enabled=true)=>emit("__webcontrol_configuration_01",{detail:JSON.stringify({enabled,values})});
(async()=>{
  assert.equal(emit("contextmenu").stopped,undefined);
  set({context:true,selection:true,copy:true,paste:true,scroll:true,focus:true,media:true,pointer:true,unload:true});
  for(const type of ["contextmenu","selectstart","copy","cut","paste","beforeunload"]){
    const e=emit(type);assert.equal(e.stopped,true,type);assert.equal(e.prevented,undefined,type);
  }
  assert.equal(emit("keydown",{key:"c",ctrlKey:true}).stopped,true);
  assert.equal(emit("keydown",{key:"b",ctrlKey:true}).stopped,undefined);
  window.scroll();const el=new HTMLElement();el.scrollTop=70;el.focus();el.scrollIntoView();
  assert.equal(el.scrollTop,0);
  assert.deepEqual(actions,[]);
  await assert.rejects(new HTMLMediaElement().play(),{name:"NotAllowedError"});
  await assert.rejects(el.requestPointerLock(),{name:"NotAllowedError"});
  emit("pointerdown",{isTrusted:true});
  el.scrollTop=70;el.focus();window.scroll();
  assert.equal(el.scrollTop,70);assert.deepEqual(actions,["focus","windowScroll"]);
  const media=new HTMLMediaElement();await media.play();
  clock+=2000;await media.play();
  set({},false);
  assert.equal(emit("contextmenu").stopped,undefined);
  el.scrollTop=90;assert.equal(el.scrollTop,90);
  await el.requestPointerLock();
  assert.equal(actions.at(-1),"pointer");
  console.log("OK: manifest, referenced files, JS syntax, profile rules, mocked page-event and API guards.");
})().catch(err=>{console.error(err);process.exitCode=1;});
