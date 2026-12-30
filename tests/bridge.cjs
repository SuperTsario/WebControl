"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
let state={enabled:true,values:{zoom:true},applied:[]};
let observers=[], storageListener, messageListener, messages=[], listeners={};
class Element {
  constructor(tag){this.localName=tag;this.isConnected=true;this.attributes={};this.parentElement=null;this.children=[];this.style={cssText:"",data:{},setProperty:(k,v,p)=>this.style.data[k]=[v,p],getPropertyValue:k=>this.style.data[k]?.[0]||"",getPropertyPriority:k=>this.style.data[k]?.[1]||"",removeProperty:k=>delete this.style.data[k]};}
  setAttribute(k,v){this.attributes[k]=v;}
  getAttribute(k){return this.attributes[k]??null;}
  append(...els){for(const x of els){x.parentElement=this;this.children.push(x)}}
  remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.isConnected=false;}
  getBoundingClientRect(){return {left:0,top:0,width:20,height:20}}
}
const html=new Element("html"),body=new Element("body"),el=new Element("div"),meta=new Element("meta");
html.append(body);body.append(el);meta.setAttribute("content","width=device-width, maximum-scale=1, user-scalable=no");
const document={documentElement:html,body,createElement:t=>new Element(t),querySelectorAll:s=>s.startsWith("meta")?[meta]:[],readyState:"complete"};
class MutationObserver {constructor(fn){this.fn=fn;observers.push(this)}observe(){this.active=true}disconnect(){this.active=false}}
class CustomEvent {constructor(type,props){this.type=type;Object.assign(this,props)}}
const window={getComputedStyle:e=>({display:e.style.getPropertyValue("display")||"block",position:"static"}),addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn)},dispatchEvent:e=>messages.push(e)};
const chrome={runtime:{sendMessage:async m=>{messages.push(m);return m.type==="wc:sync"?state:{ok:true}},onMessage:{addListener:fn=>messageListener=fn}},storage:{onChanged:{addListener:fn=>storageListener=fn}}};
const context=vm.createContext({document,window,chrome,Element,MutationObserver,CustomEvent,CSS:{escape:x=>x},setTimeout,clearTimeout,URL});
for(const name of ["ad-filters.js","layout.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../"+name),"utf8"),context);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../bridge.js"),"utf8"),context);
const tick=()=>new Promise(r=>setImmediate(r));
function action(type){let result;messageListener({type},{},x=>result=x);return result;}
function click(target){for(const fn of listeners.click||[])fn({target,isTrusted:true,button:0,type:"click",preventDefault(){},stopImmediatePropagation(){}});}
(async()=>{
  await tick();assert.equal(meta.getAttribute("content"),"width=device-width");
  meta.setAttribute("content","width=device-width, user-scalable=no");
  observers.find(x=>x.active).fn();assert.equal(meta.getAttribute("content"),"width=device-width");
  state={...state,values:{zoom:false}};storageListener({global:{}}, "local");await tick();
  assert.equal(meta.getAttribute("content"),"width=device-width, user-scalable=no");
  assert.equal(action("wc:pick").ok,true);click(body);assert.equal(body.style.getPropertyValue("display"),"");
  assert.equal(action("wc:pick").ok,true);click(el);assert.equal(el.style.getPropertyValue("display"),"none");
  assert.equal(action("wc:undo").ok,true);assert.equal(el.style.getPropertyValue("display"),"");
  assert.equal(action("wc:permanent").ok,true);click(el);await tick();
  assert.ok(messages.some(x=>x.type==="wc:hide"&&x.selector.includes("div:nth-of-type(1)")));
  assert.equal(action("wc:pick").ok,true);click(el);
  state={...state,enabled:false};storageListener({enabled:{}}, "local");await tick();
  assert.equal(el.style.getPropertyValue("display"),"");
  assert.equal(action("wc:pick").ok,false);
  console.log("OK: dynamic viewport, restore on disable, temporary hide/undo, root protection and permanent selectors.");
})().catch(err=>{console.error(err);process.exitCode=1;});
