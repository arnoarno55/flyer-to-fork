"""Exercise the static build on localhost, with no publishing credentials."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import subprocess
import threading
import time
import re


class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(release, get, base):
    subprocess.run(['php','-l',str(Path(__file__).with_name('refresh.php'))],check=True)
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    if not chrome:
        raise SystemExit('Install Chrome to run the layout checks')
    out=Path('previews').resolve()
    out.mkdir(exist_ok=True)
    with TemporaryDirectory() as tmp:
        site=Path(tmp)/'web'
        root=site/'flyer-to-fork'
        root.mkdir(parents=True)
        for asset in ('brand.css','site.css','pilot-light.svg','fonts/dmsans.woff2','fonts/fredoka.woff2','fonts/outfit.woff2'):
            p=site/'brand'/asset
            p.parent.mkdir(parents=True,exist_ok=True)
            for attempt in (0,1,2):
                try:
                    p.write_bytes(get(base+'brand/'+asset))
                    break
                except OSError:
                    if attempt==2:
                        raise
                    time.sleep(2)
        for name,data in release.items():
            (root/name).write_bytes(data)
        page="""<!doctype html><meta charset=utf-8><style>*{margin:0;border:0;}iframe{display:block;transform-origin:top left;}</style>
        <iframe src="/flyer-to-fork/" width="WIDTH" height="HEIGHT"></iframe>
        <script>
        const frame=document.querySelector('iframe');
        frame.onload=async()=>{
          const w=frame.contentWindow,d=w.document,by=id=>d.getElementById(id);
          const test=(x,label)=>{if(!x)throw Error(label)};
          try{
            for(let i=0;i<100&&d.body.dataset.ready!=='yes';i++)await new Promise(r=>setTimeout(r,30));
            await d.fonts.ready;
            test(d.body.dataset.ready==='yes','init');
            test(d.querySelector('.aj-sign img').naturalWidth>0,'branding');
            test(d.documentElement.scrollWidth<=w.innerWidth+1,'page overflow '+d.documentElement.scrollWidth+' vs '+w.innerWidth);
            test(d.querySelectorAll('#city option').length>=6,'city list');
            test(d.querySelector('.card'),'recipe cards');
            by('reload').click();
            for(let i=0;i<80&&by('reload').disabled;i++)await new Promise(r=>setTimeout(r,35));
            test(!by('reload').disabled && by('checked').textContent.includes('Published list checked'),'refresh fallback');
            test(d.querySelector('.card'),'refresh cleared meals');
            const tap=(name)=>d.querySelector('[data-act="'+name+'"]').click();
            const fits=label=>test(by('panel').scrollWidth<=by('panel').clientWidth+1,label+' overflow');
            const change=(id,val)=>{by(id).value=val;by(id).dispatchEvent(new w.Event('change'))};
            tap('near');
            test(by('gps')&&by('fsa')&&by('results').children.length,'store directory');
            fits('directory');
            by('fsa').value='bad';by('postal').requestSubmit();
            test(by('geoState').textContent.includes('No Montréal'),'invalid prefix');
            by('fsa').value='h2j 1y9';by('postal').requestSubmit();
            test(by('results').textContent.includes('km'),'manual origin');
            test(!w.localStorage.getItem('flyer-fork-v1').includes('H2J'),'postal code stored');
            change('radius','3');
            by('term').value='METRO';by('term').dispatchEvent(new w.Event('input'));
            test(by('results').textContent.includes('Metro'),'find store');
            fits('results');
            tap('forget');
            Object.defineProperty(w.navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(ok,err)=>err({code:1})}});
            by('gps').click();test(by('geoState').textContent.includes('declined'),'denied');
            w.navigator.geolocation.getCurrentPosition=(ok,err)=>err({code:3});
            by('gps').click();test(by('geoState').textContent.includes('unavailable'),'timeout');
            w.navigator.geolocation.getCurrentPosition=ok=>ok({coords:{latitude:0,longitude:0}});
            by('gps').click();test(by('geoState').textContent.includes('50 km'),'outside region');
            w.navigator.geolocation.getCurrentPosition=ok=>ok({coords:{latitude:45.516319,longitude:-73.558139,accuracy:10}});
            by('gps').click();
            test(by('results').textContent.includes('Sainte-Catherine')&&by('resultCount').textContent.includes('Closest'),'device origin');
            test(!w.localStorage.getItem('flyer-fork-v1').includes('45.516319'),'GPS stored');
            change('radius','5');
            if(d.querySelector('[data-act=useRadius]')){
             tap('useRadius');
             test(by('scope').textContent.includes('5 km')&&d.querySelector('.card'),'radius filter');
             tap('near');
            }
            tap('forget');tap('flyers');fits('flyers');
            test(by('resultCount').textContent.includes('flyers'),'flyer directory');
            by('term').value='costco';by('term').dispatchEvent(new w.Event('input'));
            test(by('results').textContent.includes('Costco')&&by('results').querySelector('a[href*="costco"]'),'Costco link');
            tap('compare');fits('prices');by('panel').close();
            tap('flyers');tap('bulk');
            by('batchStore').value='Budget Mart';by('batchDate').value=by('batchDate').min;
            by('pasteItems').value='Pâtes 500 g 1,99 $'+String.fromCharCode(10)+'Broccoli $1.44/lb';
            by('bulk').requestSubmit();
            test(by('matches').querySelectorAll('input').length===2&&by('accept').disabled,'review matches');
            by('matches').querySelector('input').click();by('accept').click();
            test(by('store').value==='Budget Mart','batch commit');
            tap('clearScope');tap('compare');
            change('byFood','pasta');test(by('results').textContent.includes('Budget Mart'),'comparison');
            by('panel').close();
            by('sources').querySelector('[data-act=remove]').click();
            if(d.querySelector('#featured [data-act=trips]')){
             by('featured').querySelector('[data-act=trips]').click();
             fits('trip comparison');
             test(by('dtitle').textContent.includes('one-store'),'trip comparison title');
             const first=d.querySelector('.place:not(.mixed .place) [data-act=tripPick]');
             test(first&&first.dataset.i,'store option missing');first.click();
             test(by('store').value===first.dataset.i&&by('panel').open,'single-store choice');
             by('panel').close();tap('clearScope');
            }
            const pick=d.querySelector('.card button[data-act=recipe]');
            pick.click();
            test(by('panel').open && by('panel').scrollWidth<=by('panel').clientWidth+1,'recipe layout');
            by('inside').querySelector('[data-act=toggle]').click();
            by('inside').querySelector('[data-act=list]').click();
            const item=by('inside').querySelector('[data-pantry]');
            test(item,'shopping list');item.click();
            test(by('inside').querySelector('[data-pantry]').checked,'pantry');
            by('inside').querySelector('[data-act=delete]').click();
            by('panel').close();
            d.querySelector('[data-act=edit]').click();
            by('shop').value='Test Market';
            by('sale').value='4';by('regular').value='3';by('entry').requestSubmit();
            test(by('err').textContent,'invalid price');
            by('regular').value='6';by('entry').requestSubmit();
            test(!by('panel').open && by('store').value==='Test Market','local deal');
            by('diet').value='Vegan';by('diet').dispatchEvent(new w.Event('change'));
            test(d.querySelector('.empty'),'no matches');
            by('city').value='custom';by('city').dispatchEvent(new w.Event('change'));
            test(by('notice').textContent.length>0,'empty city');
            w.localStorage.clear();
            document.body.dataset.result='pass';
          }catch(e){document.body.dataset.result=e.message}
        };
        </script>"""
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(site)))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url='http://127.0.0.1:'+str(server.server_port)+'/preview.html'
        try:
            for width,height in [(320,970),(390,970),(640,960),(1280,960)]:
                file=site/'preview.html'
                markup=page.replace('WIDTH',str(width)).replace('HEIGHT',str(height))
                file.write_text(markup)
                def run(flag):
                    for try_no in range(2):
                        with TemporaryDirectory(dir=tmp) as profile:
                            cmd=[chrome,'--headless','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking',
                                 '--no-sandbox','--user-data-dir='+profile,'--virtual-time-budget=5500',
                                 '--window-size='+str(width)+','+str(height),flag,url]
                            try:
                                return subprocess.run(cmd,capture_output=True,check=True,timeout=24).stdout.decode()
                            except subprocess.TimeoutExpired:
                                if try_no: raise
                doc=run('--dump-dom')
                result=re.search(r'data-result="([^"]*)"',doc)
                if not result or result[1]!='pass':
                    raise SystemExit('Preview failed at '+str(width)+': '+(result[1][:120] if result else 'initialization timeout'))
                print('Chrome controls, forms and layout passed at',width,'px',flush=True)
                if width in (390,1280):
                    file.write_text(markup.split('<script>')[0])
                    run('--screenshot='+str(out/('preview-'+str(width)+'.png')))
                    if width==390:
                        for page_name,steps in [
                            ('near', "d.querySelector('[data-act=near]').click();by('fsa').value='H2J';by('postal').requestSubmit();"),
                            ('compare', "d.querySelector('#featured [data-act=trips]')?.click();")]:
                            file.write_text(markup.split('            test(d.body.dataset')[0]+steps+"}catch(e){} };</script>")
                            run('--screenshot='+str(out/('preview-'+page_name+'.png')))
        finally:
            server.shutdown()
