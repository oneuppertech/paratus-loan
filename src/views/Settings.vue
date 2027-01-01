<script setup lang="ts">
import {computed,ref,reactive,onMounted} from 'vue'
import {rows,rpc,type Row} from '../services/api'
import {useSession} from '../stores/session'
import {documentOptions,docLabel} from '../data/documentSettings'
import ActionDialog from '../components/ActionDialog.vue'
const session=useSession()
const canEdit=computed(()=>['admin','super_admin'].includes(session.profile?.role))
const settings=ref<Row>(),loading=ref(true),busy=ref(false),open=ref(false),error=ref(''),message=ref('')
const form=reactive({phone:'',email:'',whatsapp:'',required:[] as string[],revision:0})
const phoneOk=(v:string)=>!v.trim()||/^\+[1-9][0-9]{6,14}$/.test(v.trim())
const emailOk=(v:string)=>!v.trim()||v.trim().length<=254&&/^[A-Za-z0-9.!_+%-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v.trim())
const valid=computed(()=>phoneOk(form.phone)&&phoneOk(form.whatsapp)&&emailOk(form.email))
const selected=computed(()=>settings.value?.required_documents||[])
async function load(){loading.value=true;error.value='';try{settings.value=(await rows('app_settings'))[0];if(!settings.value)throw new Error('Settings not initialized. Apply migration 0012.')}catch(e:any){error.value=e.message}finally{loading.value=false}}
function edit(){if(!settings.value||!canEdit.value)return;Object.assign(form,{phone:settings.value.support_phone,email:settings.value.support_email,whatsapp:settings.value.support_whatsapp,required:[...settings.value.required_documents],revision:settings.value.revision});error.value='';message.value='';open.value=true}
async function save(){if(!valid.value||!canEdit.value)return;busy.value=true;error.value='';try{await rpc('update_app_settings',{p_phone:form.phone.trim(),p_email:form.email.trim(),p_whatsapp:form.whatsapp.trim(),p_required_documents:form.required,p_revision:form.revision});open.value=false;await load();message.value='Settings saved. New checks use the updated requirements.'}catch(e:any){error.value=e.message}finally{busy.value=false}}
onMounted(load)
</script>
<template>
<div class="page-heading"><div><div class="eyebrow">Administration</div><h1>Settings</h1><p>Manage customer support contacts and required loan documents.</p></div><button class="secondary" :disabled="loading" @click="load"><i class="fa-solid fa-rotate"/> Refresh</button></div>
<div v-if="error&&!open" class="alert error" role="alert">{{error}}</div><div v-if="message" class="alert success" role="status">{{message}}</div>
<v-skeleton-loader v-if="loading" type="card,card"/>
<template v-else-if="settings">
<div class="card"><div class="section-head"><div><h2><i class="fa-solid fa-headset text-red-600"/> Support contacts</h2><p>Displayed in the customer Support page.</p></div><button v-if="canEdit" class="primary" @click="edit"><i class="fa-solid fa-pen"/> Edit settings</button></div>
<div class="checkline"><span>Phone number</span><b>{{settings.support_phone||'Not configured'}}</b></div><div class="checkline"><span>Email address</span><b class="contact-text">{{settings.support_email||'Not configured'}}</b></div><div class="checkline"><span>WhatsApp number</span><b>{{settings.support_whatsapp||'Not configured'}}</b></div></div>
<div class="card"><div class="section-head"><div><h2><i class="fa-solid fa-file-circle-check text-red-600"/> Required documents</h2><p>{{selected.length}} of {{documentOptions.length}} document types required.</p></div></div><div v-for="d in documentOptions" :key="d.value" class="checkline"><span>{{d.title}}</span><span :class="['badge',selected.includes(d.value)?'good':'neutral']">{{selected.includes(d.value)?'Mandatory':'Optional'}}</span></div><p class="mt-3">Identity, biometric, bank-account and other KYC checks remain separate from these document options.</p></div>
<p v-if="!canEdit">Only administrators can edit these settings.</p>
<ActionDialog v-model="open" title="Edit settings" hide-trigger>
<div v-if="error" class="alert error" role="alert">{{error}}</div>
<h3 class="mb-3">Customer support</h3><v-text-field v-model="form.phone" label="Support phone (international format)" placeholder="+234..." type="tel" variant="outlined" :rules="[v=>phoneOk(v)||'Use international format, e.g. +234...']"/><v-text-field v-model="form.email" label="Support email" type="email" variant="outlined" :rules="[v=>emailOk(v)||'Enter a valid email address']"/><v-text-field v-model="form.whatsapp" label="WhatsApp number (international format)" placeholder="+234..." type="tel" variant="outlined" :rules="[v=>phoneOk(v)||'Use international format, e.g. +234...']"/><p>Leave a contact blank to hide that channel.</p>
<h3 class="mt-5 mb-2">Documents required from customers</h3><p>Checked documents are mandatory; unchecked documents are optional.</p>
<v-checkbox v-for="d in documentOptions" :key="d.value" v-model="form.required" :value="d.value" :label="d.title" hide-details density="comfortable" color="primary"/>
<v-alert v-if="!form.required.length" type="warning" variant="tonal" class="my-3">No upload documents will be mandatory. Identity and other verification still apply.</v-alert>
<p class="mt-3">Changes apply to subsequent KYC checks, application submissions and offer decisions. Approved customers missing newly required documents may need their case reopened.</p>
<div class="row-actions mt-4"><button class="secondary" :disabled="busy" @click="open=false">Cancel</button><button class="primary" :disabled="busy||!valid" @click="save">{{busy?'Saving…':'Save settings'}}</button></div>
</ActionDialog>
</template>
</template>
<style scoped>.contact-text{overflow-wrap:anywhere;word-break:break-word}</style>
