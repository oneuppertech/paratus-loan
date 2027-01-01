import {serve,caller,db,checked,json,HttpError,env} from '../_shared/core.ts'
serve(async req=>{
 const {client,profile}=await caller(req,['super_admin'],'users.manage'),b=await req.json(),c=db()
 if(b.action==='invite'){
  if(typeof b.email!=='string'||!/^\S+@\S+\.\S+$/.test(b.email)||typeof b.name!=='string'||!b.name.trim())throw new HttpError(400,'Name and email required')
  const role=checked(await c.from('role_permissions').select('role').eq('role',b.role).maybeSingle())
  if(!role||(profile.role!=='super_admin'&&role.role==='admin'))throw new HttpError(400,'Select a staff role')
  // Supabase staff invitation is explicitly separate from public customer signup.
  const invitation=checked(await c.auth.admin.inviteUserByEmail(b.email,{data:{full_name:b.name.trim().slice(0,100)},redirectTo:env('APP_URL')+'/reset-password'}))
  await client.rpc('set_staff',{p_id:invitation.user.id,p_role:b.role,p_active:true}).then(checked)
  return json({ok:true,id:invitation.user.id})
 }
 if(b.action==='reset'){
  const p=checked(await c.from('profiles').select('role').eq('id',b.id).single())
  if(p.role==='customer'||p.role==='super_admin'||(profile.role!=='super_admin'&&p.role==='admin'))throw new HttpError(403,'Use account recovery for protected accounts')
  const user=checked(await c.auth.admin.getUserById(b.id)).user
  if(!user.email)throw new HttpError(400,'No email')
  checked(await client.auth.resetPasswordForEmail(user.email,{redirectTo:env('APP_URL')+'/reset-password'}))
  return json({ok:true})
 }
 throw new HttpError(400,'Invalid action')
})
