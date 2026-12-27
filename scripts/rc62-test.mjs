import assert from 'node:assert/strict';
import handler from '../api/line-click.js';
const site='korat';
const headers={'content-type':'application/json','sec-fetch-site':'same-origin','x-vercel-oidc-token':'mock-runtime-only'};
const body={site,product_group:'general',page_type:'home',page_path:'/',device_context:'mobile',cta_location:'hero',contact_method:'line'};
let calls=0;
const go=()=>handler({headers,query:{rc62:'1'},body,method:'POST'},{status(n){this.code=n;return this},end(){return this.code},setHeader(){}});
Object.assign(process.env,{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'codex/rc62-e2e',VERCEL_GIT_COMMIT_SHA:'a'.repeat(40),VERCEL_OIDC_TOKEN:''});
globalThis.fetch=async (url,o)=>{
 assert.equal(url,'https://amphon-rc53-preview.amphon-ai-ops-sandbox.workers.dev/v1/verify');
 assert.equal(o.headers.authorization,'Bearer mock-runtime-only');
 assert.deepEqual(JSON.parse(o.body),{site,kind:'hosted',device:'mobile',placement:'hero',sha:'a'.repeat(40)});
 calls++;return {status:204};
};
assert.equal(await go(),204);
headers.dnt='1';assert.equal(await go(),403);delete headers.dnt;
delete headers['x-vercel-oidc-token'];assert.equal(await go(),424);
process.env.VERCEL_ENV='production';assert.equal(await go(),403);assert.equal(calls,1);
console.log(site,'RC62 handler PASS');
