<script setup lang="ts">
import {ref} from 'vue'
defineProps<{title:string,button?:string,hideTrigger?:boolean}>()
const open=defineModel<boolean>({default:false})
const full=ref(window.innerWidth<600)
</script>
<template><button v-if="!hideTrigger" class="primary" @click="open=true"><i class="fa-solid fa-plus"></i> {{button||title}}</button><v-dialog v-model="open" :max-width="850" :fullscreen="full" scrollable><v-card class="action-dialog"><div class="dialog-heading ag-grad"><div><small>PARATUS PAY</small><h2>{{title}}</h2></div><v-btn icon="mdi-close" variant="text" color="white" @click="open=false" aria-label="Close dialog"/></div><v-card-text><slot/></v-card-text><v-card-actions><v-spacer/><v-btn variant="text" @click="open=false">Close</v-btn></v-card-actions></v-card></v-dialog></template>
