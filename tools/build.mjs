import {build} from 'esbuild'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {checkWorlds} from './check-data.mjs'
import {readDrill} from './drill.mjs'
import {catalog} from '../src/config/catalog.js'

// Node loads and validates CSV once per build. Replace only its entry module
// so file:// games need neither network requests nor a CSV parser.
const embedCatalog={
  name:'embedded-game-data',
  setup(builder){
    builder.onLoad({filter:/[\\/]config[\\/]catalog\.js$/},()=>({
      contents:'export const catalog='+JSON.stringify(catalog),loader:'js'
    }))
  }
}
const root=fileURLToPath(new URL('../',import.meta.url))
export async function bundle(){
  const playtest=process.argv.includes('--playtest')
  const output=playtest?'.checks/playtest.html':'index.html'
  if(playtest)await mkdir(resolve(root,'.checks'),{recursive:true})
  checkWorlds()
  const drill=await readDrill()
  const [template,styles,license,code]=await Promise.all([
    readFile(resolve(root,'src/shell.html'),'utf8'),
    Promise.all(['ui','ui/view/battle','ui/view/inspection','ui/view/overlays','ui/view/dialog','title','academy','tactical','deploy'].map(name=>readFile(resolve(root,'src/'+name+'.css'),'utf8'))).then(s=>s.join('\n')),
    readFile(resolve(root,'node_modules/three/LICENSE'),'utf8'),
    build({absWorkingDir:root,entryPoints:['src/main.js'],write:false,bundle:true,format:'iife',plugins:[embedCatalog],
      define:{__PLAYTEST__:String(playtest),__DRILL__:JSON.stringify(drill)},
      target:'es2021',minify:true,legalComments:'none',charset:'utf8'})
  ])
  const js=code.outputFiles[0].text.replaceAll('</script','<\\/script')
  const html=template.replace('/*APP_STYLE*/',()=>styles).replace('/*APP_CODE*/',()=> '/* Three.js\n'+license+'*/\n'+js)
  await writeFile(resolve(root,output),html)
  console.log('Built '+output+' ('+Math.round(Buffer.byteLength(html)/1024)+' KiB)')
}
if(process.argv[1]===fileURLToPath(import.meta.url))await bundle()
