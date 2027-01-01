import {serve,caller,checked,db,HttpError} from '../_shared/core.ts'
// Provider contract intentionally disabled. Do not send personal data to an unapproved endpoint.
// Add a named, allowlisted adapter here after obtaining bureau specifications and authorization.
// Adapter inputs: customer identity supplied securely for this request, consented application,
// server-held provider credentials. Return normalized result and reference; never log raw credentials.
serve(async req=>{
 const {user}=await caller(req,['admin','reviewer','super_admin'],'bureau.run')
 const b=await req.json()
 const record=checked(await db().from('loan_compliance').select('id,customer_id,consents').eq('id',b.application_id).eq('customer_id',b.customer_id).maybeSingle())
 if(!record?.consents?.credit)throw new HttpError(403,'Credit bureau consent required')
 // Authorization and consent verified; deliberately no outbound call or fabricated result.
 void user
 throw new HttpError(501,'Bureau API not configured. Use an authorized manual check.')
})
