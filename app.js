const icons = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  pulse: 'M2 12h5l4-9 3 18 4-9h4',
  people: 'M16 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M9 3a4 4 0 1 0 .01 8A4 4 0 0 0 9 3M16 3a4 4 0 0 1 0 8m2 3q4 1 4 6',
  bell: 'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4zM10 20q2 3 4 0',
  warning: 'M12 3 1 21h22ZM12 10v4m0 3v.2',
  check: 'M4 12l5 5L20 6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list:'M8 5h13M8 12h13M8 19h13M3 5h.2m-.2 7h.2m-.2 7h.2',
  reset:'M4 10a8 8 0 1 1 2 8M4 4v6h6',
  sliders:'M3 6h4m4 0h10M3 17h10m4 0h4M7 4h4v4H7zM13 15h4v4h-4z',
  code:'m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 8h.1',
  arrow:'m9 6 6 6-6 6'
};

const $=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon=(name,size=17)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="${icons[name]}"/></svg>`;
all('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const clock=t=>t.slice(11,19)+(t.includes('.')?t.slice(19,23):'');
const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const stamp=t=>(multiDay?t.slice(0,10)+' ':'')+clock(t);
const badge=priority=>`<span class="badge ${priority}">${priority==='high'?'High':priority==='review'?'Review':'No alert'}</span>`;
const reviews=new Map();
let events,accounts,start,end,multiDay,entries,selected,user,page=0;
const perPage=12;
function rule() {
  return {failures:Number($('#failures').value),minutes:Number($('#minutes').value)};
}
function setDataset(rows,name) {
  events=rows;
  accounts=new Map();
  events.forEach((event,i)=>{
    if (!accounts.has(event.user)) accounts.set(event.user,[]);
    accounts.get(event.user).push(i);
  });
  start=Date.parse(rows[0].time);
  end=Date.parse(rows.at(-1).time);
  multiDay=rows[0].time.slice(0,10)!==rows.at(-1).time.slice(0,10);
  $('#source').textContent=`${name||'Demo dataset'}  ·  ${date(start)}${multiDay?' – '+date(end):''}  ·  UTC`;
  $('#demo').hidden=!name;
  reviews.clear();
  $('#search').value='';
  $('#result').value='all';
  page=0;
  $('#tracks').scrollTop=0;
  updateRule();
  switchTab(false);
}

function updateRule() {
  const {failures,minutes}=rule();
  entries=analyze(events,failures,minutes);
  selected=entries[0];
  user=selected?.alert.user??events[0].user;
  $('#filter').value='all';
  $('#queue').scrollTop=0;
  const high=entries.filter(e=>e.alert.priority==='high');
  const cards=[
    ['Login events','pulse',events.map(e=>e.time),'blue'],
    ['Accounts','people',[...accounts.values()].map(ids=>events[ids[0]].time),'teal'],
    ['Alerts','bell',entries.map(e=>e.alert.opened),'purple'],
    ['High priority','warning',high.map(e=>e.alert.opened),'rose']
  ];
  $('#stats').innerHTML=cards.map(([label,name,times,color])=>{
    const bins=Array(12).fill(0);
    for (const t of times) bins[Math.min(11,Math.floor(position(t)*12))]++;
    const peak=Math.max(1,...bins);
    const bars=bins.map(n=>`<b style="height:${n?Math.max(10,100*n/peak):6}%;opacity:${n?0.56+0.44*n/peak:0.22}"></b>`).join('');
    return `<article class="glass ${color}"><span class="tile">${icon(name,23)}</span>
      <div><span>${label}</span><strong>${times.length}</strong></div>
      <div class="bars" aria-hidden="true">${bars}</div></article>`;
  }).join('');
  drawTracks();
  drawQueue();
  detail();
}
const position=t=>(Date.parse(t)-start)/(end-start||1);
function drawTracks() {
  const ticks=end===start?[0]:[0,.25,.5,.75,1];
  $('#tracks').innerHTML=[...accounts].map(([name,ids],index)=>{
    const marks=ids.map(i=>{
      const {time,result}=events[i];
      return `<b class="${result}" data-event="${i}" title="${stamp(time)} · ${result}" style="left:${position(time)*100}%"></b>`;
    }).join('');
    return `<button class="track" data-index="${index}" aria-label="${safe(name)}, ${ids.length} events">
      <span class="account">${safe(name)}</span><span class="rail">${marks}</span></button>`;
  }).join('');
  const format=t=>{
    if (end-start>=86400000) return new Date(t).toISOString().slice(0,10);
    return new Date(t).toISOString().slice(11,end-start>=240000?16:19);
  };
  $('#axis').innerHTML=ticks.map((v,i)=>`<span class="tick${i%2?' minor':''}">${format(start+(end-start)*v)}</span>`).join('');
  const names=[...accounts.keys()];
  all('.track').forEach((el,i)=>el.onclick=event=>{
    const id=event.target.dataset.event;
    const match=id===undefined?entries.find(e=>e.alert.user===names[i]):entries.find(e=>e.indices.includes(Number(id)));
    select(names[i],match);
  });
  spaceMarkers();
}

// Stagger close events vertically without changing their time coordinate.
function spaceMarkers() {
  const width=$('.rail')?.clientWidth;
  if (!width) return;
  const size=matchMedia('(max-width:640px)').matches?12:15;
  all('.rail').forEach(rail=>{
    const dots=[...rail.children];
    let previous=-Infinity, lane=0;
    for (const dot of dots) {
      const x=position(events[Number(dot.dataset.event)].time)*width;
      lane=x-previous<size?(lane+1)%3:0;
      dot.style.marginTop=[0,-12,12][lane]+'px';
      previous=x;
    }
  });
}
window.addEventListener('resize',spaceMarkers);
function drawQueue() {
  const filter=$('#filter').value;
  const reviewed=e=>!!reviews.get(e.key)?.done;
  const pending=entries.filter(e=>!reviewed(e)).length;
  $('#summary').textContent=`${pending} of ${entries.length} alerts unreviewed`;
  const visible=entries.filter(e=>filter==='all'||e.alert.priority===filter||
    (filter==='done'&&reviewed(e))||(filter==='open'&&!reviewed(e)));
  $('#count').textContent=visible.length;
  $('#queue').innerHTML=visible.map(({alert:a,key})=>`
    <button class="alert" data-key="${key}">
      <span class="dot ${a.priority}"></span>
      <span class="alert-body"><span class="names"><strong class="account">${safe(a.user)}</strong>
      ${badge(a.priority)}${reviews.get(key)?.done?'<span class="done">Reviewed</span>':''}</span>
      <span class="meta">${stamp(a.opened)} · ${a.failure_times.length} failures${a.successful_login?' → success':''}</span></span>
      ${icon('arrow',16)}
    </button>`).join('')||`<p class="empty">${entries.length?'No alerts match this filter.':'No alerts meet this rule. Try fewer failures or a longer window.'}</p>`;
  all('.alert').forEach((el,i)=>el.onclick=()=>select(visible[i].alert.user,visible[i]));
  highlight();
}
function highlight() {
  all('.alert').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.key===selected?.key)));
  all('.track').forEach(el=>el.setAttribute('aria-pressed',String(el.firstElementChild.textContent===user)));
}
function select(name,entry) {
  user=name;
  selected=entry;
  highlight();
  detail();
  if (matchMedia('(max-width:850px)').matches) $('#detail').focus();
  $('#detail').scrollIntoView({block:'nearest'});
}
function detail() {
  const a=selected?.alert;
  const saved=reviews.get(selected?.key);
  const evidence=selected?.indices||accounts.get(user);
  const description=!a?(entries.some(e=>e.alert.user===user)
    ? 'Showing all events for this account. Select an alert to inspect its evidence.'
    : 'This account did not trigger an alert. Showing all its events.'):
    a.successful_login?'A sign-in succeeded while the failure threshold was still met. Check device and MFA history.':
    'Repeated failures reached the threshold. No success occurred while this alert qualified for escalation.';
  $('#detail').innerHTML=`<div class="evidence">
    <div class="names"><h2>${a?'Alert evidence':'Account history'}</h2><strong class="account">${safe(user)}</strong>${badge(a?.priority||'none')}</div>
    <p>${description}</p>
    <div class="flow">${evidence.map(i=>{
      const {time,result}=events[i];
      return `<span class="event"><b class="${result}"></b>${stamp(time)}<span>${result==='failure'?'Failed':'Success'}</span></span>`;
    }).join('')}</div>
    <button class="link" id="history">View account log ${icon('arrow',14)}</button>
  </div>
  ${a?`<div class="review-panel">
    <div class="line"><label for="note">Review notes</label>
      <label class="done-label"><input id="done" type="checkbox" ${saved?.done?'checked':''}>Reviewed</label>
    </div>
    <textarea id="note" maxlength="1000" placeholder="Add context or next steps…"></textarea>
    <small>Saved in this tab · Included in JSON export</small>
  </div>`:''}`;
  $('#history').onclick=()=>{
    $('#search').value=user;
    $('#result').value='all';
    page=0;
    switchTab(true,user);
  };
  if (a) {
    $('#note').value=saved?.note||'';
    const save=()=>reviews.set(selected.key,{note:$('#note').value,done:$('#done').checked});
    $('#note').oninput=save;
    $('#done').onchange=()=>{save();drawQueue()};
  }
}

let exactAccount;
function switchTab(showLog,exact) {
  $('#records').hidden=!showLog;
  $('#dashboard').hidden=showLog;
  $(showLog?'#overview':'#log').removeAttribute('aria-current');
  $(showLog?'#log':'#overview').setAttribute('aria-current','page');
  if (!showLog) spaceMarkers();
  if (showLog) {
    exactAccount=exact;
    page=0;
    drawLog();
    $('#search').focus({preventScroll:true});
    $('#records').scrollIntoView({block:'nearest'});
  }
}
function drawLog() {
  const query=$('#search').value.toLowerCase();
  const status=$('#result').value;
  const matches=events.filter(e=>(exactAccount!==undefined?e.user===exactAccount:e.user.toLowerCase().includes(query)) &&
    (status==='all'||status===e.result));
  const first=page*perPage;
  const shown=matches.slice(first,first+perPage);
  $('#rows').innerHTML=shown.map(e=>`<button class="record"><time>${stamp(e.time)}</time><span class="account">${safe(e.user)}</span>
    <span><b class="${e.result}"></b>${e.result==='failure'?'Failed':'Success'}</span>${icon('arrow',14)}</button>`).join('')||
    '<p class="empty">No matching events.</p>';
  all('.record').forEach((el,i)=>el.onclick=()=>{
    const event=shown[i];
    const index=events.indexOf(event);
    const item=entries.find(e=>e.indices.includes(index));
    switchTab(false);
    select(event.user,item);
    if (!item && entries.some(e=>e.alert.user===event.user)) {
      $('#detail p').textContent='This event is outside the alert evidence. Showing the full account history.';
    }
  });
  $('#range').textContent=matches.length?`${first+1}–${first+shown.length} of ${matches.length} events`:'0 events';
  $('#previous').disabled=page===0;
  $('#next').disabled=first+shown.length>=matches.length;
}
$('#previous').onclick=()=>{page--;drawLog()};
$('#next').onclick=()=>{page++;drawLog()};
$('#search').oninput=()=>{exactAccount=undefined;page=0;drawLog()};
$('#result').onchange=()=>{page=0;drawLog()};
$('#overview').onclick=()=>switchTab(false);
$('#log').onclick=()=>switchTab(true);
$('#failures').onchange=$('#minutes').onchange=updateRule;
$('#filter').onchange=drawQueue;
$('#reset').onclick=()=>{
  $('#failures').value=data.limit;
  $('#minutes').value=data.minutes;
  updateRule();
};
function buildReport() {
  const report={events:events.length,accounts:accounts.size,alerts:entries.map(e=>e.alert),rule:rule()};
  const notes=[];
  for (const [key,{done,note}] of reviews) {
    if (!done&&!note) continue;
    const [failures,minutes,index]=key.split('/').map(Number);
    const {time,user}=events[index];
    notes.push({user,opened:time,rule:{failures,minutes},opening_event:index+1,reviewed:done,note});
  }
  if (notes.length) report.reviews=notes;
  return report;
}
$('#export').onclick=()=>{
  const report=buildReport();
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  link.download='alerts.json';
  link.hidden=true;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
};
$('#help').onclick=()=>$('#guide').showModal();
all('[data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
$('#demo').onclick=()=>{
  if (!reviews.size || confirm('Load the demo and clear all current reviews?')) setDataset(data.events);
};
$('#import').onclick=()=>{
  $('#file').value='';
  $('#error').textContent='';
  $('#upload').showModal();
};
$('#load').onclick=async()=>{
  const file=$('#file').files[0];
  const modal=$('#upload');
  try {
    if (!file) throw new Error('Choose a CSV file.');
    if (file.size>2000000) throw new Error('Choose a file smaller than 2 MB.');
    $('#load').disabled=true;
    const bytes=await file.arrayBuffer();
    if (!modal.open || file!==$('#file').files[0]) return;
    const rows=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    setDataset(rows,file.name);
    modal.close();
  } catch (error) {
    $('#error').textContent=error.message;
  } finally {
    $('#load').disabled=false;
  }
};
setDataset(data.events);
