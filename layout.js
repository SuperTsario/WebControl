"use strict";
// Reversible, conservative collapse of wrapper boxes and one remaining grid/flex panel.
function createLayoutController(doc, getStyle) {
  const owned = new Map();
  const inert = new Set(["script","style","template","link","meta","noscript"]);
  const wrappers = new Set(["div","span","section","aside","figure","li"]);
  const safePanel = new Set(["div","section","main","article","aside"]);
  const structural = /(?:^|[-_\s])(main|content|page|layout|app|root|shell|navigation)(?:$|[-_\s])/i;
  const textOutside = e => Array.from(e.childNodes || []).some(n=>n.nodeType===3 && n.textContent.trim());
  const isRoot = e => !e || e===doc.body || e===doc.documentElement;
  const styleOf = e => getStyle(e);
  const oldDisplay = e => owned.get(e)?.get("display");
  const visible = e => {
    if(inert.has(e.localName) || e.hidden) return false;
    // A wrapper hidden by us must not be mistaken for an originally hidden sibling.
    const d = oldDisplay(e);
    return d ? d.computed !== "none" : styleOf(e).display !== "none";
  };
  function allowedWrapper(e) {
    if (isRoot(e) || !wrappers.has(e.localName) || textOutside(e)) return false;
    const attr = name => e.getAttribute?.(name) || "";
    if (/^(main|navigation|banner|contentinfo|form|search|dialog|region|grid|list|listbox|table)$/.test(attr("role"))) return false;
    const ad = e.matches?.(WC_AD_SELECTORS.join(","));
    if (!ad && (e.parentElement===doc.body || structural.test(attr("id")+" "+attr("class")))) return false;
    return !e.isContentEditable;
  }
  function reconcile(wanted) {
    for(const [el, props] of owned) {
      for(const [key, record] of props) {
        if(wanted.get(el)?.has(key)) continue;
        if(el.style.getPropertyValue(key)===record.set && el.style.getPropertyPriority(key)==="important") {
          if(record.value) el.style.setProperty(key,record.value,record.priority);
          else el.style.removeProperty(key);
        }
        props.delete(key);
      }
      if(!props.size)owned.delete(el);
    }
    for(const [el, props] of wanted) {
      if(!el.style)continue;
      let saved=owned.get(el);
      if(!saved)owned.set(el,saved=new Map());
      for(const [key,value] of props) {
        let rec=saved.get(key);
        const owns = rec && el.style.getPropertyValue(key)===rec.set && el.style.getPropertyPriority(key)==="important";
        if(!owns) {
          rec={value:el.style.getPropertyValue(key),priority:el.style.getPropertyPriority(key),
            computed:key==="display"?styleOf(el).display:null,set:null,desired:null};
          saved.set(key,rec);
        }
        // CSSOM may normalize values (e.g. 0 to 0px). Compare serialized values
        // for ownership and remember the requested value separately.
        if(!owns || rec.desired!==value) {
          el.style.setProperty(key,value,"important");
          rec.set=el.style.getPropertyValue(key);
          rec.desired=value;
        }
      }
    }
  }
  function update(targets, extraHide = []) {
    const wanted=new Map(), blocked=new Set(), parents=new Set();
    const put=(el,styles)=>{
      let props=wanted.get(el);
      if(!props)wanted.set(el,props=new Map());
      for(const [key,val] of Object.entries(styles))props.set(key,val);
    };
    for(const el of targets)if(!isRoot(el)&&el.isConnected&&el.style)blocked.add(el);
    for(const el of extraHide)if(blocked.has(el))put(el,{display:"none"});
    const originalTargets=[...blocked];
    // Multiple passes are needed when two separately blocked branches share a wrapper.
    for(let pass=0;pass<4;pass++) {
      let changed=false;
      for(const el of [...blocked]) {
        const p=el.parentElement;
        if(blocked.has(p)||!allowedWrapper(p))continue;
        if(Array.from(p.children).every(c=>blocked.has(c)||!visible(c))) {
          blocked.add(p);put(p,{display:"none"});changed=true;
        }
      }
      if(!changed)break;
    }
    for(const el of blocked)if(el.parentElement&&!blocked.has(el.parentElement))parents.add(el.parentElement);
    for(const p of parents) {
      if(p===doc.documentElement||textOutside(p)||!p.isConnected)continue;
      const style=styleOf(p);
      const children=Array.from(p.children);
      const isFlow=c=>!["absolute","fixed"].includes(styleOf(c).position);
      if(!children.some(c=>blocked.has(c)&&isFlow(c)))continue;
      const rest=children.filter(c=>!blocked.has(c)&&visible(c)&&isFlow(c));
      if(rest.length!==1||!safePanel.has(rest[0].localName)||rest[0].isContentEditable)continue;
      const child=rest[0];
      if(["grid","inline-grid"].includes(style.display)) {
        put(p,{"grid-template-columns":"minmax(0, 1fr)","grid-template-rows":"auto","grid-template-areas":"none"});
        put(child,{"grid-column":"1 / -1","grid-row":"1"});
      } else if(["flex","inline-flex"].includes(style.display)&&["row","row-reverse"].includes(style.flexDirection)) {
        put(child,{"flex-grow":"1","flex-basis":"0","min-width":"0","max-width":"none"});
      }
    }
    reconcile(wanted);
    return {targets:originalTargets.length,collapsed:blocked.size-originalTargets.length};
  }
  return {update,clear:()=>reconcile(new Map())};
}
