'use strict';
const POS=['GS','GA','WA','C','WD','GD','GK'];
const QUARTER_LENGTHS=[8,10,12,15,20];
const KEY='netball-mm-wireframe-v1';
const SCREENS=[
 {id:'dashboard',n:'01',label:'Dashboard'},
 {id:'players',n:'02',label:'Team Players'},
 {id:'setup',n:'03',label:'Match Setup'},
 {id:'planner',n:'04',label:'Position Planner'},
 {id:'live',n:'05',label:'Live Match'},
 {id:'timeline',n:'06',label:'Event Timeline'},
 {id:'report',n:'07',label:'Match Report'}
];
const REF={
 GS:{areas:'Attacking third · Attacking goal circle',marks:'GK',role:'Score with GA. Hold space in the circle and contest rebounds.'},
 GA:{areas:'Centre third · Attacking third · Attacking goal circle',marks:'GD',role:'Feed GS and shoot. Create scoring opportunities.'},
 WA:{areas:'Centre third · Attacking third',marks:'WD',role:'Receive centre passes and feed the circle shooters.'},
 C:{areas:'All three thirds · Not goal circles',marks:'C',role:'Take centre passes. Link defence and attack.'},
 WD:{areas:'Centre third · Defensive third',marks:'WA',role:'Defend WA, stop feeds to the circle and seek interceptions.'},
 GD:{areas:'Centre third · Defensive third · Defensive goal circle',marks:'GA',role:'Defend GA, contest shots, take rebounds and link defence to attack.'},
 GK:{areas:'Defensive third · Defensive goal circle',marks:'GS',role:'Defend GS, prevent goals and take rebounds.'}
};
const SPORTS=['netball','basketball','football','rugby-league','rugby-union','cricket','tennis','pickleball','paddle'];
const SPORT_LABEL={netball:'Netball',basketball:'Basketball',football:'AFL football',rugby_league:'Rugby league',rugby_union:'Rugby union',cricket:'Cricket',tennis:'Tennis',pickleball:'Pickleball',paddle:'Paddle'};
const SPORT_SCORING={
 netball:{racquet:false,buttons:[{side:'us',label:'Goal'},{side:'them',label:'Goal'},{side:'us',label:'Miss'},{side:'them',label:'Miss'}]},
 basketball:{racquet:false,buttons:[{side:'us',label:'2PT'},{side:'us',label:'3PT'},{side:'us',label:'FT'},{side:'them',label:'2PT'},{side:'them',label:'3PT'},{side:'them',label:'FT'},{side:'us',label:'Miss'},{side:'them',label:'Miss'}]},
 football:{racquet:false,buttons:[{side:'us',label:'Goal'},{side:'them',label:'Goal'},{side:'us',label:'Behind'},{side:'them',label:'Behind'},{side:'us',label:'Miss'},{side:'them',label:'Miss'}]},
 'rugby-league':{racquet:false,buttons:[{side:'us',label:'Try'},{side:'them',label:'Try'},{side:'us',label:'Goal'},{side:'them',label:'Goal'},{side:'us',label:'Field Goal'},{side:'them',label:'Field Goal'},{side:'us',label:'Miss'},{side:'them',label:'Miss'}]},
 'rugby-union':{racquet:false,buttons:[{side:'us',label:'Try'},{side:'them',label:'Try'},{side:'us',label:'Conversion'},{side:'them',label:'Conversion'},{side:'us',label:'Penalty'},{side:'them',label:'Penalty'},{side:'us',label:'Drop Goal'},{side:'them',label:'Drop Goal'},{side:'us',label:'Miss'},{side:'them',label:'Miss'}]},
 cricket:{racquet:false,buttons:[{side:'us',label:'Six'},{side:'them',label:'Six'},{side:'us',label:'Four'},{side:'them',label:'Four'},{side:'us',label:'Single'},{side:'them',label:'Single'},{side:'us',label:'Wicket'},{side:'them',label:'Wicket'},{side:'us',label:'No-Ball'},{side:'them',label:'No-Ball'}]},
 tennis:{racquet:true,buttons:[{side:'p1',label:'Point'},{side:'p2',label:'Point'},{side:'p1',label:'Game'},{side:'p2',label:'Game'},{side:'p1',label:'Set'},{side:'p2',label:'Set'}]},
 pickleball:{racquet:true,buttons:[{side:'p1',label:'Point'},{side:'p2',label:'Point'},{side:'p1',label:'Game'},{side:'p2',label:'Game'},{side:'p1',label:'Set'},{side:'p2',label:'Set'}]},
 paddle:{racquet:true,buttons:[{side:'p1',label:'Point'},{side:'p2',label:'Point'},{side:'p1',label:'Game'},{side:'p2',label:'Game'},{side:'p1',label:'Set'},{side:'p2',label:'Set'}]}
};
function scoringButtons(){
  const sc=SPORT_SCORING[S.match.sport||'netball'];
  if(!sc)return '';
  return sc.buttons.map(function(b){
    const cls=b.side==='us'?'us':(b.side==='them'?'them':'p');
    return '<button class="'+cls+'" data-act="score" data-side="'+b.side+'" data-kind="'+b.label+'">'+esc(b.label)+' <small>'+esc(b.side)+'</small></button>';
  }).join('');
}
function addEvent(q,t,kind,title,detail,meta){S.events.push(Object.assign({id:'e'+(++S.eventSeq),q,t,kind,title,detail:''},meta||{}));}
const defaultScore={us:0,them:0,p1:0,p2:0};
function scorePoint(kind,side){
 const s=S.match.sport||'netball';
 if(s==='netball'){ if(kind==='goal'){S.score.us++;addEvent(S.q,clockSeconds(),'goal',(side==='us'?team().name:'')+ ' Goal',side==='us'?'Goal':'Opponent goal',{team:side});} else {addEvent(S.q,clockSeconds(),'miss',(side==='us'?team().name:'')+' Miss','',{team:side});}}
 else if(SPORT_SCORING[s]&&SPORT_SCORING[s].racquet){
   const k=parseInt(kind,10);
   if(side==='p1'){if(k===1)S.score.p1=(S.score.p1||0)+1;else if(k===2)S.score.game1=(S.score.game1||0)+1;else if(k===3)S.score.set1=(S.score.set1||0)+1;}
   else {if(k===1)S.score.p2=(S.score.p2||0)+1;else if(k===2)S.score.game2=(S.score.game2||0)+1;else if(k===3)S.score.set2=(S.score.set2||0)+1;}
   addEvent(S.q,clockSeconds(),k===1?'point':'game',kind==='point'?'Point':'Game',kind==='point'?'Point won':'Game won',{side,pts:1});
 }else{
   if(SPORT_SCORING[s])S.score[side]=(S.score[side]||0)+1;
   addEvent(S.q,clockSeconds(),'goal',(side==='us'?team().name:team().opponent)+' '+kind,{side,pts:1});
 }
 save();render();
}

