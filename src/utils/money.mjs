export function quote(amount, months, rateBps, fee=0) {
 if(![amount,months,rateBps,fee].every(Number.isSafeInteger)||amount<=0||months<=0||rateBps<0||fee<0)throw new Error('Invalid loan terms')
 const interest=Number((BigInt(amount)*BigInt(months)*BigInt(rateBps)+5000n)/10000n)
 const total=amount+interest+fee
 if(!Number.isSafeInteger(total))throw new Error('Amount too large')
 const installment=Math.floor(total/months)
 return {principal:amount,interest,fee,total,installment,last:installment+total%months}
}
export const money=n=>new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(Number(n||0)/100)
