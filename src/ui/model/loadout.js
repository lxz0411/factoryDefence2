import {catalog} from '../../config/catalog.js'
import {STAGES} from '../../game/progress.js'
import {TYPES,TARGET_WAVE,SIZE,GRID,DEFENSE} from '../../game/data.js'
import {PASS,INTAKE} from '../../game/academy.js'
import {LIMITS,REQUIREMENTS,TACTICS,kitFor} from '../../game/deployment.js'

const groups={towers:DEFENSE,tactics:TACTICS}
const groupFor=key=>TYPES[key]?.group===1?'towers':'tactics'
const labels={tactics:'战术设施',towers:'防御火力'}

// Work on a private manifest until the launch command commits the kit.
export class Loadout {
  constructor(mode,slot){
    this.mode=mode
    this.stage=catalog.stages[mode]
    this.index=STAGES.indexOf(mode)
    this.tutorial=!!catalog.exercises[mode]
    this.waves=catalog.exercises[mode]?.length??TARGET_WAVE
    const side=mode==='dunes'?GRID:SIZE
    this.dimensions=this.tutorial?[PASS.right-PASS.left+1,PASS.bottom-PASS.top+1]:[side,side]
    this.resume=!!slot
    this.wave=slot?.plan.wave??1
    this.metal=Math.floor(slot?.stock.metal??this.stage.metal??INTAKE)
    this.kit=kitFor(mode,slot?.loadout)
    this.required=REQUIREMENTS[mode]??[]
    this.focus=null
    this.message=''
    this.groups=Object.entries(groups).map(([key,items])=>({key,name:labels[key],items,limit:LIMITS[key]}))
  }
  locked(key){return this.resume||this.required.includes(key)}
  selected(key){return this.kit[groupFor(key)].includes(key)}
  get prompt(){
    if(this.resume)return '继续使用存档中的装备。重新开局可更换配置。'
    if(this.tutorial)return '带锁的装备是本次训练必备项。'
    return '选择本次出战的装备。名额已满时，先撤下一项。'
  }
  get hint(){
    if(this.message)return this.message
    const item=TYPES[this.focus]
    return item?item.name+'　'+item.desc:this.prompt
  }
  describe(key=null){
    this.focus=key
    this.message=''
  }
  toggle(key){
    const group=groupFor(key),list=this.kit[group]
    if(!groups[group].includes(key))return
    this.describe(key)
    if(this.locked(key))this.message=this.prompt
    else if(this.selected(key))list.splice(list.indexOf(key),1)
    else if(list.length<LIMITS[group])list.push(key)
    else this.message=labels[group]+'已选满，请先取消一项。'
  }
}
