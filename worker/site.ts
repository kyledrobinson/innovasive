import html from '../public/index.html';
const field=html.replace('<html lang="en">','<html lang="en" data-worker>');
import initial from './programs.json';
import snapshot from './snapshot.json';
import {taxa,fetchTaxon} from './observations.js';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const HOUR=3600000;

async function sightings(db:D1Database){
  const saved=await db.prepare("SELECT * FROM sightings WHERE taxon>0").all<any>();
  const cache=new Map(saved.results.map(r=>[r.taxon,{fetched:r.fetched,data:JSON.parse(r.data)}]));
  const now=Date.now();
  const stale=taxa.filter(t=>now-(cache.get(t)?.fetched||0)>HOUR);
  if(stale.length){
    // One refresh at a time. A failed source keeps its last successful sample.
    const lock=await db.prepare("INSERT INTO sightings(taxon,fetched,data) VALUES(0,?,'[]') ON CONFLICT(taxon) DO UPDATE SET fetched=excluded.fetched WHERE sightings.fetched < ?").bind(now,now-300000).run();
    if(lock.meta.changes){
      await Promise.all(stale.map(async t=>{
        try{
          const data=await fetchTaxon(t);
          const fetched=Date.now();
          await db.prepare('INSERT OR REPLACE INTO sightings(taxon,fetched,data) VALUES(?,?,?)').bind(t,fetched,JSON.stringify(data)).run();
          cache.set(t,{fetched,data});
        }catch(e){console.warn('Could not refresh iNaturalist taxon',t,e instanceof Error?e.message:'Unavailable')}
      }));
    }
  }
  const groups=taxa.map(t=>cache.get(t) || snapshot[String(t) as keyof typeof snapshot]);
  return json({records:groups.flatMap(g=>g.data),fetched:Math.min(...groups.map(g=>g.fetched)),fallback:taxa.some(t=>!cache.has(t)||now-cache.get(t)!.fetched>HOUR)});
}
const dateOK=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
function clean(raw:any){
  if(!dateOK(raw.checked)||!Number.isSafeInteger(raw.revision)||!Array.isArray(raw.items)||raw.items.length>45||!raw.items.length)throw Error();
  const used=new Set<string>();
  const items=raw.items.map((item:any)=>{
    const out:Record<string,string>={};
    for(const field of Object.keys(initial.items[0])){
      const s=item[field];
      if(typeof s!=='string'||s.length>(field==='url'?600:field==='detail'?380:120)||(!s.trim()&&!['date','end'].includes(field)))throw Error();
      out[field]=s.trim();
    }
    const u=new URL(out.url);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!u.hostname.includes('.'))throw Error();
    if(out.kind==='Ongoing'?out.date||out.end:!dateOK(out.date)||!dateOK(out.end)||out.end<out.date)throw Error();
    const k=out.url+' '+out.date;
    if(used.has(k))throw Error();
    used.add(k);
    return out;
  });
  return {checked:raw.checked,revision:raw.revision,items};
}
async function programAPI(req:Request,db:D1Database,path:string){
  if(path==='/api/programs'&&req.method==='GET'){
    const row=await db.prepare('SELECT revision,checked,data FROM programs WHERE id=1').first<any>();
    return json(row?{revision:row.revision,checked:row.checked,items:JSON.parse(row.data)}:initial);
  }
  if(req.method!=='POST')return json({error:'Not found'},404);
  const now=Date.now();
  if(path==='/api/editor/request'){
    // Only the private Sites database reader can see this short-lived one-time code.
    await db.prepare('INSERT INTO editor_challenge(id,nonce,expires) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET nonce=excluded.nonce,expires=excluded.expires WHERE editor_challenge.expires<=?')
      .bind(crypto.randomUUID(),now+180000,now).run();
    return json({ready:true});
  }
  const token=req.headers.get('X-Editor-Code')||'';
  if(path!=='/api/programs'||token.length!==36)return json({error:'Unauthorized'},401);
  const consumed=await db.prepare('DELETE FROM editor_challenge WHERE nonce=? AND expires>?').bind(token,now).run();
  if(!consumed.meta.changes)return json({error:'Unauthorized'},401);
  let payload;
  try{payload=clean(await req.json())}catch{return json({error:'Invalid listing'},400)}
  const {items,checked,revision}=payload;
  const write=revision===0
    ? db.prepare('INSERT OR IGNORE INTO programs(id,revision,checked,data) VALUES(1,1,?,?)').bind(checked,JSON.stringify(items))
    : db.prepare('UPDATE programs SET revision=revision+1,checked=?,data=? WHERE id=1 AND revision=?').bind(checked,JSON.stringify(items),revision);
  const result=await write.run();
  return result.meta.changes?json({revision:revision+1}):json({error:'Reload the current version'},409);
}
export async function site(req:Request,env:Cloudflare.Env){
  const path=new URL(req.url).pathname;
  if(path==='/'||path==='/index.html')return new Response(field,{headers:{'Content-Type':'text/html; charset=UTF-8','Cache-Control':'no-cache'}});
  if(path==='/api/sightings'){
    try{return await sightings(env.DB!)}catch{
      const groups=Object.values(snapshot);
      return json({records:groups.flatMap(g=>g.data),fetched:Math.min(...groups.map(g=>g.fetched)),fallback:true})
    }
  }
  if(path.startsWith('/api/'))return programAPI(req,env.DB!,path);
  return new Response('Not found',{status:404});
}
