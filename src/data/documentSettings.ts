export const documentOptions = [
 {value:'identity',title:'NIN slip / identity document'},
 {value:'utility_bill',title:'Utility bill'},
 {value:'bank_statement',title:'Bank statement'},
 {value:'passport_photo',title:'Passport photograph'},
 {value:'address_photo',title:'Residential photograph'},
 {value:'payslip',title:'Payslip'},
 {value:'selfie',title:'Selfie evidence'},
 {value:'other',title:'Other supporting document'},
] as const
export const defaultRequired=['identity','utility_bill','bank_statement']
export const docLabel=(kind:string)=>documentOptions.find(x=>x.value===kind)?.title||kind.replaceAll('_',' ')
export function documentQualifies(d:Record<string,any>,approved:boolean){
 if(d.is_current===false||!(approved?d.status==='approved':['pending','approved'].includes(d.status)))return false
 if(!['utility_bill','bank_statement'].includes(d.kind))return true
 if(!d.issued_on)return false
 const today=new Date(), date=new Date(d.issued_on+'T00:00:00'), cut=new Date(today.getFullYear(),today.getMonth()-3,1)
 const lastDay=new Date(cut.getFullYear(),cut.getMonth()+1,0).getDate()
 cut.setDate(Math.min(today.getDate(),lastDay))
 return !isNaN(date.getTime())&&date>=cut&&date<=today
}
