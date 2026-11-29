'use strict';
const R = window.RADAR;

function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(new RegExp(String.fromCharCode(8212),'g'),'-'); }
function trim1(x){ const s=x.toFixed(1); return s.endsWith('.0')?s.slice(0,-2):s; }
function money(v){ if(v==null) return '-'; if(v>=1e9) return '$'+(v/1e9).toFixed(2)+'B'; if(v>=1e6) return '$'+trim1(v/1e6)+'M'; if(v>=1e3) return '$'+trim1(v/1e3)+'K'; return '$'+Math.round(v); }
function money1(v){ if(v==null) return '-'; if(v<1) return '$'+v.toFixed(2); if(v%1!==0) return '$'+v.toFixed(1); return '$'+Math.round(v); }
function pct1(v){ if(v==null) return '-'; return (v>=0?'+':'')+v.toFixed(1)+'%'; }
function pct(v){ if(v==null) return '-'; return v.toFixed(1)+'%'; }
function fmt2(v){ return v==null?'-':v.toFixed(2); }
function fmt3(v){ return v==null?'-':v.toFixed(3); }
function age(a, listed){ if(a==null||listed==null) return '-'; if(a>=365) return (a/365).toFixed(1)+'y'; if(a>=30) return Math.round(a/30)+'mo'; return a+'d'; }
function net(r){ const e=r.economics; if(!e) return '-'; return (e.net_usd>=0?'+$':'-$')+Math.abs(e.net_usd); }
function chainsShort(cs){ if(!cs||!cs.length) return '-'; return cs.length<=3?cs.join(', '):cs.slice(0,3).join(', ')+' +'+(cs.length-3); }
function spark(r){
  const pts=R.series[r.slug]; if(!pts||pts.length<2) return '';
  const mn=Math.min.apply(null,pts), mx=Math.max.apply(null,pts);
  const d=pts.map((v,i)=>{ const x=(i*76/29).toFixed(1); const y=(20-((v-mn)/(mx-mn||1))*18).toFixed(1); return x+','+y; }).join(' ');
  const col=r.change_7d!=null&&r.change_7d<0?'#f87171':'#2dd4bf';
  return '<svg width="76" height="22" viewBox="0 0 76 22" aria-hidden="true"><polyline points="'+d+'" fill="none" stroke="'+col+'" stroke-width="1.4"/></svg>';
}
function $(s){ return document.querySelector(s); }
function el(id){ return document.getElementById(id); }
function ruleByPrefix(prefix){ return R.backtest.rules.find((r)=>r.rule.indexOf(prefix)===0); }

function renderHeader(){
  const top=R.rows[0];
  const middle=R.rows.slice().sort((a,b)=>a.implied_value_usd-b.implied_value_usd)[Math.floor((R.rows.length-1)/2)];
  const hot=R.rows.filter((r)=>r.change_7d!=null&&r.change_7d>=20).length;
  el('meta').textContent='Snapshot '+R.as_of+' \u00b7 '+R.source+' \u00b7 floor '+money(R.floor_usd)+' \u00b7 model '+R.model_version;
  el('stats').innerHTML=
    '<div class="stat"><div class="stat-n">'+money(top.implied_value_usd)+'</div><div class="stat-l">top implied value - '+esc(top.name)+'</div></div>'+
    '<div class="stat"><div class="stat-n">'+money(middle.implied_value_usd)+'</div><div class="stat-l">median implied value</div></div>'+
    '<div class="stat"><div class="stat-n">'+R.board_size+'</div><div class="stat-l">protocols scored</div></div>'+
    '<div class="stat"><div class="stat-n">'+hot+'</div><div class="stat-l">heating up (7d &gt;= 20%)</div></div>';
  const heat=R.rows.filter((r)=>r.rank<=50&&r.change_7d!=null&&r.change_7d>=20).sort((a,b)=>b.change_7d-a.change_7d)[0];
  const young=R.rows.filter((r)=>r.rank<=20&&r.age_days!=null).sort((a,b)=>a.age_days-b.age_days)[0];
  el('picks').innerHTML=
    '<div class="pick"><span class="pick-label">TOP VALUE</span><a href="#/protocol/'+esc(top.slug)+'">'+esc(top.name)+'</a><span class="pick-why">'+money(top.implied_value_usd)+' implied \u00b7 '+money(top.tvl_usd)+' TVL</span></div>'+
    '<div class="pick"><span class="pick-label">HEATING UP</span><a href="#/protocol/'+esc(heat.slug)+'">'+esc(heat.name)+'</a><span class="pick-why">'+pct1(heat.change_7d)+' TVL in 7 days \u00b7 rank #'+heat.rank+'</span></div>'+
    '<div class="pick"><span class="pick-label">YOUNGEST IN THE TOP 20</span><a href="#/protocol/'+esc(young.slug)+'">'+esc(young.name)+'</a><span class="pick-why">tracked '+age(young.age_days,young.listed_at)+' \u00b7 rank #'+young.rank+'</span></div>';
}

function renderHero(){
  const tv=R.calibration.tilt_validation;
  el('modelstrip').innerHTML=
    '<span class="ms-label">HOW THIS BOARD IS PRICED</span>'+
    '<span class="ms-formula">implied = calibrate(TVL x category median x size tilt x growth x maturity x chain reach)</span>'+
    '<span class="ms-valid">Nested 5-fold, '+tv.peers+' live-token peers: calibration cut median APE from '+pct(tv.full_median_ape_sized_pct)+' to '+pct(tv.full_cal_median_ape_pct)+', trimmed mean from '+pct(tv.full_trimmed_mean_ape_sized_pct)+' to '+pct(tv.full_cal_trimmed_mean_ape_pct)+', and lifted within-2x from '+pct(tv.full_within2x_sized_pct)+' to '+pct(tv.full_cal_within2x_pct)+'; '+tv.full_cal_wins+' of '+tv.peers+' tokens priced closer than the flat median. This is a cross-sectional market-cap/TVL proxy check, not validation of token-launch prices. Full detail in The model.</span>';
}

function renderBacktestStrip(){
  const bt=R.backtest;
  const shipped=ruleByPrefix('full formula + calibration');
  const flat=ruleByPrefix('flat category median');
  el('backteststrip').innerHTML=
    '<span class="bt-label">BACKTEST - DID THIS MODEL PREDICT REALIZED VALUES?</span>'+
    '<span class="bt-text">On '+bt.t0+' this same model priced '+bt.peers+' live-token protocols from their TVL that day; by '+bt.t1+' their real market caps were known. Median error '+pct(shipped.median_ape_pct)+' for the shipped model, '+pct(flat.median_ape_pct)+' for the flat median. Within twice the realized value: '+pct(shipped.within2x_pct)+' shipped, '+pct(flat.within2x_pct)+' flat. The nested backtest, each fold\'s calibration fitted without that fold\'s peers, is median error '+pct(bt.nested_median_ape_pct)+'. Full table, including the carried-forward baseline, in The model.</span>';
}

