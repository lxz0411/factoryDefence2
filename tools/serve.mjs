import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createServer} from 'node:http'
import {readFile,watch} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const port=Number(process.env.PORT||5173)
const build=promisify(execFile)
let page,timer,building=false,queued=false
async function refresh(){
  if(building){queued=true;return}
  building=true
  try{
    // Simulation imports are cached per process. Start a fresh build for a
    // new revision and keep serving the last valid page while it is built.
    const {stdout,stderr}=await build(process.execPath,['tools/build.mjs'],{cwd:root,windowsHide:true})
    if(stderr)process.stderr.write(stderr)
    process.stdout.write(stdout)
    page=await promisify(readFile)(new URL('../index.html',import.meta.url))
  }catch(error){
    if(!page)throw error
    console.error(error.stderr||error.message)
  }finally{
    building=false
    if(queued){queued=false;void refresh()}
  }
}
await refresh()
for(const name of ['src','data','tools']){
  watch(new URL('../'+name+'/',import.meta.url),{recursive:true},()=>{
    clearTimeout(timer)
    timer=setTimeout(refresh,160)
  })
}
createServer((request,response)=>{
  if(!['/','/index.html'].includes(request.url.split('?')[0])){response.writeHead(404);response.end();return}
  response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
  response.end(page)
}).listen(port,'127.0.0.1',()=>console.log('Preview on http://127.0.0.1:'+port))
