'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
let server,browser,base;
before(async()=>{
  server=http.createServer(async(req,res)=>{
    try{
      const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
      const filename=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
      if(!filename.startsWith(root+path.sep)){res.writeHead(403).end();return}
      const data=await fs.readFile(filename);
      const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.xml':'application/xml'}[path.extname(filename)]||'application/octet-stream';
      res.writeHead(200,{'content-type':type}).end(data);
    }catch{res.writeHead(404).end('Not found')}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
});
after(async()=>{
  if(browser)await browser.close();
  if(server)await new Promise(resolve=>server.close(resolve));
});
async function run(t,fn,viewport={width:1440,height:1000}){
  const context=await browser.newContext({viewport});
  await context.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await context.addInitScript(()=>{if(location.origin!=='null')localStorage.setItem('tla2-analytics-consent','"no"')});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  try{await fn(page);assert.deepEqual(errors,[],'unexpected client errors')}
  finally{await context.close()}
}
test('catalog: React filter, clear results, completion, direct course navigation',async t=>run(t,async page=>{
  await page.goto(base);
  await page.evaluate(()=>{localStorage.setItem('tla2-done','[2,11]');localStorage.setItem('tla-react-progress','["0","1"]')});
  await page.reload();
  assert.equal(await page.locator('#modules article').count(),15);
  assert.equal(await page.locator('#progressText').innerText(),'2 / 15 introductions completed');
  await page.locator('#search').fill('React');
  assert.equal(await page.locator('#modules article').count(),1);
  assert.equal(await page.locator('#module-results').innerText(),'Showing 1 of 15 technology modules · Search is active.');
  assert.equal(await page.locator('.course-card-progress').innerText(),'2 / 7 detailed lessons completed');
  await page.locator('#modules article button').click();
  assert.equal(await page.locator('#progressText').innerText(),'1 / 15 introductions completed');
  assert.equal(await page.locator('#modules article').count(),1);
  await page.locator('#clear-search').click();assert.equal(await page.locator('#modules article').count(),15);
  await page.locator('#search').fill('missingxyz');
  assert.equal(await page.locator('#modules article').count(),0);
  await page.locator('#clear-search').click();
  await page.locator('#search').fill('  REACT  ');
  await page.locator('#modules .course-open').click();await page.waitForURL('**/react.html');
  assert.equal(await page.locator('[data-course-status]').innerText(),'2 / 7 lessons completed');
  assert.equal(await page.locator('#resume-course').innerText(),'Continue lesson 3 →');
  await page.locator('input[data-step="2"]').check();
  assert.equal(await page.locator('[data-course-status]').innerText(),'3 / 7 lessons completed');
  await page.reload();assert.equal(await page.locator('[data-course-status]').innerText(),'3 / 7 lessons completed');
  await page.goto(base+'/#courses');await page.locator('#search').fill('React');
  assert.equal(await page.locator('.course-card-progress').innerText(),'3 / 7 detailed lessons completed');
}));
const coursePaths={'corporate-it':7,'web-fundamentals':5,'react':7,'dotnet':7,'python':5,'sql':5,'github-workflow':5,'testing':5,'sonarqube':5,'devops':5,'cloud':5,'production-security':6,'ai-at-work':1,'employee-project':5};
for(const [course,n] of Object.entries(coursePaths)){
  test(course+': every lesson visible, completion persists and reset works',async t=>run(t,async page=>{
    await page.goto(base+'/'+course+'.html');
    assert.equal(await page.locator('article[id^="lesson-"]').count(),n);
    assert.equal(await page.locator('.course-outline ol li').count(),n);
    assert.equal(await page.locator('input[data-step]').count(),n);
    await page.locator('input[data-step="0"]').check();
    assert.equal(await page.locator('[data-course-status]').innerText(),'1 / '+n+' lessons completed');
    await page.reload();assert.ok(await page.locator('input[data-step="0"]').isChecked());
    assert.equal(await page.locator('[data-course-status]').innerText(),'1 / '+n+' lessons completed');
    await page.locator('#reset-course').click();
    assert.equal(await page.locator('[data-course-status]').innerText(),'0 / '+n+' lessons completed');
    assert.equal(await page.locator('input[data-step]:checked').count(),0);
  }));
}
test('mobile homepage navigation and FDE/Cybersecurity links',async t=>run(t,async page=>{
  await page.goto(base);
  await page.locator('#mobile-menu').click();
  await page.locator('.academy-nav-group').filter({hasText:'Cybersecurity'}).locator('summary').click();
  await page.locator('#academy-main-nav a[href="cybersecurity.html"]').click();
  await page.waitForURL('**/cybersecurity.html');
  assert.match(await page.title(),/Cybersecurity Academy/);
}, {width:390,height:844}));
test('FDE interview and practice feedback',async t=>run(t,async page=>{
  await page.goto(base+'/fde-interview.html');
  await page.locator('input[name="mock-choice"][value="1"]').check();
  await page.locator('#submit-answer').click();
  assert.match(await page.locator('#quiz-feedback').innerText(),/^Correct\./);
  assert.match(await page.locator('#score-summary').innerText(),/1 \/ 1 answered correctly/);
  await page.locator('#next-answer').click();
  assert.match(await page.locator('#question-count').innerText(),/Question 2 \/ 18/);
}));
test('Advanced FDE local evaluation and controlled tool approval',async t=>run(t,async page=>{
  await page.goto(base+'/advanced-fde.html');
  await page.locator('#evaluate').click();
  const result=await page.locator('#eval-result strong').innerText();
  const counts=result.match(/^(\d+) \/ (\d+) tests passed/);
  assert.ok(counts&&Number(counts[2])>0&&counts[1]===counts[2],result);
  await page.locator('#tool').selectOption('create');await page.locator('#propose').click();
  assert.ok(await page.locator('#approve').isEnabled());
  await page.locator('#approve').click();
  assert.match(await page.locator('#tool-result').innerText(),/No external action performed/);
}));
test('Cybersecurity knowledge checks and persistent progress',async t=>run(t,async page=>{
  await page.goto(base+'/cybersecurity.html');
  await page.locator('#module-1 summary').click();
  await page.locator('input[name="q0"][value="0"]').check();
  await page.locator('[data-q="0"]').click();
  assert.match(await page.locator('#result-0').innerText(),/^Not quite/);
  await page.locator('input[name="q0"][value="1"]').check();
  await page.locator('[data-q="0"]').click();
  assert.match(await page.locator('#result-0').innerText(),/^Correct/);
  await page.locator('input[name="q8"][value="1"]').check();
  await page.locator('[data-q="8"]').click();
  assert.equal(await page.locator('#progress-label').innerText(),'2 / 12 checks passed');
  await page.reload();assert.equal(await page.locator('#progress-label').innerText(),'2 / 12 checks passed');
  await page.locator('#reset').click();assert.equal(await page.locator('#progress-label').innerText(),'0 / 12 checks passed');
}));
