import {catalog} from '../../config/catalog.js'

export const fill=(text,values)=>text.replace(/\{(\w+)\}/g,(_,key)=>values[key])

export function notice(id,values={}){
  const item=catalog.notices[id]
  return [fill(item.text,values),item.kind,item.duration]
}

export const cacheHint='回收矩阵核心、'+catalog.rules.cacheMetal+' 合金和 '+catalog.rules.cacheAmmo+' 弹药'
