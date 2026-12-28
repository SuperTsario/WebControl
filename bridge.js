(() => {
  "use strict";
  let custom = "", applied = [], pending = false, running = false, enabled = false;
  const eventName = "__webcontrol_configuration_01";
  async function sync() {
    pending = true;
    if (running) return;
    running = true;
    while (pending) {
      pending = false;
      try {
        const data = await chrome.runtime.sendMessage({type:"wc:sync",applied,custom});
        if (!data || data.error) continue;
        applied = data.applied; custom = data.custom || "";
        if(enabled !== false || data.enabled) { if(data.values.zoom && data.enabled) { const fix=()=>document.querySelectorAll('meta[name="viewport"]').forEach(m=>{const v=m.content.replace(/(?:maximum-scale|minimum-scale|user-scalable)\s*=\s*[^,;]+[,;]?/gi,"");if(v!==m.content)m.content=v;}); fix(); if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",fix,{once:true}); } }
        enabled = data.enabled;
        if (!enabled) stopPick();
        window.dispatchEvent(new CustomEvent(eventName,{detail:JSON.stringify({enabled,values:data.values})}));
      } catch {}
    }
    running = false;
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && ["global","sites","enabled"].some(k => k in changes)) sync();
  });
  window.addEventListener("pageshow",sync);
  sync();

  // Session-only visual hiding with undo; no CSS selectors or page text are stored.
  const hidden = [];
  let panel, highlight, picking = false;
  let target = null, permanent = false;
  function stopPick() {
    picking = false; target = null; panel?.remove(); highlight?.remove();
    panel = highlight = null;
  }
  function startPick() {
    if (picking) {stopPick();return;}
    if (!enabled || !document.documentElement) return;
    picking = true;
    highlight = document.createElement("div");
    highlight.style.cssText = "position:fixed!important;z-index:2147483647!important;pointer-events:none!important;box-sizing:border-box!important;border:2px solid #23b7ff!important;background:#23b7ff26!important;display:none!important;";
    panel = document.createElement("div");
    panel.textContent = "WebControl: выберите элемент · Esc — отмена";
    panel.style.cssText = "all:initial!important;position:fixed!important;z-index:2147483647!important;left:50%!important;top:12px!important;transform:translateX(-50%)!important;background:#101c30!important;color:white!important;border-radius:10px!important;padding:12px 18px!important;font:14px system-ui!important;pointer-events:none!important;box-shadow:0 4px 20px #0005!important;";
    document.documentElement.append(highlight,panel);
  }
  window.addEventListener("pointermove", e => {
    if (!picking || !e.isTrusted) return;
    const el = e.target;
    if (!(el instanceof Element) || [document.documentElement,document.body,highlight,panel].includes(el)) {
      target = null; highlight.style.setProperty("display","none","important");return;
    }
    target = el;
    const r = el.getBoundingClientRect();
    for (const [key,value] of Object.entries({display:"block",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"})) highlight.style.setProperty(key,value,"important");
  },true);
  function intercept(e) {
    if (!picking || !e.isTrusted || e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== "click") return;
    const el = target || e.target;
    stopPick();
    if (!el?.isConnected || !el.style) return;
    if(permanent){
      const parts=[]; let node=el;
      while(node && node!==document.documentElement){
        if(node.id){parts.unshift("#"+CSS.escape(node.id));break;}
        const siblings=Array.from(node.parentElement?.children||[]).filter(x=>x.localName===node.localName);
        parts.unshift(CSS.escape(node.localName)+":nth-of-type("+(siblings.indexOf(node)+1)+")");node=node.parentElement;
      }
      if(parts.length) chrome.runtime.sendMessage({type:"wc:hide",selector:parts.join(" > ")});
      return;
    }
    hidden.push({el,value:el.style.getPropertyValue("display"),priority:el.style.getPropertyPriority("display")});
    el.style.setProperty("display","none","important");
  }
  for (const t of ["pointerdown","mousedown","pointerup","mouseup","click"]) window.addEventListener(t,intercept,true);
  window.addEventListener("keydown", e => {
    if (picking && e.key === "Escape") {e.preventDefault();e.stopImmediatePropagation();stopPick();}
  },true);
  function undo() {
    const entry = hidden.pop();
    if (!entry) return false;
    if (entry.value) entry.el.style.setProperty("display",entry.value,entry.priority);
    else entry.el.style.removeProperty("display");
    return true;
  }
  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (["wc:pick","wc:permanent"].includes(m?.type)) {permanent=m.type==="wc:permanent";startPick();reply({ok:picking});}
    if (m?.type === "wc:undo") reply({ok:undo()});
  });
})();
