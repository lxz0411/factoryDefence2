import {Application} from './app.js'

function bootstrap(){
try{
  const app=new Application()
  if(typeof __PLAYTEST__!=='undefined' && __PLAYTEST__) window.probe=app
}catch(error){
  console.error(error)
  const el=document.getElementById('hud')
  el.style.cssText='display:grid;place-content:center;text-align:center;gap:16px;pointer-events:auto'
  el.innerHTML='<h2>战场渲染未启动</h2><p>请使用启用 WebGL 2 的现代浏览器，并开启硬件加速。</p><button class="lightButton" onclick="location.reload()">重新加载</button>'
}
}

// Let the browser present the shell and initialise its compositor before
// allocating the WebGL context and generating the equipment thumbnails.
requestAnimationFrame(()=>requestAnimationFrame(bootstrap))
