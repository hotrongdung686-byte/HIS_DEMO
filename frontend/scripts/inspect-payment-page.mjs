import {chromium} from '@playwright/test';
const headers={Authorization:'Basic '+Buffer.from('admin:Demo@123').toString('base64')};
const state=await(await fetch('http://localhost:8090/api/state',{headers})).json();
const candidates=[];
for(const visit of state.encounters){const list=await(await fetch(`http://localhost:8090/api/encounters/${visit.id}/online-payments`,{headers})).json();candidates.push(...list.filter(p=>p.paymentUrl&&p.status==='PENDING'))}
const browser=await chromium.launch({channel:'chrome',headless:true});
for(const provider of ['MOMO','VNPAY']){
 const p=candidates.filter(p=>p.provider===provider).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt))[0];if(!p){console.log(provider+': no pending payment link');continue}
 const page=await browser.newPage({viewport:{width:1280,height:900}});const failures=[],responses=[];
 page.on('requestfailed',r=>{const u=new URL(r.url());failures.push({host:u.host,path:u.pathname,error:r.failure()?.errorText})});
 page.on('response',r=>{if(r.status()>=400){const u=new URL(r.url());responses.push({host:u.host,path:u.pathname,status:r.status()})}});
 try{await page.goto(p.paymentUrl,{waitUntil:'domcontentloaded',timeout:25000});await page.waitForTimeout(5000);}catch(e){console.log(provider+': '+e.name)}
 console.log(JSON.stringify({provider,title:await page.title(),text:(await page.locator('body').innerText().catch(()=>'' )).slice(0,1200),failures:failures.slice(0,8),responses:responses.slice(0,8)}));
 await page.screenshot({path:`test-results/gateway-${provider.toLowerCase()}.png`,fullPage:true});await page.close();
}
await browser.close();
