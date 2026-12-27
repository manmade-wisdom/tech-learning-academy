'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const homepage = read('index.html');
const coursePaths = {
  'corporate-it.html':7,'web-fundamentals.html':5,'react.html':7,
  'dotnet.html':7,'python.html':5,'sql.html':5,'github-workflow.html':5,
  'testing.html':5,'sonarqube.html':5,'devops.html':5,'cloud.html':5,
  'production-security.html':6,'ai-at-work.html':1,'employee-project.html':5
};
function element(){
  return {dataset:{},children:[],value:'',textContent:'',disabled:false,checked:false,open:false,
    innerHTML:'',replaceChildren(){this.children=[]},append(...c){this.children.push(...c)},
    setAttribute(){},querySelectorAll(){return[]},querySelector(s){return this[s]??(this[s]=element())}};
}
function createCatalog(initial={}){
  const store = new Map(Object.entries(initial)), ids = {};
  const document={documentElement:{},getElementById:id=>ids[id]??(ids[id]=element()),
    querySelectorAll:()=>[],createElement:element};
  const script=homepage.match(/<script>\s*(const data=[\s\S]*?)<\/script>/)[1].split("$('lang').onclick")[0];
  const ctx=vm.createContext({document,localStorage:{getItem:k=>store.get(k)??null,
    setItem:(k,v)=>store.set(k,v)},trackLearning:()=>{}});
  const render=()=>vm.runInContext('render()',ctx);
  vm.runInContext(script,ctx);render();
  return {store,ids,search(q){ids.search.value=q;render()},render};
}
test('all 15 introductions, distinct React search, clear, whitespace and empty results',()=>{
  const c=createCatalog({'tla2-done':'[2,11]','tla-react-progress':'["0","1"]'});
  assert.equal(c.ids.modules.children.length,15);
  assert.equal(c.ids.progressText.textContent,'2 / 15 introductions completed');
  c.search('React');
  assert.equal(c.ids.modules.children.length,1);
  assert.match(c.ids.modules.children[0].innerHTML,/React \+ TypeScript/);
  assert.match(c.ids.modules.children[0].innerHTML,/2 \/ 7 detailed lessons completed/);
  assert.match(c.ids.modules.children[0].innerHTML,/href="react\.html"/);
  assert.equal(c.ids['module-results'].textContent,'Showing 1 of 15 technology modules · Search is active.');
  c.search('  REACT  ');assert.equal(c.ids.modules.children.length,1);
  c.search('missingxyz');assert.equal(c.ids['module-results'].textContent,'Showing 0 of 15 technology modules · Search is active.');
  c.search('');assert.equal(c.ids.modules.children.length,15);
});
test('complete and undo preserves visible module and independent course progress',()=>{
  const c=createCatalog({'tla2-done':'[2,11]','tla-react-progress':'["0","1"]'});
  c.search('React');c.ids.modules.children[0].querySelector('button').onclick();
  assert.equal(c.ids.progressText.textContent,'1 / 15 introductions completed');
  assert.equal(c.ids.modules.children.length,1);
  c.ids.modules.children[0].querySelector('button').onclick();
  assert.equal(c.ids.progressText.textContent,'2 / 15 introductions completed');
  assert.equal(c.store.get('tla-react-progress'),'["0","1"]');
});
test('duplicate, out-of-range and malformed saved introduction progress is sanitized',()=>{
  const c=createCatalog({'tla2-done':'[2,2,99,-1,"bad"]','tla-react-progress':'["0","0","9","bad"]'});
  assert.equal(c.ids.progressText.textContent,'1 / 15 introductions completed');
  c.search('React');assert.match(c.ids.modules.children[0].innerHTML,/1 \/ 7 detailed lessons completed/);
  assert.equal(createCatalog({'tla2-done':'not-json'}).ids.progressText.textContent,'0 / 15 introductions completed');
});
test('every catalog introduction has a working local detailed course link',()=>{
  const c=createCatalog();
  for(const article of c.ids.modules.children){
    const href=article.innerHTML.match(/class="btn course-open" href="([^"]+)"/)?.[1];
    assert.ok(href,'missing detailed course link');
    assert.ok(Object.hasOwn(coursePaths,href),href);
    assert.ok(fs.existsSync(path.join(root,href)),href);
  }
});
for(const [file,n] of Object.entries(coursePaths)){
  test(file+' has every expected lesson, progress checkbox, and roadmap anchor',()=>{
    const html=read(file);
    assert.equal([...html.matchAll(/<article id="lesson-(\d+)">/g)].length,n);
    assert.equal([...html.matchAll(/<input[^>]*data-step="(\d+)"/g)].length,n);
    assert.equal([...html.matchAll(/data-lesson-status="(\d+)"/g)].length,n);
    assert.match(html,/<script src="course-progress\.js"><\/script>/);
    for(let i=1;i<=n;i++) {
      assert.match(html,new RegExp('id="lesson-'+i+'"'));
      assert.match(html,new RegExp('href="#lesson-'+i+'"'));
    }
  });
}
test('FDE, Cybersecurity, existing tech stack and homepage hero stay linked',()=>{
  for(const target of ['advanced-fde.html','fde-interview.html','cybersecurity.html','foundations.html','employee-project.html']){
    assert.ok(fs.existsSync(path.join(root,target)),target);
    assert.ok(homepage.includes('href="'+target+'"')||homepage.includes('href="'+target+'#'),target);
  }
  assert.ok(fs.existsSync(path.join(root,'option-c-hero.webp')));
  assert.match(homepage,/<img class="original-hero" src="option-c-hero\.webp"/);
  assert.ok(read('sitemap.xml').includes('/web-fundamentals.html'));
});
test('shared course progress saves, resumes and resets without relying on a live backend',()=>{
  const shared=read('course-progress.js');
  function check(n,legacy,key){
    let saved=legacy?'["0","1"]':null, reset=element(),oldReset=element(),status=element(),bar=element(),resume=element(),markers=Array.from({length:n},element);
    const boxes=Array.from({length:n},(_,i)=>({...element(),dataset:{step:String(i)},checked:legacy&&i<2,handlers:[],
      addEventListener(e,fn){this.handlers.push(fn)},change(){this.handlers.forEach(fn=>fn())}}));
    oldReset.handlers=[];oldReset.addEventListener=(e,f)=>oldReset.handlers.push(f);
    oldReset.click=()=>{boxes.forEach(b=>b.checked=false);saved='[]';oldReset.handlers.forEach(fn=>fn())};
    const panel={dataset:{courseKey:key,legacy:String(legacy)},querySelector(s){
      if(s==='[data-course-status]')return status;if(s==='progress')return bar;
      if(s==='#resume-course')return resume;if(s==='#reset-course')return reset;
      return markers[Number(s.match(/"(\d+)"/)[1])]}};
    vm.runInNewContext(shared,{document:{querySelector:()=>panel,querySelectorAll:()=>boxes,getElementById:()=>oldReset},
      localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v}});
    assert.equal(status.textContent,(legacy?2:0)+' / '+n+' lessons completed');
    assert.equal(resume.href,legacy?'#lesson-3':'#lesson-1');
    const i=legacy?2:0;boxes[i].checked=true;boxes[i].change();
    assert.equal(status.textContent,(legacy?3:1)+' / '+n+' lessons completed');
    if(!legacy)assert.equal(saved,'["0"]');
    reset.onclick();assert.equal(status.textContent,'0 / '+n+' lessons completed');assert.ok(boxes.every(b=>!b.checked));
  }
  check(7,true,'tla-react-progress');check(5,false,'tla-course-python');
});
