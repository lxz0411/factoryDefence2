import {acknowledgeLine} from '../model/tutorial.js'
import {HOME} from '../../game/data.js'
import {stageForButton} from '../model/menu.js'
import {Game} from '../../game/sim.js'

export async function executeCommand(app,id){
  const m=app.model
  if(app.sortie)return
  const g=m.game,w=app.world,h=app.hud,i=m.selected
  m.lastMotion=performance.now()
  if(['home','overview','topView','pitch'].includes(id)){
    app.pipeCamera.interact()
    app.cameraAdjusted=id!=='home'
  }
  switch(id){
    case 'menuLevels':m.showLevels(true);break
    case 'levelsBack':m.showLevels(false);break
    case 'gmToggle':if(m.inMenu&&m.inLevels)m.gm=!m.gm;break
    case 'menuAtlas':app.dialog('manual',3);break
    case 'menuAcademy':
    case 'menuRange':
    case 'menuCampaign':
    case 'menuDunes':app.sortieFor(stageForButton(id));break
    case 'menuDrill':app.startPractice();break
    case 'menuNew':
    case 'menuDunesNew':
      m.restartMode=id==='menuDunesNew'?'dunes':'campaign'
      if(m.progress.allowed(m.restartMode))app.dialog('new')
      break
    case 'returnLevels':app.openMenu(true);break
    case 'returnTitle':app.openMenu();break
    case 'titleSettings':app.dialog('settings');break
    case 'titleSound':app.togglePref('sound');break
    case 'titleHelp':app.dialog('manual');break
    case 'topView':w.toggleTopView();break
    case 'pitch':
      w.orbit(0,(w.pitch>1.14?.56:w.pitch<.76?.936:1.362)-w.pitch)
      break
    case 'cinema':
    case 'viewBack':app.toggleWatch();break
    case 'watchPause':
    case 'pauseNote':
    case 'pause':
      m.paused=!m.paused
      app.acc=0
      app.last=performance.now()
      break
    case 'watchSpeed':
    case 'speed':m.speed=m.speed%3+1;break
    case 'home':g.teaching?w.passView(h.scale):w.center();break
    case 'overview':g.teaching?w.passView(h.scale):w.overview(h.scale);break
    case 'settings':app.dialog('settings');break
    case 'help':app.dialog('manual');break
    case 'sound':app.togglePref('sound');break
    case 'paths':app.togglePref('paths');break
    case 'pauseGrid':app.togglePref('grid');break
    case 'surface':app.exitDeck();break
    case 'connect':
    case 'pipeLayer':
      if(m.underground)app.exitDeck()
      else app.enterDeck(g.plants.some(b=>b.i===i)?i:null)
      break
    case 'pipeBend':m.vertical=!m.vertical;break
    case 'pipeCancel':app.cancelPipe();break
    case 'pipeRemove':
      if(g.teaching)break
      m.erasing=id==='pipeRemove'&&!m.erasing
      m.vertical=false
      m.pipeAnchor=null
      m.drag=null
      break
    case 'startWave':app.activateWave();break
    case 'dockToggle':app.togglePref('dockHidden');break
    case 'guideAdvance':{
      if(!g.teaching||!h.cue?.advance)break
      if(h.cue.readKey){
        acknowledgeLine(g,h.cue.readKey)
        app.save()
        break
      }
      if(g.lesson==='complete'){app.openMenu(true);break}
      if(m.paused&&['ready','detour','last'].includes(g.lesson))return app.warn('请先继续游戏')
      app.cancel()
      g.advanceGuide()
      app.save()
      break
    }
    case 'guideSkip':app.openMenu();break
    case 'missionHead':if(!g.teaching)app.togglePref('folded');break
    case 'objective':
      if(m.training)app.endPractice()
      break
    case 'coreAccess':
    case 'openCore':
    case 'reactorTag':if(!g.teaching)app.select(HOME);break
    case 'foe':{
      if(g.teaching)break
      const open=m.panel!=='wave'
      app.cancel()
      m.panel=open?'wave':null
      break
    }
    case 'dismissEnemy':
    case 'dismissModal':
    case 'dismiss':
    case 'resume':
    case 'cancelNew':
      if(m.modal)app.closeDialog()
      else app.cancel()
      break
    case 'placeMine':if(i!=null&&app.placed(i,'mine'))app.save();break
    case 'placeCharge':if(i!=null&&app.placed(i,'charge'))app.save();break
    case 'upgrade':if(i===HOME||g.buildings.has(i))app.action(()=>g.upgrade(i));break
    case 'recycle':app.action(()=>g.sell(i),true);break
    case 'switchB':g.toggle(i);app.save();break
    case 'repair':app.action(()=>g.repair());break
    case 'activeTool':app.cancel();break
    case 'newGame':m.restartMode=g.mode;app.dialog('new');break
    case 'confirmNew':
      app.sortieFor(m.restartMode||g.mode,true)
      break
    case 'retry':{
      if(!g.checkpoint)return
      const retry=Game.from(g.checkpoint)
      app.replace(retry)
      h.notice('retry',{wave:retry.wave+1})
      break
    }
    case 'endless':g.continueEndless();app.dialog(null);app.save();break
    case 'practice':app.startPractice();break
    case 'returnGame':app.endPractice();break
    case 'fullscreen':
      try{
        if(document.fullscreenElement)await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        app.dialog('settings')
      }catch{h.notice('fullscreen')}
      break
  }
  app.refreshHover(true)
  app.handleEvents()
  h.update(true)
}