function renderTickers(){
  const chains=R.chain_totals.slice(0,10).map((c)=>c.chain.toUpperCase()+' '+money(c.tvl_usd)+' TVL \u00b7 '+c.protocols+' protocols \u00b7 '+c.watchlist+' watchlist');
  const chainSeq=chains.join(' \u00a0|\u00a0 ');
  el('tick-top').textContent='SNAPSHOT '+R.as_of+' \u00a0|\u00a0 '+chainSeq+' \u00a0|\u00a0 '+chainSeq;
  const movers=R.rows.filter((r)=>r.change_7d!=null).sort((a,b)=>Math.abs(b.change_7d)-Math.abs(a.change_7d)).slice(0,10)
    .map((r)=>r.slug.toUpperCase()+' '+pct1(r.change_7d)+' 7d');
  const moverSeq=movers.join(' \u00a0|\u00a0 ');
  el('tick-bottom').textContent='TOP MOVERS 7D \u00a0|\u00a0 '+moverSeq+' \u00a0|\u00a0 '+moverSeq;
}

const state={view:'all',chain:'all',q:'',cat:'all',sort:'implied'};
function viewMatch(r){
  if(state.view==='watch') return R.watchlist_slugs.indexOf(r.slug)>=0;
  if(state.view==='hot') return r.change_7d!=null&&r.change_7d>=20;
  if(state.view==='early') return r.age_days!=null&&r.age_days<180;
  if(state.view==='new') return r.listed_at&&((new Date(R.as_of)-new Date(r.listed_at))/864e5)<=90;
  return true;
}
function sigBadges(r){
  const out=[];
  if(R.watchlist_slugs.indexOf(r.slug)>=0) out.push('<span class="badge watch">watchlist</span>');
  r.signals.forEach((s)=>{ out.push('<span class="badge">'+esc(s)+'</span>'); });
  return out.join('');
}
function rowHtml(r){
  const chgClass=r.change_7d==null?'':(r.change_7d<0?'down':'up');
  const e=r.economics;
  const netCell=e?'<span class="verdict '+e.verdict.toLowerCase()+'">'+e.verdict+'</span> '+net(r):'-';
  return '<tr><td class="num">'+r.rank+'</td><td><span class="name">'+esc(r.name)+'</span><span class="sub">'+esc(r.slug)+'</span></td><td>'+spark(r)+'</td><td>'+esc(r.category)+'</td><td>'+chainsShort(r.chains)+'</td><td class="num">'+money(r.tvl_usd)+'</td><td class="num '+chgClass+'">'+pct1(r.change_7d)+'</td><td>'+age(r.age_days,r.listed_at)+'</td><td class="num strong">'+money(r.implied_value_usd)+'</td><td class="num">'+netCell+'</td><td>'+sigBadges(r)+'</td><td><button class="farmbtn" data-slug="'+esc(r.slug)+'">Farm plan &gt;</button></td></tr>';
}
function renderBoard(){
  let rows=R.rows.filter(viewMatch);
  if(state.chain!=='all') rows=rows.filter((r)=>r.chains.indexOf(state.chain)>=0);
  if(state.cat!=='all') rows=rows.filter((r)=>r.category===state.cat);
  if(state.q) rows=rows.filter((r)=>r.name.toLowerCase().indexOf(state.q)>=0||r.slug.toLowerCase().indexOf(state.q)>=0);
  if(state.sort==='tvl') rows=rows.slice().sort((a,b)=>b.tvl_usd-a.tvl_usd);
  else if(state.sort==='growth') rows=rows.slice().sort((a,b)=>(b.change_7d==null?-1e9:b.change_7d)-(a.change_7d==null?-1e9:a.change_7d));
  else if(state.sort==='age') rows=rows.slice().sort((a,b)=>(a.age_days==null?1e9:a.age_days)-(b.age_days==null?1e9:b.age_days));
  else if(state.sort==='name') rows=rows.slice().sort((a,b)=>a.name.localeCompare(b.name));
  else rows=rows.slice().sort((a,b)=>b.implied_value_usd-a.implied_value_usd);
  el('rows').innerHTML=rows.map(rowHtml).join('');
  el('count').textContent=rows.length+' of '+R.board_size+' protocols - ranked by implied launch value';
  document.querySelectorAll('.farmbtn').forEach((b)=>{ b.addEventListener('click',()=>openDetail(b.getAttribute('data-slug'))); });
}
function renderControls(){
  const views=[['all','All'],['watch','Watchlist'],['hot','Heating up'],['early','Early'],['new','New pairs']];
  el('viewpills').innerHTML=views.map((v)=>'<button class="pill'+(state.view===v[0]?' active':'')+'" data-view="'+v[0]+'">'+v[1]+'</button>').join('');
  const topChains=R.chain_totals.slice(0,8).map((c)=>c.chain);
  el('chainpills').innerHTML='<button class="pill'+(state.chain==='all'?' active':'')+'" data-chain="all">All chains</button>'+topChains.map((c)=>'<button class="pill'+(state.chain===c?' active':'')+'" data-chain="'+esc(c)+'">'+esc(c)+'</button>').join('');
  const allChains=R.rows.reduce((acc,r)=>{ r.chains.forEach((c)=>{ if(acc.indexOf(c)<0) acc.push(c); }); return acc; },[]).sort();
  el('chain').innerHTML='<option value="all">All chains</option>'+allChains.map((c)=>'<option value="'+esc(c)+'"'+(state.chain===c?' selected':'')+'>'+esc(c)+'</option>').join('');
  const cats=R.rows.reduce((acc,r)=>{ if(acc.indexOf(r.category)<0) acc.push(r.category); return acc; },[]).sort();
  el('cat').innerHTML='<option value="all">All categories</option>'+cats.map((c)=>'<option value="'+esc(c)+'"'+(state.cat===c?' selected':'')+'>'+esc(c)+'</option>').join('');
  el('sort').innerHTML='<option value="implied">Implied value</option><option value="tvl">TVL</option><option value="growth">7-day growth</option><option value="age">Age</option><option value="name">Name A-Z</option>';
  el('sort').value=state.sort;
  document.querySelectorAll('#viewpills .pill').forEach((b)=>{ b.addEventListener('click',()=>{ state.view=b.getAttribute('data-view'); renderControls(); renderBoard(); }); });
  document.querySelectorAll('#chainpills .pill').forEach((b)=>{ b.addEventListener('click',()=>{ state.chain=b.getAttribute('data-chain'); renderControls(); renderBoard(); }); });
  el('chain').addEventListener('change',(e)=>{ state.chain=e.target.value; renderControls(); renderBoard(); });
  el('cat').addEventListener('change',(e)=>{ state.cat=e.target.value; renderBoard(); });
  el('sort').addEventListener('change',(e)=>{ state.sort=e.target.value; renderBoard(); });
  el('q').addEventListener('input',(e)=>{ state.q=e.target.value.trim().toLowerCase(); renderBoard(); });
}

