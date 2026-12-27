import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {TARGET_WAVE} from '../src/game/data.js'

const path=new URL('../data/drill.json',import.meta.url)
function validate(snapshot){
  if(snapshot?.mode!=='campaign'||snapshot.wave!==TARGET_WAVE-1||snapshot.phase!=='prep'||!snapshot.buildings?.length)
    throw Error('drill.json · 缺少终局演练的战前存档，请运行 npm run record:drill')
  return snapshot
}

// A rehearsal starts from a recorded save. Changing a price or the strength
// of wave 7 must not make a normal game impossible to build or preview.
export async function readDrill(){
  return validate(JSON.parse(await readFile(path,'utf8')))
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {simulateCampaign}=await import('./campaign.mjs')
  const snapshot=validate(simulateCampaign().snapshot)
  // Write only after the full rehearsal succeeds, preserving the previous
  // save if the automated orders cannot afford an edited piece of equipment.
  await writeFile(path,JSON.stringify(snapshot,null,2)+'\n')
  console.log('已录制第 '+(snapshot.wave+1)+' 波演练存档，设施 '+snapshot.buildings.length+' 座')
}
