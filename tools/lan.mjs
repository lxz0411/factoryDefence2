import {networkInterfaces} from 'node:os'
import {createServer} from 'node:http'
import {isIPv4} from 'node:net'
import {randomBytes} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

const root=fileURLToPath(new URL('../',import.meta.url))
const runtime=resolve(root,'.campus')
const control=resolve(runtime,'session')
const port=8731

function privateAddress(ip){
  if(!isIPv4(ip))return false
  const [a,b]=ip.split('.').map(Number)
  return a===10||(a===172&&b>=16&&b<32)||(a===192&&b===168)
}
export function chooseAddress(interfaces,requested) {
  const addresses=Object.values(interfaces).flat().filter(e=>e.family==='IPv4'&&!e.internal&&privateAddress(e.address)).map(e=>e.address)
  if(requested&&addresses.includes(requested))return requested
  if(!requested&&addresses.length===1)return addresses[0]
  throw Error('请指定当前校园网的 IPv4 地址。可用地址 '+addresses.join('、'))
}

// No project directory is mounted. Only this immutable HTML buffer is served.
// Local saves never leave the player's browser.
export function gameHandler(host,path,game) {
  const zipped=gzipSync(game,{level:8})
  const headers={
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'private, no-store',
    'Vary':'Accept-Encoding',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff',
    'X-Frame-Options':'DENY',
    'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
  }
  return (req,res)=>{
    function reject(status){res.writeHead(status,{'Content-Length':0,'Connection':'close'});res.end()}
    if(!privateAddress(req.socket.remoteAddress)||req.headers.host!==host)return reject(403)
    if(req.method!=='GET'&&req.method!=='HEAD')return reject(405)
    const target=req.url.split('?')[0]
    if(target!==path&&target!==path.slice(0,-1))return reject(404)
    const gzip=/(?:^|,)\s*gzip\s*(?:$|,)/i.test(req.headers['accept-encoding']||'')
    const payload=gzip?zipped:game
    res.writeHead(200,{...headers,'Content-Length':payload.length,...(gzip?{'Content-Encoding':'gzip'}:{})})
    res.end(req.method==='HEAD'?undefined:payload)
  }
}

async function launch(){
  await mkdir(runtime,{recursive:true})
  if(process.argv[2]==='--stop'){
    await writeFile(control,'stop')
    console.log('已发出本机停止指令。')
    return
  }
  const ip=chooseAddress(networkInterfaces(),process.argv[2])
  const game=await readFile(resolve(root,'index.html'))
  if(!game.includes('烬星防线')||game.includes('/*APP_CODE*/'))throw Error('请先执行 npm run build。')
  const keyFile=resolve(runtime,'link')
  let id=await readFile(keyFile,'utf8').catch(()=>'')
  if(!/^[a-z0-9]{24}$/.test(id)){
    id=randomBytes(12).toString('hex')
    await writeFile(keyFile,id)
  }
  const path='/play/'+id+'/'
  const host=ip+':'+port
  const server=createServer({maxHeaderSize:8192,headersTimeout:10000,requestTimeout:15000},gameHandler(host,path,game))
  server.maxConnections=32
  server.keepAliveTimeout=4000
  await new Promise((ok,fail)=>{
    server.once('error',fail)
    server.listen({host:ip,port,exclusive:true},ok)
  })
  const url='http://'+host+path
  const session=randomBytes(12).toString('hex')
  await writeFile(control,session)
  await writeFile(resolve(runtime,'address.txt'),url+'\n')
  console.log(url)
  console.log('保持电脑联网，按 Ctrl+C 或运行 npm run lan:stop 关闭。')
  const stop=()=>{
    clearInterval(timer)
    server.close()
    server.closeAllConnections()
  }
  const timer=setInterval(async()=>{
    const marker=await readFile(control,'utf8').catch(()=>null)
    if(marker==='stop'||(marker&&marker!==session))stop()
  },1500)
  process.once('SIGINT',stop)
  process.once('SIGTERM',stop)
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  launch().catch(error=>{
    console.error(error.message)
    process.exit(1)
  })
}
