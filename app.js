
/* ========= ฟังก์ชันจัดเก็บ ========= */
const KEY='mini_inventory_th';
const $ = (sel, el=document)=>el.querySelector(sel);
const $$= (sel, el=document)=>Array.from(el.querySelectorAll(sel));

function load(){ try{ return JSON.parse(localStorage.getItem(KEY)||'[]'); } catch{ return []; } }
function save(items){ localStorage.setItem(KEY, JSON.stringify(items)); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function money(v){ v=Number(v||0); return v? v.toLocaleString('th-TH',{maximumFractionDigits:2}) : '0'; }
function esc(s){ return (s??'').toString().replace(/[&<>"]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.getAttribute('data-page');
  if(page==='dashboard') initDashboard();
  if(page==='products')  initProducts();
  if(page==='stock')     initStock();
});

/* ========= หน้า ภาพรวม ========= */
function initDashboard(){
  const items = load();
  $('#stat-products').textContent = items.length;
  $('#stat-totalqty').textContent = items.reduce((s,x)=>s+(+x.qty||0),0);
  $('#stat-low').textContent = items.filter(x => (+x.qty||0) <= (+x.threshold||0)).length;

  const tb = $('#tbl-recent tbody');
  const recent = [...items].slice(-6).reverse();
  tb.innerHTML = recent.map(x=>`
    <tr>
      <td>${esc(x.name)}</td>
      <td>${esc(x.sku||'-')}</td>
      <td>${x.qty||0}</td>
      <td>${money(x.price)}</td>
      <td>${money((+x.price||0)*(+x.qty||0))}</td>
    </tr>
  `).join('') || '<tr><td colspan="5" class="muted">ยังไม่มีสินค้า…</td></tr>';

  drawChartByCategory(items);
}

function drawChartByCategory(items){
  const canvas = $('#chart'); if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const catMap = new Map();
  items.forEach(x=>{
    const c=(x.category||'ไม่ระบุหมวดหมู่').trim()||'ไม่ระบุหมวดหมู่';
    catMap.set(c, (catMap.get(c)||0) + (+x.qty||0));
  });
  const labels = [...catMap.keys()];
  const values = [...catMap.values()];

  ctx.clearRect(0,0,canvas.width,canvas.height);

  const padL=60, padR=20, padT=20, padB=40;
  const W=canvas.width - padL - padR;
  const H=canvas.height - padT - padB;
  const maxV = Math.max(5, ...values, 10);
  const step = labels.length ? W/labels.length : W;
  ctx.font = '12px system-ui';

  ctx.strokeStyle = 'rgba(180,190,210,.5)';
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT+H);
  ctx.lineTo(padL+W, padT+H);
  ctx.stroke();

  const ticks = 4;
  ctx.fillStyle = 'rgba(180,190,210,.85)';
  for(let i=0;i<=ticks;i++){
    const y = padT + H - (H * i / ticks);
    const val = Math.round(maxV * i / ticks);
    ctx.fillText(val.toString(), 10, y+4);
    ctx.strokeStyle = 'rgba(180,190,210,.15)';
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL+W, y); ctx.stroke();
  }

  const barW = Math.max(18, step*0.6);
  labels.forEach((lab, i)=>{
    const v = values[i]||0;
    const x = padL + i*step + (step - barW)/2;
    const h = (v/maxV)*H;
    const y = padT + H - h;
    const g = ctx.createLinearGradient(0,y,0,y+h);
    g.addColorStop(0,'#6aa5ff'); g.addColorStop(1,'#3178ff');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, barW, h);
    ctx.fillStyle = 'rgba(200,210,235,.9)';
    ctx.fillText(String(v), x+barW/2-6, y-6);

    ctx.save();
    ctx.translate(x+barW/2, padT+H+14);
    ctx.rotate(-Math.PI/8);
    ctx.fillText(lab, -ctx.measureText(lab).width/2, 18);
    ctx.restore();
  });
}