let toastTimer=null;

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fmt(sec){const m=Math.floor(sec/60),s=sec%60;return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
function clockNow(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function uid(){return Math.random().toString(36).slice(2,9);}
/* The clock is wall-clock elapsed time, not a count of timer ticks: a throttled,
   hidden or frozen tab must not lose seconds. S.clock is the value at S.clockAt. */
function clockSeconds(){return S?Math.round(S.clock+(S.running?Math.max(0,Date.now()-S.clockAt)/1000:0)):0;}
function prepareClock(){
  if(!S)return;
  if(!S.running){S.clockAt=0;return;}
  if(!S.clockAt)S.clockAt=S.clock>0?Date.now()-S.clock*1000:Date.now();
  if(Date.now()-S.clockAt>10*60*1000){
    S.running=false;S.clockAt=0;
    toast('Match clock was still running when this was saved. Press Resume to continue from '+fmt(S.clock)+'.');
  }
}

const API='https://efen.com.au/match-manager-api/api';
let S=null, ME=null, REV=0, saveTimer=null, GUEST=false;
function authToken(){try{return localStorage.getItem('nmm_auth_token')||'';}catch(e){return '';}}
const STATE_KEYS=['players','duties','dutyHistory','autoDuty','rotation','rotationSavedAt','rotationEdited','filter','match','duration','q','clock','clockAt','running','quarterStarted','score','qScores','events','eventSeq','corrections','complete'];

function blankState(){
 return {
  players:[],duties:{bib:null,scoring:null,fruit:null},dutyHistory:[],autoDuty:false,
  rotation:null,rotationSavedAt:null,rotationEdited:false,filter:'all',
  match:{opponent:'',venue:'',round:1,date:'',sport:'netball'},
  duration:10,q:1,clock:0,clockAt:0,running:false,quarterStarted:false,
  score:{us:0,them:0},qScores:{},events:[],eventSeq:0,corrections:[],complete:false
 };
}
function seed(){return Object.assign({team:null,screen:'dashboard',device:'desktop',teams:[],selected:null},blankState());}

async function api(path,method,data){
 const opt={method:method||'GET',headers:{Accept:'application/json'}};
 const token=authToken();if(token)opt.headers.Authorization='Bearer '+token;
 if(data!==null&&data!==undefined){opt.headers['Content-Type']='application/json';opt.headers['X-Requested-With']='XMLHttpRequest';opt.body=JSON.stringify(data);}
 const res=await fetch(API+path,opt);
 let json={};try{json=await res.json();}catch(e){}
 if(!res.ok){const e=new Error(json.error||('Request failed ('+res.status+')'));e.status=res.status;e.payload=json;throw e;}
 return json;
}
function showApp(){document.getElementById('authGate').hidden=true;document.getElementById('app').hidden=false;}
function showAuth(){document.getElementById('authGate').hidden=false;document.getElementById('app').hidden=true;}
async function boot(){
 try{if(localStorage.getItem('nmm_guest')==='1'){startGuest();return;}}catch(e){}
 try{ME=await api('/me');showApp();await loadTeam(ME.active_team);}
 catch(e){showAuth();}
}
function startGuest(){
 GUEST=true;
 try{localStorage.setItem('nmm_guest','1');}catch(e){}
 ME={user:{id:'guest',email:'Guest · this browser'},teams:[{id:'guest',name:'Guest Match',competition:'',season:'',role:'manager',invite_code:''}],active_team:'guest'};
 let data={},ui={};
 try{data=JSON.parse(localStorage.getItem('nmm_guest_state')||'{}');}catch(e){}
 try{ui=JSON.parse(localStorage.getItem('nmm_ui')||'{}');}catch(e){}
 S=Object.assign(seed(),data,{team:'guest',teams:ME.teams,screen:ui.screen||'dashboard',device:ui.device||'desktop',selected:null});
 if(!S.match||!S.match.opponent)S.match.opponent='Opponent';
 prepareClock();
 REV=0;showApp();render();
}
async function loadTeam(id){
 const d=await api('/state');REV=d.rev;
 let ui={};try{ui=JSON.parse(localStorage.getItem('nmm_ui')||'{}');}catch(e){}
 const prevScreen=ui.screen||'dashboard',prevDevice=ui.device||'desktop';
 S=Object.assign(seed(),d.state,{team:id,teams:ME.teams,screen:prevScreen,device:prevDevice,selected:null});
   prepareClock();
   render();
}
function statePayload(){const out={};STATE_KEYS.forEach(k=>out[k]=S[k]);return out;}
function save(){
 if(!S||!ME)return;
 lastSaveAt=Date.now();
 if(S.running){S.clock=clockSeconds();S.clockAt=Date.now();}
 try{localStorage.setItem('nmm_ui',JSON.stringify({screen:S.screen,device:S.device}));}catch(e){}
 if(GUEST){try{localStorage.setItem('nmm_guest_state',JSON.stringify(statePayload()));}catch(e){toast('Guest storage unavailable — changes may not persist.');}return;}
 clearTimeout(saveTimer);
 saveTimer=setTimeout(async()=>{
  try{const r=await api('/state','PUT',{rev:REV,state:statePayload()});REV=r.rev;}
  catch(e){
   if(e.status===409){toast('Another manager updated this team. Reloading.');try{await loadTeam(S.team);}catch(_){}}
   else toast('Could not save: '+e.message);
  }
 },350);
}
function touchRotation(){S.rotationSavedAt=new Date().toISOString();}
function savedLabel(){if(!S.rotationSavedAt)return 'plan';return new Date(S.rotationSavedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});}
function toast(msg){const r=document.getElementById('toastRoot');r.innerHTML='<div class="toast">'+esc(msg)+'</div>';clearTimeout(toastTimer);toastTimer=setTimeout(()=>{r.innerHTML='';},3200);}
function team(){const t=(ME&&ME.teams||[]).find(x=>x.id===S.team)||{};return {id:S.team,name:t.name||'My Team',comp:t.competition||'',season:t.season||'',role:t.role||'Manager',invite:t.invite_code||'',...S.match};}
function isManager(){return String(team().role).toLowerCase()==='manager';}
function player(id){return S.players.find(p=>p.id===id);}
function pname(id){const p=player(id);return p?p.name:'—';}
function availPlayers(){return S.players.filter(p=>p.availability!=='no');}
function counts(){return {yes:S.players.filter(p=>p.availability==='yes').length,maybe:S.players.filter(p=>p.availability==='maybe').length,no:S.players.filter(p=>p.availability==='no').length};}

async function authAction(mode){
 const email=document.getElementById('auEmail').value.trim(),password=document.getElementById('auPass').value;
 const confirm=document.getElementById('auConfirm')?document.getElementById('auConfirm').value:'';
 const err=document.getElementById('auError');err.textContent='';
 if(!email||!password){err.textContent='Email and password are required.';return;}
 if(mode==='signup'){
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){err.textContent='Enter a valid email address.';return;}
  if(password.length<8){err.textContent='Password must be at least 8 characters.';return;}
  if(password!==confirm){err.textContent='Passwords do not match.';return;}
 }
 try{
  const payload=mode==='signup'
   ?{email,password,confirm,team_name:document.getElementById('auTeam').value.trim()||'My Team',competition:document.getElementById('auComp').value.trim()}
   :{email,password};
  ME=await api('/'+mode,'POST',payload);
  try{if(ME.token)localStorage.setItem('nmm_auth_token',ME.token);localStorage.removeItem('nmm_guest');}catch(e){}GUEST=false;
  S=null;showApp();await loadTeam(ME.active_team);
  document.getElementById('auPass').value='';document.getElementById('auConfirm')&&(document.getElementById('auConfirm').value='');
 }catch(e){err.textContent=(e instanceof TypeError)?'The account service could not be reached. Please try again shortly.':e.message;}
}

