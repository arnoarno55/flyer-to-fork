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
        finally:
            server.shutdown()
