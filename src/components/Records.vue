<script setup lang="ts">
import {computed,ref} from 'vue'
import {money} from '../utils/money.mjs'
const props=defineProps<{records:Record<string,any>[],columns:{key:string,label:string,money?:boolean}[],actions?:boolean}>()
const search=ref('');const filtered=computed(()=>props.records.filter(r=>props.columns.some(c=>String(r[c.key]??'').toLowerCase().includes(search.value.toLowerCase()))))
function tone(v:any){return ['active','approved','successful','verified','completed','funded','accepted','resolved'].includes(v)?'good':['pending','submitted','under_review','processing','needs_info','awaiting_disbursement'].includes(v)?'warn':['rejected','failed','defaulted','overdue','reversed'].includes(v)?'bad':'neutral'}
</script>
<template><div class="records"><input v-model="search" class="search" placeholder="Search records…" aria-label="Search records"/><div class="table-scroll"><table><thead><tr><th v-for="c in columns" :key="c.key">{{c.label}}</th><th v-if="actions">Actions</th></tr></thead><tbody><tr v-for="(r,i) in filtered" :key="r.id||i"><td v-for="c in columns" :key="c.key"><span v-if="c.key==='status'||c.key==='role'" :class="['badge',tone(r[c.key])]">{{String(r[c.key]||'unknown').replaceAll('_',' ')}}</span><span v-else>{{c.money?money(r[c.key]):String(r[c.key]??'—').slice(0,100)}}</span></td><td v-if="actions"><slot name="actions" :row="r"/></td></tr><tr v-if="!filtered.length"><td :colspan="columns.length+(actions?1:0)" class="empty">No matching records.</td></tr></tbody></table></div></div></template>
