import {bundle} from './build.mjs'
import {createServer} from 'node:http'
import {readFile,watch} from 'node:fs'
const port=Number(process.env.PORT||5173)
await bundle()
let timer
watch('src',{recursive:true},()=>{
  clearTimeout(timer)
  timer=setTimeout(()=>bundle().catch(console.error),100)
})
createServer((request,response)=>{
  if(!['/','/index.html'].includes(request.url.split('?')[0])){response.writeHead(404);response.end();return}
  readFile('index.html',(error,file)=>{
    if(error){response.writeHead(500);response.end(error.message);return}
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
    response.end(file)
  })
}).listen(port,'127.0.0.1',()=>console.log('Preview on http://127.0.0.1:'+port))
