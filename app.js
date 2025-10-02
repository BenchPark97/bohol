// Fetch itinerary and render
const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));

let state = {trip:{}, days:[]};

async function init(){
  const res = await fetch('data/itinerary.json?ts=' + Date.now());
  state = await res.json();
  renderTripMeta();
  renderDays();

  // wire buttons
  $('#btnShare').addEventListener('click', shareSite);
  $('#btnICS').addEventListener('click', downloadICS);
  $('#btnPrint').addEventListener('click', () => window.print());
  $('#btnDownload').addEventListener('click', downloadJSON);

  // restore notes
  $('#quickNotes').value = localStorage.getItem('bohol_notes') || '';
  $('#quickNotes').addEventListener('input', e => {
    localStorage.setItem('bohol_notes', e.target.value);
  });
}
document.addEventListener('DOMContentLoaded', init);

function renderTripMeta(){
  const ul = $('#tripMeta');
  const d0 = new Date(state.trip.dates.start);
  const d1 = new Date(state.trip.dates.end);
  const nights = Math.round((d1 - d0) / 86400000);
  ul.innerHTML = `
    <li class="badge"><strong>목적지</strong> · ${state.trip.destination}</li>
    <li class="badge"><strong>기간</strong> · ${state.trip.dates.start} ~ ${state.trip.dates.end} (${nights+1}일)</li>
    <li class="badge"><strong>타임존</strong> · ${state.trip.timezone}</li>
    <li class="badge"><strong>메모</strong> · ${state.trip.notes}</li>
  `;
}

function renderDays(){
  const host = $('#days');
  host.innerHTML = '';
  state.days.forEach((day, idx) => {
    const card = document.createElement('section');
    card.className = 'card day';
    const dayLabel = new Date(day.date).toLocaleDateString('ko-KR', {month:'2-digit', day:'2-digit', weekday:'short'});
    card.innerHTML = `
      <div class="title">
        <h3>🗓️ ${dayLabel} — ${day.title}</h3>
        <small class="hint">클릭해서 제목/내용을 수정할 수 있어요</small>
      </div>
      <div class="timeline"></div>
    `;
    const tl = $('.timeline', card);
    day.items.forEach((it, j) => {
      const row = document.createElement('div');
      row.className = 'item';
      const map = it.map ? `<a class="map" href="${it.map}" target="_blank" rel="noopener">지도</a>` : '';
      row.innerHTML = `
        <span class="item-time editable" contenteditable="true" data-path="days.${idx}.items.${j}.time">${it.time||''}</span>
        <span class="item-what editable" contenteditable="true" data-path="days.${idx}.items.${j}.what">${it.what||''}</span>
        ${map}
        <div class="muted editable" contenteditable="true" data-path="days.${idx}.items.${j}.detail">${it.detail||''}</div>
      `;
      tl.appendChild(row);
    });
    host.appendChild(card);
  });

  // bind edit saving
  $$('.editable').forEach(el=>{
    el.addEventListener('input', e=> {
      const path = e.target.dataset.path;
      setByPath(state, path, e.target.innerText.trim());
      saveDraft();
    });
  });
}

function setByPath(obj, path, value){
  const parts = path.split('.');
  let cur = obj;
  for (let i=0;i<parts.length-1;i++){
    cur = cur[parts[i]];
  }
  cur[parts.at(-1)] = value;
}

function saveDraft(){
  localStorage.setItem('bohol_draft', JSON.stringify(state));
}

function downloadJSON(){
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'itinerary.json';
  a.click();
  URL.revokeObjectURL(url);
}

async function shareSite(){
  const shareData = {
    title: '보홀 4박5일 일정',
    text: '내 보홀 일정 공유해요!',
    url: location.href
  };
  try{
    if (navigator.share) await navigator.share(shareData);
    else alert('링크를 복사해 공유하세요: ' + location.href);
  }catch(e){ console.log(e); }
}

function pad(n){return String(n).padStart(2,'0')}
function toICS(){
  const lines = [];
  lines.push('BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ChatGPT//Bohol Planner//KR');
  state.days.forEach(day=>{
    day.items.forEach(it=>{
      if(!it.time) return;
      // Build DTSTART assuming local timezone Asia/Seoul; using floating time for simplicity
      const d = new Date(day.date + 'T' + it.time + ':00');
      const y = d.getFullYear();
      const mo = pad(d.getMonth()+1);
      const da = pad(d.getDate());
      const hh = pad(d.getHours());
      const mm = pad(d.getMinutes());
      const start = `${y}${mo}${da}T${hh}${mm}00`;
      const uid = `${start}-${Math.random().toString(36).slice(2)}@bohol`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${uid}`,
        `DTSTART:${start}`,
        `SUMMARY:${it.what}`,
        it.detail?`DESCRIPTION:${it.detail}`:'',
        'END:VEVENT'
      );
    });
  });
  lines.push('END:VCALENDAR');
  return lines.filter(Boolean).join('\r\n');
}

function downloadICS(){
  const ics = toICS();
  const blob = new Blob([ics], {type:'text/calendar'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bohol-itinerary.ics';
  a.click();
  URL.revokeObjectURL(url);
}
