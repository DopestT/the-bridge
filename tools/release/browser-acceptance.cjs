const puppeteer=require('puppeteer-core'),fs=require('fs'),assert=require('assert/strict');
const guestOnly=process.env.QA_GUEST_ONLY==='1';const accounts=guestOnly?null:JSON.parse(fs.readFileSync(process.env.QA_ACCOUNTS||'.qa/accounts.json'));const base=process.env.QA_URL||'http://127.0.0.1:4198/dist/';const out=process.env.QA_OUTPUT||'.qa';const title='Release browser QA '+Date.now();
(async()=>{const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH || (process.platform === 'linux' ? '/usr/bin/chromium' : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),args:process.env.QA_CHROME_NO_SANDBOX==='1'?['--no-sandbox']:[]});try{const contexts=await Promise.all([browser.createBrowserContext(),browser.createBrowserContext()]);const pages=await Promise.all(contexts.map(c=>c.newPage()));const errors=[];for(const p of pages){p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width:390,height:844});await p.goto(base,{waitUntil:'networkidle0'});}const [a,b]=pages;
async function text(p,s){return p.evaluate(s=>document.querySelector(s)?.textContent||'',s)}
async function clickText(p,label){const handle=await p.evaluateHandle(label=>Array.from(document.querySelectorAll('#community button')).find(x=>x.textContent.trim()===label),label);assert(handle.asElement(),'missing '+label);await handle.asElement().click();}
async function waitText(p,s,t){await p.waitForFunction((s,t)=>document.querySelector(s)?.textContent.includes(t),{},s,t);}
async function login(p,user){await p.click('#communityLaunch');await p.waitForSelector('#authForm');await p.type('[name=email]',user.email);await p.type('[name=password]',user.password);await p.click('button[value=login]');await p.waitForSelector('#topicForm');}
for(const p of pages){
 await p.waitForSelector('.city-art',{visible:true});
 assert(await p.evaluate(()=>document.body.classList.contains('connected-release')&&document.querySelector('#worldMap').classList.contains('active')&&document.querySelector('#enterWorld').getClientRects().length===0),'connected release must arrive directly in the World');
 await p.click('#exitWorld');
 await p.waitForSelector('#enterWorld',{visible:true});
 assert(await p.evaluate(()=>document.activeElement.id==='enterWorld'),'exit returns focus to Enter World');
 await p.keyboard.press('Enter');
 await p.waitForSelector('.city-art',{visible:true});
 const focusAndEnter=async selector=>{await p.$eval(selector,el=>el.focus());await p.keyboard.press('Enter');};
 const headingFocused=()=>p.evaluate(()=>document.activeElement===document.querySelector('#placeView h1'));
 await focusAndEnter('#placeWorld button.island[data-place="crews"]');
 await p.waitForSelector('#placeView.active [data-open-entity]',{visible:true});
 assert(await headingFocused(),'Place arrival focuses its heading');
 await focusAndEnter('#placeView [data-open-entity]');
 await p.waitForFunction(()=>document.querySelectorAll('#depthTrail button').length>=3);
 assert(await headingFocused(),'Entity arrival focuses its heading');
 await focusAndEnter('#depthTrail [data-depth-index="1"]');
 await p.waitForFunction(()=>document.querySelectorAll('#depthTrail button').length===2);
 assert(await headingFocused(),'Place breadcrumb restores heading focus');
 await focusAndEnter('#depthTrail [data-depth-index="0"]');
 await p.waitForSelector('#worldMap.active .city-art',{visible:true});
}
if(guestOnly){assert.deepEqual(errors,[]);console.log(JSON.stringify({pass:true,checks:['guest auto-arrival','exit restores focus','keyboard re-entry','Place and Entity heading focus','breadcrumb return'],errors}));return;}
await a.screenshot({path:out+'/city-phone.png',fullPage:true});await login(a,accounts[0]);await a.type('#topicForm [name=title]',title);await a.type('#topicForm [name=summary]','Temporary QA topic, not community activity.');await a.click('#topicForm button');await waitText(a,'#communityContent h1',title);await a.type('#community form textarea','Browser QA post');await a.click('#community form button');await waitText(a,'#communityContent article','Browser QA post');
await login(b,accounts[1]);const card=await b.evaluateHandle(t=>Array.from(document.querySelectorAll('#topicList article')).find(x=>x.textContent.includes(t)).querySelector('button'),title);await card.asElement().click();await waitText(b,'#communityContent article','Browser QA post');await clickText(b,'Reply');await b.type('#community form textarea','Browser QA reply');await b.click('#community form button');await b.waitForFunction(()=>document.querySelectorAll('#community article').length>=2);await clickText(a,'Refresh conversation');await a.waitForFunction(()=>document.querySelectorAll('#community article').length>=2);
await a.screenshot({path:out+'/conversation-phone.png',fullPage:true});await a.reload({waitUntil:'networkidle0'});await a.click('#communityLaunch');await a.waitForSelector('#topicForm');assert((await text(a,'#topicList')).includes(title),'reload persistence');
await clickText(b,'Report');await waitText(b,'#communityStatus','Report received');await clickText(b,'Block author');await b.waitForFunction(()=>!Array.from(document.querySelectorAll('#community article p')).some(x=>x.textContent==='Browser QA post'));await clickText(b,'Profile & privacy');await waitText(b,'#communityContent','Blocked Citizen');await clickText(b,'Unblock');await b.waitForFunction(()=>!document.querySelector('#communityContent').textContent.includes('Blocked Citizen'));
await clickText(a,'Sign out');await a.waitForSelector('#authForm');assert.equal(await a.$('#topicForm'),null);await a.reload({waitUntil:'networkidle0'});await a.click('#communityLaunch');await a.waitForSelector('#authForm');assert(!await a.evaluate(()=>document.querySelector('#communityContent').textContent.includes('Browser QA reply')));
for(const width of [320,390,768,1440]){await a.setViewport({width,height:900});const o=await a.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1||document.querySelector('#community').getBoundingClientRect().width>innerWidth);assert(!o,'overflow '+width);}assert.deepEqual(errors,[]);console.log(JSON.stringify({pass:true,url:base,checks:['guest auto-arrival','exit restores focus','keyboard re-entry','Place and Entity heading focus','breadcrumb return','two-account login','create topic','post and reply','cross-account read','reload persistence','private report receipt','block and unblock','signout clears account UI','320/390/768/1440 no overflow'],errors}));fs.writeFileSync(out+'/browser-result.json',JSON.stringify({pass:true,url:base,title,checks:16},null,2));}finally{await browser.close();}})().catch(e=>{console.error(e.stack);process.exitCode=1});
