import {Application} from './app.js'
import {wordmark} from './wordmark.js'

const boot=document.getElementById('boot')
boot.querySelector('h1').innerHTML=wordmark.replace(/titleIce|titleBlue|orbitType/g,id=>'boot-'+id)
function bootstrap(){
  try{
    const app=new Application()
    if(typeof __PLAYTEST__!=='undefined'&&__PLAYTEST__)window.probe=app
    if(app.prefs.reduced)boot.remove()
    else{
      boot.style.opacity=0
      setTimeout(()=>boot.remove(),260)
    }
  }catch(error){
    console.error(error)
    boot.className='failed'
    document.getElementById('bootStatus').textContent='战场未能启动。请确认浏览器支持 WebGL 2 并已开启硬件加速。'
    const retry=document.getElementById('reload')
    retry.hidden=false
    retry.addEventListener('click',()=>location.reload())
  }
}

// Present the shell before allocating the WebGL context and drawing thumbnails.
requestAnimationFrame(()=>requestAnimationFrame(bootstrap))
