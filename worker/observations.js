export const taxa=[556361,54811,632667,914922,56061,60467];
export function sanitize(taxon,results){
  return results.flatMap(r=>{
    if(!r.location || r.obscured || ![null,'open'].includes(r.geoprivacy) || ![null,'open'].includes(r.taxon_geoprivacy)
      || !['cc-by','cc-by-sa','cc0'].includes(r.license_code) || r.positional_accuracy>500
      || !r.user?.login || !r.observed_on || !Number.isSafeInteger(r.id))return [];
    if(taxon===556361 && r.taxon?.id!==556361) return [];
    const [lat,lng]=r.location.split(',').map(Number);
    if(!(lat>=43.57&&lat<=43.86&&lng>=-79.64&&lng<=-79.11))return [];
    return [{id:r.id,taxon,date:r.observed_on,lat:+lat.toFixed(3),lng:+lng.toFixed(3),by:r.user.login,license:r.license_code}];
  });
}
export async function fetchTaxon(taxon){
  const query=new URLSearchParams({taxon_id:String(taxon),swlat:'43.57',swlng:'-79.64',nelat:'43.86',nelng:'-79.11',quality_grade:'research',geo:'true',geoprivacy:'open',order_by:'observed_on',order:'desc',per_page:'55',license:'cc0,cc-by,cc-by-sa',fields:'id,observed_on,location,license_code,positional_accuracy,obscured,geoprivacy,taxon_geoprivacy,user.login,taxon.id'});
  const res=await fetch('https://api.inaturalist.org/v2/observations?'+query,{headers:{accept:'application/json','User-Agent':'Innovasive/1.0 (https://innovasive.shimm3r.chatgpt.site)'},signal:AbortSignal.timeout(8500)});
  if(!res.ok)throw Error('Observation source unavailable');
  const data=await res.json();
  if(!Array.isArray(data.results))throw Error('Unexpected response');
  return sanitize(taxon,data.results);
}
