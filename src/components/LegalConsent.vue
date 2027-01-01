<script setup lang="ts">
import {ref,computed,watch,nextTick} from 'vue'
import {privacy,service,legalVersion} from '../data/legal'
const props=defineProps<{modelValue:boolean,busy:boolean,error?:string}>()
const emit=defineEmits(['update:modelValue','accept'])
const step=ref(0),reached=ref(false),checked=ref(false),pane=ref<HTMLElement>()
const sections=computed(()=>step.value===0?privacy:service)
function scroll(){const p=pane.value;if(p&&p.scrollTop+p.clientHeight>=p.scrollHeight-4)reached.value=true}
async function reset(){reached.value=false;checked.value=false;await nextTick();if(pane.value)pane.value.scrollTop=0;scroll()}
watch(()=>props.modelValue,async v=>{if(v){step.value=0;await reset()}})
watch(step,reset)
function proceed(){if(!reached.value||!checked.value)return;if(step.value===0)step.value=1;else emit('accept')}
</script>
<template><v-dialog :model-value="modelValue" persistent scrollable max-width="700"><v-card rounded="xl"><v-card-title class="legal-title d-flex align-center justify-space-between">Review and acknowledge <v-btn icon="mdi-close" variant="text" :disabled="busy" @click="emit('update:modelValue',false)"/></v-card-title><v-card-text><div class="wizard-head"><div class="wizard-progress"><span :style="{width:step===0?'50%':'100%'}"/></div><small>Step {{step+1}} of 2 · {{legalVersion}}</small><h2>{{step===0?'Privacy policy':'Service agreement'}}</h2></div><v-alert v-if="error" type="error" class="mb-3">{{error}}</v-alert><p>Scroll to the end of this document to continue.</p><div ref="pane" tabindex="0" role="region" :aria-label="step===0?'Privacy policy':'Service agreement'" class="legal-scroll" @scroll="scroll"><section v-for="([title,body]) in sections" :key="title"><h3>{{title}}</h3><p>{{body}}</p></section><p><b>End of document</b></p></div><v-checkbox v-model="checked" :disabled="!reached||busy" :label="step===0?'I have read and acknowledge the privacy policy':'I have read and accept the service agreement'" hide-details/></v-card-text><v-card-actions class="pa-4"><v-btn v-if="step===1" variant="outlined" @click="step=0">Back</v-btn><v-spacer/><v-btn color="primary" variant="flat" :disabled="!reached||!checked||busy" @click="proceed">{{step===0?'Continue':'Accept and submit'}}</v-btn></v-card-actions></v-card></v-dialog></template>
<style scoped>.legal-title{white-space:normal;overflow-wrap:anywhere;line-height:1.25;gap:8px}.legal-scroll{max-height:39vh;overflow:auto;border:1px solid #e5e7eb;border-radius:12px;padding:16px;overscroll-behavior:contain}.legal-scroll h3{margin:12px 0 5px;font-size:16px}.legal-scroll p{line-height:1.65;margin-bottom:12px}</style>