function flowStats(r){
  const pts=R.series[r.slug]||[];
  let buys=0, sells=0;
  for(let i=1;i<pts.length;i++){ if(pts[i]>pts[i-1]) buys++; else if(pts[i]<pts[i-1]) sells++; }
  const netv=pts.length>=2?Math.abs(pts[pts.length-1]-pts[0]):0;
  return {buys:buys, sells:sells, net:netv};
}
function drawChart(r){
  const cv=el('dchart'); if(!cv) return;
  const dpr=window.devicePixelRatio||1;
  const w=cv.clientWidth||640, h=240;
  cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr);
  const ctx=cv.getContext('2d');
  ctx.scale(dpr,dpr);
  const pts=R.series[r.slug]||[];
  ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='#1d2634'; ctx.beginPath(); ctx.moveTo(0,h-24); ctx.lineTo(w,h-24); ctx.stroke();
  if(pts.length<2) return;
  const mn=Math.min.apply(null,pts), mx=Math.max.apply(null,pts);
  ctx.strokeStyle='#2dd4bf'; ctx.lineWidth=1.6; ctx.beginPath();
  pts.forEach((v,i)=>{ const x=8+(i/(pts.length-1))*(w-16); const y=(h-32)-((v-mn)/(mx-mn||1))*(h-48); if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); });
  ctx.stroke();
  ctx.fillStyle='#7e8ba1'; ctx.font='11px Inter, sans-serif';
  ctx.fillText(money(mx),8,14); ctx.fillText(money(mn),8,h-28);
  ctx.fillText('day -29',8,h-8); ctx.fillText('day 0',w-44,h-8);
}
function tradesPanelHtml(r){
  const pts=R.series[r.slug]||[];
  const tail=pts.slice(-10);
  let rows='';
  for(let i=0;i<tail.length;i++){
    const v=tail[i]; const prev=i===0?pts[pts.length-11]:tail[i-1];
    const step=v-prev; const buy=step>=0;
    rows+='<tr><td>day '+(i-9)+'</td><td class="num">'+money(v)+'</td><td class="num">'+(buy?'+':'')+money(Math.abs(step))+'</td><td>'+(buy?'BUY':'SELL')+'</td></tr>';
  }
  return '<table class="mini"><thead><tr><th>DAY</th><th>TVL</th><th>STEP</th><th>SIDE</th></tr></thead><tbody>'+rows+'</tbody></table><p class="fine">Modeled from the 30-point path above, illustrative only.</p>';
}
function positionsPanelHtml(r){
  const steps=r.farm_steps||[];
  const picked=[steps[0],steps[1],steps[4]].filter(Boolean);
  return picked.map((s)=>'<p class="step">'+esc(s)+'</p>').join('')+'<p class="fine">Full plan is under the Farm tab. The steps above are the first two and the hold step; the rest live there.</p>';
}
function holdersPanelHtml(r){
  return '<p>Holder counts are not in the snapshot. Holders is not one of the snapshot\'s 10 fields, so this panel stays empty rather than inventing a number.</p>';
}
function tradersPanelHtml(r){
  return '<p>Trader identities and volumes are not in the snapshot, so there is no top-trader table to show. The Trades tab shows only the modeled flow from the snapshot\'s 7-day change.</p>';
}
function farmPanelHtml(r){
  const e=r.economics;
  if(!e) return '<p>No farm economics for this row.</p>';
  const verdictLine=e.verdict==='FARM'?'Pays at the modeled value.':(e.verdict==='THIN'?'Pays only at twice the modeled value.':'Below a T-bill even at twice the modeled value.');
  const steps=(r.farm_steps||[]).map((s)=>{
    const ci=s.indexOf(' Cost: ');
    const head=ci>=0?s.slice(0,ci):s;
    const rest=ci>=0?s.slice(ci+7):'';
    const ti=rest.indexOf('. Time: ');
    const cost=ti>=0?rest.slice(0,ti):rest;
    const time=(ti>=0?rest.slice(ti+8):'').replace(/\.$/,'');
    return '<li>'+esc(head)+'<br><span class="ct">Cost: '+esc(cost)+' \u00b7 Time: '+esc(time)+'</span></li>';
  }).join('');
  return '<h3>Farm plan - seven steps</h3>'+
    '<div class="econ"><b>Farm economics - '+e.verdict+'</b>: one farmer is assumed to capture 0.001% of launch value. Cost '+money1(e.total_cost_usd)+' ('+money1(e.capital_usd)+' capital + '+money1(e.gas_usd)+' gas, '+e.tx_count+' transactions, '+e.hold_days+'-day hold) \u00b7 expected '+money(Math.round(r.implied_value_usd*0.00001))+' \u00b7 net '+net(r)+'. T-bill on the same capital over the hold: $'+e.tbill_usd.toFixed(2)+'. Breaks even at '+money(e.pays_from_usd)+' (a farmer must capture '+e.break_even_share_pct.toFixed(4).replace(/0+$/,'').replace(/\.$/,'')+'% to cover the cost). '+verdictLine+'</div>'+
    '<ol class="steps">'+steps+'</ol>'+
    '<p class="fine">Costs are the plan\'s own estimates in gas and capital for this protocol\'s own chain; they move with the chain. Never pay to claim: a real claim costs gas only, from the protocol\'s own page.</p>';
}
function modelPanelHtml(r){
  const m=r;
  const peers=R.calibration.category_basis.find((c)=>c.category===r.category);
  const peerRows=peers?peers.peers.slice().sort((a,b)=>a.ratio-b.ratio).map((p)=>'<tr><td><span class="name">'+esc(p.name)+'</span><span class="sub">'+esc(p.slug)+'</span></td><td class="num">'+money(p.tvl_usd)+'</td><td class="num">'+money(p.mcap_usd)+'</td><td class="num">'+p.ratio.toFixed(3)+'x</td></tr>').join(''):'';
  const tilt=R.calibration.tilt_validation.by_category.find((c)=>c.category===r.category);
  const tiltLine=tilt?('In '+r.category+' the tilt '+(tilt.median_ape_sized_pct<tilt.median_ape_flat_pct?'wins':'loses')+' the median-error comparison on '+tilt.peers+' live-token peer'+(tilt.peers===1?'':'s')+' ('+pct(tilt.median_ape_sized_pct)+' vs '+pct(tilt.median_ape_flat_pct)+' flat; '+tilt.sized_wins+' of '+tilt.peers+' priced closer). See the per-category table in The model.'):'';
  const multipleLine=peers&&peers.peers.length>=3?('the category multiple is the median market-cap/TVL of '+peers.peers.length+' live-token peers in this category.'):('the category multiple is the whole-market median (too few live-token peers in this category).');
  const basisLine=peers&&peers.peers.length>=3?('The category multiple is the median market-cap / TVL of these '+peers.peers.length+' live-token peers in '+r.category+'. Quartiles '+peers.q1.toFixed(3)+'x / '+peers.median.toFixed(3)+'x / '+peers.q3.toFixed(3)+'x (Q1 / median / Q3). Size tilt: one pooled fit on all '+R.calibration.power_law.peers+' live-token peers (slope '+R.calibration.power_law.slope.toFixed(2)+', damped '+R.calibration.power_law.slope_damped.toFixed(2)+', R2 '+R.calibration.power_law.r2.toFixed(2)+'), against the market\'s median live TVL of '+money(R.calibration.power_law.median_tvl_usd)+'. Per-category fits were tested and rejected - they lose to this fit on five of six validation checks.'):('Only '+peers.peers.length+' live-token peer'+(peers.peers.length===1?'':'s')+' in this category - too few for its own median - so the multiple borrows the whole-market median ('+R.calibration.market_median.toFixed(3)+'x). Quartiles '+peers.q1.toFixed(3)+'x / '+peers.median.toFixed(3)+'x / '+peers.q3.toFixed(3)+'x (Q1 / median / Q3). Size tilt: one pooled fit on all '+R.calibration.power_law.peers+' live-token peers (slope '+R.calibration.power_law.slope.toFixed(2)+', damped '+R.calibration.power_law.slope_damped.toFixed(2)+', R2 '+R.calibration.power_law.r2.toFixed(2)+'), against the market\'s median live TVL of '+money(R.calibration.power_law.median_tvl_usd)+'. Per-category fits were tested and rejected - they lose to this fit on five of six validation checks.');
  const base=r.tvl_usd*m.fitted_multiple;
  const shiftSign=m.calibration_shift_dex>=0?'+':'';
  const barPct=(r.implied_value_usd/R.rows[0].implied_value_usd*100).toFixed(1);
  return '<h3>How the value is built</h3>'+
    '<div class="breakdown">'+money(r.tvl_usd)+' TVL x '+fmt3(m.fitted_multiple)+' fitted multiple x '+fmt2(m.growth_multiplier)+' growth x '+fmt2(m.maturity_multiplier)+' maturity x '+fmt2(m.chain_multiplier)+' chains = '+money(m.raw_implied_value_usd)+' raw'+
    '<div class="bar" style="width:'+barPct+'%"></div>'+
    'Fitted '+fmt3(m.fitted_multiple)+'x = '+fmt3(m.category_multiple)+'x '+esc(r.category)+' median x '+fmt2(m.size_tilt)+' size tilt. The tilt is the pooled fit ('+m.size_tilt_basis+', R2 '+R.calibration.power_law.r2.toFixed(2)+'). Base '+money(base)+' \u00b7 '+multipleLine+
    '<div class="calibline">Calibration: '+money(m.raw_implied_value_usd)+' raw -&amp;gt; '+money(r.implied_value_usd)+' calibrated, a shift of '+shiftSign+m.calibration_shift_dex.toFixed(2)+' decades - a correction to the formula\'s spread, not a claim that the calibrated value is what the market would pay.</div></div>'+
    '<h3>Peer basis - the live tokens this multiple stands on</h3>'+
    '<p>'+basisLine+'</p>'+
    '<div class="tablewrap"><table><thead><tr><th>Peer</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">mcap / TVL</th></tr></thead><tbody>'+peerRows+'</tbody></table></div>'+
    '<p>'+tiltLine+'</p>';
}
function openDetail(slug){
  const r=R.rows.find((x)=>x.slug===slug); if(!r) return;
  const d=el('detail-body');
  const flow=flowStats(r);
  const tokenRows=[
    ['Token status','records no token'],
    ['Symbol','not in snapshot'],
    ['Holders','not in snapshot'],
    ['Total supply','not in snapshot'],
    ['Circulating supply','not in snapshot'],
    ['Fundraising','not in snapshot'],
    ['Tokenomics','not in snapshot'],
    ['Unlock schedule','not in snapshot'],
    ['Chains',r.chains.join(', ')],
    ['Category',r.category],
    ['Listed since',r.listed_at||'not in snapshot'],
    ['TVL',money(r.tvl_usd)],
    ['TVL change, 7 days',pct1(r.change_7d)],
    ['Implied value',money(r.implied_value_usd)]
  ];
  const tracked=r.listed_at?('tracked since '+r.listed_at+' ('+age(r.age_days,r.listed_at)+')'):'tracked since unknown';
  d.innerHTML=
    '<h2>'+esc(r.name)+'<br><span class="sub">#'+r.rank+' \u00b7 '+esc(r.slug)+'</span></h2>'+
    '<p>'+esc(r.category)+' \u00b7 '+esc(r.chains.join(', '))+' \u00b7 '+tracked+'. DefiLlama\'s record carries no token for this protocol - that is the record, not proof it has none.</p>'+
    '<div class="chartbox"><canvas id="dchart" aria-label="Modeled TVL path for '+esc(r.name)+'" width="640" height="240"></canvas><p class="chartnote"><b>MODELED PATH</b> - 30 points from the snapshot\'s 7-day change ('+pct1(r.change_7d)+'), seeded by the protocol slug, ending at today\'s TVL '+money(r.tvl_usd)+'. Illustrative, not market data: the snapshot holds one TVL per protocol, not a history.</p><p class="flow">Modeled flow: <b>'+flow.buys+' buys / '+flow.sells+' sells</b> across the 30 modeled points, net <b>'+money(flow.net)+'</b>. Up steps read as buys, down steps as sells; derived from the modeled path, not exchange data.</p></div>'+
    '<div class="tokenfile">'+tokenRows.map((t)=>{ const cls=t[1]==='records no token'?'ok':(t[1]==='not in snapshot'?'na':''); return '<div><span>'+t[0]+'</span><span class="'+cls+'">'+esc(t[1])+'</span></div>'; }).join('')+'</div>'+
    '<p class="fine">Token file: the sealed snapshot carries 10 fields per protocol. Fields marked "not in snapshot" are not in it, so the radar shows the gap instead of inventing a number.</p>'+
    '<div class="facts">'+
    '<div class="fact"><div class="fact-n">'+money(r.implied_value_usd)+'</div><div class="fact-l">implied launch value</div></div>'+
    '<div class="fact"><div class="fact-n">'+money(r.tvl_usd)+'</div><div class="fact-l">TVL</div></div>'+
    '<div class="fact"><div class="fact-n">'+pct1(r.change_7d)+'</div><div class="fact-l">TVL change, 7 days</div></div>'+
    '<div class="fact"><div class="fact-n">'+fmt3(r.fitted_multiple)+'x</div><div class="fact-l">fitted multiple</div></div>'+
    '<div class="fact"><div class="fact-n">'+fmt2(r.growth_multiplier)+'x</div><div class="fact-l">growth</div></div>'+
    '<div class="fact"><div class="fact-n">'+fmt2(r.maturity_multiplier)+'x</div><div class="fact-l">maturity</div></div>'+
    '<div class="fact"><div class="fact-n">'+fmt2(r.chain_multiplier)+'x</div><div class="fact-l">chain reach</div></div></div>'+
    '<div class="dtabs"><button data-dtab="trades" class="active">Trades</button><button data-dtab="positions">Positions</button><button data-dtab="holders">Holders</button><button data-dtab="traders">Top Traders</button><button data-dtab="farm">Farm</button><button data-dtab="model">Model</button></div>'+
    '<div class="dpanel active" id="dp-trades">'+tradesPanelHtml(r)+'</div>'+
    '<div class="dpanel" id="dp-positions">'+positionsPanelHtml(r)+'</div>'+
    '<div class="dpanel" id="dp-holders">'+holdersPanelHtml(r)+'</div>'+
    '<div class="dpanel" id="dp-traders">'+tradersPanelHtml(r)+'</div>'+
    '<div class="dpanel" id="dp-farm">'+farmPanelHtml(r)+'</div>'+
    '<div class="dpanel" id="dp-model">'+modelPanelHtml(r)+'</div>';
  el('detail').style.display='block';
  drawChart(r);
  d.querySelectorAll('[data-dtab]').forEach((b)=>{ b.addEventListener('click',()=>{ d.querySelectorAll('[data-dtab]').forEach((x)=>x.classList.toggle('active',x===b)); d.querySelectorAll('.dpanel').forEach((p)=>p.classList.toggle('active',p.id==='dp-'+b.getAttribute('data-dtab'))); }); });
  el('detail').scrollIntoView();
  history.replaceState(null,'','#/protocol/'+r.slug);
}
function closeDetail(){
  el('detail').style.display='none';
  history.replaceState(null,'',' ');
}

