import {serve,caller,db,checked,json,HttpError,env} from '../_shared/core.ts'
import {digest} from '../_shared/providers.ts'
serve(async r=>{const b=await r.json(),c=db();const settings=checked(await c.from('app_settings').select('guarantor_required,guarantor_methods,guarantor_fields').single());if(!settings.guarantor_required||!settings.guarantor_methods.includes('invite'))throw new HttpError(403,'Guarantor invitation disabled');if(b.action==='invite'){const {user}=await caller(r);const a=checked(await c.from('loan_compliance').select('*').eq('id',b.application_id).eq('customer_id',user.id).maybeSingle());if(!a||!a.consents.contact||!['pending','needs_info','rejected'].includes(a.guarantor_status))throw new HttpError(403,'Guarantor consent required');const recent=checked(await c.from('guarantor_invites').select('id').eq('application_id',a.id).gt('expires_at',new Date(Date.now()+6.99*86400000).toISOString()).limit(1));if(recent.length)throw new HttpError(429,'Wait before resending invitation');const token=crypto.randomUUID()+crypto.randomUUID(),hash=await digest(token);checked(await c.from('guarantor_invites').insert({application_id:a.id,token_hash:hash}));const link=env('APP_URL')+'/guarantor#'+token;checked(await c.from('email_outbox').insert({customer_id:user.id,recipient:a.guarantor.email,template_key:'guarantor_invite',subject:'Paratus Pay – guarantor invitation',message:'You have been nominated as a guarantor. Review the request and submit your declarations using the secure link.',link}));return json({ok:true})}
 if(b.action==='config'||b.action==='submit'){
   if(typeof b.token!=='string'||b.token.length!==72)throw new HttpError(400,'Invalid invitation')
   const hash=await digest(b.token)
   if(b.action==='config'){const invite=checked(await c.from('guarantor_invites').select('expires_at,consumed_at').eq('token_hash',hash).maybeSingle());if(!invite||invite.consumed_at||new Date(invite.expires_at)<=new Date())throw new HttpError(404,'Invitation expired');return json({fields:settings.guarantor_fields})}
   if(b.consent!==true||settings.guarantor_fields.some((k:string)=>typeof b[k]!=='string'||!b[k].trim()))throw new HttpError(400,'Complete required guarantor fields and consent')
   const payload=Object.fromEntries(settings.guarantor_fields.map((k:string)=>[k,String(b[k]).trim().slice(0,500)]))
   const out=checked(await c.rpc('complete_guarantor',{p_hash:hash,p_data:{...payload,consent:true,source:'secure_invitation'}}));return json({ok:out})
 }

 throw new HttpError(400,'Invalid action')
})
