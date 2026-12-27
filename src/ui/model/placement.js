import {catalog} from '../../config/catalog.js'
import {TYPES,CORE,ORDER} from '../../game/data.js'
import {processor} from '../../game/pipes.js'

export function pipeReadout(a){
  const p=a.preview,anchor=a.pipeAnchor??a.drag?.pipeStart
  const selected=a.game.buildings.get(anchor)
  const title=selected&&TYPES[selected.type].group===0?TYPES[selected.type].name:
    CORE.includes(anchor)?'核心':anchor!=null?'管线节点':''
  const action=a.erasing?'拆管':'铺设'
  const message=a.erasing?'沿已有管线选取两端':anchor!=null?'选择终点':'点选两端或拖动铺设'
  const target=selected?.type==='mine'?'点选'+TYPES[processor[selected.output]].name:TYPES[selected?.type]?.input?'点选核心':''
  const hint=p?.error||(!a.erasing&&title?title+'　→　'+(target||message):message)
  const price=p&&!p.error?action+' '+p.changes.length+' 段　'+(p.price<0?'最多 +':p.price>0?'−':'')+Math.abs(p.price)+' 合金':
    a.erasing?'按空余仓位返还':catalog.rules.pipePrice+' 合金 / 段'
  return {hint,price,invalid:!!p?.error,erasing:a.erasing,vertical:a.vertical,cancel:anchor!=null?'取消管线起点':'返回地表'}
}

function instructions(a,short){
  const wall=a.preview?.filled
  if(wall){
    const {price,detour,skipped}=a.preview
    return '预铺 '+wall.length+' 格　·　'+price+' 合金'+(detour?'　·　绕行 +'+detour+' 格':'')+(skipped.length?'　·　跳过 '+skipped.length+' 格':'')
  }
  if(short)return '点击取消'
  if(a.tool==='sell')return '点击回收 · 拖动可连续拆墙'
  if(a.tool==='pulse')return a.paused?'恢复战斗后可发射':'选择目标区域'
  return catalog.unitHints[a.tool]
}

export function activeTool(a,short){
  if(!a.tool||a.modal)return null
  const name=TYPES[a.tool]?.name||(a.tool==='sell'?'拆除模式':catalog.weapons.pulse.name)
  return {name,guidance:instructions(a,short)}
}

export function dockReadout(a,radio){
  return ORDER.map(key=>({
    key,visible:a.game.equipped(key),locked:radio.teaching&&radio.active!==key,
    expensive:TYPES[key].cost>a.game.stock.metal,active:a.tool===key,
    recommended:radio.teaching&&!a.tool&&radio.active===key
  }))
}
