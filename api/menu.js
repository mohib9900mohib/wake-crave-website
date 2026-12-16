const SB="https://cszxxiqqktkiqsqtgdvi.supabase.co";
const SBKEY="sb_publishable_NoZjajnuMmcq2VneUZgxsQ_1xXnbXX3";
const ADMIN_PASSWORD=process.env.WC_ADMIN_PASSWORD||"wake2026";
function send(res,code,data){res.status(code).setHeader("Content-Type","application/json");res.end(JSON.stringify(data))}
async function kvGet(key){
  const r=await fetch(SB+"/rest/v1/wc_kv?key=eq."+encodeURIComponent(key)+"&select=value",{headers:{apikey:SBKEY}});
  if(!r.ok)throw new Error("storage read "+r.status);
  const rows=await r.json();return rows.length?rows[0].value:null;
}
async function kvSet(key,value){
  const r=await fetch(SB+"/rest/v1/wc_kv",{method:"POST",headers:{apikey:SBKEY,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},body:JSON.stringify({key,value})});
  if(!r.ok)throw new Error("storage write "+r.status);
}

export default async function handler(req,res){
  try{
    if(req.method==="GET"){
      try{const data=await kvGet("menu");if(data)return send(res,200,data)}catch{}
      return send(res,200,{menu:null,deals:null});
    }
    if(req.method==="POST"){
      if(req.headers["x-admin-password"]!==ADMIN_PASSWORD)return send(res,401,{error:"Unauthorized"});
      const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});
      if(!b.menu||typeof b.menu!=="object")return send(res,400,{error:"Menu required"});
      await kvSet("menu",{menu:b.menu,deals:Array.isArray(b.deals)?b.deals:null});
      return send(res,200,{ok:true});
    }
    return send(res,405,{error:"Method not allowed"});
  }catch(e){return send(res,500,{error:"Menu error"})}
}
