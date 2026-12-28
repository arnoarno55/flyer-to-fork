// Exercise the app's actual URL generator and reader against both Apache rule sets.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8').replaceAll('\r','');
const script = read('../app.js');
const start = script.indexOf('// Canonical recipe pages');
const code = script.slice(start, script.indexOf('function updateRoute(', start));
const template = read('navigation.js');
assert.ok(script.includes(template.trim().replace('__FOLDER_NAMES__', code.match(/pages=(.+?),cities=/)[1])));
const ctx = { URLSearchParams, location:{ search:'' } };
vm.runInNewContext(code + '\nthis.slugs=pages;this.places=cities;', ctx);
let count = 0;
for (const lang of ['en','fr']) {
  const fr = lang === 'fr';
  const prefix = fr ? '/fr/flyer-to-fork/recettes/' : '/flyer-to-fork/';
  const lines = read(fr ? 'french-recipes.conf' : 'apache.txt').split('\n')
    .filter(s => s.startsWith('RewriteRule ^(') && s.includes(fr?'portions-':'recipes/') && s.includes(fr?'portions-':'serves-'));
  assert.equal(lines.length,2);
  const [slash, serve] = lines.map(s => new RegExp(s.split(' ')[1]));
  for (const [idx, name] of ctx.slugs[lang].entries()) {
    for (const city of Object.keys(ctx.places)) for(let n=1;n<=12;n++) for(const view of ['recipe','trips']) {
      const p = ctx.pagePath(view,idx,lang,city,n);
      assert.ok(p.startsWith(prefix),p);
      ctx.location.pathname=p;
      const result = ctx.readPage();
      assert.deepEqual([result.view,result.idx,result.city,result.count,result.lang],[view,idx,city,n,lang]);
      const rel = p.slice(prefix.length);
      const folder = (fr?'':'recipes/') + name;
      if (view==='recipe' && city==='mtl' && n===4) assert.equal(rel,folder+'/');
      else {
        assert.equal(rel.replace(serve,lines[1].split(' ')[2]),folder+'/index.html');
        assert.equal(rel.slice(0,-1).replace(slash,lines[0].split(' ')[2]),p);
        assert.ok(!serve.test(rel.replace(name,'no-such-recipe')));
        for(const bad of ['0','01','13','-2','x']) assert.ok(!serve.test(rel.replace(/-\d+\//,'-'+bad+'/')));
      }
      count++;
    }
  }
}
console.log(count+' recipe routes verified');
