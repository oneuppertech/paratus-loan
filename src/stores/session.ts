import {defineStore} from 'pinia'
import {demo,rows,rpc,supabase,unwrap,type Row} from '../services/api'
export const useSession=defineStore('session',{state:()=>({profile:null as Row|null,ready:false,permissions:[] as string[]}),getters:{staff:s=>!!s.profile&&s.profile.role!=='customer',can:s=>(permission:string)=>s.permissions.includes(permission)},actions:{
 async init(){if(demo){const u=localStorage.getItem('paratus-demo-user');this.profile=(await rows('profiles')).find((x:Row)=>x.id===u)||null}else{const s=unwrap(await supabase!.auth.getSession());if(s.session){this.profile=unwrap(await supabase!.from('profiles').select('*').eq('id',s.session.user.id).single());if(!this.profile?.active){await supabase!.auth.signOut();this.profile=null}}}await this.refreshPermissions();this.ready=true},
 async refreshPermissions(){this.permissions=this.staff&&this.profile?.active?(await rpc('my_permissions')||[]):[]},
 async enterDemo(id:string){if(!demo)throw new Error('Demo disabled');localStorage.setItem('paratus-demo-user',id);await this.init()},
 async login(email:string,password:string){unwrap(await supabase!.auth.signInWithPassword({email,password}));await this.init()},
 async signup(name:string,email:string,password:string,phone=''){const d=unwrap(await supabase!.auth.signUp({email,password,options:{data:{full_name:name,phone}}}));await this.init();return d},
 async logout(){if(demo)localStorage.removeItem('paratus-demo-user');else unwrap(await supabase!.auth.signOut());this.profile=null;this.permissions=[]}
}})
