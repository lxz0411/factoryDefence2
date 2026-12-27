import {catalog} from '../../config/catalog.js'

// Keep tool selection, the printed keycaps and the help index in sync.
// Camera axes and native Enter/Escape behavior are handled separately.
export function bindings(data){
  const labels={},actions={},tools={}
  for(const [action,item] of Object.entries(data.controls)){
    labels[action]=item.label
    actions[item.key]=action
  }
  for(const [type,key] of Object.entries(data.keys))tools[key]=type
  const lookup=(code,underground=false)=>{
    const k=code==='NumpadEnter'?'Enter':/^(Digit|Numpad)[0-9]$|^Key[A-Z]$/.test(code)?code.at(-1):code
    const action=actions[k]
    if(underground&&action==='pitch')return {action:'pipeBend'}
    if(underground&&action==='sell')return {action:'pipeRemove'}
    if(!action&&tools[k])return {tool:tools[k]}
    return {action}
  }
  return {labels,lookup}
}
export const {labels:keys,lookup:bindingFor}=bindings(catalog)
