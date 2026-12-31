import {serve,json} from '../_shared/core.ts'
serve(async()=>json({error:'Legacy KYC endpoint retired. Use compliance-provider.'},410),true)
