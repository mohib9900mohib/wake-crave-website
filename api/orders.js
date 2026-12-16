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
    if(req.method==="POST"){
      const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});
      const name=String(b.name||"").trim(),phone=String(b.phone||"").trim(),address=String(b.address||"").trim(),item=String(b.item||"").trim();
      if(!name||phone.replace(/\D/g,"").length<10||address.length<10||!item)return send(res,400,{error:"Name, proper phone, full address and item are required."});
      const order={id:"WC-"+Date.now().toString().slice(-6),item,total:Number(b.total)||0,name,phone,address,location:String(b.location||"").trim(),note:String(b.note||"").trim(),status:"New",time:new Date().toISOString()};
      await kvSet("order:"+order.id,order);
      return send(res,201,{order});
    }
    if(req.method==="GET"&&req.query&&req.query.id){
      const id=String(req.query.id);
      if(!/^WC-\d+$/.test(id))return send(res,400,{error:"Invalid order id."});
      const order=await kvGet("order:"+id);
      if(!order)return send(res,404,{error:"Order not found."});
      return send(res,200,{order:{id:order.id,item:order.item,total:order.total,status:order.status,time:order.time,cancelReason:order.cancelReason||""}});
    }
    if(req.headers["x-admin-password"]!==ADMIN_PASSWORD)return send(res,401,{error:"Unauthorized"});
    if(req.method==="GET"){
      const r=await fetch(SB+"/rest/v1/wc_kv?key=like.order:*&select=value&order=updated_at.desc&limit=200",{headers:{apikey:SBKEY}});
      if(!r.ok)throw new Error("storage list "+r.status);
      const rows=await r.json();const orders=rows.map(x=>x.value).sort((a,b)=>String(b.time).localeCompare(String(a.time)));
      return send(res,200,{orders});
    }
    if(req.method==="PATCH"){
      const b=typeof req.body==="string"?JSON.parse(req.body):(req.body||{});
      const id=String(b.id||""),status=String(b.status||"");
      if(!/^WC-\d+$/.test(id)||!["New","Preparing","On the way","Delivered","Cancelled"].includes(status))return send(res,400,{error:"Invalid order or status."});
      const order=await kvGet("order:"+id);
      if(!order)return send(res,404,{error:"Order not found."});
      order.status=status;
      if(status==="Cancelled")order.cancelReason=String(b.reason||"").trim().slice(0,300);
      await kvSet("order:"+id,order);
      return send(res,200,{order});
    }
    return send(res,405,{error:"Method not allowed"});
  }catch(e){return send(res,500,{error:"Orders service error",detail:String(e&&e.message||e)})}
}