function setAuthMode(mode){
 const g=document.getElementById('authGate');g.dataset.mode=mode;
 document.querySelectorAll('.auth-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));
 document.getElementById('signupExtra').hidden=mode!=='signup';
 document.getElementById('confirmField').hidden=mode!=='signup';
 document.getElementById('auSubmit').textContent=mode==='signup'?'Create account':'Log in';
 document.getElementById('auError').textContent='';
}
function openNewTeam(){
 openModal('<h2>Create a team</h2><p class="sub">You will be its manager. Teammates join with the invite code on the roster screen.</p>'+
  '<label class="field"><span>Team name</span><input id="ntName" placeholder="e.g. Under 13 Eagles"></label>'+
  '<label class="field"><span>Competition</span><input id="ntComp" placeholder="Mixed"></label>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn primary" data-act="create-team">Create team</button></div>');
}
function openJoin(){
 openModal('<h2>Join a team</h2><p class="sub">Enter the invite code a manager shared with you. You join as a player.</p>'+
  '<label class="field"><span>Invite code</span><input id="jtCode" placeholder="JOIN-XXXXXX"></label>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn primary" data-act="join-submit">Join team</button></div>');
}

function addEvent(q,t,kind,title,detail,meta){
 S.events.push(Object.assign({id:'e'+(++S.eventSeq),q,t,kind,title,detail:detail||''},meta||{}));
}
function openModal(html){document.getElementById('modalRoot').innerHTML='<div class="modal-wrap" data-act="backdrop"><div class="modal" data-stop="1">'+html+'</div></div>';}
function closeModal(){document.getElementById('modalRoot').innerHTML='';}

function prefScore(p,pos){if(p.pref.includes(pos))return 100;if(p.can.includes(pos))return 60;return 5;}
function bestAssign(ids,prev){
 const order=ids.slice().sort((a,b)=>player(b).pref.length-player(a).pref.length);
 let best=null,bestScore=-1e9;
 const seen=new Array(7).fill(false);
 function walk(i,score,acc){
  if(i===7){if(score>bestScore){bestScore=score;best=acc.slice();}return;}
  for(let j=0;j<7;j++){
   if(seen[j])continue;
   let v=prefScore(player(order[i]),POS[j]);
   if(prev&&prev[POS[j]]===order[i])v-=22;
   if(player(order[i]).notes.toLowerCase().includes('injury')&&(POS[j]==='GS'||POS[j]==='GA'))v-=12;
   seen[j]=true;acc[j]=order[i];walk(i+1,score+v,acc);seen[j]=false;
  }
 }
 walk(0,0,new Array(7));
 const out={};POS.forEach((p,i)=>out[p]=best[i]);return out;
}
function generateRotation(){
 const pool=availPlayers().map(p=>p.id);
 if(pool.length<7){toast('Need at least 7 available players.');return;}
 const sorted=pool.slice().sort((a,b)=>{
  const pa=player(a),pb=player(b);
  const sa=pa.pref.length-(pa.notes.toLowerCase().includes('injury')?5:0);
  const sb=pb.pref.length-(pb.notes.toLowerCase().includes('injury')?5:0);
  return sb-sa;
 });
 const order=sorted;
 const benchCount=Math.max(0,pool.length-7);
 const out={};
 let prev=null,cursor=0;
 [1,2,3,4].forEach(q=>{
  const bench=[];
  for(let i=0;i<benchCount;i++){bench.push(order[(cursor+i)%order.length]);}
  cursor=(cursor+benchCount)%order.length;
  const on=pool.filter(id=>!bench.includes(id));
  out['Q'+q]=bestAssign(on,prev);
  prev=out['Q'+q];
  out['bench'+q]=bench;
 });
 S.rotation=out;S.rotationEdited=false;touchRotation();save();render();toast('Rotation generated — 7 positions × 4 quarters.');
}
function askRegenerate(){
 if(!S.rotation){generateRotation();return;}
 const q1=POS.map(p=>p+' '+(pname(S.rotation.Q1[p])||'—')).join(' · ');
 openModal('<h2>Are you sure?</h2><p class="sub">Generate a new position plan and replace your saved plan (last saved at '+esc(savedLabel())+'). Any manual edits you made will be lost. The team currently runs off the saved plan.</p><div class="card tight" style="background:#fafbf9"><b>Current Q1</b><div class="hint">'+esc(q1)+'</div></div><div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn danger" data-act="confirm-generate-step-2">Yes, regenerate plan</button></div>');
}
function benchFor(q){
 if(S.rotation&&S.rotation['bench'+q])return S.rotation['bench'+q];
 return availPlayers().map(p=>p.id).filter(id=>!POS.some(pos=>S.rotation&&S.rotation['Q'+q][pos]===id));
}
function placePlayer(q,pos,id){
 if(!S.rotation)return;
 const r=S.rotation['Q'+q],cur=r[pos];
 if(cur===id){S.selected=null;render();return;}
 let from=null;for(const p of POS){if(r[p]===id)from=p;}
 if(from)r[from]=cur;
 r[pos]=id;S.rotationEdited=true;touchRotation();S.selected=null;save();render();
 toast(from?cur?pname(id)+' swapped with '+pname(cur):pname(id)+' moved to '+pos:pname(id)+' → '+pos+' ('+pos+' slot reassigned)');
}
function rotateDuty(k,exclude){
 const ids=S.players.map(p=>p.id),last=S.dutyHistory.slice().reverse().find(h=>h[k]);
 const start=last?ids.indexOf(last[k])+1:0;
 for(let i=0;i<ids.length;i++){const id=ids[(start+i)%ids.length];if(id!==exclude)return id;}
 return ids[0];
}
function doAutoDuty(){
 const used=[];
 ['bib','scoring','fruit'].forEach(k=>{let id=rotateDuty(k);while(used.includes(id))id=rotateDuty(k,used[used.length-1]);used.push(id);S.duties[k]=id;});
 S.dutyHistory.push(Object.assign({round:'R'+team().round},S.duties));
 save();render();toast('Duties rotated and logged in history.');
}
function startQuarter(){
  if(S.quarterStarted)return;
  S.quarterStarted=true;S.running=true;S.clock=0;S.clockAt=Date.now();
  addEvent(S.q,0,'qstart','Quarter '+S.q+' started','');
  save();render();setWakeLock(true);
}
function pauseQuarter(){
  if(S.running){S.clock=clockSeconds();S.clockAt=0;S.running=false;setWakeLock(false);}
  else if(S.quarterStarted){S.running=true;S.clockAt=Date.now();setWakeLock(true);}
  lastSaveAt=Date.now();
  save();render();toast(S.running?'Clock running':'Clock paused');
}
function endQuarter(){
  const ended=clockSeconds();
  S.running=false;S.quarterStarted=false;S.clock=0;S.clockAt=0;setWakeLock(false);lastSaveAt=Date.now();
  S.qScores[S.q]={us:S.score.us,them:S.score.them};
  addEvent(S.q,ended,'qend','Quarter '+S.q+' ended',S.score.us+'–'+S.score.them);
  if(S.q>=4){S.complete=true;S.screen='report';save();render();toast('Full time. Report generated.');return;}
  S.q++;S.clock=0;S.clockAt=0;save();render();toast('Quarter '+S.q+' ready. Press Start quarter.');
}
function goalFor(teamSide,scorer){
 if(teamSide==='us'){S.score.us++;addEvent(S.q,clockSeconds(),'goal',(scorer||'Team')+' Goal',scorer?scorer+' scored':'Team goal',{team:'us',scorer});}
 else{const o=team().opponent;S.score.them++;addEvent(S.q,clockSeconds(),'goal',o+' Goal','',{team:'them',scorer:null});}
 save();render();
}
function missFor(teamSide,scorer){
 if(teamSide==='us')addEvent(S.q,clockSeconds(),'miss',(scorer||'Team')+' Miss',scorer?'Missed by '+scorer:'',{team:'us',scorer});
 else addEvent(S.q,clockSeconds(),'miss',team().opponent+' Miss','',{team:'them',scorer:null});
 save();render();
}
function correction(newUs,newThem,reason){
 const before=S.score.us+'-'+S.score.them,after=newUs+'-'+newThem;
 const delta=Math.abs(newUs-S.score.us)+Math.abs(newThem-S.score.them);
 S.score.us=newUs;S.score.them=newThem;
 S.corrections.push({at:clockNow(),q:S.q,before,after,reason});
 addEvent(S.q,clockSeconds(),'correct','Score corrected',before+' → '+after+' · '+reason,{delta});
 save();render();toast('Correction logged to the audit trail.');
}
function simulate(){
 if(availPlayers().length<7){toast('Add at least seven available players first.');return;}
 S.events=[];S.eventSeq=0;S.corrections=[];S.qScores={};S.score={us:0,them:0};S.q=1;S.clock=0;S.clockAt=0;S.running=false;S.quarterStarted=false;S.complete=false;
 if(!S.rotation)generateRotation();
 const usTimes={1:[22,150,272,410,552,664,778,860],2:[35,120,205,330,455,530,645,760,845],3:[40,110,190,275,360,450,545,640,735,830],4:[30,95,170,250,335,420,505,590,675,760,850]};
 const themTimes={1:[129,289,445,585,702,838],2:[70,180,300,420,560,690,820],3:[85,160,245,340,470,620,800],4:[60,140,220,310,390,480,570,660,745,815,880]};
 const scorers=['Emma','Sarah','Chloe','Emma','Jane','Sarah'];
 let si=0;
 [1,2,3,4].forEach(q=>{
  const seq=[];
  usTimes[q].forEach(t=>seq.push([t,'us',scorers[(si++)%scorers.length]]));
  themTimes[q].forEach(t=>seq.push([t,'them',null]));
  if(q===1){seq.push([78,'usmiss','Sarah'],[620,'usmiss','Chloe']);}
  if(q===2){seq.push([250,'usmiss','Emma'],[700,'usmiss','Sarah']);seq.push([267,'sub',null]);}
  if(q===3)seq.push([510,'usmiss','Jane']);
  seq.sort((a,b)=>a[0]-b[0]);
  seq.forEach(([t,type,who])=>{
   if(type==='us'){S.score.us++;addEvent(q,t,'goal',who+' Goal',who+' scored',{team:'us',scorer:who});}
   else if(type==='them'){S.score.them++;addEvent(q,t,'goal',team().opponent+' Goal','',{team:'them',scorer:null});}
   else if(type==='usmiss'){addEvent(q,t,'miss',who+' Miss','Missed by '+who,{team:'us',scorer:who});}
   else if(type==='sub'){
    const off=S.rotation['Q'+q]['WD'],on=benchFor(q)[0]||'Sally';
    S.rotation['Q'+q]['WD']=on;
    addEvent(q,t,'sub',off+' off · '+on+' on','WD',{pos:'WD'});
   }
  });
  if(q===2){const before=S.score.us+'-'+S.score.them;S.score.us--;const after=S.score.us+'-'+S.score.them;S.corrections.push({at:clockNow(),q:2,before,after,reason:'Duplicate goal entered'});addEvent(q,870,'correct','Score corrected',before+' → '+after+' · Duplicate goal entered',{delta:1});}
  S.qScores[q]={us:S.score.us,them:S.score.them};
  S.q=Math.min(4,q+1);
 });
 S.q=4;S.complete=true;S.screen='report';touchRotation();save();render();
 toast('Demo match loaded — 4 quarters, 1 substitution, 1 logged correction.');
}

/* ---------- Screens ---------- */
const V={};
V.dashboard=()=>{
 const c=counts(),t=team(),q=S.qScores;
 return `
 <div class="screen-head"><div><div class="eyebrow">${esc(t.comp)} · ${esc(t.season)}</div><h1>Next match</h1><p class="sub">One place for availability, positions, the clock and the report. Nothing lives in another app.</p></div>
 <button class="btn primary" data-act="goto" data-screen="setup">Start round ${t.round} →</button></div>
 <div class="grid-2"><div class="stack">
  <div><div class="card-h"><h2>Next match</h2><span class="hint">Round ${t.round}</span></div>
   <div class="match-card next"><div><div class="pill g">${S.complete?'Complete':'To prepare'}</div><div class="vs" style="margin-top:7px">${esc(t.name)} vs ${esc(t.opponent||'opponent not set')}</div><div class="meta">${esc(t.venue||'venue not set')}${S.match.date?' · '+esc(S.match.date):''}</div></div><button class="btn primary" data-act="goto" data-screen="setup">Prepare</button></div>
   ${S.players.length?'':'<div class="card"><b>Start with your roster.</b><p class="hint">Add the players, then mark who is available this week.</p><button class="btn sm" data-act="goto" data-screen="players">Add players</button></div>'}
  </div>
  <div class="card"><div class="card-h"><h3>Walk through the app</h3><span class="hint">Click any step</span></div><div class="steps">
   ${[['setup','Availability & duties'],['planner','Quarter positions'],['live','Live scoring'],['timeline','Event history'],['report','Match report']].map((x,i)=>'<button class="step" data-act="goto" data-screen="'+x[0]+'"><i>0'+(i+1)+'</i>'+x[1]+'</button>').join('')}
  </div></div>
 </div><div class="stack">
  <div class="card"><div class="card-h"><h3>This round</h3><span class="pill ${c.maybe?'a':'g'}">${c.maybe?c.maybe+' pending':'Ready'}</span></div>
   <div class="stat-row"><div class="stat yes"><b>${c.yes}</b><span>Playing</span></div><div class="stat maybe"><b>${c.maybe}</b><span>Maybe</span></div><div class="stat no"><b>${c.no}</b><span>Unavailable</span></div></div>
   <p class="hint" style="margin:14px 0 0">Maybes stay flagged until you confirm them yes or no.</p>
  </div>
  <div class="card"><div class="card-h"><h3>Duties</h3><button class="btn sm" data-act="goto" data-screen="setup">Edit</button></div>
   ${['bib','scoring','fruit'].map(k=>'<div class="spread" style="padding:7px 0;border-bottom:1px solid var(--line)"><span class="hint" style="text-transform:capitalize">'+k+'</span><b>'+esc(pname(S.duties[k]))+'</b></div>').join('')}
  </div>
  <div class="card"><div class="card-h"><h3>Position plan</h3><span class="pill ${S.rotation?'g':''}">${S.rotation?'Ready':'Not set'}</span></div>
   <p class="hint">${S.rotation?'Four quarters planned · saved '+esc(savedLabel())+'. Manual edits: '+(S.rotationEdited?'yes':'none'):'Generate a rotation once availability is locked.'}</p>
   <button class="btn btn-block" style="margin-top:12px" data-act="goto" data-screen="planner">Open planner</button>
  </div>
  <div class="card"><div class="card-h"><h3>Match clock</h3><span class="pill ${S.complete?'g':''}">${S.complete?'Complete':'Not started'}</span></div>
   <div class="spread"><span class="hint">Q${S.q} · ${S.duration} min quarters</span><button class="btn sm primary" data-act="goto" data-screen="live">Live match</button></div>
   ${Object.keys(q).length?'<div class="hint" style="margin-top:12px">Quarter scores: '+[1,2,3,4].map(i=>q[i]?'Q'+i+' '+q[i].us+'–'+q[i].them:'').filter(Boolean).join(' · ')+'</div>':''}
  </div>
 </div></div>`;
};

V.players=()=>{
 const c=counts();
 return `<div class="screen-head"><div><div class="eyebrow">${esc(team().name)} · Roster</div><h1>Team players</h1><p class="sub">Preferences drive the rotation. Notes are a warning, not a block.</p></div><button class="btn primary" data-act="add-player">+ Add player</button></div>
 <div class="grid-2"><div class="card" style="padding:0;overflow:auto"><table><thead><tr><th>Player</th><th>Preferred</th><th>Can play</th><th>Notes</th><th>This week</th></tr></thead><tbody>
 ${S.players.map(p=>'<tr class="avail-row '+p.availability+'"><td class="name">'+esc(p.name)+'</td><td><div class="pos-tags">'+p.pref.map(x=>'<span class="tag p">'+x+'</span>').join('')+'</div></td><td><div class="pos-tags">'+p.can.map(x=>'<span class="tag c">'+x+'</span>').join('')+'</div></td><td class="notes">'+esc(p.notes||'—')+'</td><td><span class="pill '+({'yes':'g','maybe':'a','no':'r'}[p.availability])+'">'+p.availability+'</span></td></tr>').join('')}
 </tbody></table></div><div class="stack">
  <div class="card"><h3>Invite code</h3><p class="hint">Players join with this code. They can mark availability and view plans and reports, but cannot edit scores.</p><div class="spread" style="margin-top:12px"><code style="font-family:var(--mono);font-size:20px">${esc(team().invite)}</code><button class="btn sm" data-act="copy-invite">Copy</button></div></div>
  <div class="card"><h3>Availability summary</h3><div class="stat-row" style="margin-top:10px"><div class="stat yes"><b>${c.yes}</b><span>Playing</span></div><div class="stat maybe"><b>${c.maybe}</b><span>Maybe</span></div><div class="stat no"><b>${c.no}</b><span>Out</span></div></div></div>
  <div class="card"><h3>Roles</h3><p class="hint"><b>Manager</b> — teams, invite, attendance, positions, duties, live scoring, edits, reports.<br><br><b>Player</b> — join, availability, view plan, view duties, view reports. No score access.</p></div>
 </div></div>`;
};

V.setup=()=>{
 const c=counts();
 return `<div class="screen-head"><div><div class="eyebrow">Round ${team().round} · ${esc(team().venue)}</div><h1>Match setup</h1><p class="sub">Lock availability first, confirm the maybes, then set duties. The planner reads from this.</p></div><button class="btn primary" data-act="goto" data-screen="planner">Generate positions →</button></div>
 <div class="stack"><div class="card"><div class="card-h"><div><h2>Match details</h2><div class="hint">Who you're playing, where, and which round. Feeds the scoreboard and report.</div></div></div>
 <div class="duty-grid"><label class="field" style="margin:0"><span>Opponent</span><input id="mOpp" value="${esc(team().opponent)}"></label><label class="field" style="margin:0"><span>Venue</span><input id="mVenue" value="${esc(team().venue)}"></label><label class="field" style="margin:0"><span>Round</span><input id="mRound" type="number" min="1" value="${team().round}"></label></div>
 <label class="field" style="margin-top:12px;max-width:260px"><span>Quarter length</span><select data-change="duration">${QUARTER_LENGTHS.map(d=>'<option value="'+d+'" '+(S.duration===d?'selected':'')+'>'+d+' minutes</option>').join('')}</select></label>
  <label class="field" style="margin-top:12px;max-width:260px"><span>Sports</span><select data-change="sport">${SPORTS.map(x=>'<option value="'+x+'" '+(S.match.sport===x?'selected':'')+'>'+SPORT_LABEL[x]+'</option>').join('')}</select></label>
 <div class="row"><button class="btn sm primary" data-act="save-match">Save match details</button></div>
 </div>
 <div class="card"><div class="card-h"><div><h2>Availability</h2><div class="hint">"Are you playing this week?" — Yes / No / Maybe</div></div><div class="stat-row" style="gap:6px"><span class="pill g">${c.yes} playing</span><span class="pill a">${c.maybe} maybe</span><span class="pill r">${c.no} out</span></div></div>
 <div style="overflow:auto"><table><thead><tr><th style="width:190px">Player</th><th>Response</th><th style="width:170px">Manager action</th></tr></thead><tbody>
 ${S.players.map(p=>'<tr class="avail-row '+p.availability+'"><td class="name">'+esc(p.name)+(p.notes?'<div class="notes">'+esc(p.notes)+'</div>':'')+'</td><td><div class="seg">'+
  '<button class="'+(p.availability==='yes'?'on':'')+'" data-act="avail" data-id="'+p.id+'" data-val="yes">Yes</button>'+
  '<button class="'+(p.availability==='maybe'?'on maybe':'')+'" data-act="avail" data-id="'+p.id+'" data-val="maybe">Maybe</button>'+
  '<button class="'+(p.availability==='no'?'on no':'')+'" data-act="avail" data-id="'+p.id+'" data-val="no">No</button></div></td>'+
  '<td>'+(p.availability==='maybe'?'<button class="confirm" data-act="confirm" data-id="'+p.id+'" data-val="yes">Confirm yes</button><button class="confirm" data-act="confirm" data-id="'+p.id+'" data-val="no">No</button>':'<span class="hint">Locked</span>')+'</td></tr>').join('')}
 </tbody></table></div></div>
 <div class="grid-2"><div class="card"><div class="card-h"><div><h2>Duties</h2><div class="hint">Bibs · Scoring · Fruit</div></div><label class="toggle"><input type="checkbox" data-change="autoduty" ${S.autoDuty?'checked':''}> Auto-rotate each round</label></div>
  <div class="duty-grid">${['bib','scoring','fruit'].map(k=>'<div class="duty-box"><label>'+k+'</label><select data-change="duty" data-key="'+k+'">'+S.players.map(p=>'<option value="'+p.id+'" '+(S.duties[k]===p.id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></div>').join('')}</div>
  ${S.autoDuty?'<button class="btn btn-block" style="margin-top:14px" data-act="auto-duty">Rotate duties now</button>':''}
 </div><div class="card"><div class="card-h"><h3>Assignment history</h3><span class="hint">${S.dutyHistory.length} rounds</span></div>
  ${S.dutyHistory.slice().reverse().map(h=>'<div style="padding:9px 0;border-bottom:1px solid var(--line);font-size:13px"><b>'+esc(h.round)+'</b><div class="hint">Bibs '+esc(pname(h.bib))+' · Scoring '+esc(pname(h.scoring))+' · Fruit '+esc(pname(h.fruit))+'</div></div>').join('')||'<p class="hint">No history yet.</p>'}
 </div></div></div>`;
};

V.planner=()=>{
 const pool=availPlayers();
 const sel=S.selected?pname(S.selected):null;
 return `<div class="screen-head"><div><div class="eyebrow">The major feature</div><h1>Position planner</h1><p class="sub">Preferred positions first, equal court and bench time, fewer repeat benches. Drag a player, or tap to select then tap a slot.</p></div>
 <div class="row">${S.rotation?'<span class="pill g">Saved '+esc(savedLabel())+'</span>':''}<button class="btn" data-act="ref-open">Position reference</button><button class="btn primary" data-act="generate">${S.rotation?'Regenerate':'Generate rotation'}</button></div></div>
 ${S.rotation?'<div class="card tight" style="margin-bottom:14px;background:var(--green-l);border-color:#b9d6c8"><b>Saved plan is live.</b> <span class="hint">This is the layout the team runs from. It stays on this device across reloads — regenerating asks first.</span></div>':''}
 ${S.rotationEdited?'<div class="warn" style="background:var(--gold-l);border-color:#e3cf9b;color:#7a5714">Manual edits are in place. Regenerating will discard them.</div>':''}
 <div class="card" style="margin-bottom:16px"><div class="card-h"><div><h3>Available player pool</h3><div class="hint">${sel?'Selected: <b>'+esc(sel)+'</b> — tap a slot to place.':'Tap a name to select, or drag it onto a quarter.'}</div></div><span class="pill g">${pool.length} available</span></div>
 <div class="pool">${pool.map(p=>'<button draggable="true" data-drag="'+p.id+'" class="pool-chip '+(S.selected===p.id?'sel':'')+'" data-act="select-player" data-id="'+p.id+'">'+esc(p.name)+'<small>'+p.pref.join('/')+'</small></button>').join('')}</div></div>
 <div class="q-grid">${[1,2,3,4].map(q=>{
  const r=S.rotation?S.rotation['Q'+q]:null,bench=S.rotation?benchFor(q):[];
  return '<div class="q-card '+(S.q===q?'current':'')+'"><h3><span>Quarter '+q+'</span><span>'+(r?'7 on court':'—')+'</span></h3>'+
   POS.map(pos=>{const id=r?r[pos]:null;return '<div class="slot '+(id?'':'empty')+' '+(S.selected?'hot':'')+'" data-drop="1" data-q="'+q+'" data-pos="'+pos+'" data-act="place" data-pos="'+pos+'" data-q="'+q+'"><span class="pcode">'+pos+'</span><span class="pname">'+(id?esc(pname(id)):'empty')+'</span>'+(id?'<button class="x" data-act="clear-slot" data-q="'+q+'" data-pos="'+pos+'" aria-label="Clear">×</button>':'')+'</div>';}).join('')+
   '<div class="bench">Bench · '+bench.length+(bench.length?bench.map(id=>'<div class="slot alt"><span class="pcode">B</span><span class="pname">'+esc(pname(id))+'</span></div>').join(''):'<div class="slot alt"><span class="pcode">—</span><span class="pname">no bench</span></div>')+'</div></div>';
 }).join('')}</div>
 <p class="hint" style="margin-top:12px">Bench is derived from the seven on-court names, so a swap automatically moves the displaced player to the bench.</p>`;
};

V.live=()=>{
 const t=team(),recent=S.events.slice(-5).reverse();
 return `<div class="screen-head"><div><div class="eyebrow">Round ${t.round} · ${esc(t.venue)}</div><h1>Live match</h1><p class="sub">Mobile-first. No typing during play — every press creates a timeline event.</p></div><button class="btn" data-act="goto" data-screen="timeline">Event timeline →</button></div>
 <div class="grid-2"><div class="stack">
  <div class="board"><div class="board-top"><span class="board-q">QUARTER ${S.q} OF 4 ${S.complete?'· FULL TIME':''}</span><div class="row">
   <select id="durSel" data-change="duration" style="background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:7px;padding:7px;min-height:40px">${QUARTER_LENGTHS.map(d=>'<option value="'+d+'" '+(S.duration===d?'selected':'')+'>'+d+' min</option>').join('')}</select>
   <button class="btn sm '+(S.running?'':'run')+'" data-act="qstart">${!S.quarterStarted?'Start quarter':(S.running?'Pause clock':(clockSeconds()>=S.duration*60?'End quarter':'Resume clock'))}</button>
   <button class="btn sm" data-act="qend">${S.q>=4?'Full time':'End quarter'}</button></div></div>
   <div class="scoreline"><div class="team-blk"><em>${esc(t.name)}</em><small>You</small><div class="big-score">${S.score.us}</div></div><div class="dash">–</div><div class="team-blk"><em>${esc(t.opponent)}</em><small>Opponent</small><div class="big-score">${S.score.them}</div></div></div>
   <div class="clockline"><span class="hint" style="color:#9dc3b2">Elapsed</span><span class="clock ${clockSeconds()>=S.duration*60-60?'low':''}" id="clockText">${fmt(clockSeconds())}</span><span class="hint" style="color:#9dc3b2">/ ${fmt(S.duration*60)}</span><span class="hint" id="awakeState" style="color:#9dc3b2;margin-left:10px"></span></div>
  </div>
  <div class="act-grid">
   <button class="act us" data-act="goal" data-team="us">${esc(t.name)} goal <small>US</small></button>
   <button class="act them" data-act="goal" data-team="them">${esc(t.opponent)} goal <small>THEM</small></button>
   <button class="act us" data-act="miss" data-team="us">${esc(t.name)} miss <small>US</small></button>
   <button class="act them" data-act="miss" data-team="them">${esc(t.opponent)} miss <small>THEM</small></button>
   <button class="act sub" data-act="sub-open">Substitution <small>OFF / ON / POS</small></button>
   <button class="act end" data-act="qend">${S.q>=4?'End match':'End quarter'} <small>LOG + LOCK</small></button>
  </div>
 </div><div class="stack">
  <div class="card"><div class="card-h"><h3>Score protection</h3><span class="pill r">No direct edit</span></div><p class="hint">Scores cannot be typed over. Corrections need a reason and are never silently deleted. Large adjustments (>2 goals) trigger a warning.</p>
   <button class="btn danger btn-block" style="margin-top:12px" data-act="correct-open">Correct score</button>
   ${S.corrections.length?'<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><div class="hint" style="font-weight:700;margin-bottom:6px">Latest correction</div><div style="font-size:13px"><b>'+esc(S.corrections[S.corrections.length-1].before)+' → '+esc(S.corrections[S.corrections.length-1].after)+'</b><div class="hint">'+esc(S.corrections[S.corrections.length-1].reason)+' · '+esc(S.corrections[S.corrections.length-1].at)+'</div></div></div>':''}
  </div>
  <div class="card"><div class="card-h"><h3>Latest events</h3><button class="btn sm" data-act="goto" data-screen="timeline">All</button></div>
   ${recent.length?recent.map(e=>'<div class="spread" style="padding:6px 0;border-bottom:1px solid var(--line);font-size:13px"><span><b>Q'+e.q+' '+fmt(e.t)+'</b> · '+esc(e.title)+'</span><span class="hint">'+esc(e.kind)+'</span></div>').join(''):'<p class="hint">No events yet. Start the quarter, then press a button.</p>'}
  </div>
  <div class="card"><div class="card-h"><h3>Duties today</h3></div>${['bib','scoring','fruit'].map(k=>'<div class="spread" style="padding:6px 0;font-size:13px"><span class="hint">'+k+'</span><b>'+esc(pname(S.duties[k]))+'</b></div>').join('')}</div>
 </div></div>`;
};

V.timeline=()=>{
 const kinds=[['all','All'],['goal','Goals'],['miss','Misses'],['sub','Substitutions'],['correct','Corrections']];
 const list=S.events.filter(e=>S.filter==='all'||e.kind===S.filter);
 let html='',lastQ=0;
 list.forEach(e=>{
  if(e.q!==lastQ){html+='<div class="q-label">Quarter '+e.q+'</div>';lastQ=e.q;}
  html+='<div class="tl-item"><span class="tl-time">'+fmt(e.t)+'</span><span class="dot '+e.kind+'"></span><div><div class="tl-title">'+esc(e.title)+'</div>'+(e.detail?'<div class="tl-detail">'+esc(e.detail)+'</div>':'')+'</div></div>';
 });
 return `<div class="screen-head"><div><div class="eyebrow">Full game history</div><h1>Event timeline</h1><p class="sub">Every goal, miss, substitution, quarter boundary and correction — in order, with a quarter clock.</p></div><button class="btn primary" data-act="goto" data-screen="report">Match report →</button></div>
 <div class="grid-2"><div class="card"><div class="filters">${kinds.map(k=>'<button class="'+(S.filter===k[0]?'on':'')+'" data-act="filter" data-val="'+k[0]+'">'+k[1]+'</button>').join('')}</div>
  <div class="tl">${html||'<p class="hint">Nothing recorded yet. <button class="btn sm" data-act="goto" data-screen="live">Go to live match</button></p>'}</div></div>
 <div class="stack"><div class="card"><h3>Correction audit</h3><p class="hint">Nothing is ever silently deleted. Each change keeps its before, after, reason and wall-clock time.</p>
  ${S.corrections.length?S.corrections.map(c=>'<div style="padding:11px 0;border-bottom:1px solid var(--line)"><div style="font-family:var(--mono);font-size:15px">'+esc(c.before)+' <span style="color:var(--coral)">→</span> '+esc(c.after)+'</div><div class="hint">Q'+c.q+' · '+esc(c.at)+'<br>Reason: '+esc(c.reason)+'</div></div>').join(''):'<p class="hint" style="margin-top:12px">No corrections recorded.</p>'}
 </div><div class="card"><h3>Event types</h3><div class="hint" style="line-height:2">Goal · Miss · Substitution · Position Change · Quarter Start · Quarter End · Score Correction</div></div></div></div>`;
};

V.report=()=>{
 const t=team(),final=S.score,q=S.qScores,done=Object.keys(q).length===4;
 if(!S.events.length)return `<div class="screen-head"><div><div class="eyebrow">Auto-generated</div><h1>Match report</h1><p class="sub">Built from the timeline. Nothing is typed twice.</p></div></div><div class="card"><h2>No match recorded yet</h2><p class="hint">Play a match, or load the demo match from the header, and this report fills itself from the events.</p><div class="row" style="margin-top:16px"><button class="btn primary" data-act="goto" data-screen="live">Go to live match</button><button class="btn" data-act="simulate">Load demo match</button></div></div>`;
 const scorers={},misses={};
 S.events.forEach(e=>{if(e.kind==='goal'&&e.team==='us'&&e.scorer)scorers[e.scorer]=(scorers[e.scorer]||0)+1;if(e.kind==='miss'&&e.team==='us'&&e.scorer)misses[e.scorer]=(misses[e.scorer]||0)+1;});
 const top=Object.entries(scorers).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const missList=Object.entries(misses).sort((a,b)=>b[1]-a[1]);
 const margin=final.us-final.them;
 const won=margin>0;
 const ledAll=done&&[1,2,3,4].every(i=>q[i].us>q[i].them)&&[1,2,3,4].every((_,i)=>i===0||(q[i+1].us-q[i+1].them)>=(q[i].us-q[i].them));
 const leadLine=ledAll?t.name+' led after every quarter and extended the lead throughout the match.':(done?'The lead changed hands before '+t.name+' settled the result.':'The match is still in progress.');
 const subs=S.events.filter(e=>e.kind==='sub');
 const posRows=S.players.filter(p=>availPlayers().some(a=>a.id===p.id)).map(p=>'<tr><td class="name">'+esc(p.name)+'</td>'+[1,2,3,4].map(i=>{let pos='Bench';if(S.rotation){const found=POS.find(x=>S.rotation['Q'+i][x]===p.id);if(found)pos=found;}return '<td><span class="tag '+(pos==='Bench'?'':'p')+'">'+pos+'</span></td>';}).join('')+'</tr>').join('');
 return `<div class="screen-head"><div><div class="eyebrow">Round ${t.round} · ${esc(t.venue)}</div><h1>Match report</h1><p class="sub">Generated from ${S.events.length} timeline events. Edit the timeline, not the report.</p></div><div class="row"><button class="btn" data-act="copy-report">Copy summary</button><button class="btn" data-act="goto" data-screen="timeline">View timeline</button></div></div>
 <div class="report"><div class="report-head"><div class="eyebrow">${esc(t.comp)} · ${esc(t.season)} · Round ${t.round}</div><h1>${esc(t.name)} ${won?'defeated':(margin<0?'lost to':'drew with')} ${esc(t.opponent)}</h1><div style="font-family:var(--mono);font-size:42px;font-weight:600;letter-spacing:-.03em">${final.us} – ${final.them}</div></div>
  <p class="lede">${esc(leadLine)}</p>
  <h2>Quarter scores</h2><div class="qscores">${[1,2,3,4].map(i=>'<div class="qscore"><span>Q'+i+'</span><b>'+(q[i]?q[i].us+' – '+q[i].them:'—')+'</b></div>').join('')}</div>
  <h2>Top scorers</h2>${top.length?top.map(x=>'<div class="spread" style="padding:5px 0;max-width:340px"><span>'+esc(x[0])+'</span><b style="font-family:var(--mono)">'+x[1]+'</b></div>').join(''):'<p class="hint">No scorers recorded.</p>'}
  <h2>Misses</h2>${missList.length?missList.map(x=>'<div class="spread" style="padding:5px 0;max-width:340px"><span>'+esc(x[0])+'</span><b style="font-family:var(--mono)">'+x[1]+'</b></div>').join(''):'<p class="hint">Miss statistics not recorded.</p>'}
  <h2>Position summary</h2><div style="overflow:auto"><table><thead><tr><th>Player</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th></tr></thead><tbody>${posRows}</tbody></table></div>
  <h2>Substitutions</h2>${subs.length?subs.map(s=>'<div class="spread" style="padding:6px 0;max-width:420px"><span>Q'+s.q+' · '+fmt(s.t)+'</span><b>'+esc(s.title)+'</b><span class="hint">'+esc(s.detail)+'</span></div>').join(''):'<p class="hint">No substitutions recorded.</p>'}
  ${S.corrections.length?'<h2>Score corrections</h2>'+S.corrections.map(c=>'<div class="hint" style="padding:4px 0">Q'+c.q+' '+esc(c.at)+' · '+esc(c.before)+' → '+esc(c.after)+' · '+esc(c.reason)+'</div>').join(''):''}
 </div>`;
};

/* ---------- Render + events ---------- */
function render(){
 document.getElementById('app').className='app'+(S.device==='phone'?' phone':'');
 document.getElementById('deviceBtn').textContent=S.device==='phone'?'Desktop view':'Phone view';
 document.getElementById('nav').innerHTML=SCREENS.map(s=>'<button class="nav-item '+(S.screen===s.id?'active':'')+'" data-act="nav" data-screen="'+s.id+'"><span class="nav-num">'+s.n+'</span><span class="label">'+s.label+'</span></button>').join('');
 const sel=document.getElementById('teamSel');
 sel.innerHTML=S.teams.map(t=>'<option value="'+t.id+'" '+(S.team===t.id?'selected':'')+'>'+esc(t.name)+'</option>').join('');
 document.getElementById('roleTag').textContent=team().role+' · '+team().comp;
 if(GUEST){
   document.getElementById('acct').innerHTML='<div class="acct-email">Guest · this browser only</div><button class="btn sm" data-act="create-account">Create a team / account</button><button class="btn sm" data-act="logout">Exit guest</button>';
   document.getElementById('teamSel').disabled=true;
 }else{
  document.getElementById('acct').innerHTML='<div class="acct-email">'+esc(ME.user.email)+'</div><button class="btn sm" data-act="new-team-open">+ New team</button><button class="btn sm" data-act="join-open">Join team</button><button class="btn sm" data-act="logout">Sign out</button>';
  document.getElementById('teamSel').disabled=false;
 }
 document.getElementById('view').innerHTML=V[S.screen]();
}
document.addEventListener('click',e=>{
 const back=e.target.closest('[data-act="backdrop"]');if(back&&e.target===back){closeModal();return;}
 const el=e.target.closest('[data-act]');if(!el||el.dataset.act==='backdrop')return;
 const a=el.dataset.act;
 const managerOnly=['generate','confirm-generate','clear-slot','qstart','qend','goal','miss','sub-open','save-sub','correct-open','save-correct','auto-duty','duty','confirm','place','select-player','save-player','add-player','reset','simulate'];
 if(managerOnly.includes(a)&&!isManager()){toast('Managers only — players can view plans and reports.');return;}
 if(a==='auth-mode'){setAuthMode(el.dataset.mode);return;}
 if(a==='auth-submit'){authAction(document.getElementById('authGate').dataset.mode);return;}
if(a==='create-account'){localStorage.removeItem('nmm_guest');GUEST=false;ME=null;S=null;setAuthMode('signup');showAuth();return;}
 if(a==='guest-start'){startGuest();toast('Guest mode — saved in this browser only.');return;}
 if(a==='logout'){if(GUEST){try{localStorage.removeItem('nmm_guest');}catch(e){}GUEST=false;ME=null;S=null;showAuth();return;}api('/logout','POST',{}).then(()=>{try{localStorage.removeItem('nmm_auth_token');}catch(e){}ME=null;S=null;showAuth();}).catch(e=>toast(e.message));return;}
 if(a==='new-team-open'){openNewTeam();return;}
 if(a==='join-open'){openJoin();return;}
 if(a==='create-team'){const n=document.getElementById('ntName').value.trim();if(!n){toast('Team name required.');return;}api('/teams','POST',{name:n,competition:document.getElementById('ntComp').value.trim()}).then(m=>{ME=m;closeModal();loadTeam(m.active_team);toast('Team created.');}).catch(e=>toast(e.message));return;}
 if(a==='join-submit'){const c=document.getElementById('jtCode').value.trim();if(!c){toast('Invite code required.');return;}api('/teams/join','POST',{invite_code:c}).then(m=>{ME=m;closeModal();loadTeam(m.active_team);toast('Joined team as player.');}).catch(e=>toast(e.message));return;}
 if(a==='nav'||a==='goto'){S.screen=el.dataset.screen;try{localStorage.setItem('nmm_ui',JSON.stringify({screen:S.screen,device:S.device}));}catch(e){}render();window.scrollTo(0,0);return;}
 if(a==='device'){S.device=S.device==='phone'?'desktop':'phone';try{localStorage.setItem('nmm_ui',JSON.stringify({screen:S.screen,device:S.device}));}catch(e){}render();return;}
 if(a==='reset'){if(GUEST){openModal('<h2>Reset this guest match?</h2><p class="sub">This clears the timer, score and events saved in this browser. It cannot be undone.</p><div class="row"><button class="btn" data-act="backdrop">Keep match</button><button class="btn danger" data-act="confirm-reset">Reset match</button></div>');return;}S=seed();save();closeModal();render();toast('Match reset.');return;}
 if(a==='confirm-reset'){S=seed();S.match.opponent='Opponent';save();closeModal();render();toast('Guest match reset.');return;}
 if(a==='simulate'){simulate();return;}
 if(a==='avail'||a==='confirm'){const p=player(el.dataset.id);if(p){p.availability=el.dataset.val;save();render();if(el.dataset.val==='maybe')toast(p.name+' flagged as maybe — confirm before the planner.');}return;}
 if(a==='auto-duty'){doAutoDuty();return;}
 if(a==='generate'){askRegenerate();return;}
 if(a==='confirm-generate-step-2'){
  openModal('<p>This will replace your saved position plan, plus any manual edits, and then generate a fresh rotation. Continue?</p><div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn danger" data-act="confirm-generate">Yes, generate plan</button></div>');
  return;
 }
 if(a==='confirm-generate'){closeModal();generateRotation();return;}
 if(a==='save-match'){const opp=document.getElementById('mOpp').value.trim(),venue=document.getElementById('mVenue').value.trim(),round=parseInt(document.getElementById('mRound').value,10);if(!opp){toast('Opponent is required.');return;}S.match.opponent=opp;S.match.venue=venue||'TBC';if(!isNaN(round)&&round>0)S.match.round=round;save();render();toast('Match details saved — vs '+opp+' at '+S.match.venue+'.');return;}
 if(a==='select-player'){S.selected=S.selected===el.dataset.id?null:el.dataset.id;render();return;}
 if(a==='place'){if(S.selected)placePlayer(Number(el.dataset.q),el.dataset.pos,S.selected);else toast('Tap a player in the pool first, then tap a slot.');return;}
 if(a==='clear-slot'){e.stopPropagation();if(S.rotation){S.rotation['Q'+el.dataset.q][el.dataset.pos]=null;S.rotationEdited=true;touchRotation();save();render();toast('Slot cleared. Bench recalculated.');}return;}
 if(a==='ref-open'){openRef();return;}
 if(a==='ref-tab'){openRef(el.dataset.pos);return;}
 if(a==='qstart'){if(!S.quarterStarted){startQuarter();return;}if(!S.running&&clockSeconds()>=S.duration*60){endQuarter();return;}pauseQuarter();return;}
 if(a==='qend'){endQuarter();return;}
 if(a==='goal'){if(el.dataset.team==='them'){goalFor('them',null);}else{openScorer('us','goal');}return;}
 if(a==='miss'){if(el.dataset.team==='them'){missFor('them',null);}else{openScorer('us','miss');}return;}
 if(a==='pick'){const scorer=el.dataset.id?pname(el.dataset.id):null,side=el.dataset.side,kind=el.dataset.kind;closeModal();kind==='goal'?goalFor(side,scorer):missFor(side,scorer);return;}
 if(a==='sub-open'){openSub();return;}
 if(a==='save-sub'){const off=document.getElementById('subOff').value,on=document.getElementById('subOn').value,pos=document.getElementById('subPos').value;if(off===on){toast('Off and on must be different players.');return;}if(S.rotation)S.rotation['Q'+S.q][pos]=on;S.rotationEdited=true;touchRotation();addEvent(S.q,clockSeconds(),'sub',pname(off)+' off · '+pname(on)+' on',pos,{pos});save();closeModal();render();toast('Substitution logged.');return;}
 if(a==='correct-open'){openCorrect();return;}
 if(a==='save-correct'){const nu=parseInt(document.getElementById('corU').value,10),nt=parseInt(document.getElementById('corT').value,10),reason=document.getElementById('corR').value.trim();if(isNaN(nu)||isNaN(nt)||nu<0||nt<0){toast('Enter valid scores.');return;}if(!reason){toast('A reason is required.');return;}closeModal();correction(nu,nt,reason);return;}
 if(a==='add-player'){openAddPlayer();return;}
 if(a==='save-player'){const nm=document.getElementById('npName').value.trim();if(!nm){toast('Name required.');return;}const pref=(document.getElementById('npPref').value||'').split(',').map(x=>x.trim().toUpperCase()).filter(x=>POS.includes(x));const id=uid();S.players.push({id,name:nm,pref,can:[],notes:'',availability:'yes'});save();closeModal();render();toast(nm+' added to the roster.');return;}
 if(a==='filter'){S.filter=el.dataset.val;save();render();return;}
 if(a==='copy-invite'){copy(team().invite,'Invite code copied.');return;}
 if(a==='copy-report'){copy(document.querySelector('.report').innerText,'Report copied to clipboard.');return;}
});
document.addEventListener('change',e=>{
 const el=e.target.closest('[data-change]');if(!el)return;
 const c=el.dataset.change;
 if(c==='team'){api('/teams/switch','POST',{team_id:el.value}).then(m=>{ME=m;loadTeam(el.value);}).catch(e=>toast(e.message));}
 if(c==='duty'){S.duties[el.dataset.key]=el.value;save();render();toast('Duty updated.');}
 if(c==='autoduty'){S.autoDuty=el.checked;save();render();}
 if(c==='duration'){S.duration=parseInt(el.value,10);save();render();toast('Quarter length set to '+S.duration+' minutes.');}
});
function copy(text,msg){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(()=>toast(msg)).catch(()=>toast('Copy unavailable in this preview.'));}else toast('Copy unavailable in this preview.');}

