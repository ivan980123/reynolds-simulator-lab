'use strict';
const $=id=>document.getElementById(id);
const icons={
 box:'M12 2 3 7v10l9 5 9-5V7z M3 7l9 5 9-5M12 12v10M7 5l9 5',
 book:'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
 calc:'M5 2h14v20H5z M8 6h8M9 11h.1M15 11h.1M9 15h.1M15 15h.1M9 18h.1M15 18h.1',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1',
 reset:'M3 4v6h6 M3 10a9 9 0 1 1 2 8', tag:'M3 3h9l10 10-9 9L3 12z M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 home:'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',water:'M12 2C10 6 4 11 5 15a7 7 0 0 0 14 0c1-4-5-9-7-13z',
 temp:'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0M12 10v8',mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
 sliders:'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9M6 4h4v4H6zM14 10h4v4h-4zM8 16h4v4H8z',
 x:'M5 5l14 14M5 19 19 5',power:'M12 2v10M7 5a9 9 0 1 0 10 0',motor:'M3 7h12v12H3zM6 7V4h6v3m3 4h4V8h2v10h-2v-3h-4M1 11v4M7 12h4'
};
function icon(name){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const viscosity={10:.001308,15:.001139,20:.001005,25:.000890,30:.000797,35:.000719,40:.000653};
const names={V1:'補水',V2:'入口',V3:'迴流',V4:'進水',V5:'調流',V6:'回水',V7:'排氣',V9:'回排',V10:'排水'};
const state={step:0,valves:Object.fromEntries(Object.keys(names).map(n=>[n,false])),power:false,motor:false,totalWater:0,upperLevel:0,spillAmount:0,
 get tank(){return this.totalWater>=1},get upper(){return this.upperLevel>=1},air:true,ventStart:null,records:[],temp:20};
const steps=['檢查閥門','原水儲槽補水','量測水溫','開啟馬達入口','建立迴流路徑','啟動試車','實驗水槽補水','玻璃管排氣與回水','自由觀察水流','關閉機台','關閉操作閥','排水與復歸'];
const shutdownStep=steps.length-3,resetStep=steps.length-2,drainStep=steps.length-1;
const v=state.valves;
// Closing order is fixed, even when a valve was reopened during filling.
// One full working charge fills the lower reservoir to 80%. The upper
// tank holds half that charge in this illustrative, uncalibrated model.
const upperShare=.5;
function reservoirLevel(){return Math.max(0,state.totalWater-upperShare*state.upperLevel)}
const resetOrder=['染料閥','V4','V3','V2'];
const remainingValves=()=>resetOrder.filter(id=>opened.has(id));
const opened=new Set();
function setValve(id,on){
 if(id!=='染料閥')v[id]=on;
 if(on)opened.add(id);else opened.delete(id);
}
function setDye(value){
 $('dye').value=value;
 setValve('染料閥',+$('dye').value>0);
}
// The animation and the valve interlocks use the same classroom time scale.
const rawFillMs=5000,upperFillMs=7000,ventMs=2400;
let fillFrame=null;
// The overflow bypasses the flowmeter and its V5/V6 circuit.
function isOverflowing(){
 return state.upper&&state.tank&&state.power&&state.motor&&v.V2&&v.V4;
}
function isFilling(){
 if(state.step===1)return v.V1;
 return state.step===6&&state.tank&&state.motor&&v.V2&&v.V4&&!state.upper;
}
function showLevels(){
 const raw=Math.min(100,Math.ceil((reservoirLevel()+state.spillAmount*.25)*80)),upper=Math.ceil(state.upperLevel*100);
 const drainStage=state.step===drainStep;
 $('drainLevels').hidden=!drainStage;
 if(drainStage){
   $('rawPct').textContent=raw+'%';$('upperPct').textContent=upper+'%';
   $('rawBar').value=raw;$('upperBar').value=upper;
 }
 $('tank').textContent=state.spillAmount?'溢流 '+raw+'%':reservoirLevel()>=1?'八分滿':raw?raw+'%':'空';
 $('upper').textContent=isOverflowing()?'溢流回水中':state.upper?'達溢流口':state.upperLevel?upper+'%':'空';
 const lower=state.step===1;
 $('levelPanel').hidden=!lower&&state.step!==6;
 if($('levelPanel').hidden)return;
 const pct=lower?raw:upper;
 $('levelLabel').textContent=lower?'原水儲槽':'實驗水槽';
 $('levelRead').textContent=pct+'%';
 $('levelBar').value=pct;
 $('levelBar').max=lower&&!state.spillAmount?80:100;
}
function toggleFillValve(id){
 // Freeze the last displayed level and discard the old animation clock.
 if(fillFrame!==null)cancelAnimationFrame(fillFrame);
 fillFrame=null;
 setValve(id,!v[id]);
 const lower=state.step===1;
 if(lower&&state.tank&&!v.V1&&!state.spillAmount)return advance();
 if(id==='V4'&&v.V4&&!state.upperLevel)window.setView?.('all');
 render();notify(task()[0]);
 if(!isFilling())return;
 const key=lower?'totalWater':'upperLevel',duration=lower?rawFillMs:upperFillMs;
 let previous=performance.now();
 function fill(){
   fillFrame=null;
   if(!isFilling())return;
   const now=performance.now(),elapsed=now-previous;
   previous=now;
   const wasFull=state.tank;
   state[key]=Math.min(1,state[key]+elapsed/duration);
   if(lower&&state.tank&&v.V1)state.spillAmount=Math.min(1,state.spillAmount+elapsed/5000);
   if(lower&&!wasFull&&state.tank){render();notify(task()[0])}
   showLevels();
   if(state[key]<1||(lower&&v.V1))fillFrame=requestAnimationFrame(fill);
   else if(lower){render();notify(task()[0])}
   else advance();
 }
 fillFrame=requestAnimationFrame(fill);
}
function drainOverflow(){
 setValve('V10',true);render();notify(task()[0]);
 let previous=performance.now();
 function drain(){
   const now=performance.now(),elapsed=now-previous;previous=now;
   state.spillAmount=Math.max(0,state.spillAmount-elapsed/5000);
   showLevels();
   if(state.spillAmount>0){fillFrame=requestAnimationFrame(drain);return}
   fillFrame=null;setValve('V10',false);render();advance();
 }
 fillFrame=requestAnimationFrame(drain);
}
let drainFrame=null;
function isDraining(){
 return (v.V9&&state.upperLevel>0)||(v.V10&&reservoirLevel()>0);
}
function drainTask(){
 if(state.totalWater>0){
   if(!v.V10)return ['先開啟 V10，讓原水儲槽的水排入下水道。','V10'];
   if(!v.V9)return ['保持 V10 開啟，再開 V9，讓實驗水槽的水流回原水儲槽。','V9'];
   return [state.upperLevel?'原水儲槽正同時接水、排水。等兩槽水位都降至 0%。':'實驗水槽已排空，等待原水儲槽排完剩餘的水。',null];
 }
 if(v.V9&&v.V10)return ['兩槽已排空，請關閉 V9 和 V10。','V9'];
 if(v.V9||v.V10){
   const id=v.V9?'V9':'V10';
   return ['兩槽已排空，請關閉 '+id+'。',id];
 }
 return ['兩槽已排空，所有閥門均已關閉。請確認設備復歸。','復歸檢查'];
}
// Integrate the two outlets together. Only V10 removes water from the system.
// Short substeps keep the transfer stable when the browser skips frames.
function drainWater(elapsed){
 while(elapsed>0&&isDraining()){
   const dt=Math.min(elapsed,20);
   if(v.V9)state.upperLevel=Math.max(0,Math.sqrt(state.upperLevel)-dt/7500)**2;
   if(v.V10){
     const remaining=Math.max(0,Math.sqrt(reservoirLevel())-dt/12500)**2;
     state.totalWater=upperShare*state.upperLevel+remaining;
   }
   elapsed-=dt;
 }
}
function toggleDrain(id){
 if(!v[id]){
   if(!state.totalWater)return notify(task()[0],true);
   if(id==='V9'&&!v.V10)return notify('順序不對，請先開 V10，再開 V9。',true);
 }else if(id==='V9'&&!state.upperLevel&&state.totalWater){
   return notify('等原水儲槽也排空後，再關閉 V9 和 V10。',true);
 }
 if(drainFrame!==null)cancelAnimationFrame(drainFrame);
 drainFrame=null;
 setValve(id,!v[id]);
 window.setView?.(v.V9||state.upperLevel?'drain':'sewer');
 render();notify(task()[0]);
 if(!isDraining())return;
 let previous=performance.now();
 function drain(){
   drainFrame=null;
   const now=performance.now(),hadUpper=state.upperLevel>0;
   drainWater(now-previous);
   previous=now;
   if((hadUpper&&!state.upperLevel)||!isDraining()){
     render();notify(task()[0]);
   }else showLevels();
   if(isDraining())drainFrame=requestAnimationFrame(drain);
 }
 drainFrame=requestAnimationFrame(drain);
}
function progress(start,duration){
 return start===null?0:Math.min(1,Math.max(0,(performance.now()-start)/duration));
}
function canAdjustV5(){
 return (state.step===7||state.step===8)&&state.upper&&!state.air&&!v.V7;
}
const maxFlow=+$('flow').max;
function setV5(setting){
 $('flow').value=setting;
 setValve('V5',+$('flow').value>0);
}
function values(){
 const flowing=state.motor&&v.V2&&v.V4&&state.upper&&!state.air&&!v.V7&&v.V5&&v.V6;
 return {q:flowing?+$('flow').value:0,d:+$('dye').value,temp:state.temp};
}
function compute({q,temp}){
 const Q=q/60000,A=Math.PI*.05**2/4,u=Q/A;
 return [Q,A,u,1000*u*.05/viscosity[temp]];
}
function flowData(){
 const f=values();
 return {...f,re:compute(f)[3],active:state.motor&&!state.air&&f.q>0&&f.d>0};
}
function task(){
 switch(state.step){
 case 0:return ['確認 V1 至 V7、V9、V10 都在關閉位置，再開始補水。','檢查所有閥門'];
 case 1:
 if(state.tank&&v.V1)return ['水位已達八分滿，水正從原水儲槽四周溢出。請先關閉 V1。','V1'];
 if(state.tank&&state.spillAmount)return [v.V10?'V10 正在排水，水位回到八分滿後會自動停止。':'V1 已關閉。請開啟 V10 排除溢水，水位回到八分滿後才能繼續。','V10'];
 if(state.tank)return ['水位已回到八分滿，可以繼續操作。','量測水溫'];
 if(v.V1)return ['原水儲槽補水中，關閉 V1 可暫停。目標為八分滿。',''];
 return [state.totalWater?'補水已暫停。重開 V1 從目前水位繼續。':'開啟 V1，讓原水儲槽補水至八分滿。','V1'];
 case 2:return ['選擇模擬水溫並記下讀值。','量測水溫'];
 case 3:return ['開啟 V2，讓水進入馬達入口管路。','V2'];
 case 4:return ['將 V3 開至 45°，保持部分開啟。','V3'];
 case 5:return state.power?['啟動馬達，觀察運轉狀態。','馬達']:['先打開電源，再啟動馬達。','電源'];
 case 6:
 if(!v.V2)return ['馬達入口已關閉，注水暫停。請重開 V2。','V2'];
 if(!v.V4)return [state.upperLevel?'進水已暫停。重開 V4 從目前水位繼續。':'開啟 V4，讓水位升至溢流口。','V4'];
 return ['實驗水槽注水中，關閉 V2 或 V4 可暫停。',''];
 case 7:
 if(state.air){
   if(v.V7)return ['排氣中，等玻璃管內的氣泡排完再關閉 V7。',''];
   return ['觀察水沿溢流管回到原水儲槽，再開啟 V7 排出玻璃管內的空氣。','V7'];
 }
 if(v.V7)return ['氣泡已排完，請關閉 V7 排氣閥。','V7'];
 if(!v.V5)return ['先開啟流量計下方的 V5。點一下紅色手輪，或向上拖曳調整開度。','V5'];
 return ['再開 V6，讓水經流量計回到底下的原水儲槽。','V6'];
 case 8:return ['自由調整 V5，觀察浮子高度。切到「玻璃管」，緩慢開啟染料閥，觀察並記錄流況。','進入關機練習'];
 case shutdownStep:
 if(v.V6)return ['先關閉 V6 回水閥，再關 V5、馬達和電源。','V6'];
 if(v.V5)return ['回水已停止，請關閉 V5 調流閥。','V5'];
 if(state.motor)return ['V6、V5 都已關閉，請關閉馬達。','馬達'];
 return ['馬達已停止，現在關閉電源。','電源'];
 case drainStep:return drainTask();
 case resetStep:{
   const order=remainingValves();
   return ['請依序關閉 '+order.join(' → ')+'。',order[0]==='染料閥'?'關閉染料閥':order[0]];
 }
 default:return ['已完成所有操作。可回顧紀錄或重新開始。','查看紀錄'];
 }
}
function notify(s,error=false){$('message').textContent=s;$('message').classList.toggle('error',error)}
function isOpen(n){return n==='電源'?state.power:n==='馬達'?state.motor:v[n]}
function isNext(n){return state.step===drainStep&&!state.totalWater&&v[n]||task()[1]===n}
function render(){
 const s=state.step,[desc,cta]=task();
 $('counter').textContent=String(Math.min(s+1,steps.length)).padStart(2,'0')+' / '+steps.length;
 $('bar').style.width=Math.min(100,(s+1)/steps.length*100)+'%';
 const canReturn=s===shutdownStep&&state.motor;
 const showCTA=cta&&!names[cta]&&!['馬達','電源'].includes(cta);
 const temp=s===2?'<select id="temperature" aria-label="水溫">'+Object.keys(viscosity).map(t=>'<option value="'+t+'" '+(+t===state.temp?'selected':'')+'>'+t+' °C</option>').join('')+'</select> ':'';
 $('steps').innerHTML=steps.map((name,i)=>{
 const now=i===Math.min(s,drainStep);
 return '<li class="'+(now?'current':s>i?'done':'')+'"><i>'+(s>i?'✓':i+1)+'</i><div>'+(now&&s===steps.length?'實驗完成':name)+(now?'<p>'+desc+'</p>'+temp+(showCTA?'<button class="primary" data-action="'+cta+'">'+cta+' →</button>':'')+(canReturn?'<button class="back" id="returnFlow">返回觀察</button>':''):'')+'</div></li>'
 }).join('');
 if(canReturn)$('returnFlow').onclick=()=>{state.step=8;render();notify(task()[0]);window.setView?.('meter')};
 const active=$('steps').querySelector('.current');
 if(active.offsetTop+active.offsetHeight>$('steps').clientHeight+$('steps').scrollTop)$('steps').scrollTop=active.offsetTop-80;
 $('controls').innerHTML=['電源','馬達',...Object.keys(v)].map(n=>{
 const on=isOpen(n),label=n==='馬達'?(on?'運轉':'停止'):on?n==='V3'?'開 45°':n==='V5'?opening():'開啟':'關閉';
 return '<button data-action="'+n+'" class="'+(on?'on ':'')+(isNext(n)?'next':'')+'" aria-pressed="'+on+'" title="'+(names[n]||n)+' · '+label+'">'+(names[n]?'<i></i>':icon(n==='電源'?'power':'motor'))+n+'<small>'+(n==='V5'&&on?label:names[n]||label)+'</small></button>'
 }).join('');
 $('controls').hidden=s===8;$('observe').hidden=s!==8;
 $('tempRead').textContent=s>=3?state.temp:'—';
 showLevels();
 $('airState').textContent=state.air?(v.V7?'排氣中':'待排氣'):'已排氣';
 $('num').textContent=state.records.length;
 document.querySelectorAll('#markers button').forEach(b=>{b.classList.toggle('on',isOpen(b.dataset.action));b.classList.toggle('next',isNext(b.dataset.action))});
 updateFlow();
}
function advance(){state.step++;render();notify(task()[0]);if(state.step===7)window.setView?.('overflow');if(state.step===8)window.setView?.('meter');if(state.step===shutdownStep)window.setView?.('all');if(state.step===drainStep)window.setView?.('drain')}
function action(a){
 const s=state.step;
 if((s===1&&a==='V1')||(s===6&&(a==='V2'||a==='V4')))return toggleFillValve(a);
 if(a==='V5'&&canAdjustV5())return adjustV5(v.V5?0:maxFlow/4);
 if(a==='V6'&&canAdjustV5()&&!v.V6&&!v.V5)
   return notify('V5 尚未開啟。先開 V5，再開 V6 回水。',true);
 if(s===8&&a==='V6'){
   setValve('V6',!v.V6);
   render();return notify(flowHint());
 }
 if(s===resetStep&&remainingValves().length){
   const id=a==='關閉染料閥'?'染料閥':a;
   const next=remainingValves()[0];
   if(id!==next)return notify('順序不對，請先關閉 '+next+'。',true);
   if(id==='染料閥')setDye(0);
   else setValve(id,false);
   const following=remainingValves()[0];
   if(!following)return advance();
   render();
   return notify(id+' 已關閉。接著關閉 '+following+'。');
 }
 if(s===1&&state.tank&&!v.V1&&state.spillAmount>0){
   if(a==='V10'&&!v.V10)return drainOverflow();
   return notify(task()[0],true);
 }
 if(a==='V9'||a==='V10'){
   if(s!==drainStep)return notify('請在第 12 步排水，先開 V10，再開 V9。',true);
   return toggleDrain(a);
 }
 if(!a||a!==task()[1]){
 let msg='請先完成「'+(steps[s]||'設備復歸')+'」。'+task()[0];
 if(s===resetStep||s===drainStep)msg=task()[0];
 else if(s===shutdownStep)msg='順序不對，請先關閉 '+task()[1]+'。';
 else if(a==='V7'&&!state.upper)msg='實驗水槽還沒注滿，水位達到溢流口後才能開 V7 排氣。';
 else if(a==='V7'&&v.V7&&state.air)msg=task()[0];
 else if((a==='V5'||a==='V6')&&s<=7&&(state.air||v.V7))
   msg=!state.upper?'請先注滿實驗水槽，再開 V7 排氣。':state.air?task()[0]:'請先關閉 V7，再開 V5、V6。';
 else if(a==='馬達'&&!state.tank)msg='原水儲槽未達八分滿，不能啟動馬達。';
 else if(a==='馬達'&&!v.V2&&s<5)msg='請先開啟 V2，確保馬達入口供水。';
 else if(a==='V4'&&s<6)msg='迴流尚未建立，請先完成馬達試車。';
 return notify(msg,true)
 }
 if(s===steps.length)return show('records');
 if(s===8)return advance();
 if(s===2)state.temp=+$('temperature').value;
 if(a==='電源')state.power=!state.power;
 if(a==='馬達')state.motor=!state.motor;
 if(a==='V5')setV5(0);
 else if(a in v)setValve(a,!v[a]);
 if(a==='V7'){
   if(v.V7){
     window.setView?.('vent');
     state.ventStart=performance.now();
     setTimeout(()=>{state.air=false;render();notify(task()[0])},ventMs);
   }else window.setView?.('meter');
 }
 if(s===5&&!state.motor||a==='V7'||s===shutdownStep&&state.power){render();notify(task()[0])}
 else advance();
}
document.addEventListener('click',e=>{const btn=e.target.closest('[data-action]');if(btn)action(btn.dataset.action)});
function opening(){return +(100*$('flow').value/maxFlow).toFixed(1)+'%'}
function updateFlow(){
 const {q,d}=values();
 $('qValue').textContent=opening();$('flowRead').textContent=q.toFixed(2);$('dyeValue').textContent=d+'%';
 $('flow').setAttribute('aria-valuetext',opening()+'，實際流量 '+q.toFixed(2)+' L/min');
 $('returnValve').textContent=v.V6?'V6 回水已開':'V6 回水已關';
 $('returnValve').setAttribute('aria-pressed',String(v.V6));
}
function flowHint(){
 if(!v.V5)return v.V6?'V5 已關閉，浮子歸零。調大 V5 開度可恢復流量。':'請調大 V5 開度，再開啟 V6 回水。';
 if(!v.V6)return 'V6 已關閉，目前沒有回水。開啟 V6 可恢復流量。';
 if(!values().d)return '切到「玻璃管」，緩慢打開染料閥，觀察色線。';
 return values().d>60?'染料注入太快，試著調小染料閥，再判斷流況。':'觀察深藍色線的變化，再選擇流況。';
}
function adjustV5(value){
 if(!canAdjustV5())return;
 const wasOpen=v.V5;
 setV5(value);
 if(state.step===7||wasOpen!==v.V5)render();else updateFlow();
 notify(state.step===7?task()[0]:flowHint());
}
$('flow').oninput=e=>adjustV5(e.target.value);
$('dye').oninput=e=>{setDye(e.target.value);updateFlow();notify(flowHint(),!!values().q&&values().d>60)};
$('record').onclick=()=>{
 const f=values(),j=$('judgment').value;
 if(!f.q)return notify(flowHint(),true);
 if(!f.d||!j)return notify('請先調整水流、染料並選擇觀察到的流況。',true);
 state.records.push({...f,j,answers:['','','','']});
 $('judgment').value='';render();notify('已記錄第 '+state.records.length+' 組。可繼續調整流量，觀察其他流況。');
};
const panel=$('panel');
// Practice data stays separate from students' observations.
const example={q:6,temp:20,answers:['','','','']};
const drafts=new Map();
let currentReading;
function readForPractice(){
 if(state.step<3)return null;
 const {q,temp}=values();
 const key=temp+'/'+q;
 if(!drafts.has(key))drafts.set(key,{q,temp,answers:['','','','']});
 return drafts.get(key);
}
function show(id,idx){
 const names={records:'實驗紀錄',calcSection:'計算練習',info:'實驗指南',restart:'重新開始'};
 for(const key of Object.keys(names))$(key).hidden=key!==id;
 $('title').textContent=names[id];
 if(id==='records'){
 $('records').innerHTML=state.records.length?'<table><thead><tr><th>組別</th><th>水溫</th><th>L/min</th><th>染料</th><th>觀察</th><th>Re</th></tr></thead><tbody>'+state.records.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+r.temp+'°C</td><td>'+r.q.toFixed(2)+'</td><td>'+r.d+'%</td><td>'+r.j+'</td><td><button data-row="'+i+'">'+(r.passed?Math.round(compute(r)[3]):'計算')+'</button></td></tr>').join('')+'</tbody></table>':'<p>關閉 V7 後，先開 V5 再開 V6，調整水流和染料，在控制台選擇流況並按「記錄數據」。</p>';
 }
 if(id==='calcSection'){
 const select=$('recordSelect');
 currentReading=readForPractice();
 const options=currentReading?[['live','目前讀值',currentReading]]:[];
 state.records.forEach((r,i)=>options.push([String(i),'第 '+(i+1)+' 組',r]));
 options.push(['example','範例',example]);
 select.replaceChildren(...options.map(([key,label,r])=>new Option(label+' · '+r.q.toFixed(2)+' L/min',key)));
 // A record opened from the log always takes precedence over the current reading.
 select.value=idx??(currentReading?'live':'example');
 loadRecord();
 }
 if(!panel.open)panel.showModal()
}
const defs=[['流量換算 Q','流量（L/min）÷ 60,000','m³/s'],['管截面積 A','π × D² ÷ 4','m²'],['平均流速 u','Q ÷ A','m/s'],['雷諾數 Re','ρ × u × D ÷ μ','無單位']];
function selected(){
 const key=$('recordSelect').value;
 return key==='live'?currentReading:key==='example'?example:state.records[+key];
}
function loadRecord(){
 const r=selected();
 $('constants').textContent=r.temp+' °C　ρ = 1000 kg/m³　μ = '+viscosity[r.temp].toFixed(6)+' Pa·s　D = 0.050 m';
 const note=$('practiceNote');
 note.hidden=r!==example&&r!==currentReading;
 note.textContent=r===example?'範例不會列入實驗紀錄。':r.q?'已帶入目前的水溫與流量，不會新增實驗紀錄。':'目前沒有水流，流量為 0。可切換到範例或實驗紀錄練習。';
 $('calcSteps').innerHTML=defs.map(([name,formula,unit],i)=>'<label class="calc-row"><span><b>'+(i+1)+'　'+name+'（'+unit+'）</b><small>'+formula+'</small></span><input id="answer'+i+'" type="number" step="any" required placeholder="輸入數值"><em></em></label>').join('');
 r.answers.forEach((x,i)=>{$('answer'+i).value=x;$('answer'+i).oninput=e=>{r.answers[i]=e.target.value;r.passed=false;resetResults()}});
 resetResults();if(r.passed)verify();
}
function resetResults(){
 $('calcFeedback').textContent='可輸入科學記號，例如 1.5e-5。各步驟容許 3% 的誤差。';
 document.querySelectorAll('.calc-row em').forEach(e=>e.textContent='');
}
function verify(){
 const r=selected(),results=compute(r);
 const hints=['確認公升換成立方公尺，分鐘換成秒。','內徑用公尺，先平方再乘 π ÷ 4。','用換算後的流量除以管截面積。','確認水溫所對應的黏度及單位。'];
 r.passed=true;
 document.querySelectorAll('.calc-row em').forEach((e,i)=>{
 const ok=r.answers[i]!==''&&Math.abs(+r.answers[i]-results[i])<=results[i]*.03;
 e.textContent=ok?'✓ 正確':hints[i];e.className=ok?'ok':'';if(!ok)r.passed=false;
 });
 const re=results[3];
 $('calcFeedback').textContent=!r.passed?'依提示修正，再次檢查。':!r.q?'Re = 0，水靜止，沒有流動。':'Re ≈ '+Math.round(re)+'，屬於'+(re<2100?'層流':re<=4000?'過渡流':'紊流')+'範圍。'+(r.j?'你的觀察為「'+r.j+'」。':'');
}
$('calcForm').onsubmit=e=>{e.preventDefault();verify()};
$('recordSelect').onchange=loadRecord;
$('records').onclick=e=>{if(e.target.dataset.row)show('calcSection',+e.target.dataset.row)};
$('finishCalc').onclick=()=>panel.close();
$('reset').onclick=()=>show('restart');$('confirmReset').onclick=()=>location.reload();
$('guide').onclick=()=>show('info');$('book').onclick=()=>show('records');$('math').onclick=$('expandedMath').onclick=()=>show('calcSection');
$('close').onclick=()=>panel.close();$('sim').onclick=()=>window.setView?.('all');
$('tags').onclick=()=>{$('markers').hidden=!$('markers').hidden;$('tags').setAttribute('aria-pressed',String(!$('markers').hidden))};
$('full').onclick=()=>{const full=document.body.classList.toggle('expand');$('steps').querySelector('.current').scrollIntoView({block:'nearest'});$('full').title=full?'返回引導':'展開畫面';$('full').setAttribute('aria-label',$('full').title)};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.open&&document.body.classList.contains('expand'))$('full').click()});
render();notify('請確認所有閥門皆已關閉。');
