<script setup lang="ts">
import {ref,computed} from 'vue'
defineProps<{label:string}>()
const value=defineModel<string>({default:''}),open=ref(false)
const picked=computed(()=>value.value?new Date(value.value+'T12:00:00'):null)
function set(v:any){const d=Array.isArray(v)?v[0]:v;if(d instanceof Date&&!isNaN(d.getTime()))value.value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');else if(typeof d==='string')value.value=d.slice(0,10);open.value=false}
</script>
<template><v-menu v-model="open" :close-on-content-click="false"><template #activator="{props}"><BrandTextField v-bind="props" :model-value="value" :label="label" readonly append-inner-icon="mdi-calendar" variant="outlined" hide-details="auto"/></template><v-date-picker :model-value="picked" @update:model-value="set" color="primary"/></v-menu></template>
