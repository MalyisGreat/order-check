(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const {compare, sample, statusNames, lineReport} = window.IDCheck;
  const fields = [$("colA"), $("colB")];
  const switches = ["trim","fold","zero"].map($);
  const filters = Array.from(document.querySelectorAll("button[data-group]"));
  const fmt = n => n.toLocaleString("en-US");
  const words = (n,word,plural=word+"s") => fmt(n)+" "+(n===1?word:plural);
  const PAGE = 12;
  let result, example=false, filter="all", page=0, timer;
  function node(tag,cls,text) {
    const el=document.createElement(tag);
    if(cls) el.className=cls;
    if(text!=null) el.textContent=text;
    return el;
  }
  function val(id,t) { $(id).textContent=t; }
  function show(id,on) { $(id).hidden=!on; }
  function clearRules() { switches.forEach(el=>el.checked=false); }
  function notice(s) {
    clearTimeout(timer);
    timer=setTimeout(()=>val("announce",s),240);
  }
  function fail(title,msg) {
    result=null;
    $("groups").replaceChildren();
    show("findings",false);
    show("ready",false);
    show("empty",true);
    val("prompt",title);
    val("error",msg);
    val("mini",title+" ↓");
    show("mini",true);
    notice(title+" "+msg);
  }
  function summary(r) {
    show("empty",false);
    show("ready",true);
    show("findings",true);
    const notes=[];
    if (r.repeated) {
      const first=r.groups[0];
      notes.push(fmt(first.a.length)+" × "+fmt(first.b.length)+" = "+words(first.n,"row")+" for one ID.");
      if (r.output===r.A.count && r.missingA) {
        notes.push("A keeps its row count, but "+words(r.missingA,"original row")+(r.missingA===1?" drops":" drop")+" out.");
      } else if(r.output===r.B.count && r.missingB) {
        notes.push("B keeps its row count, but "+words(r.missingB,"original row")+(r.missingB===1?" drops":" drop")+" out.");
      } else notes.push("Check the extra copies before adding amounts.");
    } else if (!r.output) notes.push("No IDs matched. Check the columns and look for formatting differences.");
    else if (r.singles) notes.push("All matching pairs are one to one. Some rows have no match.");
    else notes.push("Every row has exactly one match.");
    if(r.mixed) notes.push("Review the combined IDs.");
    val("total",fmt(r.output));
    val("mini",words(r.output,"output row")+"  ·  View counts ↓");
    show("mini",true);
    $("total").classList.toggle("long",r.output>99999);
    val("unit",r.output===1?"output row":"output rows");
    val("warning",notes.join(" "));
    for (const c of ["A","B"]) {
      val("in"+c,fmt(r[c].count));
      val("out"+c,fmt(r["missing"+c]));
      val("extra"+c,fmt(r["extra"+c]));
    }
    const note=words(r.mixed,"group")+" now "+(r.mixed===1?"combines":"combine")+" IDs that were different in the original text. Expand each result to compare the original spellings.";
    show("changeNotice",r.mixed>0);
    val("changeNotice",r.mixed?note:"");
    notice(words(r.output,"output row")+". "+notes.join(" "));
  }
  const tests = {all:()=>true,repeat:g=>g.multiplies,missing:g=>g.n===0,mixed:g=>g.variants.size>1};
  function visible(text) {
    return text.replace(/[\s\u200B-\u200F\u202A-\u202E\u2060-\u206F]/gu,
      c=>c===" "?"␣":"[U+"+c.codePointAt(0).toString(16).toUpperCase().padStart(4,"0")+"]");
  }
  function cell(cls,label,v) {
    const el=node("span",cls);
    el.append(node("span","caption",label+" "),node("span","",v));
    return el;
  }
  function group(g) {
    const d=node("details","idGroup");
    const strip=node("summary","grid");
    const left=node("span","key");
    left.append(node("span","chevron","›"),node("bdi","idText",visible(g.key)));
    const badge=node("span","type "+g.type,statusNames[g.type]);
    if(g.variants.size>1) badge.append(node("span","mergeTag","Combined"));
    strip.append(left,cell("aNum","A",fmt(g.a.length)),cell("bNum","B",fmt(g.b.length)),cell("oNum","Output",fmt(g.n)),badge);
    const sub=node("div","detail");
    d.append(strip,sub);
    d.addEventListener("toggle",()=>{
      if(!d.open||sub.hasChildNodes())return;
      const variants=[...g.variants];
      const desc=g.n?fmt(g.a.length)+" × "+fmt(g.b.length)+" = "+words(g.n,"output row")+". "+words(g.n-g.a.length,"extra copy","extra copies")+" from A and "+fmt(g.n-g.b.length)+" from B.":"No pair for this ID. "+(g.a.length?"Column B":"Column A")+" has no matching row.";
      sub.append(node("p","",desc));
      const records=node("div","lineNos");
      for(const col of ["A","B"]) {
        const p=node("p");
        p.append(node("strong","",col+" lines "),document.createTextNode(g[col.toLowerCase()].join(", ")||"—"));
        records.append(p);
      }
      sub.append(records);
      const orig=node("p","original");
      orig.append(node("strong","",variants.length===1?"Original ID ":"Original IDs "));
      for(const v of variants) orig.append(node("bdi","",visible(v)));
      sub.append(orig);
      if(variants.some(v=>v!==visible(v))) sub.append(node("p","fine","␣ shows an ordinary space. Other spacing and directional marks appear as Unicode codes."));
    });
    return d;
  }
  function render() {
    if(!result)return;
    const all=result.groups;
    for (const button of filters) {
      const k=button.dataset.group;
      const count={all:all.length,repeat:result.repeated,missing:result.singles,mixed:result.mixed}[k];
      button.querySelector("span").textContent=fmt(count);
      button.setAttribute("aria-pressed",String(k===filter));
    }
    const arr=filter==="all"?all:all.filter(tests[filter]);
    const start=page*PAGE;
    const rows=arr.slice(start,start+PAGE);
    $("groups").replaceChildren(...rows.map(group));
    if(!rows.length) $("groups").append(node("p","nothing","No groups in this view. Choose All to see the full result."));
    $("prev").disabled=page===0;
    $("next").disabled=start+PAGE>=arr.length;
    val("range",arr.length?fmt(start+1)+"–"+fmt(start+rows.length)+" of "+words(arr.length,"group"):"0 groups");
  }
  function update() {
    filter="all";page=0;
    val("mode",example?"Example IDs":"Your IDs");
    val("pasteHelp",example?"Paste one ID per line, without a header. The first paste replaces the example.":"Paste one ID per line, without a header. Up to 25,000 lines per column.");
    $("restore").disabled=example&&switches.every(el=>!el.checked);
    $("clear").disabled=!fields.some(el=>!!el.value)&&switches.every(el=>!el.checked);
    const [trim,fold,zero]=switches.map(el=>el.checked);
    const relaxed=trim||fold||zero;
    val("rules",relaxed?"Preview":"Exact text");
    val("modeHint",relaxed?"Preview only. Check combined IDs before changing any records.":"IDs must match exactly. Changes here leave your input untouched.");
    val("countA",""); val("countB","");
    fields.forEach(e=>e.removeAttribute("aria-invalid"));
    try {result=compare(fields[0].value,fields[1].value,{trim,fold,zero});}
    catch(e) {
      const col=String(e.message).startsWith("Column B")?1:0;
      fields[col].setAttribute("aria-invalid","true");
      return fail("Check your input",e.message);
    }
    for(const c of ["A","B"]){
      const {count,skipped}=result[c];
      val("count"+c,words(count,"row")+(skipped?" · "+fmt(skipped)+" blank":""));
    }
    if (!result.A.count || !result.B.count) {
      const missing=!result.A.count&&!result.B.count?"both columns":!result.A.count?"column A":"column B";
      return fail("Paste into "+missing,"Your result will appear here. Blank lines are skipped.");
    }
    summary(result);
    render();
  }
  fields.forEach((el,index)=>{
    el.addEventListener("paste",evt=>{
      if(!example || !evt.clipboardData)return;
      const t=evt.clipboardData.getData("text/plain");
      if(!t)return;
      evt.preventDefault();
      fields[1-index].value="";
      el.value=t;el.scrollTop=0;
      example=false;
      clearRules();
      update();
    });
    el.addEventListener("input",()=>{
      if(example) {example=false;val("mode","Your IDs");}
      update();
    });
  });
  for(const el of switches)el.addEventListener("change",update);
  for(const el of filters)el.addEventListener("click",()=>{
    filter=el.dataset.group;page=0;render();notice($("range").textContent);
  });
  function turn(by){
    page+=by;render();
    $("findings").scrollIntoView({block:"start"});
    $("groups").querySelector("summary")?.focus({preventScroll:true});
    notice($("range").textContent);
  }
  $("prev").addEventListener("click",()=>turn(-1));
  $("next").addEventListener("click",()=>turn(1));
  function start(demo) {
    fields.forEach((el,i)=>{el.value=demo?sample[i]:"";el.scrollTop=0;el.scrollLeft=0;});
    example=demo;
    clearRules();update();
  }
  $("clear").addEventListener("click",()=>{start(false);fields[0].focus({preventScroll:true});});
  $("restore").addEventListener("click",()=>{
    if(!example && fields.some(e=>!!e.value) && !window.confirm("Replace both columns with example IDs?")) return;
    start(true);
  });
  $("save").addEventListener("click",()=>{
    if(!result)return;
    const a=node("a");
    a.href=URL.createObjectURL(new Blob([lineReport(result)],{type:"text/csv;charset=utf-8"}));
    a.download="ID-check-lines.csv";
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    notice("Line report prepared. No ID text was included.");
  });
  show("bench",true);
  start(true);
  // Prevent a restored history entry from redisplaying a pasted list.
  window.addEventListener("pagehide",()=>{ if(!example) start(false); });
})();
