// node scripts/rc51-report.mjs < runtime-logs.ndjson
import {createInterface} from 'node:readline';
const groups = new Map();
for await (const line of createInterface({input:process.stdin})) {
  let message=line;
  try { message=JSON.parse(line).message; } catch {}
  if(typeof message!=='string' || !message.startsWith('RC51 ')) continue;
  let r;
  try { r=JSON.parse(message.slice(5)); } catch { continue; }
  if(r?.event!=='line_click' || r.environment!=='production' || !Number.isFinite(Date.parse(r.at))) continue;
  const {site,page_path,product_group,cta_location,device_context}=r;
  const day=new Date(Date.parse(r.at)+7*3600000).toISOString().slice(0,10);
  const key=JSON.stringify({day,site,page_path,product_group,cta_location,device_context});
  groups.set(key,(groups.get(key)||0)+1);
}
console.log(JSON.stringify([...groups].map(([key,clicks])=>({...JSON.parse(key),clicks})).sort((a,b)=>b.clicks-a.clicks),null,2));
