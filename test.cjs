const assert=require('node:assert/strict');
const {ingredients,recipes}=require('./recipes.js');
const {localDate,inDate,priceLine,totals}=require('./app.js');
const {markets}=require('./offers.json');
assert.equal(localDate('America/Toronto',new Date('2026-12-17T04:59Z')),'2026-12-16');
assert.equal(localDate('Australia/Sydney',new Date('2026-12-16T13:01Z')),'2026-12-17');
const testStore={from:'2026-12-10',to:'2026-12-16'};
assert(inDate(testStore,'2026-12-16')&&!inDate(testStore,'2026-12-17')&&!inDate(testStore,'2026-12-09'));
const coffee={sale:3,regular:5,qty:500,unit:'g'};
const cost=(size,d=coffee)=>priceLine('pasta',size,d,markets[0],ingredients);
assert.deepEqual(totals([cost(750)]),{used:4.5,usual:7.5,checkout:6,before:10,saved:3,billSaved:4});
assert.equal(cost(500).count,1);
assert.equal(cost(1500,{...coffee,limit:2}).checkout,null);
assert.equal(totals([cost(200,{...coffee,regular:null})]).saved,null);
assert.equal(cost(453.59237,{...coffee,qty:1,unit:'lb',loose:true}).checkout,3);
for(const r of recipes){
 assert(r[4].length>=3);
 for(const [k,n] of Object.entries(r[3])){
  assert(ingredients[k]&&n>0);
  assert(ingredients[k].slice(2).every(x=>Number.isFinite(x)&&x>=0));
 }
}
const ids=new Set();
let count=0;
for(const m of markets){
 assert(!ids.has(m.id)&&/^[a-z]{3,12}$/.test(m.id)&&m.id!=='custom');
 ids.add(m.id);
 assert(['CAD','GBP','EUR','USD','AUD'].includes(m.currency));
 const today=localDate(m.zone);
 for(const s of m.stores){
  assert(s.name&&s.address);
  for(const o of s.offers){
   const f=o.from||s.from,t=o.to||s.to;
   for(const date of [f,t])assert.equal(new Date(date).toISOString().slice(0,10),date);
   assert(f<=t&&Date.parse(t)-Date.parse(f)<=40*86400000);
   assert(ingredients[o.key]&&recipes.some(r=>r[3][o.key]));
   assert(o.sale>0&&Number.isFinite(o.sale)&&Number.isFinite(o.qty)&&o.qty>0);
   assert(o.regular===null||Number.isFinite(o.regular)&&o.regular>=o.sale);
   assert((ingredients[o.key][1]==='g'?['g','kg','lb','oz']:['ml','L']).includes(o.unit));
   assert(!o.limit||Number.isInteger(o.limit)&&o.limit>0);
   const url=new URL(o.source||s.source);
   assert(url.protocol==='https:'&&!url.username&&!url.password);
   if(inDate({from:f,to:t},today))count++;
  }
 }
}
console.log('Passed package rounding, portion costs, missing comparisons, dates and limits.',count,'active offers in the file.');
const {distanceKm,branchesNear,prefixFor,bestLine,matchedSavings,readDeal}=require('./app.js');
const mtl=markets.find(m=>m.id==='mtl');
assert.equal(distanceKm([45,-73],[45,-73]),0);
assert(Math.abs(distanceKm([0,0],[0,1])-111.195)<.01);
const a=prefixFor(mtl,'h2j 1y9');
assert.equal(a.label,'H2J');
assert.deepEqual(a.point,prefixFor(mtl,'H2J').point);
assert(!prefixFor(mtl,'Z9Z')&&!prefixFor(mtl,'H2Jabc'));
const ordered=branchesNear(mtl,a.point);
assert(ordered.length>150&&ordered[0].km<1);
assert(ordered.every((b,j)=>!j||b.km>=ordered[j-1].km));
for(const m of markets){
 const seen=new Set();
 for(const [name,address,lat,lon] of m.branches){
  assert(m.flyers[name]&&address&&Math.abs(lat)<=90&&Math.abs(lon)<=180);
  assert(!seen.has(address));seen.add(address);
 }
 for(const url of Object.values(m.flyers))assert.equal(new URL(url).protocol,'https:');
 for(const s of m.stores)assert(m.flyers[s.brand||s.name]);
}
const offersForTest=[{...coffee,key:'pasta',sale:2,qty:500},{...coffee,key:'pasta',sale:3,qty:1000}];
assert.equal(bestLine('pasta',400,offersForTest,mtl,ingredients).d.qty,1000);
assert.equal(bestLine('pasta',400,offersForTest,mtl,ingredients,true).d.qty,500);
assert.equal(bestLine('pasta',800,offersForTest,mtl,ingredients,true).d.qty,1000);
assert.equal(matchedSavings([cost(500),cost(500,{...coffee,regular:null})]),2);
assert.deepEqual(readDeal('Pâtes 500 g 1,99 $'),{key:'pasta',qty:500,unit:'g',sale:1.99,loose:false});
assert.equal(readDeal('Broccoli $1.44/lb').loose,true);
assert.equal(readDeal('Chicken breast $4.86/lb').sale,4.86);
for(const row of ['Pasta 2 x 500g $5','Salmon $5','Pasta sauce 500g $5','Pasta 200-500g $3','Broccoli $1/lb $2/lb','Pasta 500 ml $3','Pasta $2 500g clubcard'])assert(!readDeal(row));
console.log('Passed branch coverage, offer links, distance, postal prefixes, checkout choices and pasted flyer tests.');
