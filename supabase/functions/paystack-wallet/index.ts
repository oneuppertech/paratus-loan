import {serve,caller,paystack,json} from '../_shared/core.ts'
serve(async r=>{await caller(r,['finance','admin','super_admin'],'wallet');const [balance,history]=await Promise.all([paystack('/balance'),paystack('/balance/ledger?perPage=30')]);return json({balance,history})})
