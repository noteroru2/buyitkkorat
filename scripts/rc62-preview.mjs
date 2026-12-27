// Runs only on the RC62 Preview branch, after Astro has built the homepage.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='codex/rc62-e2e')await test();
async function test(){
 const site='korat';
 const endpoint=site==='camera'?'/api/line-click/':'/api/line-click';
 const home=readFileSync('dist/index.html','utf8');
 const tag=home.match(/<script\b[^>]*src=["']\/rc51-line\.js["'][^>]*>/i)?.[0];
 if(!tag||!tag.includes(site))throw Error('RC62 missing tracker');
 if(!tag.includes('data-page="/"'))throw Error('RC62 homepage must be tracked as /');
 const links=Array.from(home.matchAll(/<a\s[^>]*href=["']https:\/\/(?:line\.me|lin\.ee)\/[^"']*["'][^>]*>[\s\S]*?<\/a>/gi),m=>m[0]);
 const hero=links.find(l=>/ส่งรูปเช็กราคาทาง LINE|แจ้งรุ่นและถ่ายรูป|ส่งรูปกล้องทาง LINE|เช็กราคาฟรีทาง LINE/.test(l))||links.find(l=>/hero/i.test(l.split('>')[0]));
 if(!hero)throw Error('RC62 missing LINE CTA');
 const html=`<!doctype html><html lang="th"><meta charset="UTF-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'"><title>RC62 • ${site}</title>
 <style>body{font:18px/1.65 sans-serif;color:#144047;max-width:680px;margin:8vh auto;padding:20px}a{display:block;padding:18px;border-radius:12px;background:#006b47;color:white}svg,img{display:none}button{padding:14px}output{display:block;margin-top:24px}</style>
 <section><h1>RC62 • ${site}</h1><p>ทดสอบปุ่มหน้าแรกโดยไม่เปิด LINE ผลบันทึกแยกใน Preview เท่านั้น</p>
 <button id="enable">เริ่มทดสอบด้วยข้อมูลจำลอง</button><div id="cta" hidden>${hero.replace(/\son\w+=("[^"]*"|'[^']*')/gi,'')}</div></section>
 <p id="device"></p><output id="result">รอเริ่มทดสอบ</output><div id="mobile"></div><script src="/rc62-check/setup.js"></script>${tag}</script></html>`;
 const setup=`const out=document.getElementById('result');
 document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);
 document.getElementById('enable').onclick=()=>{window.__WINNER_CONSENT__={analytics:true};document.getElementById('cta').hidden=false;out.textContent='กดปุ่ม LINE เพื่อทดสอบ'};
 document.getElementById('device').textContent=matchMedia('(max-width: 900px)').matches?'mobile':'desktop';
 if(window.top===window){
   const button=document.createElement('button');button.textContent='เปิดหน้าทดสอบมือถือ 390px';
   button.onclick=()=>{const f=document.createElement('iframe');f.width=390;f.height=680;f.title='Mobile RC62';f.src=location.pathname;button.replaceWith(f)};
   document.getElementById('mobile').append(button);
 }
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
}
