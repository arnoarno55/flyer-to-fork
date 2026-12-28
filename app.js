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
// Coordinate order is latitude, longitude. This calculation never needs a map service.
function distanceKm(a,b){
 const rad=Math.PI/180;
 const h=Math.sin((b[0]-a[0])*rad/2)**2+Math.cos(a[0]*rad)*Math.cos(b[0]*rad)*Math.sin((b[1]-a[1])*rad/2)**2;
 return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
function branchesNear(m,point){
 return (m.branches||[]).map(([name,address,lat,lon],id)=>({name,address,id,km:point?distanceKm(point,[lat,lon]):null}))
 .sort((a,b)=>a.km-b.km||a.name.localeCompare(b.name)||a.address.localeCompare(b.address,undefined,{numeric:true}));
}
function prefixFor(m,text){
 const prefix=text.trim().toUpperCase().replace(/\s/g,'');
 if(!/^[A-Z]\d[A-Z](?:\d[A-Z]\d)?$/.test(prefix))return null;
 const code=prefix.slice(0,3);
 return m.prefixes?.[code]?{label:code,point:m.prefixes[code]}:null;
}
function bestLine(key,amount,options,market,foods,checkout=false){
 const lines=options.filter(d=>d.key===key).map(d=>priceLine(key,amount,d,market,foods));
 const metric=checkout?'checkout':'used';
 lines.sort((a,b)=>Number(a.over)-Number(b.over)||a[metric]-b[metric]||a.checkout-b.checkout||a.used-b.used);
 return lines[0]||priceLine(key,amount,null,market,foods);
}
function matchedSavings(lines,cart=false){
 const a=cart?'before':'usual', b=cart?'checkout':'used';
 return lines.reduce((v,l)=>v+(l[a]!=null&&l[b]!=null?l[a]-l[b]:0),0);
}
const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
// Conservative matching for single-item flyer lines. Always show a review step.
function readDeal(text){
 const name=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(\d),(?=\d)/g,'$1.');
 if(/\d\s*(?:for|pour|x|×|\/\s*[$£€])|\d\s*[-–]\s*\d|\b(?:member|coupon|buy|limit|bogo|clubcard|frozen dinner|pizza|sauce|soup|mix|bone-in|bone in|breaded|dip|canned|smoked|fume)\b/.test(name))return null;
 const terms={chicken:'chicken breasts?|poitrines? de poulet',broccoli:'broccoli|brocolis?',potato:'potatoes|pommes de terre',steak:'sirloin|surlonge',oil:"olive oil|huile d[’\\x27 ]olive",yogurt:'greek yogurt|yogourt grec',salmon:'salmon|saumon',berries:'blackberries|mures',pasta:'penne|pasta|pates|fusilli',rice:'rice|riz',leek:'leeks?|poireaux?',kale:'kale',garlic:'garlic|ail',oats:'rolled oats|flocons d.avoine',honey:'honey|miel',milk:'milk|lait',cheese:'parmesan',tomatoes:'cherry tomatoes|tomates cerises'};
 const keys=Object.keys(terms).filter(k=>new RegExp('\\b(?:'+terms[k]+')\\b').test(name));
 if(keys.length!==1)return null;
 const ms=[...name.matchAll(/(\d+(?:\.\d+)?)\s*(kg|ml|lb|lbs|oz|g|l)\b/g)];
 const by=name.match(/\/\s*(lb|kg|lbs)\b/);
 if(/\d[.]\d{3}|\b(?:or|ou|chacun|each|reg|produit membre)\b/.test(name))return null;
 const prices=[...name.matchAll(/(?:[$£€]\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*[$£€])/g)];
 if(prices.length!==1||ms.length+Number(!!by)!==1)return null;
 const key=keys[0],unit=(ms[0]?.[2]||by[1]).replace('lbs','lb').replace(/^l$/,'L');
 if((unit==='L'||unit==='ml')!==['oil','milk'].includes(key))return null;
 const qty=by?1:Number(ms[0][1]),sale=Number(prices[0][1]||prices[0][2]);
 if(sale<=0||sale>10000||qty<=0||qty>100000)return null;
 return {key,qty,unit,sale,loose:!!by};
}

