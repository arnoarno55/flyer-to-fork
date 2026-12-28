// Canonical recipe pages are the default Montréal plan for four. Other city and serving choices stay shareable.
const linkRoot='/flyer-to-fork/',pages=__FOLDER_NAMES__,cities={mtl:'montreal',nyc:'new-york',lon:'london',par:'paris',syd:'sydney',custom:'other-location'};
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
 return (fr&&recipeView?'/fr':'')+linkRoot+part+values+(view==='trips'?'/compare':'')+'/';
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
