'use strict';

// All amounts are integer cents. The first 17 rows mirror Order-check.xlsx.
const orders = [
  ['BK-401',8450,0], ['BK-402',11900,2100], ['BK-403',6450,0],
  ['BK-404',8900,0], ['BK-405',4995,0], ['BK-406',7500,7500],
  ['BK-407',3200,0], ['BK-408',11240,0], ['BK-409',16500,0],
  ['BK-410',5560,0], ['BK-411',9600,1200], ['BK-412',13000,0]
];

const payments = [
  ['TX-9101',' bk-401',8450], ['TX-9102','BK-402',11900],
  ['TX-9103','BK-402',-2100], ['TX-9104','BK-403',6450],
  ['tx-9104 ','BK-403',6450], ['TX-9105','BK-404',7900],
  ['TX-9106','BK-405',6000], ['TX-9107','BK-406',7500],
  ['TX-9108','BK-406',-7500], ['TX-9109','BK-408',6240],
  ['TX-9110','BK-408',5000], ['TX-9111','BK-409',16500],
  ['TX-9112','BK-410',5560], ['TX-9113','BK-411',9600],
  ['TX-9114','BK-411',-1200], ['TX-9115','BK-412',13000],
  ['TX-9116','BK-480',3900]
];
const key = value => value.trim().toUpperCase();
const total = (rows, field) => rows.reduce((sum, r) => sum + r[field], 0);

function example(changes = new Set()) {
  const records = payments.map(([tx, order, amount], index) => {
    if (changes.has('BK-404') && tx === 'TX-9105') amount = 8900;
    if (changes.has('BK-405') && tx === 'TX-9106') amount = 4995;
    if (changes.has('conflict') && index === 4) amount = 6800;
    return { tx:key(tx), order:key(order), amount, row:index + 13 };
  });
  if (changes.has('BK-407')) records.push({tx:'TX-9117',order:'BK-407',amount:3200,row:30});
  const first = new Map(), clashes = new Set();
  for (const record of records) {
    const prev = first.get(record.tx);
    if (!prev) first.set(record.tx, record);
    else if (prev.order !== record.order || prev.amount !== record.amount) clashes.add(record.tx);
  }
  const known = new Set(orders.map(o => o[0]));
  for (const record of records) {
    record.status = clashes.has(record.tx) ? 'Conflict' : first.get(record.tx) !== record
      ? 'Extra copy' : !known.has(record.order) ? 'No order' : 'Applied';
    record.id = 'row-' + record.row;
  }
  const applied = records.filter(x => x.status === 'Applied');
  const held = records.filter(x => x.status !== 'Applied');
  const list = orders.map(([id, sale, refund]) => {
    const entries = applied.filter(r => r.order === id);
    const due = sale - refund, paid = total(entries,'amount'), gap = paid - due;
    const status = !entries.length ? 'No payment' : gap === 0 ? 'Matched' : gap > 0 ? 'Over' : 'Short';
    return {id, sale, refund, entries, due, paid, gap, status};
  });
  const issues = list.filter(o => o.status !== 'Matched');
  const due = total(list,'due'), paid = total(list,'paid'), raw = total(records,'amount');
  return { list, issues, held, records, raw, due, paid, gap:paid-due, excluded:total(held,'amount') };
}