if(typeof module!=='undefined')module.exports={localDate,inDate,priceLine,totals,branchesNear,distanceKm,prefixFor,bestLine,matchedSavings,readDeal};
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
// Only the active document keeps the location, selected branch and search radius.
let foodFilter="",origin=null,byDistance=[],pinned=null,radius=0,geoRequest=0;
const geoIcon=icon('M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
const flyerIcon=icon('M3 5h7l2 2 2-2h7v15h-7l-2 1-2-1H3ZM12 7v14M6 10h3m-3 4h3m6-4h3m-3 4h3');
const cmpIcon=icon('M4 19h16M6 15V9m6 6V4m6 11v-4');
const mapsNearby=()=>ext('https://www.google.com/maps/search/?api=1&query=supermarkets+near+me','More grocery stores on Maps');
const dist=b=>b?.km==null?'':(b.km<.1?'&lt; 0.1':b.km.toFixed(1))+' km';
const closest=name=>pinned?.name===name?pinned:byDistance.find(b=>b.name===name);
const brand=s=>s.brand||s.name;
const unique=arr=>[...new Set(arr)];
const activeNames=()=>unique(offers.map(d=>d.store));
const unitRate=d=>d.sale*100/(unitScale[d.unit]*d.qty);
const door=d=>d.address?ext('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(d.address),'Directions'):'';
const placeLink=(d,label)=>ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(d.address),label);
function brandStore(name,b){
 const match=market.stores.find(s=>brand(s)===name&&(city==='mtl'||!b||s.address===b.address));
 return match?.name||name;
}
function inRange(d){
 if(!radius)return true;
 // Personal addresses are never geocoded or silently associated with other branches.
 return d.km!=null&&d.km<=radius;
}
function scoped(filter=''){
 return offers.filter(d=>(!filter||filter===d.store)&&inRange(d));
}
function countLabel(n,word){return n+' '+word+(n===1?'':'s')}
function toolbar(){
 const n=Object.keys(market.flyers||{}).length;
 $('tools').innerHTML=action('near',geoIcon+'Near me')+action('flyers',flyerIcon+'Flyers'+(n?' <b>'+n+'</b>':''))+action('compare',cmpIcon+'Compare');
 const s=$('store').value;
 const hint=[foodFilter&&ingredients[foodFilter][0],origin&&('Near '+origin.label),radius&&('Within '+radius+' km'),s&&esc(s),s&&pinned&&esc(pinned.address.split(',')[0])].filter(Boolean);
 $('scope').innerHTML=hint.length?'<span>'+hint.join(' · ')+'</span>'+action('clearScope','Clear filters ×'):'';
}
function setShop(store,b=null,key=''){
 foodFilter=key;
 radius=0;pinned=b;refreshDeals();$('store').value=store;$('diet').value='';
 render();panel.close();$('featured').scrollIntoView({block:'start'});notify('Showing '+store);
}
function setOrigin(next){
 geoRequest++;foodFilter='';origin=next;pinned=null;radius=0;byDistance=branchesNear(market,origin?.point);
 $('store').value='';refreshDeals();render();directory('near');
}
function locate(){
 const output=$('geoState'),token=++geoRequest,requested=market;
 const fallback='Search by store or street, or use Maps below.';
 if(!navigator.geolocation){output.textContent='Location unavailable. '+fallback;return}
 const btn=$('gps');
 btn.disabled=true;output.textContent='Waiting for your device…';
 const active=()=>token===geoRequest&&requested.id===city&&panel.open&&btn===$('gps');
 const unavailable=err=>{
  if(!active())return;
  btn.disabled=false;
  output.textContent=(err?.code===1?'Location permission declined. ':'Location unavailable. ')+(city==='mtl'?'Try a postal prefix. ':'')+fallback;
 };
 try{navigator.geolocation.getCurrentPosition(p=>{
  if(!active())return;
  const point=[p.coords.latitude,p.coords.longitude];
  if(!point.every(Number.isFinite))return unavailable();
  const nearest=markets.filter(m=>m.branches?.length).map(m=>({m,b:branchesNear(m,point)[0]})).sort((a,b)=>a.b.km-b.b.km)[0];
  btn.disabled=false;
  if(!nearest||nearest.b.km>50){
   output.textContent='No listed branch within 50 km. Use Maps to find a local grocer or add a deal for another location.';
   return;
  }
  const next={point,label:'your location',accuracy:p.coords.accuracy};
  if(nearest.m!==market){
   output.innerHTML='Closest available city · '+esc(nearest.m.city)+' '+action('switchNear','Show these stores');
   output.querySelector('button').onclick=()=>{if(active()){applyCity(nearest.m.id);setOrigin(next)}};
  }else setOrigin(next);
 },unavailable,{enableHighAccuracy:false,timeout:10000,maximumAge:120000})}catch{unavailable()}
}
function directory(view){
 updateRoute(view);
 const near=view==='near',fly=view==='flyers';
 const region=city==='mtl';
 const options=unique(offers.map(d=>d.key)).sort((a,b)=>ingredients[a][0].localeCompare(ingredients[b][0]));
 const intro=near?'<p>'+(city==='custom'?'Find stores worldwide with Maps':byDistance.length+' listed branches in '+esc(market.city))+'. '+(region?'':'Limited coverage. ')+'Check stock and flyer participation with the branch.</p>'+
 '<div class="locate"><button class="aj-button" id="gps">'+geoIcon+'Use my location</button>'+
 (region?'<form id="postal"><label for="fsa" class="sr">Postal code or prefix</label><input type="text" placeholder="H2J or postal code" id="fsa" maxlength="8" autocomplete="off"><button>Find</button></form>':'')+'</div>'+
 '<p class="fine">Your location stays on this page. Distances are straight-line estimates'+(region?' from your device or postal area centre':'')+'.</p>'+
 '<div role="status" id="geoState"></div>'+
 (origin?'<div class="nearNow">Near '+origin.label+(origin.accuracy>100?' · GPS accuracy ±'+Math.round(origin.accuracy)+' m':'')+' '+action('forget','Forget location')+'</div>':'')+
 '<div class="browsebar"><input aria-label="Store or street" id="term" placeholder="Search store or street" type="text">'+
 (origin?'<select aria-label="Search radius" id="radius">'+[0,1,3,5,10,25].map(n=>opt(n,n?n+' km':'All distances',radius)).join('')+'</select>':'')+'</div>'+
 '<div id="nearFilter"></div>':fly?
 '<p>Open a weekly flyer, select your local branch and check the dates. Add a deal to use it in recipes.</p>'+
 (city!=='custom'?action('bulk','Paste flyer deals →'):'')+'<input type="text" id="term" aria-label="Search flyers" placeholder="Search flyers by store">':
 '<p>Compare advertised prices for the same quantity. Check the full pack cost before choosing a store.</p>'+
 (options.length?'<label>Ingredient<select id="byFood">'+options.map(k=>opt(k,ingredients[k][0]+' · '+countLabel(offers.filter(d=>d.key===k).length,'offer'),options.includes('chicken')?'chicken':options[0])).join('')+'</select></label>':'');
 show('<div class="pad browse"><h2 id="dtitle">'+(near?'Stores near me':fly?'Weekly flyers':'Compare prices')+'</h2>'+
 '<div class="switch">'+[['near','Stores'],['flyers','Flyers'],['compare','Prices']].map(([k,v])=>action(k,v,'',view===k?'chosen':'')).join('')+'</div>'+intro+
 '<p class="fine" id="resultCount" role="status"></p><div id="results"></div><div class="actions">'+action('edit','+ Add deal')+mapsNearby()+'</div>'+
 ((region||city==='nyc'||city==='custom')?'<p>'+ext('https://flipp.com/','Search more Canadian and US flyers on Flipp')+'</p>':'')+
 (region?'<p class="fine">Branch locations adapted from '+ext('https://donnees.montreal.ca/dataset/etablissements-alimentaires','Ville de Montréal')+' (Dec 7, 2026 · '+ext('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')+'). Postal centres adapted from '+ext('https://www.geonames.org/export/zip/','GeoNames')+' · '+ext('https://creativecommons.org/licenses/by/3.0/','CC BY 3.0')+'. Flyers via '+ext('https://www.circulairesquebec.com/magasins?lang=en','Circulaires Québec')+'.</p>':'')+'</div>');
 let take=10;
 function list(){
  const term=fold($('term')?.value||''),km=Number($('radius')?.value)||0;
  const btn=(name,b)=>{
   const store=brandStore(name,b),num=offers.filter(d=>d.store===store&&(!b||!d.mine||d.address===b.address)).length;
   return (num?action('shopMeals','Recipes · '+num+' deal'+(num>1?'s':''),b?'#'+b.id:name,'linkbtn'):'')+
    action('newHere','+ Deal',b?'#'+b.id:name);
  };
  let results=[];
  if(near){
   results=byDistance.filter(b=>(!km||b.km<=km)&&fold(b.name+' '+b.address).includes(term));
   const has=byDistance.some(b=>b.km<=km&&offers.some(d=>!d.mine&&d.store===brandStore(b.name,b)));
   $('nearFilter').innerHTML=km?(has?action('useRadius','All recipes within '+km+' km',km,'linkbtn'):'No priced recipes in this view. Try a wider radius.'):'';
   $('resultCount').textContent=results.length+' of '+byDistance.length+' locations'+(origin?' · Closest first':' · A–Z');
  }else if(fly){
   results=Object.keys(market.flyers||{}).filter(n=>fold(n).includes(term)).sort((a,b)=>Number(!activeNames().includes(brandStore(a)))-Number(!activeNames().includes(brandStore(b)))||a.localeCompare(b));
   $('resultCount').textContent=countLabel(results.length,'flyer')+' · '+market.city+(region?' and Québec':'')+' · Recipe prices cover selected products only.';
  }else{
   results=offers.filter(d=>d.key===$('byFood')?.value).sort((a,b)=>unitRate(a)-unitRate(b));
   $('resultCount').textContent=countLabel(results.length,'offer')+' · '+market.currency+' · Lowest unit price first';
  }
  $('results').innerHTML=results.slice(0,take).map((item,j)=>{
   if(!near&&!fly){
    const d=item,u=ingredients[d.key][1];
    return '<div class="place"><div class="pair"><b>'+esc(d.store)+'</b><strong>'+money(unitRate(d))+' / 100 '+u+'</strong></div>'+
     '<p>'+esc(d.product)+' · '+money(d.sale)+' / '+fmt(d.qty)+' '+d.unit+'</p><small>Ends '+when(d.to)+(d.km!=null?' · '+dist(d):'')+' '+esc(d.note)+'</small>'+
     '<div class="actions">'+action('matchPrice','Find meals',offers.indexOf(d),'linkbtn')+(d.mine?'Your deal':ext(d.source,'Check price'))+'</div></div>';
   }
   const b=near?item:null,name=near?b.name:item,src=market.flyers?.[name];
   return '<div class="place"><div class="pair"><b>'+esc(name)+'</b>'+(near?'<strong>'+dist(b)+'</strong>':ext(src,'Open flyer'))+'</div>'+
    (near?'<p>'+esc(b.address)+'</p>':'')+'<div class="actions">'+(near?door(b)+ext(src,'Flyer'):'')+btn(name,b)+'</div></div>';
  }).join('')+(results.length>take?action('more','Show more'):'')+
   (!results.length?'<p>'+(term?'No match. Try a shorter search.':near?'No listed stores here. Try Maps or change your search area.':fly?'Use a local flyer and add its prices below.':'No active prices. Add a deal to compare.')+'</p>':'');
 }
 if($('gps'))$('gps').onclick=locate;
 if($('postal'))$('postal').onsubmit=e=>{
  e.preventDefault();const p=prefixFor(market,$('fsa').value);
  if(p)setOrigin(p);else $('geoState').textContent='No Montréal area found. Try a local prefix like H2J.';
 };
 if($('term'))$('term').oninput=()=>{take=10;list()};
 for(const id of ['byFood','radius'])if($(id))$(id).onchange=()=>{take=10;list()};
 $('results').onclick=e=>{
  if(e.target.closest('[data-act=more]')){
   const first=take;take+=15;list();$('results').children[first]?.querySelector('a,button')?.focus();
  }
 };
 list();
}
function importFlyer(){
 updateRoute('bulk');
 const choices=unique([...activeNames(),...Object.keys(market.flyers||{})]);
 show('<div class="pad"><h2 id="dtitle">Paste flyer deals</h2>'+
 '<p>Paste one offer per line in English or French. Include a single size and a price in '+market.currency+'. Check each match before saving.</p>'+
 '<form id="bulk"><div class="choices"><label>Store<input type="text" id="batchStore" required maxlength="70" list="banners" value="'+esc($('store').value)+'" placeholder="Store name"><datalist id="banners">'+choices.map(v=>opt(v,v)).join('')+'</datalist></label>'+
 '<label>Last day of these deals<input id="batchDate" type="date" required min="'+today+'"></label></div>'+
 '<label>Flyer text<textarea id="pasteItems" required maxlength="5000" rows="5" placeholder="Broccoli $1.44/lb&#10;Pâtes 500 g 1,99 $"></textarea></label>'+
 '<p class="fine">Use only current offers without loyalty or multi-buy conditions. Unsupported items stay out of your list. Pasted text stays here.</p>'+
 '<button class="aj-button">Review matches</button></form><div id="matches" aria-live="polite"></div></div>');
 const wipe=()=>$('matches').replaceChildren();
 $('bulk').oninput=wipe;
 $('bulk').onsubmit=e=>{
  e.preventDefault();
  const store=$('batchStore').value.trim(),to=$('batchDate').value;
  if(!store){$('matches').textContent='Enter a store name.';return}
  const lines=$('pasteItems').value.split(/\n/).map(x=>x.trim()).filter(Boolean),found=[],seen=new Set();
  for(const raw of lines){
   const d=readDeal(raw);
   if(!d||seen.has(d.key)||!money(1).includes(raw.match(/[$£€]/)?.[0]))continue;
   found.push({...d,raw});seen.add(d.key);
  }
  $('matches').innerHTML='<p>'+found.length+' of '+lines.length+' lines matched. One price per ingredient. Select only correct matches. Saved deals replace your prices for this store.</p>'+
   found.map((d,i)=>'<label class="row"><input type="checkbox" data-match="'+i+'"><span>'+esc(ingredients[d.key][0])+' · '+money(d.sale)+' / '+d.qty+' '+d.unit+'<small>'+esc(d.raw)+'</small></span></label>').join('')+
   (found.length?'<button id="accept" class="aj-button" disabled>Save selected deals</button> ':'')+action('edit','Enter manually');
  if(!found.length)return;
  const picks=()=>[...$('matches').querySelectorAll('input:checked')];
  $('matches').onchange=()=>$('accept').disabled=!picks().length;
  $('accept').onclick=()=>{
   for(const box of picks()){
    const {raw,...d}=found[Number(box.dataset.match)];
    mine=mine.filter(o=>o.key!==d.key||o.store!==store);
    mine.unshift({...d,product:ingredients[d.key][0],regular:null,from:today,to,store,address:'',mine:true});
   }
   storeCache();setShop(store);
  };
 };
}

function applyCity(id){
 geoRequest++;foodFilter='';origin=null;pinned=null;radius=0;
 market=markets.find(m=>m.id===id)||markets[0];city=market.id;today=localDate(market.zone);byDistance=branchesNear(market,null);
 $('checked').textContent='';$('city').value=city;const saved=cache[city]||{};plan=(saved.plan||[]).filter(i=>recipes[i]);mine=(saved.mine||[]).filter(m=>inDate(m,today));pantry=saved.pantry||[];
 $('store').value='';$('diet').value='';refreshDeals();storeCache();render();
}
function refreshDeals(){
 byDistance=branchesNear(market,origin?.point);
 const pick=$('store').value;today=localDate(market.zone);$('checked').textContent='';
 mine=mine.filter(m=>inDate(m,today));
 const official=market.stores.flatMap(s=>{
  const b=city==='mtl'?(origin||pinned?.name===s.name?closest(s.name):null):byDistance.find(b=>b.address===s.address);
  return s.offers.map(d=>({...d,store:s.name,address:b?.address||s.address,km:b?.km,source:d.source||s.source,from:d.from||s.from,to:d.to||s.to}));
 }).filter(d=>inDate(d,today));
 offers=[...mine,...official.filter(d=>!mine.some(m=>m.key===d.key&&m.store===d.store))];
 const names=unique(scoped().map(d=>d.store)).sort((a,b)=>a.localeCompare(b));
 $('store').innerHTML=opt('','All stores')+names.map(n=>opt(n,n,pick)).join('');$('store').disabled=!names.length;
}
function details(i,filter=''){
 const [name,time,type,parts,steps]=recipes[i];
 let cal=0,protein=0;
 const lines=Object.entries(parts).map(([key,n])=>{
  cal+=n*ingredients[key][3]/100;protein+=n*ingredients[key][4]/100;
  return bestLine(key,n*people,scoped(filter),market,ingredients,$('sort').value==='bill');
 });
 const deals=lines.filter(l=>l.d);
 deals.sort((a,b)=>((b.usual??b.used)-b.used)-((a.usual??a.used)-a.used));
 return {i,name,time,type,parts,steps,cal:Math.round(cal),protein:Math.round(protein),lines,deals,known:matchedSavings(lines),...totals(lines)};
}
function saveText(r){return r.saved==null?'Check prices':r.saved>.004?'Save '+money(r.saved):'See costs'}
function badge(r){return r.deals.length?tag(r.saved==null?(r.known>.004?money(r.known)+' known savings':'Flyer price'):saveText(r)):'<span class="saving">Estimate</span>'}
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
 return names.length===0?'Pantry estimate':names.length===1?esc(names[0])+(r.deals[0].d.km!=null?' · '+dist(r.deals[0].d):''):names.length+' stores';
}
function competing(i){
 const keys=Object.keys(recipes[i][3]);
 return unique(scoped().filter(d=>keys.includes(d.key)).map(d=>d.store));
}
function compareButton(i){
 return competing(i).length>1?action('trips','Compare one-store trips →',i,'tripBtn'):'';
}
function trips(i){
 updateRoute('trips',i);
 const mixed=details(i),shops=competing(i);
 const rankings=shops.map(name=>({name,r:details(i,name)}))
  .sort((a,b)=>(a.r.checkout??Infinity)-(b.r.checkout??Infinity)||b.r.deals.length-a.r.deals.length);
 const row=(name,r)=>{
  const d=r.deals[0]?.d;
  const km=name&&d?.km!=null?' · '+dist(d):'';
  return '<div class="place"><div class="pair"><b>'+esc(name||'All stores')+km+'</b><strong>'+money(r.checkout)+' at checkout</strong></div>'+
   '<p>'+money(r.used==null?null:r.used/people)+' / serving · '+r.deals.length+' of '+r.lines.length+' ingredients on offer</p>'+
   '<small>'+r.deals.map(l=>esc(l.name)).join(', ')+'</small><div class="actions">'+
   action('tripPick',name?'Use this store':'Use all stores',name,'linkbtn')+(name?door(d):'')+'</div></div>';
 };
 current=i;
 show('<div class="pad browse"><h2 id="dtitle">Compare one-store trips</h2><p><b>'+esc(mixed.name)+'</b> · '+countLabel(people,'serving')+' · '+market.currency+'</p>'+
  '<p class="fine">Estimates include full packages from an empty pantry. Unadvertised items use the same planning prices everywhere. Check each store before travelling.</p>'+
  '<div class="mixed">'+row('',mixed)+'</div><h3>One stop</h3><p class="fine">Sorted by estimated checkout cost. Choosing a store updates your recipes and list.</p>'+
  rankings.map(x=>row(x.name,x.r)).join('')+action('recipe','Back to recipe',i)+'</div>');
}

