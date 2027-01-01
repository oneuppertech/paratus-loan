import {createApp,h} from 'vue'
import {createPinia} from 'pinia'
import {createRouter,createWebHistory} from 'vue-router'
import {createVuetify} from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import ElementPlus from 'element-plus'
import VueApexCharts from 'vue3-apexcharts'
import AOS from 'aos'
import 'aos/dist/aos.css'
import 'vuetify/styles'
import 'element-plus/dist/index.css'
import '@mdi/font/css/materialdesignicons.css'
import '@fortawesome/fontawesome-free/css/all.css'
import './assets/brand.css'
import './assets/app.css'
import App from './App.vue'
import Auth from './views/Auth.vue'
import Customer from './views/Customer.vue'
import Admin from './views/Admin.vue'
import Compliance from './views/Compliance.vue'
import Wallet from './views/Wallet.vue'
import Guarantor from './views/Guarantor.vue'
import Settings from './views/Settings.vue'
import Staff from './views/Staff.vue'
import Cashflow from './views/Cashflow.vue'
import CustomerProfile from './views/CustomerProfile.vue'
import {BrandTextField,BrandSelect,BrandTextarea,BrandFileInput} from './components/brandFields'
import {useSession} from './stores/session'
const app=createApp(App);app.component('BrandTextField',BrandTextField).component('BrandSelect',BrandSelect).component('BrandTextarea',BrandTextarea).component('BrandFileInput',BrandFileInput);const pinia=createPinia();app.use(pinia)
const session=useSession()
const customer=['dashboard','apply','applications','repayments','notifications','support']
const admin=['overview','applications','customers','guarantors','products','loans','disbursements','payments','collections','facilities','agents','reports','audit','support']
const router=createRouter({history:createWebHistory(),routes:[{path:'/',redirect:'/dashboard'},{path:'/login',component:Auth},{path:'/reset-password',component:Auth},{path:'/guarantor',component:Guarantor},{path:'/kyc-compliance',component:Compliance,meta:{auth:true}},{path:'/admin/kyc-compliance',component:Compliance,meta:{auth:true,staff:true}},{path:'/profile',component:CustomerProfile,meta:{auth:true}},{path:'/admin/access-denied',component:{render:()=>h('div',{class:'card'},[h('h2','Access unavailable'),h('p','Contact your administrator to request permission.')])},meta:{auth:true,staff:true,page:'access-denied'}},{path:'/admin/staff',component:Staff,meta:{auth:true,staff:true,page:'staff'}},{path:'/admin/cashflow',component:Cashflow,meta:{auth:true,staff:true,page:'cashflow'}},{path:'/admin/settings',component:Settings,meta:{auth:true,staff:true}},{path:'/admin/wallet',component:Wallet,meta:{auth:true,staff:true}},{path:'/verification',redirect:'/kyc-compliance'},{path:'/documents',redirect:'/kyc-compliance'},{path:'/admin/kyc',redirect:'/admin/kyc-compliance'},...customer.map(page=>({path:'/'+page,component:Customer,meta:{page,auth:true}})),...admin.map(page=>({path:'/admin/'+page,component:Admin,meta:{page,auth:true,staff:true}})),{path:'/:pathMatch(.*)*',redirect:'/dashboard'}]})
router.beforeEach(async to=>{if(!session.ready){try{await session.init()}catch{session.ready=true}}if(to.meta.auth&&!session.profile)return '/login';if(to.meta.staff&&!session.staff)return '/dashboard';if(to.meta.auth&&!to.meta.staff&&session.staff)return '/admin/'+(session.permissions.find(p=>['overview','customers','settings','staff','cashflow','applications','loans','kyc-compliance','wallet','payments','reports','audit','support','products','agents','collections','facilities','disbursements','guarantors'].includes(p))||'access-denied');if(to.meta.staff){try{await session.refreshPermissions()}catch{return '/login'}const key=String(to.meta.page||to.path.split('/').pop());if(key!=='access-denied'&&!session.can(key))return '/admin/access-denied'}return true})
app.use(router).use(createVuetify({components,directives,theme:{themes:{light:{colors:{primary:'#d90b0b',success:'#15803d',warning:'#d97706',error:'#dc2626',info:'#2563eb'}}}}})).use(ElementPlus);app.component("apexchart",VueApexCharts)
app.mount('#app');AOS.init({duration:380,once:true,disable:()=>matchMedia('(prefers-reduced-motion: reduce)').matches})
