const fs=require('fs'),path=require('path');for(const f of['core','rounds','match'])(0,eval)(fs.readFileSync(path.join(__dirname,'../js/'+f+'.js'),'utf8'));
const N=+process.argv[2]||300,assert=require('assert');
const run=(skill,N,noVote)=>{let wins=0,coins=0,bet=0,surv=[0,0,0,0,0],splits=0,dur={},cnt={},pass={};
 for(let s=0;s<N;s++){const m=new G.Match({bot:true,skill},s*7919+13);
  while(!m.over){if(m.needsVote()&&m.vote(m.r()<.85-.45*skill)){splits++;break}
   const k=m.kind,r=m.start();let n=0;while(!r.done&&n++<15000)r.step(1/60,{});assert(r.done,k);dur[k]=(dur[k]||[]);dur[k].push(r.t);
   if(k==='light'&&r.t>89)cnt.timeout=(cnt.timeout||0)+1;
   if(m.alive.includes(0)){pass[k]=pass[k]||[0,0];pass[k][0]++;}
   assert.equal(new Set(r.ranking).size,r.cs.length);const i=m.i;m.finish();if(m.alive.includes(0)&&pass[k])pass[k][1]++;}
  const o=m.over;assert.equal(o.prize.reduce((a,b)=>a+b.coins,0),2000);assert.equal(o.bets.pay.reduce((a,b)=>a+b.coins,0),o.bets.total);assert.equal(m.bets.length,17);
  if(!o.split&&o.winners[0]===0)wins++;const c=m.coinsFor(0);coins+=c.prize-100;const mb=m.bets.find(b=>b.by===0);if(mb)bet+=c.bets-mb.stake;}
 const q=a=>{a.sort((x,y)=>x-y);return a.length?[.1,.5,.9].map(p=>a[Math.floor(p*a.length)].toFixed(0)).join('/'):''};
 console.log('skill',skill,'vitórias',(100*wins/N).toFixed(1)+'%','moedas/partida',(coins/N).toFixed(0),'aposta',(bet/N).toFixed(1),'divisões',(100*splits/N).toFixed(0)+'%',Object.entries(pass).map(([k,v])=>k+' '+(100*v[1]/v[0]).toFixed(0)+'%').join(' '),cnt);
 return Object.entries(dur).map(([k,v])=>k+' '+q(v)).join(' | ')};
let d;const sk=process.argv[3]?process.argv[3].split(',').map(Number):[.1,.3,.5,.7,.9];for(const s of sk)d=run(s,N);console.log('duração p10/50/90:',d);
