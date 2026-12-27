import {icon} from '../../icons.js'
export const stat=n=>Number(n.toFixed(3))
export const hintButton=(id,glyph,hint,cls='',key='')=>`<button class="symbol ${cls}" id="${id}" aria-label="${hint}" data-hint="${hint}" ${key?'data-key="'+key+'"':''}>${icon(glyph)}</button>`

export function panelHeader(name,glyph='info',label='',image=null,dismiss='dismiss'){
  return `<div class="panelHead">${image?`<img class="partID" src="${image}" alt="">`:icon(glyph)}<strong>${name}</strong><small>${label}</small>${hintButton(dismiss,'close','关闭','','Esc')}</div>`
}
export const dialogHeader=(name,glyph)=>panelHeader(name,glyph,'',null,'dismissModal')
