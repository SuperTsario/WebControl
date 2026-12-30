"use strict";
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict"),path=require("node:path");
const root=path.join(__dirname,"..");
const context=vm.createContext({console});
for(const f of ["ad-filters.js","layout.js"])vm.runInContext(fs.readFileSync(path.join(root,f),"utf8"),context);
class Node {
  constructor(tag="div",defaults={}) {
    this.localName=tag;this.isConnected=true;this.parentElement=null;this.children=[];this.childNodes=[];
    this.defaults={display:"block",position:"static",...defaults};this.attrs={};
    const values=new Map();
    this.style={setProperty:(k,v,p)=>values.set(k,[k==="grid-template-columns"?v.replace("minmax(0,","minmax(0px,"):v,p]),removeProperty:k=>values.delete(k),
      getPropertyValue:k=>values.get(k)?.[0]||"",getPropertyPriority:k=>values.get(k)?.[1]||""};
  }
  append(...nodes){for(const node of nodes){node.parentElement=this;this.children.push(node);this.childNodes.push(node)}}
  text(s){this.childNodes.push({nodeType:3,textContent:s})}
  getAttribute(k){return this.attrs[k]||null}
  matches(){return !!this.ad}
}
const computed=e=>({...e.defaults,display:e.style.getPropertyValue("display")||e.defaults.display});
const html=new Node("html"),body=new Node("body");html.append(body);
const controller=vm.runInContext("createLayoutController",context)({body,documentElement:html},computed);
const block=(e)=>e.style.setProperty("display","none","important");
const read=(e,k)=>e.style.getPropertyValue(k);
const grid=new Node("div",{display:"grid"}); grid.attrs.class="page-layout";
const main=new Node("main"),side=new Node("aside"),wrapper=new Node(),ad=new Node("iframe");
body.append(grid);grid.append(main,side);side.append(wrapper);wrapper.append(ad);
block(ad);controller.update([ad]);
assert.equal(read(wrapper,"display"),"none");
assert.equal(read(side,"display"),"none");
assert.equal(read(grid,"grid-template-columns"),"minmax(0px, 1fr)");
controller.update([ad]);
assert.equal(read(grid,"grid-template-columns"),"minmax(0px, 1fr)");
assert.equal(read(main,"grid-column"),"1 / -1");
// New legitimate sibling: restore wrapper/column without losing the user's hide.
const article=new Node("article");article.text("News");side.append(article);
controller.update([ad]);assert.equal(read(side,"display"),"");
assert.equal(read(grid,"grid-template-columns"),"");assert.equal(read(wrapper,"display"),"none");
controller.clear();assert.equal(read(wrapper,"display"),"");assert.equal(read(ad,"display"),"none");
const flex=new Node("div",{display:"flex",flexDirection:"row"}),content=new Node("section"),banner=new Node();
body.append(flex);flex.append(content,banner);
content.style.setProperty("max-width","75%","");
block(banner);controller.update([banner]);
assert.equal(read(content,"flex-grow"),"1");assert.equal(read(content,"max-width"),"none");
controller.update([]);assert.equal(read(content,"flex-grow"),"");assert.equal(read(content,"max-width"),"75%");
// No collapse when wrapper has legitimate text or a separate visible control.
const box=new Node(),image=new Node("iframe"),control=new Node("button");body.append(box);box.append(image,control);
box.text("Article heading");
controller.update([image],[image]);assert.equal(read(image,"display"),"none");assert.equal(read(box,"display"),"");
controller.clear();assert.equal(read(image,"display"),"");
controller.update([body],[body]);assert.equal(read(body,"display"),"");
// Do not count previously collapsed siblings as hidden after their target disappears.
const frame=new Node("section"),left=new Node(),right=new Node(),a=new Node("iframe"),b=new Node("iframe");
body.append(frame);frame.append(left,right);left.append(a);right.append(b);
block(a);block(b);controller.update([a,b]);
assert.equal(read(left,"display"),"none");assert.equal(read(right,"display"),"none");
b.style.removeProperty("display");controller.update([a]);
assert.equal(read(right,"display"),"");assert.equal(read(frame,"display"),"");
controller.clear();
assert.equal(vm.runInContext('wcAdHost("sub.an.yandex.ru")',context),true);
assert.equal(vm.runInContext('wcAdHost("an.yandex.ru.evil.example")',context),false);
assert.equal(vm.runInContext('wcAdHost("ads.example",["ads.example"])',context),true);
console.log("OK: grid/flex reflow, empty wrappers, dynamic content, preserved text/controls, restoration and ad host matching.");
