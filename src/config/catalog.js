import {readFileSync} from 'node:fs'
import {loadTutorial,loadControls,loadManual,loadNotices} from './interface.js'
import {loadMaps} from './maps.js'
import {table} from './csv.js'
import {loadRules,loadSkills,loadIndustry} from './balance.js'
import {loadCombat,loadCampaign} from './campaign.js'

// Tests and the build-time drill read the very same files as the client.
// esbuild embeds this validated object only, without file I/O in the browser.
export const readSheet=file=>readFileSync(new URL('../../data/'+file,import.meta.url),'utf8')
export function loadCatalog(read=readSheet){
  const rows=(name,columns)=>table(read,name,columns)
  const rules=loadRules(rows)
  const trees=loadSkills(rows,rules)
  const controls=loadControls(rows)
  const industry=loadIndustry(rows,rules,trees,controls)
  const combat=loadCombat(rows,rules)
  const campaign=loadCampaign(rows,rules,industry,combat)
  const tutorial=loadTutorial(rows)
  const notices=loadNotices(rows)
  const data={rules,tutorial,controls,notices,...trees,...industry,...combat,...campaign}
  Object.assign(data,loadMaps(rows,data))
  data.manual=loadManual(rows,data)
  return data
}
export const catalog=loadCatalog()
