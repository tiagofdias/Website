import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {adminMocks} from './admin-fixture.mjs';
// Set BROWSER_PATH to use an installed browser instead of Playwright's own.
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,headless:true});
const part=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const token=(seconds,name)=>`${part({alg:'HS256'})}.${part({name,exp:Math.floor(Date.now()/1000)+seconds})}.test-only`;
const signIn=async page=>{await page.getByLabel('Username',{exact:true}).fill('owner');await page.getByLabel('Password',{exact:true}).fill('Test password');await page.getByRole('button',{name:'Sign in',exact:true}).click()};
try{
 for(const width of [390,1440])for(const cause of ['timer','rejected save']){
  const page=await browser.newPage({viewport:{width,height:950}}),state=await adminMocks(page,{authenticated:false}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const first=token(cause==='timer'?8:3600,'first'),second=token(3600,'second'),saves=[];
  await page.addInitScript(value=>{if(!sessionStorage.seeded){sessionStorage.seeded='1';localStorage.setItem('token',value)}},first);
  await page.route('**/api/login',route=>route.fulfill({json:{token:second}}));
  await page.route('**/api/projects/*',route=>{
   if(route.request().method()!=='PUT')return route.fallback();
   const authorization=route.request().headers().authorization;saves.push(authorization);
   return authorization===`Bearer ${second}`?route.fallback():route.fulfill({status:401,body:'Unauthorized'});
  });
  await page.goto('http://127.0.0.1:5173/admin?section=projects');
  await page.locator('.cms-record-title').first().click();
  const name=page.locator('.cms-editor').getByLabel('Project name',{exact:false}).first();await name.fill('Unsaved rename');
  const save=page.getByRole('button',{name:'Save project',exact:true});
  if(cause==='rejected save')await save.click();
  const dialog=page.locator('.cms-sign-in-again');await dialog.waitFor({timeout:15000});
  assert.equal(await name.inputValue(),'Unsaved rename','The draft survives the session ending');
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:`${process.env.SCREENSHOT_DIR}/admin-session-${width}.png`});
  const reads=state.reads.length;await signIn(page);await dialog.waitFor({state:'detached'});
  assert.equal(await name.inputValue(),'Unsaved rename','The draft survives signing in again');
  assert.equal(state.reads.length,reads,'Signing in again does not reload the list behind the editor');
  await save.click();await page.locator('.cms-editor').waitFor({state:'detached'});
  assert.equal(saves.at(-1),`Bearer ${second}`);assert.equal(state.projects[0].name,'Unsaved rename');assert.deepEqual(errors,[]);
  console.log(`PASS ${width}px, ${cause}: draft kept, signed in again, saved with the new session`);await page.close();
 }
 const page=await browser.newPage();await adminMocks(page,{authenticated:false});await page.addInitScript(value=>{if(!localStorage.token)localStorage.setItem('token',value)},token(3,'short'));
 await page.goto('http://127.0.0.1:5173/admin?section=projects');await page.locator('.cms-app').waitFor();await page.locator('main.cms-login').waitFor({timeout:10000});
 console.log('PASS with no editor open, an ended session shows the login page');
}finally{await browser.close()}
