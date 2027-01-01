import {createClient} from 'npm:@supabase/supabase-js@2'
export const env=(k:string)=>{const v=Deno.env.get(k);if(!v)throw new Error('Missing configuration: '+k);return v}
export const db=()=>createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false}})
export const checked=<T>(r:{data:T,error:any}):T=>{if(r.error)throw new Error(r.error.message);return r.data}
export const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}})
export class HttpError extends Error{constructor(public status:number,message:string){super(message)}}
export function serve(handler:(r:Request)=>Promise<Response>,webhook=false){Deno.serve(async r=>{
 const origin=r.headers.get('origin')||'', allowed=(Deno.env.get('ALLOWED_ORIGINS')||'http://localhost:3001').split(',').map(s=>s.trim()); const cors={'Access-Control-Allow-Origin':allowed.includes(origin)?origin:allowed[0],'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'}
 if(r.method==='OPTIONS')return new Response(null,{headers:cors})
 let res:Response;try{if(r.method!=='POST')throw new HttpError(405,'POST required'); if(!webhook&&origin&&!allowed.includes(origin))throw new HttpError(403,'Origin denied');res=await handler(r)}catch(e){console.error(e instanceof Error?e.message:'Error');res=json({error:e instanceof HttpError?e.message:'Request failed; see server logs'},e instanceof HttpError?e.status:500)}
 Object.entries(cors).forEach(([k,v])=>res.headers.set(k,v));return res
})}
export async function caller(r:Request,roles:string[]=['customer'],permission?:string){
 const token=r.headers.get('authorization')||'';if(!token.startsWith('Bearer '))throw new HttpError(401,'Unauthorized')
 const client=createClient(env('SUPABASE_URL'),env('SUPABASE_ANON_KEY'),{global:{headers:{Authorization:token}},auth:{persistSession:false}})
 const {data,error}=await client.auth.getUser();if(error||!data.user)throw new HttpError(401,'Unauthorized')
 const profile=checked(await db().from('profiles').select('role,active').eq('id',data.user.id).single())
 if(!profile?.active||(!roles.includes(profile.role)&&!permission)|| (permission&&!(profile.role==='customer'&&roles.includes('customer'))&&!checked(await client.rpc('has_permission',{p_permission:permission}))))throw new HttpError(403,'Forbidden')
 return {client,user:data.user,profile}
}
export async function paystack(path:string,body?:unknown){const res=await fetch('https://api.paystack.co'+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+env('PAYSTACK_SECRET_KEY'),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});const v=await res.json();if(!res.ok||!v.status)throw new Error('Paystack request failed: '+(v.message||res.status));return v.data}
export async function validHmac(raw:string,sig:string,secret:string,hash='SHA-512'){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash},false,['verify']);if(!/^[0-9a-f]+$/i.test(sig)||sig.length%2)return false;return crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g)!,x=>parseInt(x,16)),new TextEncoder().encode(raw))}
export async function settleCharge(reference:string){const v=await paystack('/transaction/verify/'+encodeURIComponent(reference));if(v.status!=='success'||v.currency!=='NGN'||v.reference!==reference||!Number.isSafeInteger(v.amount))throw new HttpError(409,'Payment not confirmed');const c=db();const p=checked(await c.from('payments').select('id').eq('reference',reference).maybeSingle());if(p){checked(await c.rpc('settle_payment',{p_reference:reference,p_amount:v.amount}));return;}const account=v.authorization?.receiver_bank_account_number;const code=v.customer?.customer_code;if(v.channel!=='dedicated_nuban'||!account||!code)throw new HttpError(409,'Unrecognized payment reference');const a=checked(await c.from('virtual_accounts').select('id').eq('account_number',account).eq('customer_code',code).eq('status','active').maybeSingle());if(!a)throw new HttpError(409,'Unknown dedicated account');checked(await c.rpc('settle_virtual_receipt',{p_customer:a.id,p_reference:reference,p_amount:v.amount}));}
export async function settleTransfer(reference:string){const v=await paystack('/transfer/verify/'+encodeURIComponent(reference));if(v.reference!==reference||v.currency!=='NGN'||!Number.isSafeInteger(v.amount))throw new Error('Transfer mismatch');const status=({success:'successful',failed:'failed',reversed:'reversed'} as Record<string,string>)[v.status];if(status)checked(await db().rpc('settle_disbursement',{p_reference:reference,p_status:status,p_amount:v.amount}));return v.status}
