<script setup lang="ts">
import {useRoute,useRouter} from 'vue-router'
import {computed,ref,watch,nextTick} from 'vue'
import {gsap} from 'gsap'
import {useSession} from './stores/session'
import {demo} from './services/api'
import logo from './assets/paratus-logo.jpeg'
import AOS from 'aos'
const s=useSession(),route=useRoute(),router=useRouter(),drawer=ref(false)
const customerNav=[['dashboard','fa-house','Home'],['apply','fa-circle-plus','Apply'],['applications','fa-file-lines','Applications'],['repayments','fa-wallet','Repay'],['profile','fa-user','Profile'],['kyc-compliance','fa-shield-halved','KYC and Compliance'],['notifications','fa-bell','Notifications'],['support','fa-headset','Support']]
const adminNav=[['overview','fa-chart-pie','Overview'],['applications','fa-file-lines','Applications'],['customers','fa-users','Customers'],['guarantors','fa-user-check','Guarantors'],['kyc-compliance','fa-id-card','KYC and Compliance'],['wallet','fa-wallet','Funding wallet'],['cashflow','fa-money-bill-transfer','Cash flow'],['products','fa-cubes','Products'],['loans','fa-money-bill-wave','Loans'],['disbursements','fa-arrow-up-right-dots','Disbursements'],['payments','fa-receipt','Payments'],['collections','fa-calendar-check','Collections'],['facilities','fa-building-columns','Facilities'],['agents','fa-user-tie','Agents'],['staff','fa-user-shield','Users'],['reports','fa-chart-column','Reports'],['audit','fa-list-check','Audit'],['settings','fa-gear','Settings'],['support','fa-headset','Support']]
const nav=computed(()=>s.staff?adminNav.filter(n=>s.can(n[0])):customerNav),base=computed(()=>s.staff?'/admin/':'/')
watch(()=>route.path,async()=>{drawer.value=false;await nextTick();if(!matchMedia('(prefers-reduced-motion: reduce)').matches)gsap.fromTo('.page-enter',{opacity:0,y:9},{opacity:1,y:0,duration:.25});AOS.refresh()})
async function logout(){await s.logout();router.replace('/login')}
</script>
<template>
<v-app><div v-if="demo" class="demo-strip">DEMO MODE · Synthetic data only · No real payments or verification</div>
<RouterView v-if="!route.meta.auth"/>
<div v-else class="shell">
 <div v-if="drawer" class="scrim" @click="drawer=false"></div>
 <aside :class="{open:drawer}"><img :src="logo" alt="Paratus" class="brand-logo"/><div class="nav-caption">{{ s.staff?'Lending operations':'My account' }}</div><RouterLink v-for="n in nav" :key="n[0]" :to="base+n[0]" class="nav-link"><i :class="'fa-solid '+n[1]"></i>{{n[2]}}</RouterLink><button class="nav-link mt-auto" @click="logout"><i class="fa-solid fa-right-from-bracket"></i> Sign out</button></aside>
 <div class="workspace"><header class="topbar"><button class="menu-button" aria-label="Open menu" @click="drawer=!drawer"><i class="fa-solid fa-bars"></i></button><img :src="logo" alt="Paratus" class="mobile-logo"/><div class="topbar-title">{{s.staff?'Paratus / Administration':'Paratus Loans'}}</div><div class="grow"></div><RouterLink v-if="!s.staff" to="/notifications" aria-label="Notifications" class="icon-btn"><i class="fa-regular fa-bell"></i></RouterLink><div class="avatar">{{s.profile?.full_name?.slice(0,2).toUpperCase()}}</div><div class="desktop-name">{{s.profile?.full_name}}<small>{{s.profile?.role}}</small></div></header>
 <main class="page-enter"><RouterView :key="route.path"/></main>
 </div>
 <nav v-if="!s.staff" class="bottom-nav"><RouterLink v-for="n in customerNav.slice(0,5)" :key="n[0]" :to="'/'+n[0]"><i :class="'fa-solid '+n[1]"></i><span>{{n[2]}}</span></RouterLink></nav>
</div></v-app></template>
