import test from 'node:test'
import assert from 'node:assert/strict'
import {quote,money} from '../src/utils/money.mjs'
test('flat interest in integer kobo, fee included',()=>assert.deepEqual(quote(10000000,3,250,100000),{principal:10000000,interest:750000,fee:100000,total:10850000,installment:3616666,last:3616668}))
test('installments reconcile exactly',()=>{for(let n=1;n<=60;n++){const q=quote(1234567,n,225,100);assert.equal(q.installment*(n-1)+q.last,q.total)}})
test('invalid terms rejected',()=>{for(const a of [0,-1,1.5,Infinity])assert.throws(()=>quote(a,3,250,0));assert.throws(()=>quote(100,0,250,0))})
test('currency kobo conversion',()=>assert.match(money(120000),/1,200\.00/))
