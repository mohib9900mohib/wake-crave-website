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

const DEFAULTS={deliveryMinutes:45,deliveryCharge:150,isOpen:true,announcement:"",minOrder:0};
export default async function handler(req,res){
  try{
    if(req.method==="GET"){
      try{const cfg=await kvGet("config");if(cfg)return send(res,200,{config:{...DEFAULTS,...cfg}})}catch{}
      return send(res,200,{config:DEFAULTS});
    }
    if(req.method==="POST"){
      if(req.headers["x-admin-password"]!==ADMIN_PASSWORD)return send(res,401,{error:"Unauthorized"});
      const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});
      const cfg={deliveryMinutes:Math.min(180,Math.max(5,Number(b.deliveryMinutes)||45)),deliveryCharge:Math.max(0,Number(b.deliveryCharge)||0),isOpen:b.isOpen!==false,announcement:String(b.announcement||"").trim().slice(0,160),minOrder:Math.max(0,Number(b.minOrder)||0)};
      await kvSet("config",cfg);return send(res,200,{config:cfg});
    }
    return send(res,405,{error:"Method not allowed"});
  }catch(e){return send(res,500,{error:"Config error"})}
}
