'use strict';
const unitScale={g:1,kg:1000,lb:453.59237,oz:28.349523125,ml:1,L:1000};
const priceColumns=['CAD','USD','GBP','EUR','AUD'];
function localDate(zone,now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(v=>[v.type,v.value]));
 return [parts.year,parts.month,parts.day].join('-');
}
function inDate(s,today){return s.from<=today && today<=s.to}
function priceLine(key,amount,d,market,foods){
 const [name,unit,pack]=foods[key], size=d?d.qty*unitScale[d.unit]:pack;
 const idx=priceColumns.indexOf(market.currency), sale=d?d.sale:idx<0?null:foods[key][5+idx],regular=d?d.regular:sale;
 const count=d?.loose?amount/size:Math.ceil(amount/size-1e-10);
 const over=count>(d?.limit??Infinity);
 const total=(price,mult)=>price==null?null:price*mult;
 const checkout=over?null:total(sale,count), before=total(regular,count);
 return {key,amount,d,name,unit,size,sale,regular,count,over,checkout,before,left:Math.max(0,size*count-amount),
  used:over?null:total(sale,amount/size),usual:total(regular,amount/size)};
}
function totals(lines){
 const sum=key=>lines.some(l=>l[key]==null)?null:lines.reduce((n,l)=>n+l[key],0);
 const used=sum('used'),usual=sum('usual'),checkout=sum('checkout'),before=sum('before');
 return {used,usual,checkout,before,saved:used==null||usual==null?null:usual-used,billSaved:checkout==null||before==null?null:before-checkout};
}
if(typeof module!=='undefined')module.exports={localDate,inDate,priceLine,totals};
if(typeof document!=='undefined'){
const $=id=>document.getElementById(id), panel=$('panel');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opt=(v,name,sel='')=>'<option value="'+esc(v)+'" '+(v===sel?'selected':'')+'>'+esc(name)+'</option>';
const action=(act,text,i='',cls='')=>'<button data-act="'+act+'" data-i="'+esc(i)+'" class="'+cls+'">'+text+'</button>';
const ext=(url,label)=>/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>':'';
const fmt=n=>Number(n.toFixed(1)), when=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',timeZone:'UTC'});
const shoppingKey='flyer-fork-v1';
let markets=[],market,city,people=4,today,plan=[],mine=[],pantry=[],offers=[],all=[],loadFailed=false,timer,current=null;
let cache={};try{cache=JSON.parse(localStorage.getItem(shoppingKey)||'{}')||{}}catch{}
const money=n=>n==null?'—':new Intl.NumberFormat('en-CA',{currency:market.currency,style:'currency',currencyDisplay:'narrowSymbol'}).format(n);
const unitText=l=>l.d?fmt(l.d.qty)+' '+l.d.unit:fmt(l.size)+' '+l.unit;
const qty=l=>fmt(l.amount)+' '+l.unit;
const tag=(s)=>'<span class="saving">'+s+'</span>';
const price=(total)=>total.used==null?'<strong>Price needed</strong>':'<span><b class="price">'+money(total.used/people)+'</b> <span class="per">/ serving</span></span>';
function storeCache(){
 cache.city=city;cache.people=people;cache[city]={plan,mine,pantry};
 try{localStorage.setItem(shoppingKey,JSON.stringify(cache))}catch{$('notice').textContent='Storage unavailable. Changes apply only to this visit.'}
}
function notify(msg){$('toast').textContent=msg;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',2700)}
const drawPic=(i,cls='')=>'<div class="photo '+cls+'" aria-label="'+esc(recipes[i][0])+'" role="img" style="--x:'+(i%3)*50+'%;--y:'+Math.floor(i/3)*50+'%;--offset:-27%"><div class="cover"></div></div>';
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
const dbTime=icon('M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0M12 7v5l3 2'),dbFire=icon('M12 2c1 5 8 6 8 13a8 8 0 0 1-16 0c0-3 1-5 4-8v5c4-3 4-6 4-10Z');
function meta(r){return '<div class="meta"><span>'+dbTime+r.time+' min</span><span>'+dbFire+'~'+r.cal+' kcal</span><span>'+r.protein+' g protein</span></div>'}
function applyCity(id){
 market=markets.find(m=>m.id===id)||markets[0];city=market.id;today=localDate(market.zone);
 $('checked').textContent='';$('city').value=city;const saved=cache[city]||{};plan=(saved.plan||[]).filter(i=>recipes[i]);mine=(saved.mine||[]).filter(m=>inDate(m,today));pantry=saved.pantry||[];
 $('store').value='';$('diet').value='';refreshDeals();storeCache();render();
}
function refreshDeals(){
 const pick=$('store').value;today=localDate(market.zone);
 mine=mine.filter(m=>inDate(m,today));
 const official=market.stores.flatMap(s=>s.offers.map(d=>({...d,store:s.name,address:s.address,source:d.source||s.source,from:d.from||s.from,to:d.to||s.to}))).filter(d=>inDate(d,today));
 offers=[...mine,...official.filter(d=>!mine.some(m=>m.key===d.key&&m.store===d.store))];
 const names=[...new Set(offers.map(d=>d.store))];
 $('store').innerHTML=opt('','All stores')+names.map(n=>opt(n,n,pick)).join('');$('store').disabled=!names.length;
}
function details(i,filter=''){
 const [name,time,type,parts,steps]=recipes[i];
 let cal=0,protein=0;
 const lines=Object.entries(parts).map(([key,n])=>{
  cal+=n*ingredients[key][3]/100;protein+=n*ingredients[key][4]/100;
  const found=offers.filter(d=>d.key===key&&(!filter||d.store===filter)).sort((a,b)=>a.sale/(a.qty*unitScale[a.unit])-b.sale/(b.qty*unitScale[b.unit]));
  const d=found.find(x=>!priceLine(key,n*people,x,market,ingredients).over)||found[0];
  return priceLine(key,n*people,d,market,ingredients);
 });
 const deals=lines.filter(l=>l.d);
 deals.sort((a,b)=>((b.usual??b.used)-b.used)-((a.usual??a.used)-a.used));
 return {i,name,time,type,parts,steps,cal:Math.round(cal),protein:Math.round(protein),lines,deals,...totals(lines)};
}
function saveText(r){return r.saved==null?'Check prices':r.saved>.004?'Save '+money(r.saved):'See costs'}
function badge(r){return r.deals.length?tag(r.saved==null?'Flyer price':saveText(r)):'<span class="saving">Estimate</span>'}
const selected=i=>plan.includes(i);
const listAction=i=>action('toggle',selected(i)?'✓ On my list':'+ My list',i,'ghost');
function summary(r){
 return (r.usual!=null&&r.saved>.004?(r.deals.some(l=>l.d.benchmark)?'Reference ':'Regular ')+money(r.usual)+' · ':'')+(r.used==null?'Complete prices below':money(r.used)+' for '+people);
}
function condition(r){
 const deadlines=r.deals.map(l=>l.d.to).sort();
 const card=r.deals.some(l=>l.d.note?.includes('Clubcard'))?' · Clubcard required':'';
 return (deadlines.length?' · Ends '+when(deadlines[0]).replace(' ','\u00a0'):'')+card;
}
function storeLine(r){
 let names=[...new Set(r.deals.map(l=>l.d.store))];
 return names.length===0?'Pantry estimate':names.length===1?esc(names[0]):names.length+' stores';
}
function render(){
 const filter=$('store').value, diet=$('diet').value, sort=$('sort').value;
 all=recipes.map((_,i)=>details(i,filter));
 const has=offers.length>0;
 let rows=all.filter(r=>(!has||r.deals.length)&&(!diet||(diet==='veg'?['Vegetarian','Vegan'].includes(r.type):diet==='fast'?r.time<=25:r.type===diet)));
 const score=r=>sort==='bill'?r.checkout??Infinity:sort==='save'?-(r.saved??-1):sort==='quick'?r.time:sort==='protein'?-r.protein:r.used??Infinity;
 rows.sort((a,b)=>score(a)-score(b));
 $('count').textContent=plan.length;
 if(!$('checked').textContent){
 const expiries=offers.filter(d=>!d.mine).map(d=>d.to).sort();
 $('checked').textContent=expiries.length?expiries.length+(expiries.length===1?' offer':' offers')+' · Next expiry '+when(expiries[0]).replace(' ','\u00a0'):city==='custom'?'Your local flyer prices':'No dated offers available';
 }
 $('notice').innerHTML=(loadFailed?'Could not load the advertised prices. '+action('retry','Try again')+' ':'')+
 (!has?(city==='custom'?'Add a price from a flyer near you to find matching meals. ':'No current offers here. Add a local deal or choose another city. ')+(priceColumns.includes(market.currency)?'The recipes below use planning estimates.':'Enter local prices to see totals.'):'');
 $('sectionName').textContent=has?'This week’s recipes':'Recipe ideas';
 $('status').textContent=rows.length+(rows.length===1?' match · ':' matches · ')+market.currency+' · '+(has?'Savings for '+people+(people===1?' person':' people'):'No active flyer');
 const top=(sort==='low'&&rows.find(r=>r.i===1))||rows[0];
 $('featured').innerHTML=top&&has?'<article class="hero">'+drawPic(top.i)+'<div class="pitch"><span class="pick">✦ &nbsp; '+(top.time<=25?'Quick pick':'Dinner pick')+'</span><h2>'+esc(top.name)+'</h2>'+meta(top)+'<p class="deal">'+storeLine(top)+' · '+esc(top.deals[0].name)+condition(top)+'</p><div class="cost">'+price(top)+badge(top)+'</div><p class="fine">'+summary(top)+(top.checkout==null?'':' · '+money(top.checkout)+' at checkout')+'</p><div class="actions">'+action('recipe','View recipe &nbsp; →',top.i,'aj-button')+listAction(top.i)+'</div></div></article>':'';
 $('cards').innerHTML=rows.map(r=>'<article class="card"><div class="photo" style="--x:'+(r.i%3)*50+'%;--y:'+Math.floor(r.i/3)*50+'%">'+badge(r)+'</div><button class="plus" aria-pressed="'+selected(r.i)+'" aria-label="'+(selected(r.i)?'Remove ':'Add ')+esc(r.name)+(selected(r.i)?' from list':' to list')+'" data-act="toggle" data-i="'+r.i+'">'+(selected(r.i)?'✓':'+')+'</button><div class="desc"><div class="dealbar">'+storeLine(r)+'</div><h3>'+action('recipe',esc(r.name),r.i)+'</h3>'+meta(r)+'<div class="cost"><div>'+price(r)+'<p class="fine">'+summary(r)+'</p></div><span class="arrow">→</span></div></div></article>').join('')||'<div class="empty"><h3>No matching meal yet</h3><p>Choose another store or try a different meal type.</p>'+action('reset','Show all recipes')+'</div>';
 $('sources').innerHTML='<details><summary>Current offers & store addresses ('+offers.length+')</summary><p class="fine">Dates use local store time. These are selected offers, not an inventory feed. Confirm stock and eligibility at the store.</p>'+offers.map((d,i)=>'<div class="source"><b>'+esc(d.product)+'</b> · '+money(d.sale)+' / '+esc(d.qty+' '+d.unit)+(d.regular!=null?' · '+(d.benchmark?'reference ':'regular ')+money(d.regular):'')+'<p>'+esc(d.store)+' · '+when(d.from)+' – '+when(d.to)+'</p>'+address(d)+'<p class="fine">'+esc(d.note)+'</p>'+(d.mine?action('remove','Remove my price',i):ext(d.source,'View source'))+'</div>').join('')+action('edit','+ Add a flyer deal')+'</details>';
}
function address(d){return d.address?'<p>'+ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.address),d.address)+'</p>':''}
function show(html){
 $('inside').innerHTML=html;
 if(!panel.open)panel.showModal();panel.scrollTop=0;
 const title=$('dtitle');title.tabIndex=-1;title.focus({preventScroll:true});
}
function note(r){
 return r.lines.some(l=>l.over)?'A quantity exceeds a flyer limit. Confirm the remaining price before shopping.':r.used==null?'Some local prices are missing. Fill them in for a complete total.':r.saved==null?'No verifiable regular price for part of this meal. Edit the offer to compare savings.':r.deals.some(l=>l.d.benchmark)?'Savings compare against published reference prices, which may differ from the store’s regular price.':'Savings compare the same amounts at sale and regular prices.';
}
function figures(t){
 return '<div class="aj-result"><div class="cost">'+price(t)+badge(t)+'</div><div class="row"><span>Food used · '+people+' servings<small>Without discounts '+money(t.usual)+'</small></span><strong>'+money(t.used)+'</strong></div><div class="row"><span>Full grocery bill<small>Without discounts '+money(t.before)+'</small></span><strong>'+money(t.checkout)+'</strong></div><div class="row"><span>Estimated checkout savings</span><strong>'+money(t.billSaved)+'</strong></div></div>';
}
function recipe(i){
 current=i;const r=all[i];
 show(drawPic(i,'wide')+'<div class="pad"><h2 id="dtitle">'+esc(r.name)+'</h2>'+meta(r)+'<p class="fine">Nutrition per serving · '+market.currency+' · '+r.type+'</p><div class="actions">'+listAction(i)+action('list','View shopping list')+action('print','Print')+'</div>'+figures(r)+'<p class="fine">'+note(r)+' Grocery bill starts with an empty pantry. Set aside items you have in My list.</p>'+
 '<h3>Ingredients for '+people+'</h3>'+r.lines.map(l=>'<div class="line"><div><b>'+esc(l.name)+'</b> · '+qty(l)+'<small>'+(l.d?esc(l.d.store):'Planning estimate')+' · '+money(l.sale)+' / '+unitText(l)+'</small></div><div class="right"><strong>'+money(l.used)+'</strong><small>'+action('price','Edit price',l.key)+'</small></div></div>').join('')+
 '<p class="fine">Amounts are for the food used. Water, salt and pepper are pantry staples and excluded from costs.</p><h3>Method</h3><ol>'+r.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+
 (r.deals.length?'<h3>Where to shop</h3>'+r.deals.map(({d})=>'<div class="source"><b>'+esc(d.store)+'</b>'+address(d)+'<p>'+esc(d.product)+' · '+money(d.sale)+' / '+d.qty+' '+d.unit+'</p><p class="fine">'+when(d.from)+' – '+when(d.to)+' · '+(d.regular==null?'Regular price unavailable':(d.benchmark?'Reference ':'Regular ')+money(d.regular))+' '+esc(d.note)+'</p>'+(d.mine?'Your entry':ext(d.source,'Check offer'))+'</div>').join(''):'')+
 '<div class="actions">'+listAction(i)+action('share','Copy recipe link',i)+action('about','Pricing notes')+'</div><p role="status" id="copied"></p></div>');
}
function shopping(){
 const merged={};
 for(const i of plan)for(const l of all[i].lines)merged[l.key]=(merged[l.key]||0)+l.amount;
 const lines=Object.entries(merged).map(([key,q])=>priceLine(key,q,all.find(r=>r.lines.some(l=>l.key===key)).lines.find(l=>l.key===key).d,market,ingredients));
 const buy=lines.filter(l=>!pantry.includes(l.key)),t=totals(buy);
 const groups=[...new Set(lines.map(l=>l.d?.store||'Other ingredients'))];
 const cartLine=l=>(l.d?.loose?qty(l):l.count+' × '+unitText(l))+' · '+money(l.checkout);
 show('<div class="pad"><h2 id="dtitle">My shopping list</h2>'+
 (!plan.length?'<p>Add a recipe using the + on any card. We’ll combine ingredients before counting packages.</p>'+action('close','Find a recipe','','aj-button'):
 '<p>'+plan.length+' meals × '+people+' servings · '+market.currency+'</p>'+plan.map(i=>'<div class="line"><b>'+esc(all[i].name)+'</b>'+action('delete','Remove',i)+'</div>').join('')+
 '<div class="aj-result"><span class="label">Estimated checkout</span><p class="price">'+money(t.checkout)+'</p><p>Without deals '+money(t.before)+' · Save '+money(t.billSaved)+'</p><p class="fine">Food used across '+(plan.length*people)+' portions costs '+money(t.used)+', excluding items you already have. A dash means a price is missing or a limit is exceeded.</p></div>'+
 '<p>Tick what you already have to take it off the bill. Your store filter and servings apply to every recipe.</p>'+
 groups.map(g=>{let group=lines.filter(l=>(l.d?.store||'Other ingredients')===g);return '<h3>'+esc(g)+'</h3>'+(group[0].d?address(group[0].d):'')+group.map(l=>'<label class="row"><input type="checkbox" data-pantry="'+l.key+'" '+(pantry.includes(l.key)?'checked':'')+'><div style="flex:1">'+esc(l.name)+'<small>'+cartLine(l)+' · Need '+qty(l)+(l.left>.1?' · '+fmt(l.left)+' '+l.unit+' left':'')+(l.d?' · Ends '+when(l.d.to):' · Estimate')+'</small></div></label>').join('')}).join('')+
 '<p class="fine">Prices include estimated groceries outside flyers. Check pack sizes, loyalty rules, store stock and reference prices before shopping. Tax and travel excluded.</p><div class="actions">'+action('copy','Copy shopping list','','aj-button')+action('print','Print')+action('close','More meals')+'</div><p id="copied" role="status"></p>')+'</div>');
 if(plan.length)$('inside').querySelector('[data-act=copy]').onclick=()=>copy([market.city+' · '+market.currency, ...buy.map(l=>l.name+' — '+cartLine(l)+' · '+(l.d?.store||'Estimate')+' '+(l.d?.address||'')),'Estimated total '+money(t.checkout)+' · Save '+money(t.billSaved)].join('\n'));
}
async function copy(text){try{await navigator.clipboard.writeText(text);$('copied').textContent='Copied.'}catch{$('copied').textContent=text}}
function edit(key,back=null){
 const item=ingredients[key]?key:'chicken';
 const old=back===null?null:all[back].lines.find(l=>l.key===key).d;
 const last=new Date(today+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+6);
 const custom=city==='custom', currencies=Intl.supportedValuesOf?.('currency')||priceColumns;
 show('<div class="pad"><h2 id="dtitle">'+(back===null?'Add a flyer deal':'Edit local price')+'</h2><p>Use the sale and regular price for the same pack. Your entries stay in this browser.</p><form id="entry">'+
 '<div class="choices"><label>Ingredient<select id="item">'+Object.entries(ingredients).sort((a,b)=>a[1][0].localeCompare(b[1][0])).map(([k,v])=>opt(k,v[0],item)).join('')+'</select></label>'+
 (custom?'<label>Currency<select id="currency">'+currencies.map(c=>opt(c,c,market.currency)).join('')+'</select></label>':'')+'</div>'+
 '<div class="choices"><label>Store<input type="text" id="shop" maxlength="70" required value="'+esc(old?.store||$('store').value||'')+'" placeholder="Local supermarket"></label><label>Address (optional)<input type="text" id="address" maxlength="160" value="'+esc(old?.address||'')+'" placeholder="Street, city"></label></div>'+
 '<div class="choices"><label>Pack size<input type="number" step="any" min=".01" max="1000000" required id="qty" value="'+(old?.qty||ingredients[item][2])+'"></label><label>Unit<select id="unit"></select></label></div>'+
 '<label><input type="checkbox" id="loose" '+(old?.loose?'checked':'')+'> Sold by weight, buy only what I need</label>'+
 '<div class="choices"><label>Price now<input type="number" step="any" min="0.01" max="10000000" required id="sale" value="'+(old?.sale??'')+'" placeholder="0.00"></label><label>Regular (optional)<input type="number" step="any" min=".01" max="10000000" id="regular" value="'+(old?.regular??'')+'" placeholder="0.00"></label></div>'+
 '<label>Last day of offer<input type="date" id="end" required min="'+today+'" value="'+(old?.to||last.toISOString().slice(0,10))+'"></label><p class="fine">For a pantry price with no discount, enter the same amount twice. We choose the lowest active unit price across selected stores.</p><p id="err" class="error" role="alert"></p>'+
 '<div class="actions"><button type="submit" class="aj-button">Find meals</button>'+action('cancel','Cancel')+'</div></form></div>');
 const units=(u)=>{$('unit').innerHTML=(ingredients[$('item').value][1]==='ml'?['ml','L']:['g','kg','lb','oz']).map(v=>opt(v,v,u)).join('')};
 units(old?.unit);$('item').onchange=()=>{units();$('qty').value=ingredients[$('item').value][2]};
 $('entry').onsubmit=e=>{
  e.preventDefault();const shop=$('shop').value.trim(),sale=+$('sale').value,regular=$('regular').value?+$('regular').value:null;
  if(!shop){$('err').textContent='Enter the store name.';$('shop').focus();return}
  if(regular!==null&&regular<sale){$('err').textContent='Regular price must be at least the sale price.';$('regular').focus();return}
  const k=$('item').value;
  if(custom&&market.currency!==$('currency').value){
   if(mine.length){$('err').textContent='Remove your active custom prices before switching currency.';return}
   market.currency=$('currency').value;cache.customCurrency=market.currency;
  }
  const news={key:k,product:ingredients[k][0],qty:+$('qty').value,unit:$('unit').value,sale,regular,store:shop,address:$('address').value.trim(),from:today,to:$('end').value,mine:true,loose:$('loose').checked};
  mine=mine.filter(d=>!(d.key===k&&d.store===shop));mine.unshift(news);
  const prior=$('store').value;$('store').value='';$('diet').value='';refreshDeals();$('store').value=back!==null&&!prior?'':shop;storeCache();render();
  if(back!==null&&recipes[back][3][k])recipe(back);else{panel.close();notify('Saved · showing '+shop)}
 };
}
function about(){
 show('<div class="pad"><h2 id="dtitle">How it works</h2><p>Pick your city and servings. Each match uses at least one active offer. Select a single shop to avoid extra stops, or add prices from any flyer.</p>'+
 '<h3>Two kinds of savings</h3><p>Serving cost counts the amount you eat. Multiplying that by your servings gives the meal cost. The full grocery bill rounds up to whole packs, except where a product is priced by weight. A shared list combines ingredients before rounding.</p>'+
 '<p>We compare the same quantities at the regular or published reference price and the sale price. References are benchmarks, not necessarily that store’s previous price. Missing comparisons display a dash. Totals use unrounded amounts before local currency rounding.</p>'+
 '<h3>How current are prices?</h3><p>Selected flyer and retailer promotions have local expiry dates. We hide expired offers. Refresh flyers reloads the published list and checks selected sources for Montréal, New York and Paris. London and Sydney use the latest published list only. Source results can be cached for one hour. If no matching price is confirmed, the app keeps unexpired published deals. Other locations use manually entered prices. Where a start date is unknown, the date first observed is used. Store addresses are examples in each market. Confirm participating branches, stock and loyalty rules. Source links may roll to the next week.</p>'+
 '<p>Other ingredients use editable package estimates for five currencies. They are planning assumptions, not quotes from the featured retailer. Add your own prices to refine them. We do not convert currencies. No tax, travel, cookware, salt, pepper or water is included.</p>'+
 '<h3>Nutrition and cooking</h3><p>Calories and protein are rough estimates per serving based on typical ingredient values. Brands, trimming and cooking affect the result. Check labels for allergens and dietary restrictions. See '+ext('https://fdc.nal.usda.gov/','USDA FoodData Central')+' and '+ext('https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-internal-cooking-temperatures.html','Health Canada cooking temperatures')+'.</p>'+
 '<p>Lists and entered prices stay in this browser. Refresh sends only the selected market code and a timestamp to this site. Recipe links share the city, recipe and servings only. No account required.</p>'+action('close','Back to recipes','','aj-button')+'</div>');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const a=b.dataset.act,v=b.dataset.i,i=+v;
 if(a==='close'||a==='cancel'){e.preventDefault();panel.close();return}
 if(a==='retry'){location.reload();return}
 if(a==='about'){about();return}
 if(!market)return;
 if(a==='edit')edit();
 if(a==='price')edit(v,current);
 if(a==='list')shopping();
 if(a==='recipe')recipe(i);
 if(a==='print')window.print();
 if(a==='share')copy(location.origin+location.pathname+'?city='+city+'&recipe='+i+'&servings='+people);
 if(a==='reset'){$('store').value='';$('diet').value='';render()}
 if(a==='toggle'||a==='delete'){
  plan=selected(i)?plan.filter(x=>x!==i):[...plan,i];storeCache();render();
  if(a==='delete')shopping();else if(panel.open)recipe(i);else{notify(selected(i)?'Added to My list':'Removed from My list');document.querySelector('.card button[data-act="toggle"][data-i="'+i+'"]')?.focus({preventScroll:true})}
 }
 if(a==='remove'){mine=mine.filter(m=>m!==offers[i]);refreshDeals();storeCache();render();document.querySelector('#sources details').open=true}
});
$('inside').addEventListener('change',e=>{
 const k=e.target.dataset.pantry;
 if(!k)return;
 pantry=pantry.includes(k)?pantry.filter(v=>v!==k):[...pantry,k];storeCache();
 const pos=panel.scrollTop;shopping();panel.scrollTop=pos;panel.querySelector('[data-pantry="'+k+'"]').focus({preventScroll:true});
});
panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
$('city').onchange=()=>applyCity($('city').value);
$('servings').onchange=()=>{people=+$('servings').value;storeCache();render();};
for(const id of ['store','diet','sort'])$(id).onchange=render;
const params=new URLSearchParams(location.search);
function mergeQuotes(m,quotes){
 let count=0;
 for(const q of quotes){
  const store=m.stores[q.shop],offer=store?.offers.find(x=>x.key===q.key);
  if(!offer||q.to<(offer.to||store.to)||!(q.sale>0)||!Number.isFinite(q.sale)||!(q.regular===null||Number.isFinite(q.regular)&&q.regular>q.sale)||!inDate(q,localDate(m.zone)))continue;
  if(offer.sale!==q.sale||offer.regular!==q.regular||q.to!==(offer.to||store.to))Object.assign(offer,{sale:q.sale,regular:q.regular,from:q.from,to:q.to});
  if(m.id==='nyc'&&offer.note&&q.from!=='2026-12-11')offer.note=offer.note.replace(/Observed Dec 11. /,'');
  count++;
 }
 return count;
}
async function fetchJSON(path,ms=16000){
 const ctrl=new AbortController(),stop=setTimeout(()=>ctrl.abort(),ms);
 try{const res=await fetch(path,{cache:'no-store',signal:ctrl.signal});if(!res.ok)throw Error('No response');return await res.json()}finally{clearTimeout(stop)}
}
$('reload').onclick=async()=>{
 const btn=$('reload'),status=$('checked'),before=JSON.stringify(offers),startCity=city;
 btn.disabled=true;$('city').disabled=true;status.textContent='Checking current offers…';
 try{
  const [file,feed]=await Promise.allSettled([fetchJSON('offers.json?check='+Date.now(),10000),city==='custom'?Promise.resolve(null):fetchJSON('refresh.php?city='+encodeURIComponent(city)+'&check='+Date.now())]);
  if(startCity!==city)return;
  if(file.status==='fulfilled'&&Array.isArray(file.value.markets)){
    const fresh=file.value.markets.find(m=>m.id===city);
    if(fresh){market=fresh;markets[markets.findIndex(m=>m.id===city)]=fresh}
    if(loadFailed){location.reload();return}
  }
  const result=feed.value;
  let count=0;
  if(result?.quotes&&Array.isArray(result.quotes)){
   count=mergeQuotes(market,result.quotes);
   if(count){cache['latest-'+city]=result.quotes;storeCache()}
  }
  if(!count&&city!=='custom')mergeQuotes(market,cache['latest-'+city]||[]);
  refreshDeals();render();
  const time=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  const published=file.status==='fulfilled'?'Published list checked.':'Could not reload the list. Keeping current prices.';
  const feedback=city==='custom'?'Local dates checked. Add prices from your flyer.':['syd','lon'].includes(city)?published+' Verify local offers at the store.':count?count+' flyer '+(count===1?'price':'prices')+' confirmed · '+(before===JSON.stringify(offers)?'No changes':'List updated'):published+' No live matches confirmed.';
  status.textContent=time+' · '+feedback;
 }finally{btn.disabled=false;$('city').disabled=false}
};
async function init(){
 try{
  const res=await fetch('offers.json',{cache:'no-store'});
  if(!res.ok&&res.status!==0)throw Error('Unavailable');
  markets=(await res.json()).markets;for(const m of markets)mergeQuotes(m,cache['latest-'+m.id]||[]);
 }catch{loadFailed=true;markets=[]}
 markets.push({id:'custom',city:'Other location',country:'Add deals',currency:cache.customCurrency||'USD',zone:Intl.DateTimeFormat().resolvedOptions().timeZone,stores:[]});
 $('city').innerHTML=markets.map(m=>opt(m.id,m.city)).join('');
 let p=Number(params.get('servings')||cache.people||4);people=Number.isInteger(p)&&p>=1&&p<=12?p:4;
 $('servings').innerHTML=Array.from({length:12},(_,i)=>opt(i+1,i+1,people)).join('');
 applyCity(params.get('city')||cache.city||'mtl');
 if(params.has('recipe')&&recipes[Number(params.get('recipe'))])recipe(Number(params.get('recipe')));
 document.body.dataset.ready='yes';$('reload').disabled=false;
 setInterval(()=>{if(localDate(market.zone)!==today){panel.close();refreshDeals();render()}},60000);
}
init();
}
