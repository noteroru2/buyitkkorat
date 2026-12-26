import assert from 'node:assert/strict';
import handler from '../api/line-click.js';
import { randomBytes } from 'node:crypto';
const site = 'korat';
const key = randomBytes(32).toString('hex');
Object.assign(process.env,{VERCEL_ENV:'preview',RC53_STAGE:'production',RC53_WRITE_KEY:key});
const headers={'content-type':'application/json','sec-fetch-site':'same-origin',cookie:'not-forwarded'};
const body={site,product_group:'general',cta_location:'hero',device_context:'mobile',page_type:'home',contact_method:'line',page_path:'/'};
const post=()=>handler({method:'POST',headers,body},{setHeader(){},status(n){this.code=n;return this},end(){return this.code}});
const calls=[];
globalThis.fetch=async(url,opts)=>{
  calls.push([url,opts]);
  if (calls.length===1) throw Error('timeout');
  return {status:204};
};
console.info=()=>{};
assert.equal(await post(),204);
assert.equal(calls.length,0);
process.env.RC53_STAGE='preview';
assert.equal(await post(),204);
assert.equal(calls.length,2);
assert.equal(calls[0][1].body,calls[1][1].body);
const [url,opts]=calls[1];
assert.equal(url,'https://amphon-rc53-preview.amphon-ai-ops-sandbox.workers.dev/v1/click');
assert.equal(opts.headers.authorization,'Bearer '+key);
assert.equal(opts.redirect,'error');
assert.ok(!JSON.stringify(opts).includes('not-forwarded'));
const {id,...payload}=JSON.parse(opts.body);
assert.equal(id.length,36);
assert.deepEqual(payload,{...body,event:'line_click'});
for(const [statuses,expected] of [[[503,408,204],3],[[500,500,500],3],[[401],1],[[429],1],[[400],1]]){
 const ids=[];
 globalThis.fetch=async (url,opts)=>{ids.push(JSON.parse(opts.body).id);return {status:statuses[ids.length-1]}};
 assert.equal(await post(),204);assert.equal(ids.length,expected);assert.equal(new Set(ids).size,1);
}
console.log(site,'RC58 PASS');