function renderLive(){
  const rows=R.live.slice().sort((a,b)=>(b.mcap_usd||0)-(a.mcap_usd||0));
  el('tab-live').innerHTML=
    '<h2>Live tokens - the market\'s own values</h2>'+
    '<p>These protocols already trade, so the board does not rank them. Their market-cap-to-TVL ratios are what the model learns from: the median ratio per category sets each pre-token multiple.</p>'+
    '<table class="mini"><thead><tr><th>PROTOCOL</th><th>CATEGORY</th><th>TVL</th><th>MARKET CAP</th><th>MCAP / TVL</th><th>7D</th></tr></thead><tbody>'+
    rows.map((r)=>'<tr><td><span class="name">'+esc(r.name)+'</span><span class="sub">'+esc(r.slug)+'</span></td><td>'+esc(r.category)+'</td><td class="num">'+money(r.tvl_usd)+'</td><td class="num">'+money(r.mcap_usd)+'</td><td class="num">'+(r.ratio==null?'-':r.ratio.toFixed(3)+'x')+'</td><td class="num '+(r.change_7d==null?'':(r.change_7d<0?'down':'up'))+'">'+pct1(r.change_7d)+'</td></tr>').join('')+
    '</tbody></table>';
}
function renderNews(){
  el('tab-news').innerHTML=
    '<h2>Radar news - only what the snapshot says</h2>'+
    '<p>Every item comes from the sealed snapshot\'s own facts or the radar\'s own records. Each item names its source and the snapshot date.</p>'+
    '<div id="newslist">'+R.news.map((n)=>'<article class="newsitem"><h3>'+esc(n.title)+'</h3><p>'+esc(n.body)+'</p><span class="newssrc">Source: '+esc(n.source)+' \u00b7 '+esc(n.date)+'</span></article>').join('')+'</div>';
}
function heldoutWithin(key){ const hp=R.calibration.tilt_validation.heldout_pairs; return hp.filter((p)=>Math.abs(Math.log10(p[key]/p.actual))<=Math.log10(2)).length; }
function tickMoney(v){ if(v>=1e9){ const s=(v/1e9).toFixed(2); return '$'+(s.endsWith('.00')?s.slice(0,-3):s)+'B'; } return money(v); }
function avpPlot(){
  const hp=R.calibration.tilt_validation.heldout_pairs;
  const x=(v)=>64+(Math.log10(v)-4)*100;
  const y=(v)=>388-(Math.log10(v)-4)*62.333;
  const rawCircles=hp.map((p)=>'<circle class="avp-raw" cx="'+x(p.actual).toFixed(1)+'" cy="'+y(p.raw).toFixed(1)+'" r="3.2"/>').join('');
  const calCircles=hp.map((p)=>'<circle class="avp-cal" cx="'+x(p.actual).toFixed(1)+'" cy="'+y(p.calibrated).toFixed(1)+'" r="3.2"/>').join('');
  const ticks=[1e4,1e5,1e6,1e7,1e8,1e9,1e10];
  const grid=ticks.map((t)=>'<line x1="'+x(t)+'" y1="388" x2="'+x(t)+'" y2="68" class="avp-grid"/><text x="'+x(t)+'" y="404" class="avp-tick" text-anchor="middle">'+tickMoney(t)+'</text><line x1="64" y1="'+y(t)+'" x2="664" y2="'+y(t)+'" class="avp-grid"/><text x="58" y="'+(y(t)+4).toFixed(1)+'" class="avp-tick" text-anchor="end">'+tickMoney(t)+'</text>').join('');
  return '<svg viewBox="0 0 680 440" class="avp" role="img" aria-label="Actual versus predicted market cap">'+grid+
    '<line x1="64" y1="388" x2="664" y2="76" class="avp-diag"/><line x1="64" y1="350.4" x2="664" y2="38.4" class="avp-dash"/><line x1="64" y1="425.6" x2="664" y2="113.6" class="avp-dash"/>'+
    rawCircles+calCircles+
    '<text x="340.0" y="432.0" class="avp-label">true market cap (log scale)</text>'+
    '<text x="14" y="220.0" class="avp-label avp-y-label" transform="rotate(-90 14 220.0)">predicted value (log scale)</text></svg>';
}
function sandboxHtml(){
  return '<div class="sandbox"><div class="sliders">'+
    '<div class="slider"><div class="sbl">Growth</div><input type="range" id="sb-growth" min="0" max="1.5" step="0.05" value="0.6"><div class="sbv" id="sb-growth-v">0.60</div></div>'+
    '<div class="slider"><div class="sbl">Maturity</div><input type="range" id="sb-maturity" min="0" max="0.6" step="0.02" value="0.3"><div class="sbv" id="sb-maturity-v">0.30</div></div>'+
    '<div class="slider"><div class="sbl">Tilt strength</div><input type="range" id="sb-tilt" min="0" max="1.5" step="0.05" value="1"><div class="sbv" id="sb-tilt-v">1.00</div></div>'+
    '<div class="slider"><div class="sbl">Multiple cap</div><input type="range" id="sb-cap" min="0.2" max="2" step="0.05" value="1"><div class="sbv" id="sb-cap-v">1.00</div></div>'+
    '<div class="slider"><div class="sbl">Calibration</div><input type="range" id="sb-cal" min="0" max="1.5" step="0.05" value="1"><div class="sbv" id="sb-cal-v">1.00</div></div></div>'+
    '<div class="sb-top" id="sb-top"></div></div>';
}
function sandboxRun(){
  const gw=parseFloat(el('sb-growth').value), mw=parseFloat(el('sb-maturity').value), tw=parseFloat(el('sb-tilt').value), cap=parseFloat(el('sb-cap').value), cw=parseFloat(el('sb-cal').value);
  el('sb-growth-v').textContent=gw.toFixed(2); el('sb-maturity-v').textContent=mw.toFixed(2); el('sb-tilt-v').textContent=tw.toFixed(2); el('sb-cap-v').textContent=cap.toFixed(2); el('sb-cal-v').textContent=cw.toFixed(2);
  const scored=R.rows.map((r)=>{
    const m=r;
    const fitted=Math.min(m.category_multiple*(1+(m.size_tilt-1)*tw),cap);
    const growth=1+(Math.max(-50,Math.min(100,r.change_7d==null?0:r.change_7d))/100)*gw;
    const maturity=0.70+Math.min(r.age_days==null?365:r.age_days,1095)/1095*mw;
    const raw=r.tvl_usd*fitted*growth*maturity*m.chain_multiplier;
    const value=raw*Math.pow(10,r.calibration_shift_dex*cw);
    return {r:r,value:value};
  }).sort((a,b)=>b.value-a.value).slice(0,10);
  el('sb-top').innerHTML=scored.map((s,i)=>'<div>#'+(i+1)+' '+esc(s.r.name)+' - '+money(s.value)+' (published rank '+s.r.rank+')</div>').join('');
}
function renderModel(){
  const tv=R.calibration.tilt_validation;
  const bt=R.backtest;
  const cal=R.calibration.calibration;
  const cr=R.calibration.calibration_report;
  const pl=R.calibration.power_law;
  const shipped=ruleByPrefix('full formula + calibration');
  const flat=ruleByPrefix('flat category median');
  const persist=ruleByPrefix('persistence');
  const btVerdict=(c)=>{ if(c.median_ape_shipped_pct<c.median_ape_flat_pct&&c.median_ape_shipped_pct<c.median_ape_persistence_pct) return 'shipped wins'; if(c.median_ape_shipped_pct<c.median_ape_flat_pct) return 'beats flat, loses to persistence'; return 'shipped loses'; };
  const btRows=bt.rules.map((r)=>'<tr><td>'+esc(r.rule)+'</td><td class="num">'+pct(r.median_ape_pct)+'</td><td class="num">'+pct(r.trimmed_mean_ape_pct)+'</td><td class="num">'+r.wins+' / '+r.peers+'</td><td class="num">'+r.spearman.toFixed(3)+'</td><td class="num">'+r.log_mae.toFixed(3)+'</td><td class="num">'+pct(r.within2x_pct)+'</td></tr>').join('');
  const btCatRows=bt.by_category.map((c)=>'<tr><td>'+esc(c.category)+'</td><td class="num">'+c.peers+'</td><td class="num">'+pct(c.median_ape_shipped_pct)+'</td><td class="num">'+pct(c.median_ape_flat_pct)+'</td><td class="num">'+pct(c.median_ape_persistence_pct)+'</td><td class="num">'+c.shipped_wins+' / '+c.peers+'</td><td>'+btVerdict(c)+'</td></tr>').join('');
  const movedRows=cr.most_shrunk.map((m)=>'<tr><td><span class="name">'+esc(m.name)+'</span><span class="sub">'+esc(m.slug)+'</span></td><td class="num">'+money(m.raw_implied_value_usd)+'</td><td class="num">'+money(m.calibrated_implied_value_usd)+'</td><td class="num">'+(m.shift_dex>=0?'+':'')+m.shift_dex.toFixed(2)+' dex</td></tr>').join('');
  const catRows=R.calibration.categories.map((c)=>'<tr><td>'+esc(c.category)+'</td><td class="num">'+c.multiple.toFixed(3)+'x</td><td class="num">'+c.peers+'</td><td>'+(c.fallback?'whole-market median (too few peers)':'median of live peers')+'</td></tr>').join('');
  const candRows=tv.candidates.map((c)=>'<tr><td>'+esc(c.candidate)+'</td><td class="num">'+pct(c.median_ape_pct)+'</td><td class="num">'+pct(c.trimmed_mean_ape_pct)+'</td><td class="num">'+c.wins+' / '+c.peers+'</td><td class="num">'+c.spearman.toFixed(2)+'</td><td class="num">'+c.log_mae.toFixed(3)+'</td><td class="num">'+pct(c.within2x_pct)+'</td></tr>').join('');
  const tiltRows=tv.by_category.map((c)=>'<tr><td>'+esc(c.category)+'</td><td class="num">'+c.peers+'</td><td class="num">'+pct(c.median_ape_flat_pct)+'</td><td class="num">'+pct(c.median_ape_sized_pct)+'</td><td class="num">'+c.sized_wins+' / '+c.peers+'</td><td>'+(c.median_ape_sized_pct<c.median_ape_flat_pct?'tilt wins':'tilt loses')+'</td></tr>').join('');
  el('tab-model').innerHTML=
    '<h2>The model - radar-9: one pooled tilt, a calibration, a backtest, and the held-out plot</h2>'+
    '<p>The version label is the radar\'s generation count: v2 was radar-3, v3 radar-4, v4 radar-5, v5 radar-6, v6 radar-7. This version, radar-9, changes nothing in the model, only the terminal that presents it: same pooled tilt, same calibration layer, same full formula, same backtest, same board. New here is a farm-economics verdict per row: net dollars and FARM / THIN / SKIP, from the row\'s own implied value and farm-plan cost.</p>'+
    '<p class="formula">implied = calibrate(TVL x fitted multiple x growth x maturity x chain reach), where fitted multiple = category multiple x size tilt</p>'+
    '<ul class="bullets">'+
    '<li><b>Category multiple</b> - median market-cap / TVL of the live-token protocols in the same category (3+ peers), else the whole-market median; clamped to 0.02-1.00.</li>'+
    '<li><b>Size tilt</b> - one pooled fit, not one per category. Log(market cap) regressed on log(TVL) over all live-token protocols at once (CEX excluded); the tilt is 1 at the market\'s median live TVL and is applied at half the fitted strength, clamped to 0.50-1.50, because the fit is weak and a full-strength tilt would price the giants far below their own category\'s peers, an extrapolation, not a measurement.</li>'+
    '<li><b>Growth</b> - 1 + clamp(7-day TVL change, -50%, +100%) x '+R.model.growth_weight.toFixed(1)+'.</li>'+
    '<li><b>Maturity</b> - 0.70 + min(age, '+R.model.maturity_days+' days) / '+R.model.maturity_days+' x '+R.model.maturity_range.toFixed(2)+'; unknown age counts as '+R.model.unknown_age_days+' days.</li>'+
    '<li><b>Chain reach</b> - 1 + min(chains - 1, '+R.model.chain_max_extra+') x '+R.model.chain_step.toFixed(2)+'.</li>'+
    '<li><b>Calibration</b> - out-of-fold shrinkage on the full formula. The raw formula\'s errors are worst in the tails, so a winsorized log-space line, fitted only on out-of-fold predictions of the live peers, maps log(raw) to log(calibrated) and compresses its extremes. It improves five of six nested-validation metrics; it does not establish that calibrated values are launch prices. The shift for any one protocol is capped at +-'+cal.shift_cap_dex.toFixed(2)+' decades (about 5.6x).</li></ul>'+
    '<p>The tilt, checked on six metrics: one pooled regression of log(market cap) on log(TVL) over '+tv.peers+' live peers (slope '+pl.slope.toFixed(2)+', R2 '+pl.r2.toFixed(2)+', reference TVL '+money(pl.median_tvl_usd)+'). A 5-fold check prices each held-out token two ways: the pooled tilt\'s median error is '+pct(tv.median_ape_sized_pct)+' against '+pct(tv.median_ape_flat_pct)+' flat, log error '+tv.log_mae_sized.toFixed(3)+' against '+tv.log_mae_flat.toFixed(3)+', Spearman '+tv.spearman_sized.toFixed(2)+' against '+tv.spearman_flat.toFixed(2)+' flat. It prices '+tv.sized_wins+' of '+tv.peers+' tokens closer, '+pct(tv.within2x_sized_pct)+' within twice their true value (flat: '+pct(tv.within2x_flat_pct)+'). The full formula is checked the same way: median error '+pct(tv.full_median_ape_sized_pct)+' vs '+pct(tv.full_median_ape_flat_pct)+' flat, trimmed mean '+pct(tv.full_trimmed_mean_ape_sized_pct)+' vs '+pct(tv.full_trimmed_mean_ape_flat_pct)+', log error '+tv.full_log_mae_sized.toFixed(3)+' vs '+tv.full_log_mae_flat.toFixed(3)+'. Pricing from TVL alone is very noisy either way; the tilt is a small, measured edge, so it is applied at half strength and clamped.</p>'+
    '<p>The calibration: a winsorized log-space line fitted on the out-of-fold full-formula predictions of '+tv.peers+' live peers - log(calibrated) = '+cal.slope.toFixed(3)+' x log(raw) + '+cal.intercept.toFixed(3)+' (R2 '+cal.r2.toFixed(2)+'), training predictions clipped to ['+cal.winsor_lo.toFixed(2)+', '+cal.winsor_hi.toFixed(2)+'] in log10, every row\'s shift capped at +-'+cal.shift_cap_dex.toFixed(2)+' decades. Nested 5-fold: median error '+pct(tv.full_cal_median_ape_pct)+' vs '+pct(tv.full_median_ape_sized_pct)+' uncalibrated, trimmed mean '+pct(tv.full_cal_trimmed_mean_ape_pct)+' vs '+pct(tv.full_trimmed_mean_ape_sized_pct)+', log error '+tv.full_cal_log_mae.toFixed(3)+' vs '+tv.full_log_mae_sized.toFixed(3)+', within 2x '+pct(tv.full_cal_within2x_pct)+' vs '+pct(tv.full_within2x_sized_pct)+'.</p>'+
    '<p>Why one pooled fit: per-category fits were run and rejected, with 5 to 15 live peers per category they lose to the pooled fit on five of six validation checks. The within-category slope ties the pooled fit, so it stays out for no gain.</p>'+
    '<p>No protocol name is special-cased. The calibration table below is recomputed from whatever snapshot the program is handed, so the radar keeps working on protocols that do not exist yet.</p>'+
    '<h3>Actual vs predicted - the held-out tokens, on a log scale</h3>'+
    '<p>Each dot is one held-out live token: the full formula\'s price (amber, open) and its nested-calibrated price (green, filled) against the token\'s true market cap. '+tv.peers+' pairs. Spearman against the true caps: raw '+tv.full_spearman_sized.toFixed(3)+', calibrated '+tv.full_cal_spearman.toFixed(3)+'. Within twice the true value: raw '+heldoutWithin('raw')+' of '+tv.peers+' ('+pct(tv.full_within2x_sized_pct)+'), calibrated '+heldoutWithin('calibrated')+' of '+tv.peers+' ('+pct(tv.full_cal_within2x_pct)+'). Points below the 1:1 line are overestimates; the dashed lines are 2x either way. The pairs are in the generated data.js payload, so the plot is the validation\'s own data, not a drawing.</p>'+
    '<div class="avpwrap" id="avp-plot">'+avpPlot()+'<p class="avp-legend"><span class="avp-key avp-key-raw">o</span> raw full formula - Spearman '+tv.full_spearman_sized.toFixed(3)+', '+heldoutWithin('raw')+' of '+tv.peers+' within 2x &nbsp; <span class="avp-key avp-key-cal">\u25cf</span> nested-calibrated - Spearman '+tv.full_cal_spearman.toFixed(3)+', '+heldoutWithin('calibrated')+' of '+tv.peers+' within 2x</p></div>'+
    '<h3>Backtest - the model priced real tokens 30 days ago; here is what happened</h3>'+
    '<p>Every validation above is cross-sectional: it prices a live token today and compares it with today\'s market cap. It never asks whether the model predicts what a value <em>becomes</em>. The backtest asks exactly that. On '+bt.t0+' the shipped model, every piece fitted on '+bt.t0+' data only, priced '+bt.peers+' live-token protocols from their TVL on that day. By '+bt.t1+' their realized market caps were known. Two baselines: the flat category median as of '+bt.t0+', and persistence, each token\'s own market cap on '+bt.t0+' carried forward unchanged. A model that cannot beat persistence on levels is a ranker, not a forecaster; the table says which this one is. TVL history: DeFiLlama daily TVL per protocol. Market-cap history: CoinGecko daily market cap per token. '+bt.excluded.length+' peers were excluded for missing history ('+bt.excluded.map((e)=>e.slug).join(', ')+'); none were dropped for scoring badly.</p>'+
    '<p>Backtest: median error '+pct(shipped.median_ape_pct)+' for the shipped model, '+pct(flat.median_ape_pct)+' for the flat median, '+pct(persist.median_ape_pct)+' for persistence. Within twice the realized value: '+pct(shipped.within2x_pct)+' shipped, '+pct(flat.within2x_pct)+' flat, '+pct(persist.within2x_pct)+' persistence. Spearman against realized caps: '+shipped.spearman.toFixed(3)+' shipped, '+flat.spearman.toFixed(3)+' flat, '+persist.spearman.toFixed(3)+' persistence. The nested backtest, each fold\'s calibration fitted without that fold\'s peers, is median error '+pct(bt.nested_median_ape_pct)+', trimmed mean '+pct(bt.nested_trimmed_mean_ape_pct)+', '+bt.nested_wins+' of '+bt.peers+' priced closer than flat, Spearman '+bt.nested_spearman.toFixed(3)+', log error '+bt.nested_log_mae.toFixed(3)+', within 2x '+pct(bt.nested_within2x_pct)+'.</p>'+
    '<table class="mini"><thead><tr><th>RULE (PRICED '+bt.t0+', SCORED '+bt.t1+')</th><th>MEDIAN ERROR</th><th>TRIMMED MEAN</th><th>WINS / '+bt.peers+'</th><th>SPEARMAN</th><th>LOG ERROR</th><th>WITHIN 2X</th></tr></thead><tbody>'+btRows+'</tbody></table>'+
    '<h3>Backtest by category - where the model beat persistence, and where it did not</h3>'+
    '<p>Median error against realized values per category. Categories with fewer than 3 peers fold into "Other (n &lt; 3)".</p>'+
    '<table class="mini"><thead><tr><th>CATEGORY</th><th>PEERS</th><th>MEDIAN ERROR, SHIPPED</th><th>MEDIAN ERROR, FLAT</th><th>MEDIAN ERROR, PERSISTENCE</th><th>SHIPPED WINS</th><th>VERDICT</th></tr></thead><tbody>'+btCatRows+'</tbody></table>'+
    '<h3>Calibration - what the shrinkage did</h3>'+
    '<p>Out-of-fold predictions of the live peers, before and after the map.</p>'+
    '<table class="mini"><thead><tr><th>OUT-OF-FOLD, LIVE PEERS</th><th>LOG ERROR</th><th>MEDIAN ERROR</th><th>TRIMMED MEAN</th></tr></thead><tbody>'+
    '<tr><td>Before calibration (raw full formula)</td><td class="num">'+cr.oof_log_mae_before.toFixed(3)+'</td><td class="num">'+pct(cr.oof_median_ape_before_pct)+'</td><td class="num">'+pct(cr.oof_trimmed_mean_ape_before_pct)+'</td></tr>'+
    '<tr><td>After calibration (fitted view - same predictions the map was fitted on)</td><td class="num">'+cr.oof_log_mae_after.toFixed(3)+'</td><td class="num">'+pct(cr.oof_median_ape_after_pct)+'</td><td class="num">'+pct(cr.oof_trimmed_mean_ape_after_pct)+'</td></tr></tbody></table>'+
    '<h3>Most moved by the calibration - where the shrinkage bit hardest</h3>'+
    '<p>The ten board rows the calibration moved the farthest. The shift is capped at +-'+cal.shift_cap_dex.toFixed(2)+' decades.</p>'+
    '<table class="mini"><thead><tr><th>PROTOCOL</th><th>RAW VALUE</th><th>CALIBRATED VALUE</th><th>SHIFT (DECADES)</th></tr></thead><tbody>'+movedRows+'</tbody></table>'+
    '<h3>Calibration - market-cap / TVL by category</h3>'+
    '<table class="mini"><thead><tr><th>CATEGORY</th><th>MULTIPLE</th><th>LIVE PEERS</th><th>SOURCE</th></tr></thead><tbody>'+catRows+'</tbody></table>'+
    '<h3>What was tested - six pricing rules, same five folds, six checks each</h3>'+
    '<p>Each held-out live token is priced six ways, each fold fitting the rule exactly as the board fits it. Wins count against the flat category median for every rule.</p>'+
    '<table class="mini"><thead><tr><th>RULE</th><th>MEDIAN ERROR</th><th>TRIMMED MEAN</th><th>WINS / '+tv.peers+'</th><th>SPEARMAN</th><th>LOG ERROR</th><th>WITHIN 2X</th></tr></thead><tbody>'+candRows+'</tbody></table>'+
    '<h3>Where the tilt wins and loses - by category</h3>'+
    '<p>Median error per category, flat median vs pooled tilt. A category the tilt loses in is named here.</p>'+
    '<table class="mini"><thead><tr><th>CATEGORY</th><th>PEERS</th><th>MEDIAN ERROR, FLAT</th><th>MEDIAN ERROR, TILT</th><th>TILT WINS</th><th>VERDICT</th></tr></thead><tbody>'+tiltRows+'</tbody></table>'+
    '<h3>Sandbox - move the dials, watch the board re-rank</h3>'+
    '<p>Change a weight and the top 10 re-ranks live. The board always shows the published model; this is the reader\'s what-if. Tilt 1 is the published half-strength tilt, 0 is no tilt. Calibration 1 is the published map, 0 is the raw formula.</p>'+
    sandboxHtml();
  ['sb-growth','sb-maturity','sb-tilt','sb-cap','sb-cal'].forEach((id)=>{ el(id).addEventListener('input',sandboxRun); });
  sandboxRun();
}

