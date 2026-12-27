import {catalog} from '../../config/catalog.js'
import {icon} from '../../icons.js'
import {byId,hide,html,txt,flag} from './dom.js'

export function showRadio({teaching,stage,drill,line,active,title,visible,wave,lessonWaves},a){
  hide('mission',!visible)
  hide('passStatus',!teaching)
  if(teaching){
    txt('passWave','第 '+wave+' / '+lessonWaves+' 波')
    html('passSteps',Array.from({length:lessonWaves},(_,i)=>`<i class="${i<wave?'lit':''}"></i>`).join(''))
  }
  hide('guideSkip',!teaching)
  hide('guideAdvance',!line?.advance)
  flag('mission','radio',teaching)
  byId('missionHead').tabIndex=byId('objective').tabIndex=teaching?-1:0
  flag('mission','distress',line?.alert)
  hide('tutorial',!teaching)
  txt('missionLabel',teaching?'岚 · 工程副官':'终局演练')
  flag('pipeLayer','recommended',active==='pipe'&&!a.underground)
  flag('pipeLayer','active',a.underground)
  flag('pipeLayer','locked',teaching&&active!=='pipe'&&!a.underground)
  flag('pipeLayer','expensive',a.game.stock.metal<catalog.rules.pipePrice)
  byId('pipeLayer').setAttribute('aria-pressed',String(a.underground))
  txt('missionTitle',title)
  html('missionText',line?line.text.replace(/「([^」]+)」/g,(_,s)=>s.length<=8?'<em class="term">'+s+'</em>':'<em>'+s+'</em>'):drill)
  html('foldArrow',teaching?'':icon(a.prefs.folded?'down':'up'))
  hide('objective',!teaching&&a.prefs.folded)
  txt('battleChapter',a.training?'终局演练':stage.no)
  txt('sector',stage.name)
}
