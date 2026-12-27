import {catalog} from '../../config/catalog.js'
import {STAGES} from '../../game/progress.js'
import {TARGET_WAVE} from '../../game/data.js'

export const stageButton=mode=>'menu'+mode[0].toUpperCase()+mode.slice(1)
export const sectors=STAGES.map(mode=>{
  const {no,name,subtitle}=catalog.stages[mode]
  return [stageButton(mode),no,name,subtitle]
})
export const stageForButton=id=>STAGES.find(mode=>stageButton(mode)===id)

export function menuState(m){
  const {progress,storage,inLevels,gm,prefs,currentStage}=m
  const saved=Object.values(m.saves).some(Boolean)
  const unlocked=progress.allowed('campaign')
  return {
    levels:inLevels,gm,sound:prefs.sound,cleared:progress.cleared,unlocked,
    saved:storage?(saved?'本地进度已保存':'本地自动存档'):'本地存储不可用',
    next:catalog.stages[currentStage].name,
    restart:unlocked&&!!m.saves.campaign,restartDunes:progress.allowed('dunes')&&!!m.saves.dunes,
    stages:inLevels?STAGES.map((key,i)=>{
      const {name}=catalog.stages[key],g=m.resumeSlot(key)
      const open=progress.allowed(key),cleared=progress.cleared>i,current=key===currentStage
      const waves=catalog.exercises[key]?.length??TARGET_WAVE
      let action
      if(!open)action='需通过'+catalog.stages[STAGES[i-1]].name
      else if(catalog.exercises[key])action=g?'继续教学':cleared?'重玩教学关':'开始教学'
      else action=g?'继续战役':key==='campaign'?'进入第一关':'进入第二关'
      const summary=g&&open?(g.ended?(g.phase==='victory'?'已通关':'防线失守'):'第 '+g.plan.wave+' 波'):String(waves).padStart(2,'0')+' 波'
      return {key,id:stageButton(key),name,open,cleared,current,action,summary,index:i}
    }):[]
  }
}
