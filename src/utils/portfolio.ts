import type {Row} from '../services/api'
export function portfolio(loans:Row[],schedules:Row[],payments:Row[],offers:Row[],today=new Date().toISOString().slice(0,10)){
 const funded=loans.filter(l=>l.status!=='awaiting_disbursement')
 const register:Row[]=funded.map(l=>{const ss=schedules.filter(s=>s.loan_id===l.id),due=ss.filter(s=>s.paid<s.amount&&s.due_date<today),dpd=due.length?Math.max(...due.map(s=>Math.floor((Date.parse(today)-Date.parse(s.due_date))/86400000))):0;const o=offers.find(o=>o.id===l.offer_id);return {...l,dpd,overdue:due.reduce((a,s)=>a+s.amount-s.paid,0),next_due:ss.filter(s=>s.paid<s.amount).sort((a,b)=>a.due_date.localeCompare(b.due_date))[0]?.due_date,fee:o?.fee||0,months:o?.months||0,status:l.outstanding===0?'completed':dpd>=90?'defaulted':dpd>0?'overdue':l.status}})
 const outstanding=register.reduce((a,l)=>a+Number(l.outstanding),0),par=(n:number)=>outstanding?register.filter(l=>l.dpd>=n).reduce((a,l)=>a+Number(l.outstanding),0)/outstanding*100:0
 return {register,outstanding,par30:par(30),par60:par(60),par90:par(90),funded:register.reduce((a,l)=>a+Number(l.net_disbursement??l.principal),0),fees:register.reduce((a,l)=>a+l.fee,0),paid:payments.filter(p=>p.status==='successful').reduce((a,p)=>a+p.allocated,0)}
}
