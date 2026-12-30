(() => {
  "use strict";
  let custom = "", applied = [], pending = false, running = false, enabled = false;
  const eventName = "__webcontrol_configuration_01";
  let zoomObserver = null;
  const viewportOriginals = new Map();
  function fixViewport() {
    document.querySelectorAll('meta[name="viewport" i]').forEach(meta=>{
      const original = meta.getAttribute("content") || "";
      const clean = original.split(/[,;]/).map(x=>x.trim()).filter(x=>
        x && !/^(?:maximum-scale|minimum-scale|user-scalable)\s*=/i.test(x)).join(", ");
      if (clean !== original && /(?:maximum-scale|minimum-scale|user-scalable)\s*=/i.test(original)) {
        viewportOriginals.set(meta,{original,clean});
        meta.setAttribute("content",clean);
      }
    });
  }
  function setZoom(on) {
    if(on) {
      if(zoomObserver) return;
      zoomObserver = new MutationObserver(fixViewport);
      zoomObserver.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:["content","name"]});
      fixViewport();
    } else {
      zoomObserver?.disconnect();zoomObserver=null;
      for(const [meta,{original,clean}] of viewportOriginals) {
        if(meta.isConnected && meta.getAttribute("content")===clean) meta.setAttribute("content",original);
      }
      viewportOriginals.clear();
    }
  }
  const hidden = [];
  let savedHidden = [], adsActive = false, extraDomains = [];
  const layout = createLayoutController(document, el => window.getComputedStyle(el));
  let layoutObserver = null, layoutTimer = null;
  function refreshLayout() {
    if(layoutTimer!==null){clearTimeout(layoutTimer);layoutTimer=null;}
    if(!enabled){layout.clear();return;}
    const targets = new Set(hidden.map(x=>x.el));
    // Each saved selector is evaluated separately: an invalid rule must not
    // prevent the other rules or the advertising filter from working.
    for(const selector of savedHidden) {
      try {document.querySelectorAll(selector).forEach(el=>targets.add(el));} catch {}
    }
    const iframeAds=[];
    if(adsActive) {
      document.querySelectorAll(WC_AD_SELECTORS.join(",")).forEach(el=>targets.add(el));
      document.querySelectorAll("iframe[src]").forEach(el=>{
        try {
          const u=new URL(el.getAttribute("src"),document.baseURI);
          if(wcAdHost(u.hostname,extraDomains)){targets.add(el);iframeAds.push(el);}
        }catch{}
      });
    }
    layout.update(targets,iframeAds);
  }
  function queueLayout() {
    if(layoutTimer!==null)return;
    layoutTimer=setTimeout(refreshLayout,200);
  }
  function updateLayoutObserver() {
    const active=enabled && (adsActive || savedHidden.length || hidden.length);
    if(active && !layoutObserver) {
      layoutObserver=new MutationObserver(queueLayout);
      layoutObserver.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,
        attributeFilter:["class","id","style","src","hidden","data-ad-slot","data-ad-unit","data-adfox-id","data-ad-client"]});
    } else if(!active && layoutObserver) {
      layoutObserver.disconnect();layoutObserver=null;
    }
    refreshLayout();
  }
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
        enabled = data.enabled;
        savedHidden = Array.isArray(data.hidden) ? data.hidden : [];
        adsActive = enabled && data.values.ads === true;
        extraDomains = Array.isArray(data.blockedDomains) ? data.blockedDomains.filter(x=>typeof x==="string") : [];
        setZoom(enabled && data.values.zoom);
        if (!enabled) {stopPick();while(undo(false)){}}
        updateLayoutObserver();
        window.dispatchEvent(new CustomEvent(eventName,{detail:JSON.stringify({enabled,values:data.values})}));
      } catch {}
    }
    running = false;
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && ["global","sites","enabled","blockedDomains"].some(k => k in changes)) sync();
  });
  window.addEventListener("pageshow",sync);
  sync();

  // Temporary hiding with undo, or permanent selectors in the domain profile.
  let panel, highlight, picking = false;
  let permanent = false;
  function stopPick() {
    picking = false; panel?.remove(); highlight?.remove();
    panel = highlight = null;
  }
  function startPick() {
    if (picking) {stopPick();return;}
    if (!enabled || !document.documentElement) return;
    picking = true;
    highlight = document.createElement("div");
    highlight.style.cssText = "position:fixed!important;z-index:2147483647!important;pointer-events:none!important;box-sizing:border-box!important;border:2px solid #23b7ff!important;background:#23b7ff26!important;display:none!important;";
    panel = document.createElement("div");
    panel.textContent = permanent ? "WebControl: блокировка элемента · Esc — отмена" : "WebControl: скрытие элемента · Esc — отмена";
    panel.style.cssText = "all:initial!important;position:fixed!important;z-index:2147483647!important;left:50%!important;top:12px!important;transform:translateX(-50%)!important;background:#101c30!important;color:white!important;border-radius:10px!important;padding:12px 18px!important;font:14px system-ui!important;pointer-events:none!important;box-shadow:0 4px 20px #0005!important;";
    document.documentElement.append(highlight,panel);
  }
  window.addEventListener("pointermove", e => {
    if (!picking || !e.isTrusted) return;
    const el = e.target;
    if (!(el instanceof Element) || [document.documentElement,document.body,highlight,panel].includes(el)) {
      highlight.style.setProperty("display","none","important");return;
    }
    const r = el.getBoundingClientRect();
    for (const [key,value] of Object.entries({display:"block",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px"})) highlight.style.setProperty(key,value,"important");
  },true);
  function intercept(e) {
    if (!picking || !e.isTrusted || e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== "click") return;
    const el = e.target;
    stopPick();
    if (!(el instanceof Element) || !el.isConnected || !el.style || [document.documentElement,document.body].includes(el)) return;
    if(permanent){
      const parts=[]; let node=el;
      while(node && node!==document.documentElement){
        if(node.id && document.querySelectorAll("#"+CSS.escape(node.id)).length===1){parts.unshift("#"+CSS.escape(node.id));break;}
        const siblings=Array.from(node.parentElement?.children||[]).filter(x=>x.localName===node.localName);
        parts.unshift(CSS.escape(node.localName)+":nth-of-type("+(siblings.indexOf(node)+1)+")");node=node.parentElement;
      }
      if(parts.length) chrome.runtime.sendMessage({type:"wc:hide",selector:parts.join(" > ")}).catch(()=>{});
      return;
    }
    hidden.push({el,value:el.style.getPropertyValue("display"),priority:el.style.getPropertyPriority("display")});
    el.style.setProperty("display","none","important");
    updateLayoutObserver();
  }
  for (const t of ["pointerdown","mousedown","pointerup","mouseup","click"]) window.addEventListener(t,intercept,true);
  window.addEventListener("keydown", e => {
    if (picking && e.key === "Escape") {e.preventDefault();e.stopImmediatePropagation();stopPick();}
  },true);
  function undo(refresh=true) {
    const entry = hidden.pop();
    if (!entry) return false;
    if (entry.value) entry.el.style.setProperty("display",entry.value,entry.priority);
    else entry.el.style.removeProperty("display");
    if(refresh)updateLayoutObserver();
    return true;
  }
  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (["wc:pick","wc:permanent"].includes(m?.type)) {permanent=m.type==="wc:permanent";startPick();reply({ok:picking});}
    if (m?.type === "wc:undo") reply({ok:undo()});
  });
})();
