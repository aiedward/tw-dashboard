// 產生單一檔案簡報：node build_slides.js <chart.umd.js 路徑>
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const D = require("./shared"), { S, esc } = require("./slides_content");
const lib = fs.readFileSync(process.argv[2], "utf8").replace(/\/\/# sourceMappingURL.*/g, "");
const cache = {};
const data = (f) => (cache[f] ??= "data:image/jpeg;base64," + execFileSync("convert", [path.join(__dirname, "img", f), "-resize", f.startsWith("m_") ? "700x" : "1600x", "-quality", "82", "jpg:-"], { maxBuffer: 3e7 }).toString("base64"));
const slides = S.map((s, i) => `<section class="s ${s.k || ""}" data-n="${esc(s.n || "").replace(/"/g, "&quot;")}" aria-label="第 ${i + 1} 頁：${esc(s.t)}">${s.k ? s.b : `<h2>${esc(s.t)}</h2><div class="body">${s.b}</div>`}</section>`).join("\n").replace(/\{\{(.+?)\}\}/g, (_, f) => data(f));
const css = `*{box-sizing:border-box}html,body{margin:0;height:100%;background:#000;overflow:hidden}
body{font-family:'Microsoft JhengHei','微軟正黑體','PingFang TC','Noto Sans TC',sans-serif;color:#fff}
#stage{position:absolute;left:50%;top:50%;width:1280px;height:720px;transform-origin:0 0;background:#0D0D0D;overflow:hidden}
.s{position:absolute;inset:0;padding:48px 64px 60px;display:none;flex-direction:column}.s.on{display:flex}
h2{font-size:42px;line-height:1.25;margin:0 0 26px;font-weight:700;text-wrap:balance}p{font-size:24px;line-height:1.6;margin:0 0 16px;color:#E6E6E6}b{color:#fff}.body{flex:1;min-height:0}
code{font-family:Consolas,'Courier New',monospace;font-size:.92em;color:#00D9FF}.dim{color:#A6A6A6;font-size:20px}
.two{display:grid;gap:44px;align-items:center;height:100%}.two>div{min-width:0}
img{width:100%;display:block;border:1px solid #3a3a3a}img.phone{width:auto;height:560px;margin:-60px auto 0}
table{border-collapse:collapse;width:100%;margin:0 0 20px}th{background:#76B900;color:#000;text-align:left;font-size:21px;padding:9px 14px}td{font-size:22px;line-height:1.4;padding:11px 14px;border-bottom:1px solid #404040;color:#E6E6E6}td:first-child{white-space:nowrap;color:#fff;font-weight:700}
.sched td{padding:8px 14px;font-size:21px}.num td,.num th{text-align:center}
.prompt,.term{background:#1A1A1A;border-left:6px solid #76B900;padding:14px 22px 16px;margin:0 0 20px}.term{border-color:#808080}
.tt{white-space:nowrap;display:flex;align-items:center;font-size:20px;color:#A6A6A6;margin-bottom:8px}.tt b{color:#76B900;font-size:22px}.tt span{margin-left:16px;color:#FFB800}
.cp{margin-left:auto;font:inherit;font-size:18px;background:none;color:#76B900;border:1px solid #76B900;padding:2px 14px;cursor:pointer}.cp:hover,.cp:focus-visible{background:#76B900;color:#000}
pre{margin:0;white-space:pre-wrap;font:24px/1.55 'Microsoft JhengHei','微軟正黑體','PingFang TC','Noto Sans TC',sans-serif;color:#fff;overflow-wrap:anywhere}.two .tt{font-size:18px}.two .tt span{margin-left:10px}.two .prompt{padding:14px 16px}
.sm pre{font-size:21px;line-height:1.5}.term pre{font-family:Consolas,'Courier New',monospace;font-size:21px;color:#D8F2A8}
.steps{margin:0 0 18px;padding:0;list-style:none;counter-reset:n}.steps li{counter-increment:n;font-size:24px;line-height:1.5;padding:0 0 14px 54px;position:relative;color:#E6E6E6}.steps li:before{content:counter(n);position:absolute;left:0;top:1px;width:36px;height:36px;background:#76B900;color:#000;font-weight:700;font-size:21px;line-height:36px;text-align:center}
.big{margin:0 0 24px}.big strong{display:block;font:700 72px/1.1 Arial,sans-serif;color:#76B900}.big span{font-size:23px;color:#E6E6E6}
.ask{font-size:32px;line-height:1.4;color:#FFB800;margin:26px 0}.url{font-size:34px;color:#76B900;margin-top:30px}
.flow{display:flex;align-items:stretch;margin:36px 0 44px}.flow div{flex:1;border-top:5px solid #76B900;background:#1A1A1A;padding:20px 12px;min-height:150px}.flow b{display:block;font-size:26px;margin-bottom:8px}.flow span{font-size:20px;line-height:1.4;color:#CFCFCF}.flow i{flex:0 0 30px;align-self:center;height:0;border:11px solid transparent;border-left:14px solid #76B900;margin-left:10px;width:0;flex-basis:20px}.flow .hot{background:#76B900}.flow .hot b,.flow .hot span{color:#000}
.log div{display:grid;grid-template-columns:130px 90px 1fr;font-size:23px;padding:9px 0;border-bottom:1px solid #333;align-items:baseline}.log span{color:#A6A6A6}.log b{font-weight:400}
.txt .two{height:auto;align-items:start}
.ch{position:relative;height:500px}
.cover{padding:0;flex-direction:row!important;align-items:center;background:#000}.cover .ct{width:600px;padding-left:64px;flex:none;z-index:1}.cover h1{font-size:64px;white-space:nowrap;margin:0 0 18px;line-height:1.15}.cover .k{color:#76B900;font-size:26px}.cover .sub{font-size:28px;text-wrap:balance}.cover .who{margin-top:70px;font-size:22px}.cover img{width:900px;flex:none;margin-left:36px}
.sec{background:#76B900;color:#000;justify-content:space-between}.sec h2{font-size:60px;margin:0 0 14px}.sec p{color:#000;font-size:28px;margin:0}.sec .no{font:700 150px/1 Arial,sans-serif}.sec .sb{display:flex;gap:48px;border-top:3px solid #000;padding-top:18px;font-size:24px;font-weight:700}
.end{justify-content:center}.end h1{font-size:64px;line-height:1.35;margin:0 0 24px}.end p{font-size:28px}.end .who{margin-top:60px;font-size:22px;color:#76B900}.end .dim{font-size:20px}
#bar{position:absolute;left:0;top:0;height:5px;background:#00D9FF;z-index:5}#foot{position:absolute;left:64px;right:64px;bottom:12px;height:34px;display:flex;align-items:center;font-size:16px;color:#A6A6A6;z-index:5}#foot .r{margin-left:auto;display:flex;gap:8px;align-items:center}#foot button{background:none;border:1px solid #76B900;color:#76B900;font:inherit;padding:2px 12px;cursor:pointer}#foot button:hover,#foot button:focus-visible{background:#76B900;color:#000}#foot input{width:52px;background:#1A1A1A;border:1px solid #555;color:#fff;font:inherit;text-align:center;padding:2px}
.insec #foot{color:#000}.insec #foot button{border-color:#000;color:#000}
#note{display:none;position:absolute;left:0;right:0;bottom:52px;background:#FFB800;color:#000;font-size:21px;line-height:1.5;padding:14px 64px;z-index:6}#note.on{display:block}
@media print{@page{size:1280px 720px;margin:0}html,body{height:auto;overflow:visible}#stage{position:static;transform:none!important;height:auto;overflow:visible}.s{display:flex!important;position:relative;width:1280px;height:720px;break-after:page;overflow:hidden}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}#foot,#bar,#note,.cp{display:none!important}}`;
const js = `const D=${JSON.stringify({ RUNS: D.RUNS, HIST: D.HIST, TOP: D.TOP })};
const $=s=>document.querySelector(s),S=[...document.querySelectorAll('.s')],N=S.length,G='#76B900',C='#00D9FF',A='#FFB800',Y='#8C8C8C';let i=0;
Chart.defaults.color='#E6E6E6';Chart.defaults.font.size=18;Chart.defaults.font.family=getComputedStyle(document.body).fontFamily;Chart.defaults.borderColor='#333';Chart.defaults.maintainAspectRatio=false;
const lab={id:'lab',beforeDraw(c){const x=c.ctx;x.save();x.fillStyle='#0D0D0D';x.fillRect(0,0,c.width,c.height);x.restore()},afterDatasetsDraw(c){if(!c.options.lab)return;const x=c.ctx,h=c.options.indexAxis==='y';x.save();x.fillStyle='#fff';x.font='700 19px Arial';x.textAlign=h?'left':'center';x.textBaseline=h?'middle':'bottom';c.getDatasetMeta(0).data.forEach((b,k)=>{const v=c.data.datasets[0].data[k].toLocaleString();h?x.fillText(v,b.x+8,b.y):x.fillText(v,b.x,b.y-5)});x.restore()}};Chart.register(lab);
const t=x=>({display:true,text:x}),bar=(l,d,col,x,y,o={})=>({type:'bar',data:{labels:l,datasets:[{data:d,backgroundColor:col}]},options:{lab:true,layout:{padding:{top:20,right:50}},plugins:{legend:{display:false}},scales:{x:{title:t(x),grid:{display:false}},y:{title:t(y),grace:'10%'}},...o}});
const days=D.RUNS.map(r=>r.d),st=(l,k,c)=>({label:l,data:D.RUNS.map(r=>r[k]),backgroundColor:c});
const dims=['技術','籌碼','基本','消息','風險'],rd=(k,c)=>({label:D.TOP[k][0],data:D.TOP[k].slice(2,7),borderColor:c,backgroundColor:c+'33',borderWidth:3});
const CH={radar:()=>({type:'radar',data:{labels:dims,datasets:[rd(0,G),rd(3,A)]},options:{plugins:{legend:{labels:{font:{size:21}}}},scales:{r:{min:0,max:100,ticks:{stepSize:25,backdropColor:'transparent',color:'#A6A6A6'},grid:{color:'#444'},angleLines:{color:'#444'},pointLabels:{font:{size:22},color:'#fff'}}}}}),
weights:()=>bar(dims,[30,30,20,10,10],G,'','預設權重（%）'),
hist:()=>bar(D.HIST.labels,D.HIST.n,D.HIST.labels.map((_,k)=>k>7?A:G),'總分區間','股票檔數'),
lag:()=>bar(days,D.RUNS.map(r=>r.lag),G,'排程日期','比 21:40 晚（小時）'),
news:()=>({type:'bar',data:{labels:days,datasets:[st('AI 評分','ai',G),st('沿用快取','cache',C),st('關鍵字評分','kw',A),st('無新聞','none',Y)]},options:{scales:{x:{stacked:true,title:t('排程日期'),grid:{display:false}},y:{stacked:true,max:300,title:t('股票檔數')}}}})};
const made=new Map();function draw(s,anim=true){s.querySelectorAll('canvas[data-chart]').forEach(c=>{made.get(c)?.destroy();const g=CH[c.dataset.chart]();g.options.animation=anim&&!matchMedia('(prefers-reduced-motion: reduce)').matches?{duration:700}:false;made.set(c,new Chart(c,g))})}
// 純文字頁放大到剛好填滿（最多 1.35 倍），讓後排看得清楚
const big=new Set();function grow(s){const b=s.querySelector('.body');if(!b||big.has(s))return;big.add(s);if(s.querySelector('canvas,img'))return;s.classList.add('txt');for(let z=1.35;z>=1;z-=.05){b.style.zoom=z;if(b.scrollHeight<=b.clientHeight&&b.scrollWidth<=b.clientWidth)break}}
function go(n,push=true){i=Math.max(0,Math.min(N-1,n));S.forEach((s,k)=>s.classList.toggle('on',k===i));document.body.classList.toggle('insec',S[i].classList.contains('sec'));$('#bar').style.width=(i+1)/N*100+'%';$('#pg').value=i+1;$('#note').textContent=S[i].dataset.n||'本頁沒有備註';grow(S[i]);draw(S[i]);if(push)history.replaceState(null,'','#'+(i+1))}
function fit(){const k=Math.min(innerWidth/1280,innerHeight/720);$('#stage').style.transform='scale('+k+') translate(-50%,-50%)'}
addEventListener('resize',fit);addEventListener('hashchange',()=>go((+location.hash.slice(1)||1)-1,false));
addEventListener('keydown',e=>{if(e.target.id==='pg'||e.ctrlKey||e.metaKey||e.altKey)return;if(e.key===' '&&e.target.tagName==='BUTTON')return;const k=e.key;if(['ArrowRight','PageDown',' '].includes(k)){e.preventDefault();go(i+1)}else if(['ArrowLeft','PageUp'].includes(k)){e.preventDefault();go(i-1)}else if(k==='Home')go(0);else if(k==='End')go(N-1);else if(k==='n'||k==='N')$('#note').classList.toggle('on');else if(k==='f'||k==='F')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()});
$('#pv').onclick=()=>go(i-1);$('#nx').onclick=()=>go(i+1);$('#nt').onclick=()=>$('#note').classList.toggle('on');$('#pg').onchange=e=>{go((+e.target.value||1)-1);e.target.blur()};
let x0=null;addEventListener('touchstart',e=>x0=e.touches[0].clientX,{passive:true});addEventListener('touchend',e=>{if(x0===null)return;const d=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(d)>60)go(i+(d<0?1:-1))});
document.addEventListener('click',async e=>{const b=e.target.closest('.cp');if(!b)return;const pre=b.closest('.prompt,.term').querySelector('pre.full')||b.closest('.prompt,.term').querySelector('pre');let ok=true;try{await navigator.clipboard.writeText(pre.textContent)}catch{pre.hidden=false;const r=document.createRange();r.selectNodeContents(pre);const s=getSelection();s.removeAllRanges();s.addRange(r);ok=document.execCommand('copy');if(ok&&pre.className==='full')pre.hidden=true}b.textContent=ok?'已複製':'請按 Ctrl+C';setTimeout(()=>b.textContent='複製',1500)});
addEventListener('beforeprint',()=>{S.forEach(s=>s.style.display='flex');S.forEach(s=>{grow(s);draw(s,false)})});addEventListener('afterprint',()=>{S.forEach(s=>s.style.display='');go(i)});
fit();go((+location.hash.slice(1)||1)-1);`;
const html = `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vibe Coding 實戰：用 Claude Code 打造台股儀表板</title><style>${css}</style></head><body><main id="stage"><div id="bar"></div>
${slides}
<div id="note" role="note"></div><div id="foot"><span>先知智能團隊</span><div class="r"><button id="nt" title="講師備註（N）">備註</button><button id="pv" aria-label="上一頁">◀</button><button id="nx" aria-label="下一頁">▶</button><input id="pg" inputmode="numeric" aria-label="跳到第幾頁"><span>/ ${S.length}</span></div></div></main>
<script>${lib.replace(/<\/script/g, "<\\/script")}</script><script>${js}</script></body></html>`;
const out = path.join(__dirname, "..", "Vibe_Coding_教學簡報_台股儀表板.html");
fs.writeFileSync(out, html); console.log(S.length, "頁", (html.length / 1e6).toFixed(1), "MB");
