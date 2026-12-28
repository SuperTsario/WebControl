(() => {
  "use strict";
  // Run in the page world before site code. Never access extension privileges here.
  const EVENT = "__webcontrol_configuration_01";
  const add = EventTarget.prototype.addEventListener;
  const stop = Event.prototype.stopImmediatePropagation;
  const now = performance.now.bind(performance);
  let on = false;
  let cfg = {};
  let lastAction = -Infinity;
  let autofocusObserver = null;
  const enabled = key => on && cfg[key] === true;
  const recentAction = () => now() - lastAction < 1200;
  const capture = (type, fn) => Reflect.apply(add, window, [type, fn, {capture:true, passive:false}]);
  const allowNative = (e, keys) => {
    if (keys.some(enabled)) Reflect.apply(stop, e, []);
  };
  for (const type of ["pointerdown", "touchstart", "keydown", "wheel"]) {
    capture(type, e => { if (e.isTrusted) lastAction = now(); });
  }
  capture("contextmenu", e => allowNative(e, ["context"]));
  capture("selectstart", e => allowNative(e, ["selection"]));
  capture("copy", e => allowNative(e, ["copy"]));
  capture("cut", e => allowNative(e, ["copy"]));
  capture("paste", e => allowNative(e, ["paste"]));
  for (const type of ["keydown","keypress","keyup"]) capture(type, e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.isComposing) return;
    const k = String(e.key).toLowerCase();
    if (((k === "c" || k === "x") && enabled("copy")) ||
        (k === "v" && enabled("paste")) ||
        (k === "a" && (enabled("selection") || enabled("shortcuts"))) ||
        (["z","y"].includes(k) && enabled("shortcuts"))) Reflect.apply(stop,e,[]);
  });
  capture("beforeunload", e => allowNative(e, ["unload"]));

  // Preserve native defaults; only intercept specific programmatic APIs when opted in.
  function wrap(owner, key, intercept) {
    if (!owner) return;
    const desc = Object.getOwnPropertyDescriptor(owner, key);
    if (!desc || typeof desc.value !== "function") return;
    const original = desc.value;
    try {
      Object.defineProperty(owner,key,{...desc,value:function(...args){
        return intercept(original,this,args);
      }});
    } catch {}
  }
  wrap(window,"open",(original,receiver,args)=>enabled("popups") && !navigator.userActivation?.isActive ? null : Reflect.apply(original,receiver,args));
  for(const key of ["requestFullscreen","webkitRequestFullscreen"]) wrap(Element.prototype,key,(original,receiver,args)=>enabled("fullscreen") ? Promise.reject(new DOMException("WebControl","NotAllowedError")) : Reflect.apply(original,receiver,args));
  const guarded = key => (original, receiver, args) =>
    enabled(key) && !recentAction() ? undefined : Reflect.apply(original,receiver,args);
  for (const key of ["scroll","scrollTo","scrollBy"]) {
    wrap(window,key,guarded("scroll"));
    wrap(Element.prototype,key,guarded("scroll"));
  }
  wrap(Element.prototype,"scrollIntoView",guarded("scroll"));
  wrap(Element.prototype,"scrollIntoViewIfNeeded",guarded("scroll"));
  // Direct scrollTop/scrollLeft assignments are also programmatic.
  for (const key of ["scrollTop","scrollLeft"]) {
    const d = Object.getOwnPropertyDescriptor(Element.prototype,key);
    if (!d?.set) continue;
    try { Object.defineProperty(Element.prototype,key,{...d,set(value){
      if (!enabled("scroll") || recentAction()) Reflect.apply(d.set,this,[value]);
    }}); } catch {}
  }
  wrap(HTMLElement.prototype,"focus",guarded("focus"));
  if (typeof SVGElement !== "undefined") wrap(SVGElement.prototype,"focus",guarded("focus"));
  const removeAutofocus = root => {
    if (root instanceof Element && root.hasAttribute("autofocus")) root.removeAttribute("autofocus");
    root.querySelectorAll?.("[autofocus]").forEach(el => el.removeAttribute("autofocus"));
  };
  function updateFocus() {
    if (!enabled("focus")) { autofocusObserver?.disconnect(); autofocusObserver = null; return; }
    removeAutofocus(document);
    if (autofocusObserver) return;
    autofocusObserver = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === "attributes") removeAutofocus(r.target);
        else for (const node of r.addedNodes) removeAutofocus(node);
      }
    });
    autofocusObserver.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["autofocus"]});
  }

  const mediaAllowed = new WeakSet();
  const nativePause = HTMLMediaElement.prototype.pause;
  const pause = element => { try {Reflect.apply(nativePause,element,[]);} catch {} };
  wrap(HTMLMediaElement.prototype,"play",(original,receiver,args) => {
    if (enabled("media") && !recentAction() && !mediaAllowed.has(receiver)) {
      return Promise.reject(new DOMException("Автовоспроизведение остановлено WebControl", "NotAllowedError"));
    }
    if (recentAction()) mediaAllowed.add(receiver);
    return Reflect.apply(original,receiver,args);
  });
  capture("play", e => {
    const media = e.target;
    if (!(media instanceof HTMLMediaElement)) return;
    if (recentAction()) mediaAllowed.add(media);
    if (enabled("media") && !mediaAllowed.has(media)) pause(media);
  });
  wrap(Element.prototype,"requestPointerLock",(original,receiver,args) => {
    if (enabled("pointer")) return Promise.reject(new DOMException("Захват указателя остановлен WebControl","NotAllowedError"));
    return Reflect.apply(original,receiver,args);
  });
  capture(EVENT,e => {
    let next;
    try {next = JSON.parse(e.detail);} catch {return;}
    if (!next || typeof next.enabled !== "boolean" || typeof next.values !== "object" || !next.values) return;
    const oldMedia = enabled("media");
    on = next.enabled;
    cfg = next.values;
    updateFocus();
    if (enabled("media") && !oldMedia) document.querySelectorAll("video,audio").forEach(el => {
      if (!mediaAllowed.has(el)) pause(el);
    });
    if (enabled("pointer") && document.pointerLockElement) document.exitPointerLock();
  });
})();
