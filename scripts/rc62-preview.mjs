// Runs only on the RC62 Preview branch, after Astro has built the homepage.
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import handler from '../api/line-click.js';
if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='codex/rc62-e2e')await test();
async function test(){
 const site='korat';
 const endpoint=site==='camera'?'/api/line-click/':'/api/line-click';
 const home=readFileSync('dist/index.html','utf8');
 const tag=home.match(/<script\b[^>]*src=["']\/rc51-line\.js["'][^>]*>/i)?.[0];
 if(!tag||!tag.includes(site))throw Error('RC62 missing tracker');
 const links=Array.from(home.matchAll(/<a\s[^>]*href=["']https:\/\/(?:line\.me|lin\.ee)\/[^"']*["'][^>]*>[\s\S]*?<\/a>/gi),m=>m[0]);
 const hero=links.find(l=>/hero/i.test(l.split('>')[0]))||links.find(l=>/ส่งรูปเช็กราคา|แจ้งรุ่นและถ่ายรูป|ส่งรูปกล้องทาง LINE|เช็กราคาฟรีทาง LINE/.test(l));
 if(!hero)throw Error('RC62 missing LINE CTA');
 const html=`<!doctype html><html lang="th"><meta charset="UTF-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>RC62 • ${site}</title>
 <style>body{font:18px/1.65 sans-serif;color:#144047;max-width:680px;margin:8vh auto;padding:20px}a{display:block;padding:18px;border-radius:12px;background:#006b47;color:white}svg,img{display:none}button{padding:14px}output{display:block;margin-top:24px}</style>
 <section><h1>RC62 • ${site}</h1><p>ทดสอบปุ่มหน้าแรกโดยไม่เปิด LINE ผลบันทึกแยกใน Preview เท่านั้น</p>
 <button id="enable">เริ่มทดสอบด้วยข้อมูลจำลอง</button><div id="cta" hidden>${hero.replace(/\son\w+=("[^"]*"|'[^']*')/gi,'')}</div></section>
 <output id="result">รอเริ่มทดสอบ</output><script src="/rc62-check/setup.js"></script>${tag}</script></html>`;
 const setup=`const out=document.getElementById('result');
 document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);
 document.getElementById('enable').onclick=()=>{window.__WINNER_CONSENT__={analytics:true};document.getElementById('cta').hidden=false;out.textContent='กดปุ่ม LINE เพื่อทดสอบ'};
 const send=window.fetch.bind(window);
 window.fetch=async(url,opts)=>{
  if(url!==${JSON.stringify(endpoint)}||opts.method!=='POST')throw Error('Unexpected request');
  out.textContent='กำลังตรวจ';
  try{
   const r=await send(url+'?rc62=1',{...opts,credentials:'same-origin'});
   out.textContent=r.status===204&&r.headers.get('x-rc62')==='stored'?'PASS':'FAIL '+r.status;
   return r;
  }catch{out.textContent='FAIL network';throw Error('network')}
 };`;
 mkdirSync('dist/rc62-check',{recursive:true});
 writeFileSync('dist/rc62-check/index.html',html);
 writeFileSync('dist/rc62-check/setup.js',setup);
 const tmp=mkdtempSync(join(tmpdir(),'rc62-'));
 const server=createServer(async(req,res)=>{
   if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
   if(['/rc62-check/setup.js','/rc51-line.js'].includes(req.url)){res.setHeader('Content-Type','text/javascript');return res.end(readFileSync('dist'+req.url))}
   if(req.method!=='POST'||req.url!==endpoint+'?rc62=1')return res.writeHead(404).end();
   let raw='';for await(const chunk of req)raw+=chunk;
   req.body=JSON.parse(raw);req.query={rc62:'1'};req.rc62Build=true;
   res.status=n=>{res.statusCode=n;return res};
   return handler(req,res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
   const env={PATH:process.env.PATH,HOME:tmp,TMPDIR:tmp};
   execFileSync('npm',['install','--prefix',tmp,'--ignore-scripts','--no-audit','--no-fund','@sparticuz/chromium@131.0.1','playwright-core@1.49.1'],{env,timeout:110000});
   writeFileSync(join(tmp,'run.cjs'),`
   const browser=require('@sparticuz/chromium'),pw=require('playwright-core');
   (async()=>{
    const b=await pw.chromium.launch({args:browser.args,executablePath:await browser.executablePath(),headless:true});
    try{
      for(const width of [390,1366]){
        const p=await b.newPage({viewport:{width,height:900}});
        const origin='http://127.0.0.1:${server.address().port}';
        await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
        await p.goto(origin+'/');await p.locator('#enable').click();
        await p.locator('#cta a').first().click();
        await p.locator('output').filter({hasText:/PASS|FAIL/}).waitFor({timeout:16000});
        const result=await p.locator('output').innerText();
        if(result!=='PASS'||p.url()!==origin+'/')throw Error('RC62 '+result);
        console.log('RC62 PASS',width);
      }
    }finally{await b.close()}
   })().catch(e=>{console.error(e.message);process.exitCode=1});`);
   const {spawn}=await import('node:child_process');
   await new Promise((resolve,reject)=>{
    const proc=spawn(process.execPath,[join(tmp,'run.cjs')],{env,cwd:tmp,stdio:'inherit',timeout:80000});
    proc.on('error',reject);proc.on('exit',code=>code===0?resolve():reject(Error('RC62 browser failed')));
   });
 }finally{server.close();rmSync(tmp,{recursive:true,force:true})}
}
