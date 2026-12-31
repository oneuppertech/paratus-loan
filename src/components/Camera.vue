<script setup lang="ts">
import {ref,onBeforeUnmount} from 'vue'
const props=withDefaults(defineProps<{mode?:'user'|'environment'}>(),{mode:'user'});const emit=defineEmits<{capture:[file:File]}>(), video=ref<HTMLVideoElement>(),error=ref(''),active=ref(false)
let stream:MediaStream|undefined
async function start(){try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:props.mode},audio:false});active.value=true;await new Promise(r=>setTimeout(r,0));if(video.value){video.value.srcObject=stream;await video.value.play()}}catch{error.value='Camera unavailable. Allow access over HTTPS.'}}
function stop(){stream?.getTracks().forEach(t=>t.stop());active.value=false}
function capture(){const v=video.value;if(!v||!v.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d')?.drawImage(v,0,0);c.toBlob(b=>{if(b)emit('capture',new File([b],'selfie.jpg',{type:'image/jpeg'}));stop()},'image/jpeg',.85)}
onBeforeUnmount(stop)
</script>
<template><div class="camera"><div v-if="active" class="camera-frame"><video ref="video" autoplay muted playsinline/><div v-if="mode==='user'" class="face-guide"></div></div><p v-else><i class="fa-solid fa-camera"></i> {{mode==='environment'?'Capture residential building':'Capture a supporting selfie (not a liveness result).'}}</p><p v-if="error" class="error">{{error}}</p><button v-if="!active" class="secondary" @click="start">Open camera</button><div v-else class="row-actions"><button class="primary" @click="capture">Capture</button><button class="secondary" @click="stop">Cancel</button></div></div></template>
