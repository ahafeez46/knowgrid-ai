const records={I1:{id:'DOC-I1',name:'INV-2026-1042',role:'finance',type:'invoice',date:'2026-11-10',total:4600,body:'ABC Auto Parts\nInvoice INV-2026-1042 | 10 November 2026\nLine 1: Oil filters — 100 units × SAR 40 = SAR 4,000\nVAT: SAR 600\nTotal: SAR 4,600'},I2:{id:'DOC-I2',name:'INV-2026-1048',role:'finance',type:'invoice',date:'2026-11-15',total:8050,body:'ABC Auto Parts\nInvoice INV-2026-1048 | 15 November 2026\nLine 1: Brake pads — 100 units × SAR 70 = SAR 7,000\nVAT: SAR 1,050\nTotal: SAR 8,050'},I3:{id:'DOC-I3',name:'INV-2026-1095',role:'finance',type:'invoice',date:'2026-11-25',total:11500,body:'ABC Auto Parts\nInvoice INV-2026-1095 | 25 November 2026\nLine 1: Air filters — 200 units × SAR 50 = SAR 10,000\nVAT: SAR 1,500\nTotal: SAR 11,500'},P1:{id:'DOC-P1',name:'AGR-012',role:'procurement',type:'agreement',date:'2026-01-01',body:'ABC Auto Parts — Supplier Agreement AGR-012\nPage 1, Clause 4.2: Expedited freight requires prior written approval from the procurement buyer.\nClause 5.1: Payment terms are 30 days from accepted invoice.'}};

const cases = [
  ['What was the purchase price of oil filters from ABC Auto Parts?', 'price'],
  ['Show me invoice INV-2026-1042', 'lookup'],
  ['Which invoices were issued by ABC Auto Parts?', 'list'],
  ['What was the total invoiced amount from ABC Auto Parts in November 2026?', 'sum'],
  ['What are the freight approval terms?', 'freight'],
  ['Was expedited freight approved?', 'unknown']
];
const $ = id => document.getElementById(id);
const initial = ['I1','I2','P1'];
let indexed = new Set(initial);
let activity = 'Sample workspace opened.';
const visible = () => Object.entries(records).filter(([,r]) => r.role === $('role').value);
const accessible = () => visible().filter(([k]) => indexed.has(k)).map(([,r]) => r);
const normalize = text => text.trim().toLowerCase().replace(/[?.!]+$/,'').replace(/\s+/g,' ');
const money = n => 'SAR '+n.toLocaleString('en-US');

function source(r, line) {
  if (!accessible().includes(r)) return;
  $('mt').textContent = r.name + ' · Page 1';
  $('body').textContent = r.body;
  $('original').href = 'samples/'+r.name+'.txt';
  $('meta').textContent = JSON.stringify({document_id:r.id, supplier:'ABC Auto Parts', department:r.role,
    document_type:r.type, document_date:r.date, uploaded_on:'2026-11-26 (synthetic)', page:1,
    passage:line || 'Full page', chunk_id:r.id+'-P1-C1', total:r.total, indexed:true},null,2);
  $('modal').showModal();
}
function button(label, fn, cls) {
  const b = document.createElement('button');
  b.textContent = label; b.className = cls; b.onclick = fn; return b;
}
function render() {
  const docs = accessible(), pending = visible().length-docs.length;
  $('count').textContent = '('+docs.length+')';
  $('dashboard').textContent = 'Synthetic workspace · '+visible().length+' documents · '+docs.length+
    ' indexed · '+pending+' pending · 1 accessible space · Recent activity: '+activity;
  $('docs').replaceChildren(); $('chunks').replaceChildren();
  for (const r of docs) {
    const li = document.createElement('li'), meta = document.createElement('small');
    meta.textContent = 'ABC Auto Parts · '+r.role+' · '+r.type+' · Uploaded Nov 26, 2026 · Indexed';
    li.append(button(r.name,()=>source(r),'doclink'),meta); $('docs').append(li);
    const passage = document.createElement('p');
    passage.append(button(r.id+'-P1-C1',()=>source(r),'doclink'),document.createTextNode(' · '+r.body.split('\n').slice(1).join(' / ')));
    $('chunks').append(passage);
  }
  $('index').disabled = !visible().some(([k])=>k===$('upload').value && !indexed.has(k));
}
function answer(q, docs) {
  const query = normalize(q);
  const exact = query.match(/^(?:show(?: me)? (?:invoice )?)?(inv-\d{4}-\d+)$/);
  if (exact) {
    const r = docs.find(d=>d.name.toLowerCase()===exact[1]);
    return r ? [r.body,[r]] : ['No matching invoice in this indexed space.',[]];
  }
  const intent = cases.find(([text])=>normalize(text)===query)?.[1];
  const invoices = docs.filter(r=>r.type==='invoice');
  if (intent==='price') {
    const r = invoices.find(d=>d.id==='DOC-I1');
    if (r) return ['ABC Auto Parts billed 100 oil filters at SAR 40 each, or SAR 4,000 before VAT.',[r],'Line item 1'];
  }
  if (intent==='sum' && invoices.length) {
    const month = invoices.filter(r=>r.date.startsWith('2026-11'));
    return [money(month.reduce((n,r)=>n+r.total,0))+' including VAT across '+month.length+' indexed ABC Auto Parts invoices in November 2026.',month,'Invoice total'];
  }
  if (intent==='list' && invoices.length) return [invoices.map(r=>r.name).join(', '),invoices];
  if (intent==='freight') {
    const agreement=docs.find(r=>r.type==='agreement');
    if(agreement) return ['Expedited freight requires prior written approval from the procurement buyer.',[agreement],'Clause 4.2'];
  }
  return ['I could not verify that answer from this space. Try a suggested question or an exact invoice number.',[]];
}
function show(text,refs=[],line) {
  $('answer').textContent=text;
  $('sources').replaceChildren(...refs.map(r=>button(r.name+' · Page 1'+(line?' · '+line:''),()=>source(r,line),'source')));
}
function submit(q) { $('question').value=q; show(...answer(q,accessible())); }
$('form').onsubmit=e=>{e.preventDefault();submit($('question').value);};
cases.forEach(([q])=>$('samples').append(button(q,()=>submit(q),'secondary')));
$('role').onchange=()=>{activity='Space opened.'; $('status').textContent=''; $('question').value=''; render();show('Ask about the documents in this space.');};
$('upload').onchange=render;
$('index').onclick=()=>{
  const k=$('upload').value;
  if (!visible().some(([key])=>key===k) || indexed.has(k)) return;
  indexed.add(k); activity=records[k].name+' added.';
  $('status').textContent='Simulation complete: OCR → metadata → page chunk → embedding → index.';
  render();show('Invoice added. Ask the November total again.');
};
$('reset').onclick=()=>{indexed=new Set(initial);$('role').value='finance';$('upload').value='I3';$('question').value='';activity='Demo reset.';$('status').textContent='';render();show('Select a sample question to begin.');};
render();