function switchTab(tab){
  document.querySelectorAll('[data-tab]').forEach((b)=>b.classList.toggle('active',b.getAttribute('data-tab')===tab));
  el('tab-board').classList.toggle('active',tab==='board');
  el('tab-live').classList.toggle('active',tab==='live');
  el('tab-model').classList.toggle('active',tab==='model');
  el('tab-news').classList.toggle('active',tab==='news');
  if(tab==='live') renderLive();
  if(tab==='model') renderModel();
  if(tab==='news') renderNews();
  closeDetail();
}
function init(){
  renderHeader();
  renderHero();
  renderBacktestStrip();
  renderTickers();
  renderControls();
  renderBoard();
  el('src').textContent=R.source+' (as of '+R.as_of+')';
  document.querySelectorAll('[data-tab]').forEach((b)=>{ b.addEventListener('click',()=>switchTab(b.getAttribute('data-tab'))); });
  el('detail-close').addEventListener('click',closeDetail);
  const m=location.hash.match(/#\/protocol\/([a-z0-9-]+)/);
  if(m) openDetail(m[1]);
  window.addEventListener('hashchange',()=>{ const mm=location.hash.match(/#\/protocol\/([a-z0-9-]+)/); if(mm) openDetail(mm[1]); else closeDetail(); });
}
document.addEventListener('DOMContentLoaded',init);