function openScorer(side,kind){
 const avail=availPlayers();
 openModal('<h2>Who '+(kind==='goal'?'scored':'missed')+'?</h2><p class="sub">Record the player who '+(kind==='goal'?'scored':'missed')+', or skip to log a team-only event.</p>'+
  '<div class="pick-grid">'+avail.map(p=>'<button class="pick" data-act="pick" data-id="'+p.id+'" data-side="'+side+'" data-kind="'+kind+'">'+esc(p.name)+'</button>').join('')+
  '<button class="pick" data-act="pick" data-id="" data-side="'+side+'" data-kind="'+kind+'" style="border-style:dashed">Skip · team only</button></div>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button></div>');
}
function openSub(){
 const avail=availPlayers();
 if(avail.length<2){toast('Add at least two players before logging a substitution.');return;}
 const offDefault=(S.rotation&&S.rotation['Q'+S.q]['WD'])||avail[0].id;
 const onDefault=(avail.find(p=>p.id!==offDefault)||avail[0]).id;
 const opts=sel=>avail.map(p=>'<option value="'+p.id+'" '+(p.id===sel?'selected':'')+'>'+esc(p.name)+'</option>').join('');
 openModal('<h2>Substitution</h2><p class="sub">Q'+S.q+' · '+fmt(clockSeconds())+'. Creates a timeline entry and updates the position plan.</p>'+
  '<label class="field"><span>Player off</span><select id="subOff">'+opts(offDefault)+'</select></label>'+
  '<label class="field"><span>Player on</span><select id="subOn">'+opts(onDefault)+'</select></label>'+
  '<label class="field"><span>Position</span><select id="subPos">'+POS.map(p=>'<option value="'+p+'" '+(p==='WD'?'selected':'')+'>'+p+'</option>').join('')+'</select></label>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn primary" data-act="save-sub">Log substitution</button></div>');
}
function openCorrect(){
 openModal('<h2>Correct score</h2><p class="sub">Direct editing is disabled. Every correction is written to the audit log with a reason.</p>'+
  '<div class="card tight" style="margin-bottom:16px;background:#fafbf9">Current: <b style="font-family:var(--mono);font-size:20px">'+S.score.us+' – '+S.score.them+'</b></div>'+
  '<div class="row" style="flex-wrap:nowrap;gap:12px"><label class="field" style="flex:1"><span>'+esc(team().name)+'</span><input id="corU" type="number" min="0" value="'+S.score.us+'"></label><label class="field" style="flex:1"><span>'+esc(team().opponent)+'</span><input id="corT" type="number" min="0" value="'+S.score.them+'"></label></div>'+
  '<label class="field"><span>Reason (required)</span><textarea id="corR" placeholder="e.g. Duplicate goal entered"></textarea></label>'+
  '<div class="warn" id="corWarn" style="display:none">⚠ Large score adjustment — please verify before continuing.</div>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn danger" data-act="save-correct">Log correction</button></div>');
 const check=()=>{const u=parseInt(document.getElementById('corU').value,10),t=parseInt(document.getElementById('corT').value,10);const big=!isNaN(u)&&!isNaN(t)&&(Math.abs(u-S.score.us)>2||Math.abs(t-S.score.them)>2);document.getElementById('corWarn').style.display=big?'block':'none';};
 document.getElementById('corU').addEventListener('input',check);document.getElementById('corT').addEventListener('input',check);
}
function openRef(pos){
 const list=pos?[pos]:POS;
 openModal('<h2>Position reference</h2><p class="sub">Simple guidance for fill-in players. Tap a position to switch.</p>'+
  '<div class="filters">'+POS.map(p=>'<button class="'+(pos===p?'on':'')+'" data-act="ref-tab" data-pos="'+p+'">'+p+'</button>').join('')+'</div>'+
  list.map(p=>'<div class="card tight" style="margin-bottom:10px"><h3>'+p+'</h3><div class="hint"><b>Allowed areas</b><br>'+esc(REF[p].areas)+'</div><div class="hint" style="margin-top:10px"><b>Marks</b><br>'+esc(REF[p].marks)+'</div><div class="hint" style="margin-top:10px"><b>Primary role</b><br>'+esc(REF[p].role)+'</div></div>').join('')+
  '<div class="row"><button class="btn" data-act="backdrop">Close</button></div>');
}
function openAddPlayer(){
 openModal('<h2>Add player</h2><p class="sub">New players default to available. Refine preferences on the roster screen.</p>'+
  '<label class="field"><span>Name</span><input id="npName" placeholder="e.g. Taylor"></label>'+
  '<label class="field"><span>Preferred positions (comma separated)</span><input id="npPref" placeholder="GS, GA"></label>'+
  '<div class="row"><button class="btn" data-act="backdrop">Cancel</button><button class="btn primary" data-act="save-player">Add to roster</button></div>');
}