/* ========= หน้า สินค้า ========= */
function initProducts(){
  const form = $('#form');
  const search = $('#search');
  const sortSel = $('#sort');
  const tbody = $('#tbl tbody');
  const empty = $('#empty');

  function readForm(){
    return {
      id: form.dataset.id || uid(),
      name: $('#name').value.trim(),
      sku: $('#sku').value.trim(),
      qty: Number($('#qty').value||0),
      price: Number($('#price').value||0),
      category: $('#category').value.trim(),
      threshold: Number($('#threshold').value||0),
      updatedAt: Date.now()
    };
  }
  function resetForm(){ form.reset(); delete form.dataset.id; }
  function fillForm(x){
    form.dataset.id = x.id;
    $('#name').value=x.name||''; $('#sku').value=x.sku||'';
    $('#qty').value=x.qty||0; $('#price').value=x.price||0;
    $('#category').value=x.category||''; $('#threshold').value=x.threshold||0;
    window.scrollTo({top:0,behavior:'smooth'});
  }

  form.addEventListener('submit', e=>{
    e.preventDefault();
    const data = readForm();
    if(!data.name || !data.sku){ alert('กรอกชื่อสินค้าและ SKU'); return; }
    const arr = load();
    const i = arr.findIndex(x=>x.id===data.id);
    if(i>=0) arr[i]=data; else arr.push(data);
    save(arr); resetForm(); render();
  });
  $('#btn-reset').onclick = resetForm;

  $('#tbl').addEventListener('click', e=>{
    const tr = e.target.closest('tr'); if(!tr) return;
    const id = tr.dataset.id;
    if(e.target.classList.contains('btn-del')){
      if(confirm('ลบรายการนี้?')){
        save(load().filter(x=>x.id!==id)); render();
      }
    }else if(e.target.classList.contains('btn-edit')){
      const it = load().find(x=>x.id===id);
      if(it) fillForm(it);
    }
  });

  $('#btn-export').onclick = ()=>{
    const blob = new Blob([JSON.stringify(load(),null,2)], {type:'application/json'});
    const a = Object.assign(document.createElement('a'), {href:URL.createObjectURL(blob), download:'inventory.json'});
    a.click(); URL.revokeObjectURL(a.href);
  };
  $('#file-import').addEventListener('change', e=>{
    const f=e.target.files[0]; if(!f) return;
    const reader = new FileReader();
    reader.onload = ev=>{ try{
      const arr = JSON.parse(ev.target.result);
      if(Array.isArray(arr)){ save(arr); render(); alert('นำเข้าเรียบร้อย ✅'); }
    }catch{ alert('ไฟล์ JSON ไม่ถูกต้อง'); } };
    reader.readAsText(f);
  });

  search.addEventListener('input', render);
  sortSel.addEventListener('change', render);

  function render(){
    const q = (search.value||'').toLowerCase().trim();
    let arr = load().filter(x=> !q || [x.name,x.sku,x.category].some(v=>(v||'').toLowerCase().includes(q)) );
    const key = sortSel.value;
    arr.sort((a,b)=> (''+(a[key]??'')).localeCompare((''+(b[key]??'')), 'th', {numeric:true, sensitivity:'base'}));
    empty.hidden = arr.length>0;
    tbody.innerHTML = arr.map(x=>`
      <tr data-id="${x.id}">
        <td>${esc(x.name)}</td>
        <td class="muted">${esc(x.sku)}</td>
        <td>${x.qty}</td>
        <td>${money(x.price)}</td>
        <td class="txt-right">
          <button class="btn outline btn-edit">แก้ไข</button>
          <button class="btn danger btn-del">ลบ</button>
        </td>
      </tr>
    `).join('');
  }
  render();
}

/* ========= หน้า สต็อก ========= */
function initStock(){
  const tLow = $('#tbl-low tbody');
  const tAll = $('#tbl-all tbody');

  $('#btn-export').onclick = ()=>{
    const blob = new Blob([JSON.stringify(load(),null,2)], {type:'application/json'});
    const a = Object.assign(document.createElement('a'), {href:URL.createObjectURL(blob), download:'inventory.json'});
    a.click(); URL.revokeObjectURL(a.href);
  };
  $('#file-import').addEventListener('change', e=>{
    const f=e.target.files[0]; if(!f) return;
    const reader = new FileReader();
    reader.onload = ev=>{ try{
      const arr = JSON.parse(ev.target.result);
      if(Array.isArray(arr)){ save(arr); render(); alert('นำเข้าเรียบร้อย ✅'); }
    }catch{ alert('ไฟล์ JSON ไม่ถูกต้อง'); } };
    reader.readAsText(f);
  });

  function render(){
    const arr = load();
    const low = arr.filter(x=>(+x.qty||0) <= (+x.threshold||0));
    tLow.innerHTML = low.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.qty||0}</td><td>${x.threshold||0}</td></tr>`).join('')
      || '<tr><td colspan="3" class="muted">ยังไม่มีรายการใกล้หมด</td></tr>';
    tAll.innerHTML = arr.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.sku||'-')}</td><td>${x.qty||0}</td><td>${money(x.price)}</td></tr>`).join('')
      || '<tr><td colspan="4" class="muted">ยังไม่มีสินค้า</td></tr>';
  }
  render();
}
