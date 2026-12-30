// Joga uma partida inteira no browser. args: nome auto(0-1) seed [mobile]
const {open}=require('./play.js');const[,,name,auto,seed,mob]=process.argv;
(async()=>{const w=process.env.ORDEM?{warm:process.env.ORDEM.split(',')}:{};const g=await open(mob?{viewport:mob==='land'?{width:780,height:360}:{width:390,height:780},hasTouch:true,isMobile:true,...w}:{viewport:{width:960,height:600},...w});const{p}=g;const shots={};
if(process.env.ORDEM)await p.evaluate(o=>{window.__ordem=o.split(',')},process.env.ORDEM);await g.shot(name+'-home');await p.evaluate(([a,s])=>{G.debug.fast=true;G.debug.auto=a;G.debug.seed=s;G.debug.speed=8;G.debug.lock=true;if(window.__ordem)G.CFG.order=window.__ordem},[+auto,+seed]);const c0=await p.evaluate(()=>G.debug.W.coins);await p.click('#play');
const t0=Date.now();let done=false;while(Date.now()-t0<(+process.env.MAX||140000)&&!done){const s=await p.evaluate(()=>{const s=G.debug.state();return{mode:s.mode,k:s.S&&s.S.kind,t:s.S&&s.S.t,h:document.querySelector('#ui h2')?.textContent,ui:!!document.querySelector('#ui').innerHTML,ids:[...document.querySelectorAll('#ui button')].map(b=>b.id)}});
 const once=async k=>{if(!shots[k]){shots[k]=1;if(!process.env.NOSHOT)await g.shot(name+'-'+k);console.log(name,k,s.h||'')}};
 if(s.ids.includes('ag')){await p.waitForTimeout(900);await once('end');done=true;break}
 if(s.ids.includes('vd')){await once('vote');await p.click(process.env.SPLIT?'#vd':'#vp')}
 else if(s.ids.includes('yes')||s.ids.includes('no')){const b=s.ids.find(i=>/^b\d/.test(i));if(b){await p.click('#'+b);await once('bet');await p.click('#yes')}else await p.click('#no')}
 else if(s.ids.includes('nx')){await once('after-'+s.k);await p.click('#nx',{timeout:6000}).catch(()=>{})}
 else if(s.ids.includes('ok')){await once(/Voto|divid|final/i.test(s.h)&&!s.ids.includes('zz')&&!/Contra|Prato|Choque|Corda|prensa/.test(s.h)?'voted':'intro-'+s.k);await p.click('#ok',{timeout:6000}).catch(()=>{})}
 else if(s.mode==='play'&&s.t>(({star:3,press:5,trains:4,bump:4,hands:7,dodge:5}[s.k]||9))){await once('play-'+s.k)}
 await p.waitForTimeout(120)}
console.log(name,done?'FIM':'NÃO ACABOU',await p.evaluate(()=>{const{m,W}=G.debug.state();return JSON.stringify({W,places0:m&&m.places[0],over:m&&m.over&&{w:m.over.winners,split:m.over.split,c:m.coinsFor(0),b:m.bets.find(b=>b.by===0)},of:document.documentElement.scrollWidth-innerWidth})}),'antes',c0,g.errs);await g.close()})().catch(e=>{console.log(name,e);process.exit(1)});
