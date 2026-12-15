"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {compare, sample, key, lineReport, read}=require("./match.js");

test("same row count can hide dropped and repeated inputs",()=>{
  const r=compare(...sample);
  assert.deepEqual([r.output,r.A.count,r.B.count,r.missingA,r.missingB,r.extraA,r.extraB],[8,8,9,4,4,4,3]);
  const g=r.groups[0];
  assert.deepEqual([g.key,g.type,g.a,g.b,g.n],["AO-622","both",[2,3],[2,3,4],6]);
  assert.deepEqual([r.groups.length,r.mixed,r.singles,r.repeated],[11,0,8,1]);
});
test("all eight ways to preview the sample",()=>{
  for(let i=0;i<8;i++){
    const rules={trim:!!(i&1),zero:!!(i&2),fold:!!(i&4)};
    const r=compare(...sample,rules),n=Object.values(rules).filter(Boolean).length;
    assert.deepEqual([r.mixed,r.output,r.missingA,r.missingB,r.extraA,r.extraB,r.groups.length],[n,8+n,4-n,4-n,4,3,11-n]);
    assert.equal(sample[1].includes("AO-630 \n"),true);
  }
});
test("whitespace, line numbers, blanks, unicode and exact matches",()=>{
  const x=compare("a\r\n\r\n b \r\u3000\nC\n","A\nB\nC \r\n\n",{trim:true,fold:true});
  assert.deepEqual([x.output,x.mixed,x.A.skipped,x.B.skipped],[3,3,2,1]);
  assert.deepEqual(x.groups.map(g=>g.a[0]),[1,3,5]);
  assert.equal(compare("straße\ni\n😀","STRASSE\nİ\n😀",{fold:true}).output,1);
  assert.equal(compare("1 \n 01","1\n2",{zero:true}).output,0);
  assert.equal(compare(" 01 ","1",{zero:true,trim:true}).output,1);
  assert.equal(read("","A").skipped,0);
  assert.equal(compare("  \r\n\n  ","    ").groups.length,0);
});
test("duplicate, left-only and right-only classes",()=>{
  const r=compare("X\nX\nY\nZ\nZ\nA\nA\nB","X\nY\nY\nZ\nZ\nB\nC\nC");
  const m=new Map(r.groups.map(g=>[g.key,g.type]));
  assert.deepEqual(["X","Y","Z","A","B","C"].map(k=>m.get(k)),["a","b","both","left","same","right"]);
  assert.deepEqual([r.repeated,r.singles,r.output,r.missingA,r.missingB],[3,2,9,2,2]);
});
test("text keys do not round or become JavaScript object members",()=>{
  for(const v of ["1e5","00042.50","-010","2026-12-09","123456789012345678901234567890","000a","__proto__","constructor","=y"," @test","x--x"]) {
    assert.equal(key(v,{zero:true}),v);
    assert.equal(compare(v,v).output,1);
  }
  assert.equal(key("000000",{zero:true}),"0");
  assert.equal(key("00012345678901234567890",{zero:true}),"12345678901234567890");
  assert.equal(compare("123456789012345678901","123456789012345678902").output,0);
});
test("report contains one row per nonblank source line with no original values",()=>{
  const a=["=PRIVATE()","+PRIVATE","-PRIVATE","@PRIVATE","private,quoted","a\rb","<svg>","</p>","\"PRIVATE\"","private,quoted"].join("\n");
  const r=compare(a,a,{fold:true});
  const csv=lineReport(r);
  assert.doesNotMatch(csv,/[=+@<>"-]|private/i);
  assert.equal(csv.split("\r\n").length,2+r.A.count+r.B.count);
  const records=csv.trim().split("\r\n").slice(1).map(row=>row.split(","));
  for(const col of ["A","B"]) {
    const selected=records.filter(row=>row[1]===col);
    assert.equal(selected.reduce((s,x)=>s+Number(x[6]),0),r.output);
    assert.ok(selected.every(row=>row.length===11));
  }
});
test("reject ambiguous input and oversized columns without truncation",()=>{
  for(const s of ["x\tb","a\0b","x".repeat(513),"0\n".repeat(25001),"x".repeat(1000001)]) {
    assert.throws(()=>compare("good",s),/Column B/);
    assert.throws(()=>compare(s,"good"),/Column A/);
  }
  assert.equal(compare("x".repeat(512),"x".repeat(512)).output,1);
});
test("maximum multiplication is counted without creating the pairs",()=>{
  const a="x\n".repeat(25000);
  const r=compare(a,a);
  assert.equal(r.output,625000000);
  assert.equal(r.extraA,624975000);
  assert.equal(r.groups.length,1);
  assert.equal(lineReport(r).split("\r\n").length,50002);
});
test("every possible pair on 512 independent small random lists",()=>{
  let state=1749;
  const int=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n};
  const values=["a","b","C","C ","A","1","01"," 01","0","00","99","001","2","B","=XX","--","a","😀","α","Α"];
  const make=()=>Array.from({length:1+int(35)},()=>values[int(values.length)]);
  for(let i=0;i<512;i++){
    const a=make(),b=make(),rules={trim:!!(i&1),zero:!!(i&2),fold:!!(i&4)};
    const r=compare(a.join("\n"),b.join("\n"),rules);
    const matchedA=new Set(),matchedB=new Set();
    let output=0;
    for(const [ia,va] of a.entries())for(const [ib,vb] of b.entries()){
      if(key(va,rules)===key(vb,rules)){matchedA.add(ia);matchedB.add(ib);output++;}
    }
    assert.deepEqual([r.output,r.matchedA,r.matchedB,r.missingA,r.missingB,r.extraA,r.extraB],
      [output,matchedA.size,matchedB.size,a.length-matchedA.size,b.length-matchedB.size,output-matchedA.size,output-matchedB.size]);
  }
});