if (typeof module === 'object') module.exports = {example, orders, payments};
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const currency = new Intl.NumberFormat('en-US',{ style:'currency',currency:'USD' });
  const money = cents => currency.format(cents/100).replace('-', '−');
  const signed = cents => (cents > 0 ? '+' : '') + money(cents);
  const colors = { 'Matched':'green', 'Short':'rust', 'Over':'blue', 'No payment':'amber',
    'Extra copy':'amber', 'Conflict':'rust', 'No order':'blue' };
  const badge = s => '<span class="badge '+ colors[s] +'">' + s + '</span>';
  const line = (name, amount, strong='') => '<div class="line '+strong+'"><dt>'+name+'</dt><dd>'+amount+'</dd></div>';
  const small = () => matchMedia('(max-width: 799px)').matches;
  const changes = new Set();
  let selection = 'BK-404', view = 'issues', model = example();

  function figures() {
    const m = model;
    $('volume').textContent = m.list.length + ' orders · ' + m.records.length + ' payment rows';
    $('due').textContent = money(m.due);
    $('applied').textContent = money(m.paid);
    $('gap').textContent = money(Math.abs(m.gap));
    $('gapLabel').textContent = m.gap < 0 ? 'Short by' : m.gap > 0 ? 'Over by' : 'Balanced';
    $('nIssues').textContent = m.issues.length;
    $('nHeld').textContent = m.held.length;
    $('reset').disabled = !changes.size;
    const exclusions = ['Extra copy','Conflict','No order'].map((status,i) => {
      const group = m.held.filter(item => item.status === status);
      return !group.length ? '' : line(['Extra copy','Conflicting rows','Missing order'][i],money(-total(group,'amount')));
    });
    $('breakdown').innerHTML = '<dl>' + line('Payment export', money(m.raw)) + exclusions.join('')
       + line('Applied',money(m.paid),'strong') + line('Amount due',money(-m.due))
       + line('Difference',signed(m.gap),'strong') + '</dl>';
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(view === b.dataset.view)));
  }

  function register() {
    const held = view === 'held';
    const list = held ? model.held : view === 'orders' ? model.list : model.issues;
    const headers = held ? ['Payment','Order','Row','Amount','Reason'] : ['Order','Due','Applied','Gap','Status'];
    const head = headers.map(s=>'<span>'+s+'</span>').join('');
    const content = list.map(r => {
      const vals = held ? [r.tx, r.order, String(r.row), money(r.amount), r.status]
                        : [r.id,money(r.due),money(r.paid),signed(r.gap),r.status];
      const label = headers.map((h,i)=>h+' '+vals[i]).join(', ');
      return '<button type="button" class="item gridrow" aria-controls="slip" data-id="'+r.id+'" aria-pressed="'+(r.id===selection)+'" aria-label="'+label+'">'
        +vals.map((v,i)=>'<span>'+(i===4?badge(v):v)+'</span>').join('')+'<span class="arrow" aria-hidden="true">›</span></button>';
    }).join('');
    $('rows').innerHTML = content ? '<div class="gridrow cols" aria-hidden="true">'+head+'</div>'+content :
      '<div class="empty"><strong>All twelve orders match.</strong><p>There are still '+model.held.length+' payment rows set aside.</p><button class="textBtn" data-open="held">Check those rows →</button></div>';
    $('rows').className = held ? 'held' : 'orders';
    let note = held ? '<b>'+money(model.excluded)+'</b> excluded from the payment total. Every original row stays visible in Excel.'
      : view === 'issues' ? '<b>'+(model.list.length-model.issues.length)+' of 12</b> orders match. ' +
        (model.issues.length ? 'Check each gap before changing any records.' : 'Review the excluded payments separately.')
      : 'Trace two installments on <b>BK-408</b> or a full refund on <b>BK-406</b>.';
    $('hint').innerHTML = '<span class="info" aria-hidden="true">i</span><span>'+note+'</span>';
  }
  const trial = {
    'BK-404':['The export shows $79 against an $89 order. Check the original receipt before treating the $10 as unpaid.', 'Try an $89 payment', 'The payment is now $89. The $10 shortfall has disappeared.'],
    'BK-405':['The export shows $60 for an order of $49.95. Check whether the extra $10.05 belongs here.', 'Try a $49.95 payment', 'At $49.95 the payment matches this order exactly.'],
    'BK-407':['No row carries this order ID. An unrelated $39 payment is set aside. There’s no evidence it belongs here.', 'Try adding a $32 payment', 'A new fictional payment brings this order into balance. The $39 is still separate.'],
    conflict:['The second copy has the same ID, order and amount. Count it just once, even though the letter case differs.', 'Change the copy to $68', 'The two amounts disagree. Both rows are held until someone verifies the source. That leaves BK-403 without a payment.']
  };
  function receipt() {
    const selected = model.held.find(x => x.id === selection) || model.list.find(x => x.id === selection);
    if (!selected) return;
    const r = selected, held = Boolean(r.tx);
    let title = held ? r.tx : r.id, info, fields, action;
    if (held) {
      fields = line('Order',r.order)+line('Export row',String(r.row))+line('Set aside',money(r.amount),'strong');
      if (r.tx === 'TX-9104') {
        fields = line('Row 16',money(model.records[3].amount))+line('Row 17',money(model.records[4].amount))
          +line('Set aside',money(total(model.held.filter(p=>p.tx===r.tx),'amount')),'strong');
        info = 'Both rows refer to BK-403.';
        action = 'conflict';
      } else {
        info = 'There’s no BK-480 in the order file. Keep this $39 separate while you check for a missing order or a mistyped ID.';
      }
    } else {
      fields = line('Sale',money(r.sale)) + (r.refund ? line('Expected refund',money(-r.refund)) : '')
        + (r.refund ? line('Due',money(r.due),'strong') : '')
        + (r.entries.map(e=>line(e.tx, money(e.amount))).join('') || line('Applied',money(0)))
        + line('Gap', signed(r.gap),'strong');
      if (trial[r.id]) action = r.id;
      else if (r.id === 'BK-403') {
        action = 'conflict';
        info = 'Check payment TX-9104 on rows 16 and 17.';
      } else if (r.refund) info = r.due ? 'The negative row returns the expected refund. The remaining payment covers the net amount due.' : 'The $75 refund reverses the entire sale. Both rows are present and the amount due is zero.';
      else if (r.entries.length > 1) info = 'Two distinct payments cover this order. Each has its own payment ID, so both count.';
      else if (r.id === 'BK-401') info = 'The payment says “ bk-401”. Ignoring the leading space and normalizing letters gives the same order ID.';
      else info = 'One payment covers the sale exactly. Its payment ID occurs only once.';
    }
    const changed = changes.has(action);
    const text = (info ? info+' ' : '') + (action ? trial[action][changed ? 2 : 0] : '');
    const next = model.issues.find(o => o.id !== selection);
    const shortcut = view === 'issues' && next && r.status === 'Matched' ? '<button type="button" class="textBtn more" data-next="'+next.id+'">Review '+next.id+' →</button>' : '';
    $('slip').innerHTML = '<div class="slipHead"><span class="eyebrow">'+(held?'Payment detail':'Order detail')+'</span>'+badge(r.status)+'</div>'
      +'<h2>'+title+'</h2><dl>'+fields+'</dl><p>'+text+'</p>'
      +(changed ? '<span class="running">Overall difference &nbsp; '+signed(model.gap)+'</span>' : '')
      +(action ? '<button type="button" id="try" data-change="'+action+'">'+(changed?'Undo this change':trial[action][1])+'<span aria-hidden="true">'+(changed?'↶':'→')+'</span></button>':'')
      +shortcut+'<button type="button" id="return" class="textBtn">↑ Back to the list</button>';
  }

  function update() {
    model = example(changes);
    figures();
    register();
    receipt();
  }
  function showView(name) {
    view = name;
    const options = name === 'held' ? model.held : name === 'orders' ? model.list : model.issues;
    if (!options.some(r=>r.id===selection)) selection = options[0]?.id || model.list[0].id;
    update();
  }
  function showRecord(id) {
    selection = id;
    register();
    receipt();
    const active = document.querySelector('[data-id][aria-pressed="true"]');
    if (small()) {
      $('slip').focus({preventScroll:true});
      $('slip').scrollIntoView({block:'nearest'});
    } else if (active) active.focus({preventScroll:true});
  }
  function announce(text) {
    $('announce').textContent = text+' '+$('gapLabel').textContent+' '+$('gap').textContent+'. '+model.issues.length+' orders to review.';
  }
  $('reset').addEventListener('click',()=>{
    changes.clear();
    view = 'issues'; selection = 'BK-404';
    $('math').open = false;
    update();
    announce('Example reset.');
    document.querySelector('[data-view="issues"]').focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (!$('math').contains(event.target)) $('math').open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('math').open) {
      $('math').open = false;
      $('math').querySelector('summary').focus();
    }
  });
  document.querySelector('.desk').addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.view || d.open) {
      showView(d.view || d.open);
      document.querySelector('[data-view="'+view+'"]').focus({preventScroll:true});
      announce(b.textContent.trim()+'.');
    } else if (d.id || d.next) {
      showRecord(d.id || d.next);
      announce(selection+' selected.');
    } else if (d.change) {
      if (changes.has(d.change)) changes.delete(d.change);
      else changes.add(d.change);
      if (d.change === 'conflict' && selection === 'row-16' && !changes.has('conflict')) selection='row-17';
      update();
      $('try').focus({preventScroll:true});
      announce('Example changed.');
    } else if (b.id === 'return') {
      const t = document.querySelector('[data-view="'+view+'"]');
      t.focus({preventScroll:true});
      t.scrollIntoView({block:'start'});
    }
  });
  update();
}