function render(){
 const filter=$('store').value, diet=$('diet').value, sort=$('sort').value;
 all=recipes.map((_,i)=>details(i,filter));
 const has=offers.length>0;toolbar();
 let rows=all.filter(r=>(!foodFilter||r.deals.some(l=>l.key===foodFilter))&&(!has||r.deals.length)&&(!diet||(diet==='veg'?['Vegetarian','Vegan'].includes(r.type):diet==='fast'?r.time<=25:r.type===diet)));
 const score=r=>sort==='bill'?r.checkout??Infinity:sort==='save'?-(r.saved??r.known):sort==='quick'?r.time:sort==='protein'?-r.protein:r.used??Infinity;
 rows.sort((a,b)=>score(a)-score(b));
 $('count').textContent=plan.length;
 if(!$('checked').textContent){
 const expiries=offers.map(d=>d.to).sort();
 $('checked').textContent=expiries.length?expiries.length+(expiries.length===1?' offer':' offers')+' · Next expiry '+when(expiries[0]).replace(' ','\u00a0'):city==='custom'?'Your local flyer prices':'No dated offers available';
 }
 $('notice').innerHTML=(loadFailed?'Could not load the advertised prices. '+action('retry','Try again')+' ':'')+
 (!has?(city==='custom'?'Add a price from a flyer near you to find matching meals. ':'No current offers here. Browse flyers and add a price or choose another city. ')+(priceColumns.includes(market.currency)?'The recipes below use planning estimates.':'Enter local prices to see totals.'):'');
 $('sectionName').textContent=has?'This week’s recipes':'Recipe ideas';
 $('status').textContent=rows.length+(rows.length===1?' match · ':' matches · ')+market.currency+' · '+(has?'Savings for '+people+(people===1?' person':' people'):'No active flyer');
 const top=(sort==='low'&&rows.find(r=>r.i===1))||rows[0];
 $('featured').innerHTML=top&&has?'<article class="hero">'+drawPic(top.i)+'<div class="pitch"><span class="pick">✦ &nbsp; '+(top.time<=25?'Quick pick':'Dinner pick')+'</span><h2>'+esc(top.name)+'</h2>'+meta(top)+'<p class="deal">'+storeLine(top)+' · '+esc(top.deals[0].name)+condition(top)+'</p><div class="cost">'+price(top)+badge(top)+'</div><p class="fine">'+summary(top)+(top.checkout==null?'':' · '+money(top.checkout)+' at checkout')+'</p><div class="actions">'+action('recipe','View recipe &nbsp; →',top.i,'aj-button')+listAction(top.i)+'</div>'+compareButton(top.i)+'</div></article>':'';
 $('cards').innerHTML=rows.map(r=>'<article class="card"><div class="photo" style="--x:'+(r.i%3)*50+'%;--y:'+Math.floor(r.i/3)*50+'%">'+badge(r)+'</div><button class="plus" aria-pressed="'+selected(r.i)+'" aria-label="'+(selected(r.i)?'Remove ':'Add ')+esc(r.name)+(selected(r.i)?' from list':' to list')+'" data-act="toggle" data-i="'+r.i+'">'+(selected(r.i)?'✓':'+')+'</button><div class="desc"><div class="dealbar">'+storeLine(r)+'</div><h3>'+action('recipe',esc(r.name),r.i)+'</h3>'+meta(r)+'<div class="cost"><div>'+price(r)+'<p class="fine">'+summary(r)+'</p></div><span class="arrow">→</span></div></div></article>').join('')||'<div class="empty"><h3>No matching meal yet</h3><p>Choose another store or try a different meal type.</p>'+action('reset','Show all recipes')+'</div>';
 $('sources').innerHTML='<details><summary>Current offers & store addresses ('+offers.length+')</summary><p class="fine">Dates use local store time. These are selected offers, not an inventory feed. Confirm stock and eligibility at the store.</p>'+offers.map((d,i)=>'<div class="source"><b>'+esc(d.product)+'</b> · '+money(d.sale)+' / '+esc(d.qty+' '+d.unit)+(d.regular!=null?' · '+(d.benchmark?'reference ':'regular ')+money(d.regular):'')+'<p>'+esc(d.store)+' · '+when(d.from)+' – '+when(d.to)+'</p>'+address(d)+'<p class="fine">'+esc(d.note)+'</p>'+(d.mine?action('remove','Remove my price',i):ext(d.source,'View source'))+'</div>').join('')+action('edit','+ Add a flyer deal')+'</details>';
}
function address(d){return d.address?'<p>'+placeLink(d,d.address)+(d.km!=null?' · '+dist(d):'')+'</p>':''}
function show(html){
 $('inside').innerHTML=html;
 if(!panel.open)panel.showModal();panel.scrollTop=0;deepAnchor($('inside'));
 const title=$('dtitle');title.tabIndex=-1;title.focus({preventScroll:true});
}
function note(r){
 return r.lines.some(l=>l.over)?'A quantity exceeds a flyer limit. Confirm the remaining price before shopping.':r.used==null?'Some local prices are missing. Fill them in for a complete total.':r.saved==null?'Some regular prices are missing. Known savings count only ingredients with a comparison.':r.deals.some(l=>l.d.benchmark)?'Savings compare against published reference prices, which may differ from the store’s regular price.':'Savings compare the same amounts at sale and regular prices.';
}
function figures(t){
 return '<div class="aj-result"><div class="cost">'+price(t)+badge(t)+'</div><div class="row"><span>Food used · '+people+' servings<small>Without discounts '+money(t.usual)+'</small></span><strong>'+money(t.used)+'</strong></div><div class="row"><span>Full grocery bill<small>Without discounts '+money(t.before)+'</small></span><strong>'+money(t.checkout)+'</strong></div><div class="row"><span>Estimated checkout savings</span><strong>'+money(t.billSaved)+'</strong></div></div>';
}
function recipe(i){
 updateRoute('recipe',i);
 current=i;const r=all[i];
 show(drawPic(i,'wide')+'<div class="pad"><h2 id="dtitle">'+esc(r.name)+'</h2>'+meta(r)+'<p class="fine">Nutrition per serving · '+market.currency+' · '+r.type+'</p><div class="actions">'+listAction(i)+action('list','View shopping list')+action('print','Print')+'</div>'+figures(r)+compareButton(i)+'<p class="fine">'+note(r)+' Grocery bill starts with an empty pantry. Set aside items you have in My list.</p>'+
 '<h3>Ingredients for '+people+'</h3>'+r.lines.map(l=>'<div class="line"><div><b>'+esc(l.name)+'</b> · '+qty(l)+'<small>'+(l.d?esc(l.d.store):'Planning estimate')+' · '+money(l.sale)+' / '+unitText(l)+'</small></div><div class="right"><strong>'+money(l.used)+'</strong><small>'+action('price','Edit price',l.key)+'</small></div></div>').join('')+
 '<p class="fine">Amounts are for the food used. Water, salt and pepper are pantry staples and excluded from costs.</p><h3>Method</h3><ol>'+r.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+
 (r.deals.length?'<h3>Where to shop</h3>'+r.deals.map(({d})=>'<div class="source"><b>'+esc(d.store)+'</b>'+address(d)+'<p>'+esc(d.product)+' · '+money(d.sale)+' / '+d.qty+' '+d.unit+'</p><p class="fine">'+when(d.from)+' – '+when(d.to)+' · '+(d.regular==null?'Regular price unavailable':(d.benchmark?'Reference ':'Regular ')+money(d.regular))+' '+esc(d.note)+'</p>'+(d.mine?'Your entry':ext(d.source,'Check offer'))+'</div>').join(''):'')+
 '<div class="actions">'+listAction(i)+action('share','Copy recipe link',i)+action('about','Pricing notes')+'</div><p role="status" id="copied"></p></div>');
}
function shopping(){
 updateRoute('list');
 const merged={};
 for(const i of plan)for(const l of all[i].lines)merged[l.key]=(merged[l.key]||0)+l.amount;
 const basket=filter=>Object.entries(merged).map(([key,q])=>bestLine(key,q,scoped(filter),market,ingredients,true));
 const lines=basket($('store').value);
 const buy=lines.filter(l=>!pantry.includes(l.key)),t=totals(buy);
 const alternatives=unique(scoped().map(d=>d.store)).map(name=>{
  const alt=basket(name).filter(l=>!pantry.includes(l.key));
  return {name,n:alt.filter(l=>l.d).length,checkout:totals(alt).checkout};
 }).filter(x=>x.n&&x.checkout!=null).sort((a,b)=>a.checkout-b.checkout||b.n-a.n);
 const compare=alternatives.length>1?'<details class="compareCart"><summary>Compare one-store trips</summary><p class="fine">Full packages for your entire list, excluding pantry items. Prices outside each store’s flyer are estimates. Confirm local stock.</p>'+alternatives.map(x=>'<div class="row">'+action('cartAt',esc(x.name))+'<small>'+x.n+' of '+buy.length+' priced</small><b>'+money(x.checkout)+'</b></div>').join('')+action('cartAt','Compare all stores together')+'</details>':'';
 const groups=[...new Set(lines.map(l=>l.d?.store||'Other ingredients'))];
 const cartLine=l=>(l.d?.loose?qty(l):l.count+' × '+unitText(l))+' · '+money(l.checkout);
 show('<div class="pad"><h2 id="dtitle">My shopping list</h2>'+
 (!plan.length?'<p>Add a recipe using the + on any card. We’ll combine ingredients before counting packages.</p>'+action('close','Find a recipe','','aj-button'):
 '<p>'+plan.length+' meals × '+people+' servings · '+market.currency+'</p>'+plan.map(i=>'<div class="line"><b>'+esc(all[i].name)+'</b>'+action('delete','Remove',i)+'</div>').join('')+
 '<div class="aj-result"><span class="label">Estimated checkout</span><p class="price">'+money(t.checkout)+'</p><p>Without deals '+money(t.before)+' · '+(t.billSaved==null?'Known savings '+money(matchedSavings(buy,true)):'Save '+money(t.billSaved))+'</p><p class="fine">Food used across '+(plan.length*people)+' portions costs '+money(t.used)+', excluding items you already have. A dash means a price is missing or a limit is exceeded.</p></div>'+
 compare+'<p class="fine">Shopping at '+esc($('store').value||'all selected stores')+'. The list chooses the lowest full-pack cost among active offers for each combined quantity.</p><p>Tick what you already have to take it off the bill. Your store filter and servings apply to every recipe.</p>'+
 groups.map(g=>{let group=lines.filter(l=>(l.d?.store||'Other ingredients')===g);return '<h3>'+esc(g)+'</h3>'+(group[0].d?address(group[0].d):'')+group.map(l=>'<label class="row"><input type="checkbox" data-pantry="'+l.key+'" '+(pantry.includes(l.key)?'checked':'')+'><div style="flex:1">'+esc(l.name)+'<small>'+cartLine(l)+' · Need '+qty(l)+(l.left>.1?' · '+fmt(l.left)+' '+l.unit+' left':'')+(l.d?' · Ends '+when(l.d.to):' · Estimate')+'</small></div></label>').join('')}).join('')+
 '<p class="fine">Prices include estimated groceries outside flyers. Check pack sizes, loyalty rules, store stock and reference prices before shopping. Tax and travel excluded.</p><div class="actions">'+action('copy','Copy shopping list','','aj-button')+action('print','Print')+action('close','More meals')+'</div><p id="copied" role="status"></p>')+'</div>');
 if(plan.length)$('inside').querySelector('[data-act=copy]').onclick=()=>copy([market.city+' · '+market.currency, ...buy.map(l=>l.name+' — '+cartLine(l)+' · '+(l.d?.store||'Estimate')+' '+(l.d?.address||'')),'Estimated total '+money(t.checkout)+' · Save '+money(t.billSaved)].join('\n'));
}
async function copy(text){try{await navigator.clipboard.writeText(text.startsWith(location.origin+'/')?text:text.split('\n').map(x=>window.ajL10n?.(x)??x).join('\n'));window.ajUsage?.(text.startsWith(location.origin+'/')?'link_copy_success':'list_copy_success');$('copied').textContent='Copied.'}catch{$('copied').textContent=text}}
function edit(key,back=null,where=null){
 if(!key)updateRoute('edit');
 const item=ingredients[key]?key:'chicken';
 const old=back===null?null:all[back].lines.find(l=>l.key===key).d;
 const last=new Date(today+'T12:00:00Z');last.setUTCDate(last.getUTCDate()+6);
 const custom=city==='custom', currencies=Intl.supportedValuesOf?.('currency')||priceColumns;
 show('<div class="pad"><h2 id="dtitle">'+(back===null?'Add a flyer deal':'Edit local price')+'</h2><p>Use the sale and regular price for the same pack. Your entries stay in this browser.</p><form id="entry">'+
 (city!=='custom'&&back===null?'<button type="button" data-act="bulk">Paste several deals →</button>':'')+'<div class="choices"><label>Ingredient<select id="item">'+Object.entries(ingredients).sort((a,b)=>a[1][0].localeCompare(b[1][0])).map(([k,v])=>opt(k,v[0],item)).join('')+'</select></label>'+
 (custom?'<label>Currency<select id="currency">'+currencies.map(c=>opt(c,c,market.currency)).join('')+'</select></label>':'')+'</div>'+
 '<div class="choices"><label>Store<input type="text" id="shop" maxlength="70" required value="'+esc(old?.store||where?.store||$('store').value||'')+'" placeholder="Local supermarket"></label><label>Address (optional)<input type="text" id="address" maxlength="160" value="'+esc(old?.address||where?.address||'')+'" placeholder="Street, city"></label></div>'+
 '<div class="choices"><label>Pack size<input type="number" step="any" min=".01" max="1000000" required id="qty" value="'+(old?.qty||ingredients[item][2])+'"></label><label>Unit<select id="unit"></select></label></div>'+
 '<label><input type="checkbox" id="loose" '+(old?.loose?'checked':'')+'> Sold by weight, buy only what I need</label>'+
 '<div class="choices"><label>Price now<input type="number" step="any" min="0.01" max="10000000" required id="sale" value="'+(old?.sale??'')+'" placeholder="0.00"></label><label>Regular (optional)<input type="number" step="any" min=".01" max="10000000" id="regular" value="'+(old?.regular??'')+'" placeholder="0.00"></label></div>'+
 '<label>Last day of offer<input type="date" id="end" required min="'+today+'" value="'+(old?.to||last.toISOString().slice(0,10))+'"></label><p class="fine">For a pantry price with no discount, enter the same amount twice. We choose the lowest active unit price across selected stores.</p><p id="err" class="error" role="alert"></p>'+
 '<div class="actions"><button type="submit" class="aj-button">Find meals</button>'+'<button type="button" data-act="cancel">Cancel</button>'+'</div></form></div>');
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
  foodFilter='';const prior=$('store').value;radius=0;pinned=null;$('store').value='';$('diet').value='';refreshDeals();$('store').value=back!==null&&!prior?'':shop;storeCache();render();
  if(back!==null&&recipes[back][3][k])recipe(back);else{panel.close();notify('Saved · showing '+shop)}
 };
}
function about(){
 updateRoute('about');
 show('<div class="pad"><h2 id="dtitle">How it works</h2><p>Pick your city and servings. Each match uses at least one active offer. Select a single shop to avoid extra stops, or add prices from any flyer.</p>'+
 '<h3>Two kinds of savings</h3><p>Serving cost counts the amount you eat. Multiplying that by your servings gives the meal cost. The full grocery bill rounds up to whole packs, except where a product is priced by weight. A shared list combines ingredients before rounding.</p>'+
 '<p>We compare the same quantities at the regular or published reference price and the sale price. References are benchmarks, not necessarily that store’s previous price. Missing comparisons display a dash. Totals use unrounded amounts before local currency rounding.</p>'+
 '<h3>How current are prices?</h3><p>Selected flyer and retailer promotions have local expiry dates. We hide expired offers. Refresh flyers reloads the published list and checks selected sources for Montréal, New York and Paris. London and Sydney use the latest published list only. Source results can be cached for one hour. If no matching price is confirmed, the app keeps unexpired published deals. Other locations use manually entered prices. Where a start date is unknown, the date first observed is used. In Montréal, prices are regional. We show a sample address or the closest listed branch of a chain when you choose a location. Other cities have sample branches. A directory listing does not confirm a local price. Confirm participating branches, stock and loyalty rules. Source links may roll to the next week.</p>'+
 '<p>Compare shows cost per 100 g or 100 ml. Lowest checkout and My list compare the full packs needed across qualifying offers. A one-store trip uses that chain’s deals and estimates the rest. Other ingredients use editable package estimates for five currencies. They are planning assumptions, not quotes from the featured retailer. Add your own prices to refine them. We do not convert currencies. No tax, travel, cookware, salt, pepper or water is included.</p>'+
 '<h3>Nutrition and cooking</h3><p>Calories and protein are rough estimates per serving based on typical ingredient values. Brands, trimming and cooking affect the result. Check labels for allergens and dietary restrictions. See '+ext('https://fdc.nal.usda.gov/','USDA FoodData Central')+' and '+ext('https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-internal-cooking-temperatures.html','Health Canada cooking temperatures')+'.</p>'+
 '<p>Device location is optional. The location and postal prefix stay in memory until cleared or you leave. External maps and flyers open only when clicked. Lists and entered prices stay in this browser. Refresh sends only the selected market code and a timestamp to this site. Recipe links share the city, recipe and servings only. No account required.</p>'+action('close','Back to recipes','','aj-button')+'</div>');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const a=b.dataset.act,v=b.dataset.i,i=+v;
 if(a==='close'||a==='cancel'){e.preventDefault();panel.close();return}
 if(a==='retry'){location.reload();return}
 if(a==='about'){about();return}
 if(!market)return;
 if(['near','flyers','compare'].includes(a))directory(a);
 if(a==='forget')setOrigin(null);
 if(a==='clearScope'){foodFilter='';
  origin=null;pinned=null;radius=0;$('store').value='';$('diet').value='';refreshDeals();render();
 }
 if(a==='useRadius'){foodFilter='';
  radius=+v;pinned=null;$('store').value='';$('diet').value='';refreshDeals();render();panel.close();
 }
 if(a==='shopMeals'||a==='newHere'){
  const b=v.startsWith('#')?byDistance.find(x=>x.id===Number(v.slice(1))):null;
  const store=brandStore(b?.name||v,b);
  if(a==='shopMeals')setShop(store,b);else edit(null,null,{store,address:b?.address});
 }
 if(a==='matchPrice'){const d=offers[i];setShop(d.store,null,d.key)}
 if(a==='cartAt'){foodFilter='';
  pinned=null;$('store').value=v;$('diet').value='';refreshDeals();render();shopping();
 }
 if(a==='bulk'){e.preventDefault();importFlyer()}
 if(a==='edit')edit();
 if(a==='price')edit(v,current);
 if(a==='list')shopping();
 if(a==='recipe')recipe(i);
 if(a==='trips')trips(i);
 if(a==='tripPick'){
  foodFilter='';pinned=null;refreshDeals();$('store').value=v;$('diet').value='';render();recipe(current);
 }
 if(a==='print')window.print();
 if(a==='share')copy(location.origin+pagePath('recipe',i));
 if(a==='reset'){foodFilter='';radius=0;pinned=null;$('store').value='';$('diet').value='';refreshDeals();render()}
 if(a==='toggle'||a==='delete'){
  plan=selected(i)?plan.filter(x=>x!==i):[...plan,i];storeCache();
  window.ajUsage?.(selected(i)?'item_add':'item_remove');render();
  if(a==='delete')shopping();else if(panel.open)recipe(i);else{notify(selected(i)?'Added to My list':'Removed from My list');document.querySelector('.card button[data-act="toggle"][data-i="'+i+'"]')?.focus({preventScroll:true})}
 }
 if(a==='remove'){foodFilter='';mine=mine.filter(m=>m!==offers[i]);refreshDeals();storeCache();render();document.querySelector('#sources details').open=true}
});
$('inside').addEventListener('change',e=>{
 const k=e.target.dataset.pantry;
 if(!k)return;
 pantry=pantry.includes(k)?pantry.filter(v=>v!==k):[...pantry,k];storeCache();
 const pos=panel.scrollTop;shopping();panel.scrollTop=pos;panel.querySelector('[data-pantry="'+k+'"]').focus({preventScroll:true});
});
panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
$('city').onchange=()=>{applyCity($('city').value);updateRoute('home',-1,true)};
$('servings').onchange=()=>{people=+$('servings').value;storeCache();render();updateRoute('home',-1,true);};
for(const id of ['diet','sort'])$(id).onchange=render;
$('store').onchange=()=>{foodFilter='';pinned=null;refreshDeals();render()};
// Canonical recipe pages are the default Montréal plan for four. Other city and serving choices stay shareable.
const linkRoot='/flyer-to-fork/',pages={"en": ["garlic-steak-crispy-potatoes", "lemon-chicken-broccoli-rice", "leek-potato-soup", "pesto-penne-blistered-tomatoes", "garlic-shrimp-leek-rice", "crispy-chickpea-kale-bowls", "seared-salmon-broccoli-mash", "blackberry-honey-oats", "tomato-chicken-penne"], "fr": ["bifteck-ail-pommes-de-terre", "poulet-au-citron-et-riz-au-brocoli", "potage-poireaux-pommes-de-terre", "pennes-pesto-tomates-poelees", "riz-crevettes-ail-poireaux", "pois-chiches-croustillants-chou-frise", "saumon-poele-brocoli-puree", "gruau-mures-miel", "pennes-poulet-tomates"]},cities={mtl:'montreal',nyc:'new-york',lon:'london',par:'paris',syd:'sydney',custom:'other-location'};
const cityFrom=x=>Object.keys(cities).find(k=>cities[k]===x);
const sections={near:'nearby-stores',flyers:'flyers',compare:'compare-prices',list:'shopping-list',about:'how-it-works',bulk:'import-deals',edit:'add-deal',home:'meals'};
let currentView='home',recipeId=-1,restoring=false,started=false;
const locale=()=>window.ajLocale?.()==='fr'?'fr':'en';
function readPage(){
 const legacy=new URLSearchParams(location.search),parts=location.pathname.replace(/^\/fr\//,"/").slice(linkRoot.length).split('/').filter(Boolean);
 let [group,name,loc,num,extra]=parts,view='home',idx=-1;
 let lang=group==='recettes'||group==='outils'?'fr':'en';
 if(group==='recipes'||group==='recettes'){idx=pages[lang].indexOf(name);if(idx>=0)view=extra==='compare'?'trips':'recipe'}
 if(group==='tools'||group==='outils')view=Object.keys(sections).find(k=>sections[k]===name)||'home';
 if(legacy.has('recipe')&&/^[0-8]$/.test(legacy.get('recipe'))){idx=+legacy.get('recipe');view='recipe'}
 const nc=Number(legacy.get('servings')||num?.split('-').pop()||(group||legacy.has('recipe')?4:cache.people)||4);
 const lc=legacy.get('city');
 return {view,idx,lang,group,city:cityFrom(loc)||(Object.hasOwn(cities,lc)?lc:group||legacy.has('recipe')?'mtl':cache.city||'mtl'),count:Number.isInteger(nc)&&nc>=1&&nc<=12?nc:4}
}
function pagePath(view=currentView,i=recipeId,lang=locale(),place=city,count=people){
 const recipeView=['recipe','trips'].includes(view),fr=lang==='fr';
 if(view==='home'&&place==='mtl'&&count===4)return (fr?'/fr':'')+linkRoot;
 let part=recipeView?(fr?'recettes/':'recipes/')+pages[lang][i]:(fr?'outils/':'tools/')+sections[view];
 const values=(place==='mtl'&&count===4&&view!=='trips')?'':'/'+(cities[place]||'montreal')+'/'+(fr?'portions-':'serves-')+count;
 return (fr&&recipeView&&!values?'/fr':'')+linkRoot+part+values+(view==='trips'?'/compare':'')+'/';
}
function updateRoute(view,i=-1,replace=false){
 if(!started||restoring||location.protocol==='file:')return;
 currentView=view;recipeId=i;
 const target=pagePath(),recipeView=['recipe','trips'].includes(view);
 if(target!==location.pathname||location.search){
  history[replace?'replaceState':'pushState']({fwk:false,flyer:true},'',target)
 }
 const text=recipeView?(window.ajL10n||String)(recipes[i][0]):view==='home'?'':$('dtitle')?.textContent;
 document.title=(text?text+' | ':'')+'Flyer to Fork | Arnaud Joakim';
 const canonical=recipeView?pagePath('recipe',i,locale(),'mtl',4):(locale()==='fr'?'/fr':'')+linkRoot;
 document.querySelector('link[rel=canonical]').href=location.origin+canonical;
 const reader=$('recipe-copy');if(reader)reader.hidden=true;
 document.querySelectorAll('link[hreflang]').forEach(e=>{if(!recipeView)e.href=location.origin+(e.hreflang==='fr-CA'?'/fr':'')+linkRoot;else e.href=location.origin+pagePath('recipe',i,e.hreflang==='fr-CA'?'fr':'en','mtl',4)});
}
function restorePage(first=false){
 const next=readPage();restoring=true;
 try{
  if(!first&&next.group&&next.lang!==locale())$('aj-locale')?.click();
  people=next.count;$('servings').value=people;
  if(first||next.city!==city)applyCity(next.city);else{storeCache();render()}
  if(panel.open)panel.close();
  switch(next.view){
   case 'recipe':recipe(next.idx);break;
   case 'trips':trips(next.idx);break;
   case 'near':case 'flyers':case 'compare':directory(next.view);break;
   case 'list':shopping();break;
   case 'about':about();break;
   case 'edit':edit();break;
   case 'bulk':importFlyer();break;
  }
 }finally{restoring=false;started=true}
 if(first&&!next.group&&!location.search){currentView='home';return}
 updateRoute(next.view,next.idx,true);
}
panel.addEventListener('close',()=>{if(!panel.open&&!restoring&&currentView!=='home')updateRoute('home',-1,true)});
addEventListener('popstate',()=>{if(started)restorePage()});
addEventListener('aj-locale-change',()=>{if(started&&!restoring)updateRoute(currentView,recipeId,true)});
function deepAnchor(a){if(!a||!a.closest('dialog'))return;const old=a.querySelector('[data-act="share"]');if(old&&$('aj-locale')&&!a.querySelector('[data-act="translate"]')){const l=document.createElement('button');l.type='button';l.dataset.act='translate';l.className='ghost';l.textContent=locale()==='fr'?'English':'Français';l.onclick=()=>{$('aj-locale').click();l.textContent=locale()==='fr'?'English':'Français'};old.after(l)}}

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
  const [file,feed]=await Promise.allSettled([fetchJSON('/flyer-to-fork/offers.json?check='+Date.now(),10000),city==='custom'?Promise.resolve(null):fetchJSON('/flyer-to-fork/refresh.php?city='+encodeURIComponent(city)+'&check='+Date.now())]);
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
  const feedback=city==='custom'?'Local dates checked. Add prices from your flyer.':['syd','lon'].includes(city)?published+' Verify local offers at the store.':count?count+' of '+offers.filter(d=>!d.mine).length+' flyer prices confirmed · '+(before===JSON.stringify(offers)?'No changes':'List updated'):published+' No live matches confirmed.';
  status.textContent=time+' · '+feedback;
 }finally{btn.disabled=false;$('city').disabled=false}
};
async function init(){
 try{
  const res=await fetch('/flyer-to-fork/offers.json?v=directory1',{cache:'no-store'});
  if(!res.ok&&res.status!==0)throw Error('Unavailable');
  markets=(await res.json()).markets;for(const m of markets)mergeQuotes(m,cache['latest-'+m.id]||[]);
 }catch{loadFailed=true;markets=[]}
 markets.push({id:'custom',city:'Other location',country:'Add deals',currency:cache.customCurrency||'USD',zone:Intl.DateTimeFormat().resolvedOptions().timeZone,stores:[]});
 $('city').innerHTML=markets.map(m=>opt(m.id,m.city)).join('');
 $('servings').innerHTML=Array.from({length:12},(_,i)=>opt(i+1,i+1,people)).join('');
 restorePage(true);
 document.body.dataset.ready='yes';$('reload').disabled=false;
 setInterval(()=>{if(localDate(market.zone)!==today){panel.close();foodFilter='';refreshDeals();render()}},60000);
}
init();
}
