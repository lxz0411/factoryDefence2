export const byId=id=>document.getElementById(id)
export const txt=(id,value)=>{
  const node=byId(id),s=String(value)
  if(node.textContent!==s)node.textContent=s
}
const rendered=new WeakMap()
export const html=(id,value)=>{
  const node=byId(id)
  if(rendered.get(node)===value)return
  rendered.set(node,value)
  node.innerHTML=value
}
export const hide=(id,value)=>byId(id).hidden=!!value
export const flag=(id,cls,value)=>byId(id).classList.toggle(cls,!!value)