document.getElementById('authGate').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){e.preventDefault();authAction(document.getElementById('authGate').dataset.mode);}});

/* Drag and drop for the planner */
document.addEventListener('dragstart',e=>{const p=e.target.closest('[data-drag]');if(p){S.selected=p.dataset.drag;e.dataTransfer.setData('text/plain',p.dataset.drag);e.dataTransfer.effectAllowed='move';}});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-drop]'))e.preventDefault();});
document.addEventListener('drop',e=>{const s=e.target.closest('[data-drop]');if(s){e.preventDefault();const id=e.dataTransfer.getData('text/plain')||S.selected;if(id)placePlayer(Number(s.dataset.q),s.dataset.pos,id);}});

/* Wall-clock clock: elapsed seconds come from Date.now(), so a throttled,
     hidden or frozen tab loses no time. 250ms is only for smooth display. */
function updateClockUI(){
  const el=document.getElementById('clockText');if(el)el.textContent=fmt(clockSeconds());
  if(S&&S.quarterStarted&&!S.running&&clockSeconds()>=S.duration*60){
    const btn=document.querySelector('[data-act="qstart"]');if(btn)btn.textContent='End quarter';
  }
  const aw=document.getElementById('awakeState');
  if(aw)aw.textContent=(wakeLock&&!wakeLock.released)?'Screen awake':'';
}
let wakeLock=null;
async function setWakeLock(on){
  if(!('wakeLock' in navigator))return;
  try{
    if(on&&document.visibilityState==='visible'){
      if(!wakeLock)wakeLock=await navigator.wakeLock.request('screen');
    }else if(wakeLock){
      await wakeLock.release();wakeLock=null;
    }
    updateClockUI();
  }catch(e){wakeLock=null;updateClockUI();}
}
document.addEventListener('visibilitychange',()=>{
  if(!S)return;
  if(document.visibilityState==='visible'){
    updateClockUI();
    if(S.running)setWakeLock(true);
  }else if(wakeLock){
    wakeLock.release().catch(()=>{});wakeLock=null;
  }
});
window.addEventListener('pageshow',()=>{
  if(!S)return;
  updateClockUI();
  if(S.running)setWakeLock(true);
});
let lastSaveAt=Date.now();
setInterval(()=>{
  if(!S||!S.running)return;
  const next=clockSeconds();
  const el=document.getElementById('clockText');
  if(el&&el.textContent!==fmt(next))el.textContent=fmt(next);
  if(next>=S.duration*60){
    S.running=false;S.clock=S.duration*60;S.clockAt=0;lastSaveAt=Date.now();
    if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null;}
    save();updateClockUI();
    toast('Quarter time. End the quarter to lock it.');
    return;
  }
  if(Date.now()-lastSaveAt>5000)save();
},250);

boot();
