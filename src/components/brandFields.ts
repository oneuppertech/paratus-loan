import {defineComponent,h} from 'vue'
import {VTextField,VSelect,VTextarea,VFileInput} from 'vuetify/components'
function brandField(control:any){return defineComponent({inheritAttrs:false,props:{label:String},setup(props,{attrs,slots}){return()=>h('div',{class:'brand-field'},[props.label?h('div',{class:'brand-field-label'},props.label):null,h(control,{...attrs,label:undefined,'aria-label':props.label||attrs['aria-label'],variant:'outlined',density:'comfortable',hideDetails:attrs['hide-details']??'auto'},slots)])}})}
export const BrandTextField=brandField(VTextField)
export const BrandSelect=brandField(VSelect)
export const BrandTextarea=brandField(VTextarea)
export const BrandFileInput=brandField(VFileInput)
