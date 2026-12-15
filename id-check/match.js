/* ID Check. All matching is on text. Keep one record per input line, never a Cartesian product. */
(function (root) {
  "use strict";
  const LIMIT = 25000, MAXCHARS = 1000000;
  const sample = [
    ["AO-621","AO-622","AO-622","AO-623","00418","AO-625","AO-630","AO-640"].join("\n"),
    ["AO-621","AO-622","AO-622","AO-622","AO-623","418","ao-625","AO-630 ","AO-650"].join("\n")
  ];
  function key(value, rules) {
    let s = value;
    if (rules.trim) s = s.trim();
    if (rules.fold) s = s.replace(/[a-z]/g, ch => ch.toUpperCase());
    if (rules.zero && /^0[0-9]+$/.test(s)) s = s.replace(/^0+(?=[0-9])/, "");
    return s;
  }
  function read(text, name) {
    if (text.length > MAXCHARS) throw Error(name+" is too long. Use at most 1,000,000 characters.");
    if (text.includes("\t")) throw Error(name+" contains a tab. Copy just one column without its header.");
    if (text.includes("\0")) throw Error(name+" contains a null character. Paste plain text.");
    const lines = text === "" ? [] : text.replace(/\r\n?/g,"\n").split("\n");
    // A terminal newline is a separator, not another spreadsheet cell.
    if (lines[lines.length-1] === "") lines.pop();
    if (lines.length > LIMIT) throw Error(name+" has over 25,000 lines. Check a smaller range.");
    const values = [];
    lines.forEach((raw,i) => {
      if (!raw.trim()) return;
      if (raw.length > 512) throw Error(name+" line "+(i+1)+" exceeds 512 characters. Check that each line is one ID.");
      values.push({raw,line:i+1});
    });
    return {values,count:values.length,skipped:lines.length-values.length};
  }
  const statusNames = {
    both:"Both repeat",a:"A repeats",b:"B repeats",left:"A only",right:"B only",same:"One to one"
  };
  function compare(a,b,rules={}) {
    const A=read(a,"Column A"), B=read(b,"Column B");
    const mode={trim:!!rules.trim,fold:!!rules.fold,zero:!!rules.zero};
    const byKey = new Map();
    for (const [side, column] of [["a",A],["b",B]]) {
      for (const item of column.values) {
        const k=key(item.raw,mode);
        let g=byKey.get(k);
        if (!g) {
          g={id:byKey.size+1,key:k,a:[],b:[],variants:new Set()};
          byKey.set(k,g);
        }
        g[side].push(item.line);
        g.variants.add(item.raw);
      }
    }
    let output=0, matchedA=0, matchedB=0, repeated=0, singles=0, mixed=0;
    const groups=Array.from(byKey.values());
    for (const g of groups) {
      const n=g.a.length,m=g.b.length;
      g.n=n*m;
      g.type=(!m?"left":!n?"right":n>1&&m>1?"both":n>1?"a":m>1?"b":"same");
      g.multiplies=g.n>1;
      if (g.multiplies) repeated++;
      if (!g.n) singles++;
      if (g.variants.size>1) mixed++;
      if (g.n) { matchedA+=n; matchedB+=m; output+=g.n; }
    }
    // Put expanding groups first, followed by one-sided keys, changed spellings and simple pairs.
    const rank=g=>g.multiplies?0:!g.n?1:g.variants.size>1?2:3;
    groups.sort((g,h)=>rank(g)-rank(h)||h.n-g.n||g.id-h.id);
    return {A,B,mode,groups,output,matchedA,matchedB,extraA:output-matchedA,extraB:output-matchedB,
      missingA:A.count-matchedA,missingB:B.count-matchedB,repeated,singles,mixed};
  }
  // Only fixed strings, booleans, counts and line numbers are permitted in the CSV.
  function lineReport(r) {
    const lines=["group_number,input_column,input_line,match_type,lines_in_A,lines_in_B,other_lines_matched,different_originals,trim_ends,ignore_ascii_case,ignore_leading_zeros"];
    const bits=[+r.mode.trim,+r.mode.fold,+r.mode.zero];
    for (const g of r.groups) {
      for (const col of ["a","b"]) {
        for (const line of g[col]) {
          lines.push([g.id,col.toUpperCase(),line,statusNames[g.type],g.a.length,g.b.length,
            col==="a"?g.b.length:g.a.length,+(g.variants.size>1),...bits].join(","));
        }
      }
    }
    return lines.join("\r\n")+"\r\n";
  }
  const api={sample,statusNames,key,compare,lineReport,read};
  if(typeof module==="object" && module.exports) module.exports=api;
  else root.IDCheck=api;
})(globalThis);
