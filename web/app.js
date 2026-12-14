'use strict'
const $ = s => document.querySelector(s)
const main = $('main')
const ctx = node => node.getContext('2d')
const canvas = (width, height) => Object.assign(document.createElement('canvas'), {width, height})
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
let timer
function toast(message) {
  const out = $('output')
  out.textContent = message
  out.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => out.hidden = true, 2400)
}
async function decode(src) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
const svg = (w,h,content) => decode('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${content}</svg>`))
const scenes = ['limestone','gallery','backstage']
const poses = ['front','turn','walk','pockets','lean','hip']
// Layer 0 uses normalized coordinates so the side walls survive portrait crops.
// Bake the light and plaster grain once. Switching needs only one texture blit.
const roomNames=['石灰岩','展厅','后台']
let fittingRoom=0
function plaster() {
  const tile=canvas(192,192), c=ctx(tile)
  const pixels=c.createImageData(tile.width,tile.height)
  let seed=4104
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const tone=seed>>>31?255:0
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=tone
    pixels.data[i+3]=2+((seed>>>23)&7)
  }
  c.putImageData(pixels,0,0)
  return tile
}
function studioWall(index,grain) {
  const surface=canvas(1024,1280), c=ctx(surface)
  const {width:w,height:h}=surface
  function wash(gradient,stops) {
    for(const [at,color] of stops) gradient.addColorStop(at,color)
    c.fillStyle=gradient
    c.fillRect(0,0,w,h)
  }
  function light(x,y,rx,ry,color) {
    c.save()
    c.translate(x*w,y*h)
    c.scale(rx*w,ry*h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,color)
    g.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=g
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  const palettes=[
    ['#edeae3','#dcd7cd','#cfc8bd','#eae6dd'],
    ['#f3f3ef','#e5e5e1','#cecfca','#f1f0eb'],
    ['#e4e2de','#c4c1be','#b2afac','#dfdcd6']
  ]
  const [top,wall,cove,floor]=palettes[index]
  wash(c.createLinearGradient(0,0,0,h),[
    [0,top],[.34,wall],[.63,wall],[.718,cove],[.79,floor],[1,top]
  ])
  if(index===0) {
    // Warm cyclorama, diffuse light from a tall softbox and a curved return.
    light(.26,.36,.68,.51,'#fffdf3d6')
    light(1.09,.51,.43,.46,'#75685242')
    light(.54,.69,.46,.17,'#fff9e94a')
  } else if(index===1) {
    // Offset gallery reveals with reflected daylight at the inner edges.
    wash(c.createLinearGradient(0,0,w,0),[
      [0,'#71737236'],[.115,'#73736b12'],[.116,'#696a5e36'],
      [.15,'#ffffff10'],[.81,'#ffffff10'],[.88,'#75767026'],
      [.881,'#ffffff5c'],[1,'#ffffff0a']
    ])
    light(.48,.38,.51,.48,'#ffffffdc')
  } else {
    light(.5,.36,.45,.48,'#fffdf4cb')
    for(const x of [.035,.095,.905,.965]) {
      light(x,.46,.048,.38,'#423b3728')
      light(x+.024,.46,.022,.38,'#ffefe224')
    }
  }
  light(.32,.79,.55,.095,'#fffdf467')
  wash(c.createLinearGradient(0,0,0,h),[
    [0,'#faf9f4a8'],[.25,'#faf9f400'],[.66,'#faf9f400'],[.88,'#f5f4efcc'],[1,'#f5f4ef']
  ])
  c.fillStyle=c.createPattern(grain,'repeat')
  c.fillRect(0,0,w,h)
  return surface
}
const grain=plaster()
const rooms=scenes.map((_,i)=>studioWall(i,grain))
// All poses share the same head, torso and floor origin (120, 500).
const models = poses.slice(0,3).map((_,i) => svg(240,510,`
<ellipse cx="120" cy="497" rx="103" ry="10" fill="#292119" opacity=".16"/>
<g transform="translate(${[0,10,-6][i]} 0)">
<path fill="#302a28" d="M90 42Q83 0 120 2Q157 2 151 48L158 114H80Z"/>
<path fill="#ba8265" d="M108 52H132L135 83L169 95L191 248Q192 281 180 265L145 137H95L60 265Q48 281 49 248L71 95L105 83Z"/>
<path fill="#dea686" d="M95 33Q116 32 129 15L144 35Q144 68 120 72Q96 68 95 33"/>
<path stroke="#413027" stroke-width="2" d="M103 40h9m15 0h8m-21 18h12"/>
<path fill="#f6f3ec" d="M88 89L103 84Q120 121 137 84L152 89L158 128L148 170L160 210H80L92 170L82 128Z"/>
<path fill="#242323" d="M85 197H155L${[181,151,191][i]} 484h-42L120 280L${[102,79,64][i]} 484H${[59,38,24][i]}Z"/>
<path fill="#141414" d="M${[59,38,24][i]} 480h43v16h-61q0-8 18-16M${[139,109,149][i]} 480h42q20 9 20 16h-62Z"/>
<path stroke="#494645" stroke-width="2" d="M86 205h68"/>
</g>`))
const shape = new Path2D('M84 4 Q100 35 116 4 L158 18 L195 64 L161 82 L146 58 L151 186 Q100 193 49 186 L54 58 L39 82 L5 64 L42 18Z')
function sample(color, art) {
  const image = canvas(600,600), c = ctx(image)
  c.scale(3,3)
  c.clip(shape)
  c.fillStyle = color
  c.fillRect(0,0,200,200)
  if (art) c.drawImage(art,0,0,200,200)
  const g = c.createLinearGradient(30,0,165,20)
  ;['#0002','#fff2','#0001','#fff1','#0003'].forEach((v,i)=>g.addColorStop(i/4,v))
  c.fillStyle = g
  c.fillRect(0,0,200,200)
  c.strokeStyle = '#0003'
  c.stroke(shape)
  return image
}
let dressed=false
let pose = 0, room = 0, worn, magnetic = false, shooting = false
let anchor, scale
const layers = [$('#person'),$('#look')]
const scene=$('#scene')
function background(c,w,h,index=room) {
  const image=rooms[index]
  if(index>=3) {
    const sw=Math.min(508,508*w/h), sh=Math.min(508,508*h/w)
    c.drawImage(image,(508-sw)/2,(508-sh)*.6,sw,sh,0,0,w,h)
  } else if(index===0 && image.naturalWidth && w/h>.65) {
    const width=h*image.width/image.height
    // Stretch the quiet wall only, retaining the proportions of the window.
    const wall=image.width*.58
    c.drawImage(image,0,0,wall,image.height,0,0,w-width*.42+1,h)
    c.drawImage(image,wall,0,image.width-wall,image.height,w-width*.42,0,width*.42,h)
  } else c.drawImage(image,0,0,w,h)
}
let renderedRoom=-1
function paintBackground() {
  const w=main.clientWidth,h=main.clientHeight
  const d=Math.min(devicePixelRatio,2)
  const index=shooting?room:fittingRoom
  if(renderedRoom===index && scene.width===Math.round(w*d) && scene.height===Math.round(h*d)) return
  if(scene.width!==Math.round(w*d)) scene.width=Math.round(w*d)
  if(scene.height!==Math.round(h*d)) scene.height=Math.round(h*d)
  background(ctx(scene),scene.width,scene.height,index)
  renderedRoom=index
}
$('#backdrop').onclick=()=>{
  fittingRoom=(fittingRoom+1)%roomNames.length
  $('#backdrop').textContent='背景 · '+roomNames[fittingRoom]
  paintBackground()
}
// All positions are in the same 500-unit space as the fitting anchor.
const grounding=new WeakMap()
function groundLayer(image) {
  if(grounding.has(image)) return grounding.get(image)
  const w=Math.max(1,Math.round(Math.min(350,500*image.width/image.height)))
  const mask=canvas(w,500), m=ctx(mask)
  m.drawImage(image,0,0,w,500)
  const pixels=m.getImageData(0,0,w,500).data
  const bottom=new Uint16Array(w)
  // Require a solid run on three adjacent rows to reject stray matte pixels.
  function edge(start,step) {
    let rows=0
    for(let y=start;y>=0 && y<500;y+=step) {
      let run=0
      for(let x=0;x<w;x++) {
        run=pixels[(y*w+x)*4+3]>=150?run+1:0
        if(run>=3) break
      }
      rows=run>=3?rows+1:0
      if(rows===3) return y-2*step
    }
    return -1
  }
  const crown=edge(0,1), floor=edge(499,-1)+1
  for(let y=floor-1;y>=Math.max(0,floor-25);y--) {
    let run=0
    for(let x=0;x<w;x++) {
      run=pixels[(y*w+x)*4+3]>=150?run+1:0
      if(run<3) continue
      for(let i=x-2;i<=x;i++) if(!bottom[i]) bottom[i]=y+1
    }
  }
  const feet=[]
  let left=-1, right=-1
  for(let x=0;x<=w;x++) {
    if(bottom[x]) {
      if(left<0) left=x
      right=x
    }
    if(left<0 || (x<w && x-right<4)) continue
    const span=right-left+1
    if(span>=5) feet.push({x:(left+right+1-w)/2,y:Math.max(...bottom.slice(left,right+1))-floor,span})
    left=-1
  }
  const valid=feet.length>0 && feet.length<=2 && feet.every(f=>f.span<85)
  const offset=valid?500-floor:0
  const shadow=canvas(480,96), s=ctx(shadow)
  s.translate(280,74)
  if(valid) {
    // Compress the silhouette onto the floor away from the right window.
    s.save()
    s.transform(1,0,.36,.084,0,0)
    s.drawImage(mask,-w/2,-500+offset)
    s.restore()
    s.globalCompositeOperation='source-in'
    const fade=s.createLinearGradient(0,0,0,-45)
    fade.addColorStop(0,'rgba(48,32,20,.24)')
    fade.addColorStop(1,'rgba(48,32,20,0)')
    s.fillStyle=fade
    s.fillRect(-280,-74,480,96)
    // Blur once offscreen, including on Safari without Canvas filter support.
    const cast=canvas(480,96), blur=ctx(cast)
    blur.globalCompositeOperation='lighter'
    for(const [axis,source,target] of [['x',shadow,blur],['y',cast,s]]) {
      if(axis==='y') {
        s.globalCompositeOperation='lighter'
        s.clearRect(-280,-74,480,96)
      }
      for(let i=-4;i<=4;i++) {
        target.globalAlpha=(5-Math.abs(i))/25
        if(axis==='x') target.drawImage(source,2*i,0)
        else target.drawImage(source,-280,-74+i)
      }
      target.globalAlpha=1
    }
    s.globalCompositeOperation='source-over'
  }
  function patch(x,y,rx,ry,alpha) {
    s.save()
    s.translate(x,y)
    s.scale(rx,ry)
    const shade=s.createRadialGradient(0,0,0,0,0,1)
    shade.addColorStop(0,'rgba(48,30,16,'+alpha+')')
    shade.addColorStop(1,'rgba(48,30,16,0)')
    s.fillStyle=shade
    s.fillRect(-1,-1,2,2)
    s.restore()
  }
  patch(-6,-5,90,14,.12)
  if(valid) for(const foot of feet) {
    patch(foot.x-3,foot.y-4,foot.span,9,.29)
    patch(foot.x,foot.y-1,foot.span*.68,3.4,.55)
  }
  const height=valid && crown>=0 && floor-crown>=250 ? floor-crown : 0
  const result={width:w,offset,shadow,height}
  grounding.set(image,result)
  return result
}
// Scale around the soles, always relative to the original person, never the last outfit.
function drawPerson(c,image,withShadow) {
  const {width,offset,shadow,height}=groundLayer(image)
  const baseline=groundLayer(person.layer).height
  const ratio=height && baseline ? baseline/height : 1
  c.save()
  c.scale(ratio,ratio)
  if(withShadow) c.drawImage(shadow,-280,-74)
  c.drawImage(image,-width/2,-500+offset,width,500)
  c.restore()
}
function figure(c,x,y,k,clothes) {
  c.save()
  c.translate(x,y)
  c.scale(k,k)
  if (person) {
    const layer=fit || displayed?.image || person.layer
    if (!clothes) {
      drawPerson(c,layer,true)
    } else if (!enabled() && dressed) {
      c.shadowColor='#23180f38'
      c.shadowBlur=4*k
      c.shadowOffsetY=3*k
      for(const piece of worn.layers||[worn]) {
        const width=piece.fitWidth||164
        c.drawImage(piece.image,-width/2,lower(piece)?-265:-418,width,width*piece.image.height/piece.image.width)
      }
    }
  } else if (!clothes) c.drawImage(models[0],-120,-500)
  else {
    c.translate(0,-421)
    c.scale(.92,.92)
    c.drawImage(worn.image,-100,0,200,200)
  }
  c.restore()
}
function paint(sceneOnly=false) {
  const w = main.clientWidth, h = main.clientHeight
  const floor = $('#quickSave').parentElement.offsetTop-16
  scale = Math.min((floor - (rack.parentElement.offsetTop+rack.offsetHeight+28))/510,w/260)
  scale = Math.max(.25,scale)
  anchor = {x:w/2,y:floor-421*scale}
  paintBackground()
  // Keep the foreground buffers intact behind an opaque, finished photograph.
  const print=$('#capture')
  print.hidden=!shot
  for(const layer of layers) layer.hidden=!!shot
  if(shot) {
    const height=Math.min(floor-90,w*shot.height/shot.width)
    const width=height*shot.width/shot.height
    if(print.width!==shot.width || print.height!==shot.height) {
      print.width=shot.width
      print.height=shot.height
    }
    const c=ctx(print)
    c.clearRect(0,0,print.width,print.height)
    c.drawImage(shot,0,0)
    Object.assign(print.style,{width:width+'px',height:height+'px',left:(w-width)/2+'px',top:floor-height+'px'})
  }
  if(sceneOnly===true) return
  layers.forEach((layer,i)=>{
    const d = Math.min(devicePixelRatio,2)
    if(layer.width!==Math.round(w*d)) layer.width=Math.round(w*d)
    if(layer.height!==Math.round(h*d)) layer.height=Math.round(h*d)
    const c = ctx(layer)
    c.resetTransform()
    c.clearRect(0,0,layer.width,layer.height)
    c.save()
    c.scale(d,d)
    figure(c,w/2,floor,scale,i===1)
    if (i===1 && magnetic) {
      c.translate(anchor.x-100*scale,anchor.y)
      c.scale(scale,scale)
      c.setLineDash([9,6])
      c.strokeStyle = 'white'
      c.lineWidth = 3
      c.stroke(shape)
    }
    c.restore()
  })
}
const combinations=new Map()
const lower=item=>item.kind==='pants'||item.kind==='skirt'
function combine(previous,next) {
  if(!next.kind || next.kind==='set' || !previous?.kind || previous.kind==='set') return next
  const order=['top','pants','skirt','dress','outer']
  const layers=(previous.layers||[previous]).filter(old=>{
    if(old.kind===next.kind || (lower(old)&&lower(next))) return false
    return old.kind==='outer'||next.kind==='outer'||(old.kind!=='dress' && next.kind!=='dress')
  })
  if(!layers.length) return next
  layers.push(next)
  layers.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind))
  const sourceId='mix-v2:'+JSON.stringify(layers.map(i=>[i.kind,i.sourceId||i.name]))
  if(!combinations.has(sourceId)) combinations.set(sourceId,{
    kind:'mix',layers,sourceId,name:layers.map(i=>i.name).join(' / ')
  })
  return combinations.get(sourceId)
}
function layersOf(item) {
  return item.layers||[item]
}
// Incremental edits are valid only when the previous image actually shows
// every retained piece. Never use a pending selection as an image reference.
function fittingInput(model,item,previous) {
  const before=previous && layersOf(previous.item)
  const after=layersOf(item)
  const changes=before?after.filter(piece=>!before.includes(piece)):after
  const retained=after.filter(piece=>before?.includes(piece))
  const edit=changes[0]
  if(!item.layers || !retained.length || changes.length!==1 ||
     before.some(old=>!retained.includes(old) && old.kind!==edit.kind && !(lower(old)&&lower(edit)))) {
    return {
      refs:[jpeg(model),...clothingRefs(item,model)],
      prompt:preserve+' '+fitStance+' '+pattern(item)+' Replace only the referenced clothing. Keep the exact front pose and remaining clothes from image 1. Realistic drape and occlusion. Center the model on transparent background.'
    }
  }
  const change=lower(edit)
    ? 'Edit only the lower garment from waistband to hem. Preserve ALL upper garments including their hems, sleeves and layering.'
    : edit.kind==='outer'
      ? 'Change only the outer layer. Leave it naturally open to reveal the unchanged inner garment. Keep the lower garment intact.'
      : edit.kind==='dress'
        ? 'Change the dress only. Keep the existing outerwear intact.'
        : 'Change only the inner top. Preserve the entire lower garment and any outerwear, including the waistband, hems and layering.'
  const locks=retained.map((piece,i)=>'Image '+(i+3)+' = unchanged '+targets[piece.kind]).join('. ')
  return {
    refs:[jpeg(previous.image),jpeg(edit.image),...retained.map(piece=>jpeg(piece.image))],
    prompt:'Edit the approved dressed person in image 1, not a new look. Image 2 is the only NEW garment: '+targets[edit.kind]+'. '+change+' '+locks+'. These references are for preservation only. Keep each of them on the person, same color, pattern, cut and texture. Never revert to default clothes. Lock face, hair, body proportions, hands, pose, framing and lighting from image 1. Match image 2 exactly including sleeve length and seams. Adjust folds only at garment boundaries. '+fitStance+' Full body, transparent background, no floor, props or text.'
  }
}
function clothingRefs(item,model) {
  return (item.layers||[item]).map(piece=>jpeg(piece.image||model))
}
// Only commit visible outfits. AI images and studio shots stay in results.
const lookHistory=[]
function rememberLook(item) {
  if(lookHistory.at(-1)!==item) lookHistory.push(item)
}
function markWorn() {
  const active=dressed?layersOf(worn):[]
  document.querySelectorAll('.item').forEach(el=>el.setAttribute('aria-pressed',String(active.includes(items.get(el)))))
}
function restoreLook() {
  lookHistory.length=0
  dressed=false
  displayed=fit=shot=null
  version++
  stopScan()
  markWorn()
  feedback('')
  updateSave()
  paint()
}
$('#clearLook').onclick=$('#restoreLook').onclick=restoreLook
$('#undoLook').onclick=()=>{
  lookHistory.pop()
  if(!lookHistory.length) return restoreLook()
  worn=lookHistory.at(-1)
  displayed=null
  markWorn()
  preview()
  feedback('')
}
function wear(item,replaceAll=false) {
  if(!item.kind && item.button && enabled()) return askKind(item)
  const previous=enabled()?displayed?.item:worn
  worn=replaceAll?item:combine(dressed?previous:null,item)
  dressed=true
  markWorn()
  if(!enabled()) rememberLook(worn)
  preview()
  if(enabled()) return renderAI()
  if(!reduceMotion.matches) $('#look').animate([{clipPath:'inset(0 0 100%)',filter:'brightness(3)'},{clipPath:'inset(0)',filter:'none'}],480)
}
const rack=$('#rack')
const add=$('#add')
const items=new WeakMap()
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(v,max)=>Math.max(-max,Math.min(max,v))
let drag=null, glide=0, lastScroll=0, frame=0, previous=0
const swing={angle:0,speed:0}
function spring(body,target,dt) {
  body.speed+=((target-body.angle)*150-15*body.speed)*dt
  body.angle=clamp(body.angle+body.speed*dt,7)
  if(!target && Math.abs(body.angle)+Math.abs(body.speed)<.05) body.angle=body.speed=0
}
let snapTimer
function lineUp(center=false) {
  const buttons=Array.from(rack.querySelectorAll('.item'))
  const mid=rack.scrollLeft+rack.clientWidth/2
  let nearest, distance=Infinity
  for(const b of buttons) {
    const delta=b.offsetLeft+b.offsetWidth/2-mid
    if(Math.abs(delta)<distance) { nearest=b; distance=Math.abs(delta) }
    const focus=Math.max(0,1-Math.abs(delta)/b.offsetWidth)
    b.style.zIndex=String(1000-Math.round(Math.abs(delta)))
    b.firstChild.style.scale=String(1+.14*focus)
  }
  if(!nearest) return
  const dots=$('#dots'), active=buttons.indexOf(nearest)
  const count=Math.min(7,buttons.length)
  if(dots.childElementCount!==count) dots.replaceChildren(...Array.from({length:count},()=>document.createElement('i')))
  Array.from(dots.children).forEach((dot,i)=>dot.classList.toggle('active',i===Math.round(active*(count-1)/Math.max(1,buttons.length-1))))
  if(center && !drag && !glide) {
    // Keep the start of the strip reachable even between two snap points.
    const left=rack.scrollLeft<=distance ? 0 : nearest.offsetLeft+(nearest.offsetWidth-rack.clientWidth)/2
    if(Math.abs(left-rack.scrollLeft)>1) rack.scrollTo({left,behavior:reduceMotion.matches?'instant':'smooth'})
  }
}
function settle() {
  clearTimeout(snapTimer)
  snapTimer=setTimeout(()=>lineUp(true),115)
}
function wakeRail() {
  if(!frame) frame=requestAnimationFrame(tickRail)
}
function tickRail(now) {
  frame=0
  const dt=Math.min(.032,Math.max(.001,(now-previous)/1000))
  previous=now
  if(glide) {
    const old=rack.scrollLeft
    rack.scrollLeft+=glide*dt
    glide*=Math.exp(-6*dt)
    if(Math.abs(glide)<18 || old===rack.scrollLeft || reduceMotion.matches) glide=0
  }
  const delta=rack.scrollLeft-lastScroll
  lastScroll=rack.scrollLeft
  spring(swing,reduceMotion.matches?0:clamp(delta/dt*.004,5),dt)
  lineUp()
  for(const node of rack.querySelectorAll('.item canvas, #emptyHook')) {
    const weight=items.get(node.parentElement)?.weight||1
    node.style.transform=swing.angle?'rotate('+swing.angle*weight+'deg)':''
  }
  if(drag?.ghost) {
    const d=drag
    spring(d,magnetic||reduceMotion.matches?0:clamp(-d.v*.005,6),dt)
    d.v*=Math.exp(-9*dt)
    const size=d.width+((items.get(d.b)?.fitWidth||164)*scale-d.width)*Math.min(1,Math.max(0,d.dy/110))
    const x=magnetic?anchor.x:d.left+d.dx
    const y=magnetic?anchor.y:d.top+d.dy
    d.ghost.style.transform='translate3d('+(x-d.width/2)+'px,'+y+'px,0) rotate('+d.angle+'deg) scale('+size/d.width+')'
  }
  if(glide || swing.angle || swing.speed || drag?.ghost) wakeRail()
}
rack.addEventListener('scroll',()=>{wakeRail();settle()},{passive:true})
rack.onpointerdown=e=>{
  if(!e.isPrimary || e.button || shooting || drag || !worn) return
  // The visible sleeve can extend across the neighbouring button.
  const extract=e.target.closest('button')===add
  const target=e.target.closest('.item')
  const candidates=Array.from(rack.querySelectorAll('.item')).sort((a,b)=>b.style.zIndex-a.style.zIndex)
  const hit=!extract && candidates.find(button=>{
    const thumb=button.firstChild, box=thumb.getBoundingClientRect()
    const x=(e.clientX-box.left)/box.width, y=(e.clientY-box.top)/box.height
    if(x<0 || x>=1 || y<0 || y>=1) return false
    return ctx(thumb).getImageData(Math.floor(x*thumb.width),Math.floor(y*thumb.height),1,1).data[3]>55
  })
  const hook=target && e.clientY<target.getBoundingClientRect().top+44
  const b=hit||(hook||!candidates.length?target:null)
  if(b?.disabled) return
  if(!extract && !target && e.target.closest('button')) return
  const rect=(b?.firstChild||b)?.getBoundingClientRect()
  drag={id:e.pointerId,b,extract,x:e.clientX,y:e.clientY,scroll:rack.scrollLeft,
    time:e.timeStamp,v:0,dx:0,dy:0,angle:0,speed:0,stop:Math.abs(glide)>80,
    left:rect && rect.left+rect.width/2,top:rect && rect.top+rect.height*.18,
    width:rect && rect.width*(items.get(b)?.span||234)/240}
  glide=0
  rack.setPointerCapture(e.pointerId)
}
rack.onpointermove=e=>{
  const d=drag
  if(!d || d.id!==e.pointerId) return
  const dx=e.clientX-d.x, dy=e.clientY-d.y
  if(!d.mode) {
    if(Math.hypot(dx,dy)<7) return
    d.mode=d.b && dy>Math.abs(dx)*.85?'pull':'scroll'
  }
  const elapsed=Math.max(5,e.timeStamp-d.time)
  d.v=clamp(d.v*.45+(dx-d.dx)*550/elapsed,2200)
  Object.assign(d,{dx,dy,time:e.timeStamp})
  if(d.mode==='scroll') {
    rack.scrollLeft=d.scroll-dx
  } else {
    if(!d.ghost) {
      const image=items.get(d.b).image
      d.ghost=canvas(image.width,image.height)
      ctx(d.ghost).drawImage(image,0,0)
      d.ghost.id='ghost'
      Object.assign(d.ghost.style,{width:d.width+'px',left:'0',top:'0',transform:'translateY(-200%)'})
      document.body.append(d.ghost)
      if(!reduceMotion.matches) d.b.animate([{translate:'0 0',opacity:1},{translate:'0 -8px',rotate:'-3deg',opacity:.7},{translate:'0 0',opacity:.2}],170)
      d.b.style.opacity='.2'
    }
    const near=dy>=16 && (e.clientY>=anchor.y+30*scale ||
      (Math.abs(e.clientX-anchor.x)<130*scale && e.clientY>=anchor.y-42*scale))
    if(near!==magnetic) {magnetic=near; paint()}
  }
  wakeRail()
}
function endRail(e) {
  const d=drag
  if(!d || (e && e.pointerId!==d.id)) return
  const released=e?.type==='pointerup'
  if(released && (d.dx!==e.clientX-d.x || d.dy!==e.clientY-d.y)) rack.onpointermove(e)
  const apply=released && d.b && ((!d.mode && !d.stop) || magnetic)
  if(released && d.mode==='scroll' && e.timeStamp-d.time<90 && !reduceMotion.matches) glide=-d.v
  drag=null
  magnetic=false
  if(d.ghost) {
    if(!reduceMotion.matches && !apply && released && d.ghost.style.transform!=="translateY(-200%)") {
      const back='translate3d('+(d.left-d.width/2)+'px,'+d.top+'px,0)'
      d.ghost.animate([{transform:d.ghost.style.transform},{transform:back}],{duration:200,easing:'ease-out'}).finished.then(()=>d.ghost.remove())
      d.b.animate([{opacity:.2},{opacity:1}],200)
    } else d.ghost.remove()
    d.b.style.opacity=''
    if(!reduceMotion.matches && d.b.firstChild) {
      const angle=clamp(d.v*.003,4)||2
      d.b.firstChild.animate([angle,-angle*.48,angle*.2,0].map(a=>({rotate:a+'deg'})),460)
    }
    if(!apply) paint()
  }
  if(released && d.extract && !d.mode && !d.stop && !add.disabled) add.click()
  if(apply) wear(items.get(d.b))
  if(d.mode==='scroll') settle()
  wakeRail()
}
rack.onpointerup=rack.onpointercancel=rack.onlostpointercapture=endRail
function cancelRail() {
  glide=0
  endRail()
}
window.addEventListener('blur',cancelRail)
window.addEventListener('resize',cancelRail)

// Prepare the shared rail asset once. Keep it out of garment exports and AI inputs.
let hanger
async function loadHanger() {
  const photo=await decode('hanger.jpg')
  const crop=canvas(1296,656)
  ctx(crop).drawImage(photo,120,440,1296,656,0,0,1296,656)
  hanger=whiteMatte(crop)
}

function hang(item, first=false) {
  const b = document.createElement('button')
  item.button=b
  b.className = 'item'
  b.setAttribute('aria-pressed',String(dressed && worn===item))
  b.setAttribute('aria-label',item.name)
  const thumb = canvas(360,576)
  b.append(thumb)
  function refresh() {
    const c = ctx(thumb)
    c.clearRect(0,0,360,576)
    c.save()
    c.scale(1.5,1.5)
    if(hanger) {
      c.imageSmoothingQuality='high'
      // The open tip disappears behind the cylinder. Only the near arc crosses it.
      const railY=14*384/(rack.offsetHeight||240)
      const y=railY-10
      c.save()
      c.beginPath()
      c.rect(118,0,122,384)
      c.rect(0,0,118,y+5)
      c.clip()
      c.shadowColor='#271908a6'
      c.shadowBlur=2
      c.shadowOffsetX=-1
      c.drawImage(hanger,0,0,1296,256,33,y,174,64-y)
      c.restore()
      // The ends are inside the shoulders, including on narrow coats.
      const shoulders=item.span===192?93:116
      if(!lower(item)) c.drawImage(hanger,0,256,1296,400,120-shoulders/2,63,shoulders,61)
    } else {
      // Keep the rail usable if the photo fails to load.
      c.strokeStyle='#393530'
      c.lineWidth=4
      c.stroke(new Path2D('M107 25 C107 0 147 7 128 32 L120 42 V52 L39 87 H201 L120 52'))
    }
    const cloth=item.hanging||item.image
    const width=Math.min(item.span||234,278*cloth.width/cloth.height)
    if(lower(item)) {
      c.fillStyle='#706961'
      c.fillRect(62,65,116,3)
    }
    c.drawImage(cloth,120-width/2,69,width,width*cloth.height/cloth.width)
    if(lower(item)) {
      const metal=c.createLinearGradient(0,66,0,86)
      ;['#554f47','#f3ede4','#8c847b','#49423b'].forEach((v,i)=>metal.addColorStop(i/3,v))
      c.fillStyle=metal
      for(const side of [-1,1]) c.fillRect(114+side*30,64,12,23)
    }
    c.restore()
    if(item.sourceId) b.dataset.cloud=item.sourceId
    b.disabled = !!item.pending
    b.classList.toggle('pending',b.disabled)
    if (b.disabled) {
      c.font='bold 22px monospace'
      c.fillText('···',98,312)
    }
  }
  refresh()
  if (first) {
    add.after(b)
    if(!drag && item.pending) rack.scrollLeft=0
    else if(!drag && rack.scrollLeft>0) rack.scrollLeft+=b.offsetWidth
  } else $('#rack').append(b)
  items.set(b,item)
  item.refresh=refresh
  wakeRail()
  b.onclick=e=>{if (!e.detail && !shooting) wear(item)}
  return refresh
}

const kinds={top:'上衣',outer:'外套',pants:'裤子',skirt:'半裙',dress:'连衣裙',set:'整套'}
const targets={top:'inner top or shirt',outer:'outer layer or jacket',pants:'trousers or shorts',skirt:'skirt',dress:'one-piece dress or jumpsuit',set:'complete coordinated outfit'}
const kindCodes=['top','outer','pants','skirt','dress','set']
// Versioned prefix survives wardrobe pagination and recovery without a separate KV write.
function localKind(id) {
  if(!id) return
  try {
    const kind=localStorage.getItem('atelier.kind.'+id)
    if(kindCodes.includes(kind)) return kind
  } catch {}
}
let unclassified
const kindDialog=$('#kindDialog')
function askKind(item) {
  unclassified=item
  const thumb=$('#kindImage')
  const c=ctx(thumb)
  c.clearRect(0,0,240,240)
  c.drawImage(item.image,0,0,240,240)
  kindDialog.showModal()
}
$('#kindChoices').onclick=e=>{
  const kind=e.target.closest('button')?.dataset.kind
  if(!unclassified || !kindCodes.includes(kind)) return
  const item=unclassified
  item.kind=kind
  item.name=kinds[kind]
  item.button.setAttribute('aria-label',item.name)
  item.refresh()
  if(item.sourceId) {
    try {localStorage.setItem('atelier.kind.'+item.sourceId,kind)}
    catch {toast('分类仅本次有效')}
  }
  kindDialog.close()
  return wear(item)
}
kindDialog.onclose=()=>{unclassified=null}
function restoredKind(id) {
  return id.startsWith('a719c0d')?kindCodes[Number(id[7])]:localKind(id)
}
const pieces=$('#pieces'), inspect=$('#inspect'), generate=$('#generate')
// Only stage names and durations live in the UI. Never log photos, keys or URLs.
let activeTiming, inspectRows=[]
function measureStages(inspect,display) {
  const panel=$('#timings'), rows=inspect?[]:inspectRows.slice()
  const started=performance.now()
  let label='', since=started, timer
  const seconds=ms=>(ms/1000).toFixed(2)+'s'
  const render=()=>{
    if(activeTiming!==clock) return
    panel.hidden=false
    panel.querySelector('div').textContent=rows.join('\n')
    if(label) display(label,Math.floor((performance.now()-since)/1000))
  }
  function record(name,ms) {
    rows.push(name+' · '+seconds(ms))
    render()
  }
  function stage(next) {
    const now=performance.now()
    if(label) rows.push(label+' · '+seconds(now-since))
    label=next
    since=now
    render()
  }
  function stop(name) {
    clearInterval(timer)
    stage('')
    if(name) record(name,performance.now()-started)
    if(activeTiming===clock && inspect) inspectRows=rows.slice()
  }
  const clock={stage,record,stop,current:()=>activeTiming===clock}
  activeTiming=clock
  timer=setInterval(render,1000)
  return clock
}
// The preview is immutable until clearPad. Reuse the exact JPEG used by inspection.
function draftJPEG() {
  return pad.jpeg ??= pad.toDataURL('image/jpeg',.92)
}
let draftVersion=0, identifying=false, reading=false, photoUpload
// Reuse the public reference within its one-hour lifetime, never across accounts.
async function outfitURL(data,base,token,upload) {
  if(photoUpload?.data===data && photoUpload.base===base && photoUpload.token===token && photoUpload.until>Date.now()) return photoUpload.url
  const until=Date.now()+45*60000
  const {url}=await upload({dataUrl:data})
  if(!url) throw Error()
  photoUpload={data,base,token,url,until}
  return url
}
function selectedPieces() {
  return Array.from(pieces.children).filter(row=>row.children[0].checked).map(row=>({
    row,kind:row.children[1].value,label:row.children[2].value.trim()
  }))
}
function estimate() {
  const active=enabled() && !!pad.sourceId
  $('#splitPanel').hidden=!active
  const list=active?selectedPieces():[]
  const count=active?list.length:Number(!!pad.sourceId)
  const unique=new Set(list.map(i=>i.kind+':'+i.label))
  const duplicate=unique.size!==list.length
  const extra=$('#drape').checked && !$('#drape').disabled
  const single=$('#individual').checked
  const batches=single?count:Math.ceil(count/4)
  $('#estimate').textContent=duplicate?'同类单品请用颜色或位置区分':count?
    '已选 '+count+' 件 · '+(single?'逐件补提':count>1?'2K 合图切割':'单件提取')+'，最多生成 '+(batches+(extra?count:0))+' 张，缓存命中免生成。':identifying?'':'请勾选要提取的单品。'
  const confirmSingle=!$('#fallback').hidden && !single
  generate.disabled=reading || generating || identifying || !count || duplicate || confirmSingle
  generate.textContent=!active?'本地演示 · 挂入衣轨':identifying?'正在识别…':'提取 '+count+' 件并挂入衣轨 ↑'
  if(confirmSingle) generate.textContent='请先勾选逐件补提'
  inspect.disabled=reading || identifying
  $('#addPiece').disabled=identifying || pieces.children?.length>=8
}
function addRow(kind='top',label='') {
  const row=document.createElement('div'), box=document.createElement('input')
  box.type='checkbox'
  box.checked=true
  box.setAttribute('aria-label','选择'+(label||kinds[kind]))
  const select=document.createElement('select')
  select.setAttribute('aria-label','服装类别')
  for(const k of kindCodes.slice(0,-1)) select.add(new Option(kinds[k],k))
  select.value=kind
  const input=document.createElement('input')
  input.type='text'
  input.maxLength=32
  input.placeholder='颜色或位置（可选）'
  input.setAttribute('aria-label','单品描述')
  input.value=label
  row.append(box,select,input)
  pieces.append(row)
}
function resetPieces() {
  activeTiming=null
  inspectRows=[]
  $('#timings').hidden=true
  draftVersion++
  reading=identifying=false
  $('#fallback').hidden=true
  $('#individual').checked=false
  photoUpload=null
  pieces.textContent=''
  $('#inspectStatus').textContent=''
  $('#batchStatus').textContent=''
  $('#drape').disabled=!enabled() || !hanger
  estimate()
}
$('#addPiece').onclick=()=>{addRow();resetFallback()}
function resetFallback() {
  $('#fallback').hidden=true
  $('#individual').checked=false
  estimate()
}
pieces.oninput=resetFallback
$('#individual').onchange=$('#drape').onchange=estimate
inspect.onclick=identifyPhoto
async function identifyPhoto(){
  if(identifying || !pad.sourceId || !enabled()) return
  if(pieces.children.length && !confirm('重新识别将替换当前清单，继续吗？')) return
  const ticket=++draftVersion, base=worker, token=key
  const status=$('#inspectStatus')
  retryGroup=null
  $('#batchStatus').textContent=''
  identifying=true
  const clock=measureStages(true,(label,t)=>{status.textContent=label+' · '+t+'s'})
  clock.stage('准备照片')
  resetFallback()
  let stage='上传照片'
  async function post(path,body) {
    const response=await fetch(base+'/api/'+path,{method:'POST',redirect:'error',
      signal:AbortSignal.timeout(55000),headers:{'Content-Type':'application/json','X-Kie-Api-Key':token},
      body:JSON.stringify(body)})
    const data=await response.json().catch(()=>null)
    if(!response.ok || !data) {
      const reason=data?.error
      if(reason==='照片不可用') photoUpload=null
      const safe=typeof reason==='string' && /^(Kie [0-9 ]{0,7}|识别|照片)[一-龥]{1,20}$/.test(reason)
      throw Object.assign(Error(),{detail:safe?reason:'HTTP '+response.status})
    }
    return data
  }
  try {
    const jpegData=draftJPEG()
    clock.stage('上传或复用照片')
    const url=await outfitURL(jpegData,base,token,body=>post('upload',body))
    if(ticket!==draftVersion) return
    stage='识别服装'
    clock.stage('正在识别单品')
    const {items}=await post('atelier/inspect',{imageUrl:url})
    if(ticket!==draftVersion) return
    stage='读取清单'
    if(!items.length) {status.textContent='未识别到衣服，可手动添加。';return}
    pieces.textContent=''
    for(const item of items) addRow(item.kind,item.label)
    status.textContent='已识别 '+items.length+' 件，已全部勾选，可修改或取消。'
  } catch(error) {
    const reason=error.detail||(error.name==='TimeoutError'?'请求超时':stage==='读取清单'?'清单格式异常':'网络异常')
    if(ticket===draftVersion) status.textContent=stage+'失败 · '+reason+'。可重试或手动补充。'
  } finally {
    clock.stop('选图识别合计')
    if(ticket===draftVersion) {identifying=false;estimate()}
  }
}
// Only keep opaque garment IDs locally. Resolve them against the active wardrobe.
const savedLooks=$('#savedLooks')
let groups=[]
try {
  const saved=JSON.parse(localStorage.getItem('atelier.groups')||'[]')
  if(Array.isArray(saved)) groups=saved.filter(g=>Array.isArray(g) && g.length>=2 && g.length<=3 && g.every(id=>/^[a-f0-9]{64}$/.test(id))).slice(0,20)
} catch {}
function showGroups() {
  savedLooks.textContent=''
  if(!enabled()) return
  for(const ids of groups) {
    const clothes=ids.map(id=>items.get(rack.querySelector('[data-cloud="'+id+'"]')))
    if(clothes.some(item=>!item)) continue
    const look=clothes.reduce(combine)
    if(look.layers?.length!==ids.length) continue
    const button=document.createElement('button'), detail=document.createElement('small')
    button.textContent='一键试穿原搭配 ↗'
    detail.textContent=clothes.map(i=>i.name).join(' · ')+'（未缓存时生成 1 张）'
    button.append(detail)
    button.onclick=()=>{
      $('#desk').close()
      return wear(look,true)
    }
    savedLooks.append(button)
  }
}
function rememberGroup(clothes) {
  if(clothes.length<2) return
  const look=clothes.reduce(combine)
  if(look.layers?.length!==clothes.length) {
    $('#batchStatus').textContent='单品已入轨。类别冲突，请勾选一套兼容的单品后再次提取，已入轨的单品会复用。'
    return
  }
  const ids=look.layers.map(i=>i.sourceId)
  groups=[ids,...groups.filter(g=>g.join()!==ids.join())].slice(0,20)
  try { localStorage.setItem('atelier.groups',JSON.stringify(groups)) } catch {}
}
// Split by connected alpha, not vertical cuts: flared sleeves may share columns.
// A missing or merged component leaves its slot empty, never shifts later IDs.
function garmentRegions({data,width:w,height:h},count) {
  const size=w*h, tags=new Uint8Array(size), queue=new Uint32Array(size)
  const slots=Array(count).fill(null), ambiguous=new Set()
  let label=0
  for(let start=0;start<size;start++) {
    if(tags[start] || data[start*4+3]<32) continue
    let n=0,l=w,r=0,t=h,b=0
    function visit(p) {
      if(tags[p] || data[p*4+3]<32) return
      tags[p]=255
      queue[n++]=p
    }
    visit(start)
    for(let i=0;i<n;i++) {
      const p=queue[i],x=p%w,y=Math.floor(p/w)
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
      if(x) visit(p-1)
      if(x<w-1) visit(p+1)
      if(y) visit(p-w)
      if(y<h-1) visit(p+w)
    }
    if(n<size*.002/count) continue
    const slot=Math.floor((l+r+1)*count/(2*w))
    if(slots[slot] || n<size*.035/count || !l || !t || r===w-1 || b===h-1 ||
       r-l>w/count*1.38 || b-t<h*.15 || Math.abs((l+r+1)*count/(2*w)-slot-.5)>.36) {
      for(let j=Math.floor(l*count/w);j<=Math.floor(r*count/w);j++) ambiguous.add(j)
      continue
    }
    slots[slot]={l,r,t,b,label:++label}
    for(let i=0;i<n;i++) tags[queue[i]]=label
  }
  for(const i of ambiguous) slots[i]=null
  return {slots,tags}
}
async function splitSheet(blob,count) {
  const url=URL.createObjectURL(blob)
  try {
    const img=await decode(url)
    const {width:w,height:h}=img
    if(!w || !h || w*h>6000000) throw Error()
    const sheet=canvas(w,h), c=ctx(sheet)
    c.drawImage(img,0,0)
    const pixels=c.getImageData(0,0,w,h)
    sheet.width=0
    const {slots,tags}=garmentRegions(pixels,count)
    return slots.map(box=>{
      if(!box) return null
      const {l,r,t,b,label}=box, width=r-l+5,height=b-t+5
      const crop=canvas(width,height), dest=ctx(crop), part=dest.createImageData(width,height)
      for(let y=t-1;y<=b+1;y++) for(let x=l-1;x<=r+1;x++) {
        const p=y*w+x
        // Preserve the translucent one-pixel fringe without importing neighbours.
        if(tags[p]!==label && (tags[p] || !pixels.data[p*4+3] ||
          (tags[p-1]!==label && tags[p+1]!==label && tags[p-w]!==label && tags[p+w]!==label))) continue
        const k=((y-t+2)*width+x-l+2)*4
        for(let ch=0;ch<4;ch++) part.data[k+ch]=pixels.data[p*4+ch]
      }
      dest.putImageData(part,0,0)
      return crop
    })
  } finally {URL.revokeObjectURL(url)}
}

const onRail=id=>items.get(rack.querySelector('[data-cloud="'+id+'"]'))
async function garmentCache(id,base,token) {
  const response=await fetch(base+'/api/atelier/cache?cache='+id,{
    headers:{'X-Kie-Api-Key':token},redirect:'error',signal:AbortSignal.timeout(25000)
  })
  if(response.status===204) return null
  if(!response.ok) throw Error()
  return response.blob()
}
async function savePiece(crop,ids,index,base,token) {
  const dataUrl=await new Promise((resolve,reject)=>{
    crop.toBlob(blob=>{
      if(!blob) return reject(Error())
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=reject
      reader.readAsDataURL(blob)
    },'image/png')
  })
  const response=await fetch(base+'/api/atelier/piece',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{'Content-Type':'application/json','X-Kie-Api-Key':token},
    body:JSON.stringify({ids,index,dataUrl})
  })
  if(!response.ok) throw Error()
}
function sheetPrompt(batch,spec) {
  const order=batch.map(({kind,label},i)=>(i+1)+'. '+targets[kind]+' ('+label+')').join('; ')
  return 'Make ONE transparent PNG catalog sprite sheet. Exactly '+batch.length+' individual garments, each centered in its own equal-width column, ONE horizontal row. Mandatory left-to-right order: '+order+'. Exclude all other items. Front-facing upright flat lay, sleeves down. Fit each complete garment independently to its column, aligned at the top, with generous fully transparent gaps on every side. Never touch, overlap or crop. Maintain original colors, wash, texture, print, cut, sleeve and hem lengths. Reconstruct hidden areas naturally. No people, accessories, hangers, text labels, shadows, lines, grid or background. Notes: '+spec
}
const sheetKey=async ids=>'sheet-'+await fingerprint(JSON.stringify(['sheet-v1',...ids]))
async function sheetPieces(batch,data,spec,base,token,recover=false,clock) {
  const ids=batch.map(i=>i.sourceId), id=await sheetKey(ids)
  const marker='atelier.split.'+await fingerprint(JSON.stringify([base,token]))+'.'+id
  if(!recover) {
    try {localStorage.setItem(marker,JSON.stringify({ids,at:Date.now()}))} catch {}
  }
  const blob=recover
    ? await job('sheet',null,'',base,token,id)||await garmentCache(id,base,token)
    : await job('sheet',[data],sheetPrompt(batch,spec),base,token,id,false,undefined,clock)
  if(!blob) return
  clock?.stage('分离 '+batch.length+' 件单品')
  let crops
  try {crops=await splitSheet(blob,batch.length)}
  catch {crops=Array(batch.length).fill(null)}
  const indices=[]
  for(const [i,crop] of crops.entries()) {
    if(!crop) {batch[i].invalid=true;continue}
    batch[i].image=fitGarment(crop,2,2,crop.width-4,crop.height-4)
    indices.push(i)
  }
  // The marker survives a closed tab. Recovery reads the sheet, never creates a job.
  const save=async()=>{
    const start=performance.now()
    const results=await Promise.all(indices.map(async i=>{
      for(const delay of [0,1200,4000]) {
        if(delay) await wait(delay)
        try {await savePiece(crops[i],ids,i,base,token);return true}
        catch { /* retry the idempotent save only */ }
      }
      return false
    }))
    const ok=results.every(Boolean)
    if(ok) {try {localStorage.removeItem(marker)} catch {}}
    clock?.record('后台保存 '+indices.length+' 件'+(ok?'':'（部分失败）'),performance.now()-start)
    return ok
  }
  if(recover) {
    if(!await save()) toast('部分单品尚未保存，请稍后重新打开')
  } else return save
}
async function recoverSheets() {
  const prefix='atelier.split.'+await fingerprint(JSON.stringify([worker,key]))+'.'
  for(const name of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
    try {
      const {ids,at}=JSON.parse(localStorage.getItem(name))
      if(!Array.isArray(ids)||ids.length<2||ids.length>4||!ids.every(id=>/^a719c0d[0-4][a-f0-9]{56}$/.test(id))||
        Date.now()-at>86400000 || name!==prefix+await sheetKey(ids)) {
        localStorage.removeItem(name)
        continue
      }
      const batch=ids.map(sourceId=>({sourceId,kind:restoredKind(sourceId)}))
      await sheetPieces(batch,null,'',worker,key,true)
      for(const piece of batch) if(piece.image && !onRail(piece.sourceId)) restoreItem(piece.image,piece.sourceId)
      if(batch.every(piece=>piece.image)) rememberGroup(ids.map(onRail))
    } catch {toast('合图可稍后恢复')}
  }
}

let retryGroup
async function extractBatch() {
  const railStart=performance.now()
  const list=selectedPieces(), draft=pad.sourceId, data=draftJPEG()
  if(!list.length || generate.disabled) return
  const base=worker, token=key, spec=$('#spec').value.trim(), extra=$('#drape').checked && !!hanger
  generating=add.disabled=generate.disabled=true
  const form=$('#photoForm'), status=$('#batchStatus')
  form.inert=true
  generate.textContent='正在提取…'
  savedLooks.hidden=true
  const signature=JSON.stringify([draft,spec,list.map(i=>[i.kind,i.label])])
  const ready=retryGroup?.signature===signature?retryGroup.ready.slice():[]
  retryGroup=null
  const single=$('#individual').checked
  const failed=[], missing=[]
  let warnings=0, invalid=0, reason=''
  const saves=[], drapes=[]
  let batchLabel=''
  const clock=measureStages(false,(label,t)=>{
    status.textContent=batchLabel+label+' · '+t+'s'
    generate.textContent=label+' · '+t+'s'
    $('#extractTip').textContent=label
  })
  const progress=clock.stage
  let complete=false
  async function accept(entry) {
    const {sourceId,kind,label,image}=entry
    let item=onRail(sourceId)
    if(!item) {
      item={sourceId,image,kind,name:label||kinds[kind]}
      hang(item,true)
      if(!drag) rack.scrollLeft=0
      if(!reduceMotion.matches) item.button.firstChild.animate([{opacity:0,rotate:'-4deg'},{opacity:1,rotate:'2deg'},{rotate:'0deg'}],550)
    }
    ready.push(item)
    if(entry.unsaved) warnings++
    if(extra && !item.hanging) drapes.push(item)
  }
  try {
    progress('检查已保存单品')
    // Fetch concurrently but commit in selection order so layers stay deterministic.
    await Promise.all(list.map(async entry=>{
      const {kind,label}=entry
      try {
        const hash=await fingerprint(JSON.stringify(['split-v1',draft,kind,label,spec]))
        const id='a719c0d'+kindCodes.indexOf(kind)+hash.slice(8)
        entry.sourceId=id
        if(!onRail(id)) {
          const old=await garmentCache('garment-'+id,base,token)
          if(!old) {entry.missing=true;return}
          entry.image=await cutout(old)
        }
      } catch {entry.failed=true}
    }))
    for(const entry of list) {
      if(entry.failed) {failed.push(entry.row);reason='读取单品缓存失败'}
      else if(entry.missing) missing.push(entry)
      else await accept(entry)
    }
    const size=single?1:4
    for(let i=0;i<missing.length;i+=size) {
      const batch=missing.slice(i,i+size)
      batchLabel=missing.length>size?'第 '+(1+i/size)+' / '+Math.ceil(missing.length/size)+' 批 · ':''
      let save
      try {
        if(batch.length>1) save=await sheetPieces(batch,data,spec,base,token,false,clock)
        else {
          const entry=batch[0], {kind,label,sourceId}=entry
          const target='Isolate ONLY the '+targets[kind]+' ('+label+'). Exclude every other garment including overlapping layers. Reconstruct its hidden parts naturally.'
          const prompt=target+' Front-facing catalog flat lay. Preserve exact silhouette, seams, fabric, sleeve and hem length, print and color. Show entire piece centered, waist or collar at top. No person, accessories, props, hanger, text or shadows. Transparent background. Reference notes: '+spec
          const blob=await job('garment',[data],prompt,base,token,'garment-'+sourceId,false,undefined,clock)
          progress('处理单品')
          entry.image=await cutout(blob)
          entry.unsaved=blob.unsaved
        }
      } catch (error) {
        reason=error.stage||'提取失败'
      }
      progress('挂入衣轨')
      for(const entry of batch) {
        if(entry.invalid) invalid++
        if(!entry.image) failed.push(entry.row)
        else await accept(entry)
      }
      if(save) saves.push(save().catch(()=>false))
    }
    batchLabel=''
    progress('')
    clock.record(ready.length?'点击提取至上架（'+ready.length+' 件）':'提取用时',performance.now()-railStart)
    for(const item of drapes) {
      progress('生成悬挂细节')
      try {if(!await hangingView(item,base,token)) warnings++}
      catch {warnings++}
    }
    complete=true
    $('#fallback').hidden=!invalid
    $('#individual').checked=false
    const failures=failed.length
    if(failures) {
      for(const {row} of list) row.children[0].checked=failed.includes(row)
      retryGroup={ready,signature:JSON.stringify([draft,spec,selectedPieces().map(i=>[i.kind,i.label])])}
      status.textContent=ready.length+' 件就绪 · 已勾选失败的 '+failures+' 件。'+(invalid?'合图未能安全分离，请确认后逐件补提。':reason+'，请重试。')
    } else {
      status.textContent=ready.length+' 件已挂入衣轨'+(warnings?' · 部分细节或缓存未保存':'')
      rememberGroup(ready)
    }
    showGroups()
    if(!$('#desk').open) toast(status.textContent+' · 点击空衣架查看')
  } finally {
    clock.stop(!complete?'提取中断':drapes.length?'含悬挂细节合计':'')
    if(saves.length) {
      const summary=status.textContent
      status.textContent=summary+' · 后台保存中'
      Promise.all(saves).then(results=>{
        const ok=results.every(Boolean)
        if(clock.current()) status.textContent=summary+(ok?' · 单品已保存':' · 部分保存失败，重新打开时重试')
        if(!ok && token===key && base===worker) toast('部分保存失败，重新打开时重试')
      })
    }
    form.inert=false
    savedLooks.hidden=false
    if($('#desk').open) (failed.length?status:savedLooks.firstChild || status).scrollIntoView({block:'nearest'})
    generating=add.disabled=false
    $('#extractTip').textContent='点击提取衣服'
    estimate()
  }
}

const pad = $('#pad'), pen = ctx(pad)
function clearPad() {
  $('#deskStatus').textContent=enabled()?'选图后自动识别，可能消耗额度。照片将通过约一小时有效的公开链接发送给 Kie。确认后才会生成。':'本地演示 · 配置 KEY 后可自动识别和拆分单品'
  pen.fillStyle='white'
  pen.fillRect(0,0,768,768)
  delete pad.jpeg
  delete pad.sourceId
  pad.hidden=$('#clear').hidden=generate.hidden=true
  $('#spec').value=$('#file').value=''
  retryGroup=null
  resetPieces()
}
$('#clear').onclick=clearPad
$('#file').onchange=async e=>{
  const file=e.target.files[0]
  if (!file) return
  clearPad()
  const ticket=++draftVersion
  reading=true
  identifying=false
  estimate()
  $('#deskStatus').textContent='正在读取图片…'
  const url=URL.createObjectURL(file)
  try {
    const img=await decode(url)
    const sourceId=await fingerprint(await file.arrayBuffer())
    if(ticket!==draftVersion) return
    const k=768/Math.max(img.width,img.height)
    reading=false
    pad.hidden=$('#clear').hidden=generate.hidden=false
    pad.sourceId=sourceId
    estimate()
    pen.drawImage(img,(768-img.width*k)/2,(768-img.height*k)/2,img.width*k,img.height*k)
    if(enabled()) {
      $("#deskStatus").textContent='照片已加载 · 确认后批量提取'
      await identifyPhoto()
    }
    else $('#deskStatus').textContent='本地演示 · 仅预览，不拆分单品'
  } catch {
    if(ticket===draftVersion) {
      reading=false
      estimate()
      $('#deskStatus').textContent='无法读取图片，请换一张'
    }
  }
  finally { URL.revokeObjectURL(url) }
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.parentNode.close())
add.onclick=e=>{
  // Pointer taps are dispatched by endRail. Preserve keyboard activation.
  if(e?.detail) return
  cancelRail()
  if(!worn) return toast('正在准备工作室')
  showGroups()
  $('#drape').disabled=!enabled()||!hanger
  estimate()
  $('#desk').showModal()
}
function menu(open) {
  $('#menu').hidden=!open
  $('#options').setAttribute('aria-expanded',String(open))
}
$('#options').onclick=()=>menu($('#menu').hidden)
main.addEventListener('click',e=>{if(!e.target.closest('#options')) menu(false)})
window.addEventListener('keydown',e=>{if(e.key==='Escape') menu(false)})
const settings=$('#settings')
let key=localStorage.getItem('atelier.key')||''
let worker=localStorage.getItem('atelier.worker')||window.ATELIER_WORKER||''
$('#key').onclick=()=>{
  $('#secret').value=key
  $('#endpoint').value=worker
  settings.showModal()
}
$('#apply').onclick=()=>{
  const address=$('#endpoint').value.trim().replace(/\/$/,'')||window.ATELIER_WORKER||''
  if (address && !/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(address)) {
    $('#endpoint').setCustomValidity('请填写 HTTPS 根地址')
    $('#endpoint').reportValidity()
    return
  }
  const changed=key!==$('#secret').value.trim() || worker!==address
  worker=address
  key=$('#secret').value.trim()
  localStorage.setItem('atelier.key',key)
  localStorage.setItem('atelier.worker',worker)
  settings.close()
  if(changed) {
    location.reload()
    return
  }
  displayed=null
  lookHistory.length=0
  results.clear()
  preview()
  if(enabled() && dressed) feedback('开始 AI 试穿 ↗',()=>renderAI())
  toast(key && worker?'设置已保存':'本地演示模式')
}
$('#endpoint').oninput=e=>e.target.setCustomValidity('')

// Normalize transparent assets and legacy green-screen results at the collar.
async function cutout(blob,fullBody=false) {
  const url=URL.createObjectURL(blob)
  try {
    const img=await decode(url)
    const k=Math.min(1,1200/Math.max(img.width,img.height))
    const tmp=canvas(Math.round(img.width*k),Math.round(img.height*k)), c=ctx(tmp)
    const {width:w,height:h}=tmp
    c.drawImage(img,0,0,w,h)
    const pixels=c.getImageData(0,0,w,h), p=pixels.data
    // Keep native alpha (including green fabric). Key only edge-connected
    // chroma pixels in older, fully opaque green-screen assets.
    if([3,4*w-1,p.length-4*w+3,p.length-1].every(i=>p[i]>250)) {
      const stack=new Uint32Array(w*h), seen=new Uint8Array(w*h)
      let n=0
      function push(j) {
        if(seen[j]) return
        seen[j]=1
        const i=j*4
        // Some portrait results arrive on white. Only remove connected backdrop.
        if(fullBody) {
          const light=Math.min(p[i],p[i+1],p[i+2])
          if(light<239) return
          p[i+3]*=Math.max(0,(252-light)/13)
          if(light>=244) stack[n++]=j
          return
        }
        const excess=p[i+1]-Math.max(p[i],p[i+2])
        if(excess<24 || p[i+1]<110) return
        const alpha=1-Math.min(1,(excess-24)/130)
        p[i+3]*=alpha
        p[i+1]=Math.min(p[i+1],Math.max(p[i],p[i+2])+8)
        if(alpha<.8) stack[n++]=j
      }
      for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}
      for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
      while(n) {
        const j=stack[--n]
        if(j%w) push(j-1)
        if(j%w<w-1) push(j+1)
        if(j>=w) push(j-w)
        if(j<w*(h-1)) push(j+w)
      }
    }
    let l=w,t=h,r=0,b=0
    for(let i=0;i<p.length;i+=4) {
      if(p[i+3]<70) continue
      const x=i/4%w,y=Math.floor(i/(4*w))
      l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y)
    }
    if(r<=l || b<=t) throw Error()
    c.putImageData(pixels,0,0)
    if(fullBody) {
      const width=r-l+1,height=b-t+1
      if(width>=height || (width===w && height===h)) throw Error()
      const body=canvas(width+4,height+4)
      ctx(body).drawImage(tmp,l,t,width,height,2,2,width,height)
      return body
    }
    return fitGarment(tmp,l,t,r-l+1,b-t+1)
  } finally { URL.revokeObjectURL(url) }
}
function fitGarment(source,x,y,width,height) {
  const out=canvas(600,600), dest=ctx(out)
  dest.imageSmoothingQuality='high'
  const ratio=Math.min(590/width,578/height)
  const dw=width*ratio,dh=height*ratio
  dest.drawImage(source,x,y,width,height,(600-dw)/2,12,dw,dh)
  return out
}
let original, person, fit, shot, version=0
const results=new Map()
const progress=$('#progress'), save=$('#save')
const enabled=()=>!!(key && worker)
const poseText=['facing camera standing straight','body turned 45 degrees, looking back over the shoulder toward the camera','walking forward mid-stride, relaxed arms','relaxed stance with both hands in existing pockets, never add pockets','lean gently against a nearby vertical support with folded arms, legs crossed','one hand on hip and opposite arm relaxed']
const roomText=['warm limestone studio with right-side window blinds, soft afternoon sunlight across plaster and pale stone floor','minimal modern art gallery with a rust-red abstract painting','backstage studio with dark curtains and practical lights']
function pattern(item) {
  if(item.layers) return 'Dress the same person in ALL these pieces simultaneously: '+item.layers.map((piece,i)=>'image '+(i+2)+' = '+targets[piece.kind]).join(', ')+'. Layer outerwear over the top. Match each cut, sleeve length, waistband, fabric and hem independently. Keep any unspecified base clothing. No extra layers.'
  if(item.kind==='set') return 'Wear every piece from image 2 together, matching the complete ensemble.'
  if(lower(item)) return 'Replace only the lower garment. Match waistband, rise, width and hem length exactly. Leave upper clothing unchanged.'
  if(item.kind==='dress') return 'Replace top and bottom with this single one-piece garment, preserving sleeve and hem lengths.'

  const cut=item.sourceId?.startsWith('atelier-top-') || item.sourceId==='atelier-collection-v2-5'
    ? 'This is a SHORT SLEEVE T-shirt. Cuffs end at mid upper arm above both elbows. Both elbows and forearms must remain bare. No three-quarter or long sleeves, no rolled cuffs.'
    : 'Read the sleeve endpoints in image 2 relative to shoulder, elbow and wrist. Reproduce the same length precisely, including sleeveless designs.'
  return cut+' Image 2 controls the pattern even if other references disagree. Lock neckline depth and shape, shoulder seams, sleeve opening, hem position, fit and fabric weave, weight and finish. Only natural folds and perspective may change. Do not tuck or restyle the garment.'
}
const stance='Both feet firmly planted on the same level ground, natural weight bearing through heels and forefeet, relaxed toes, no tiptoeing or floating. Keep the supporting surface invisible and omit baked-in shadows.'
const fitStance=stance+' Match image 1 exactly in camera distance, framing, crown and sole positions, head-to-body ratio, shoulder width and leg length. Never lengthen or shorten the body to fit a garment.'
const preserve='Single photorealistic full-length fashion photo, head and feet entirely visible with margins. Image 1 is the immutable adult model identity: match facial features, hair, skin tone, body proportions, hands and footwear or bare feet. Soft window light from camera right. Image 2 is the exact garment: preserve cut, seams, pattern, graphics, color, texture and length. No added accessories, captions, other people or collage.'
function jpeg(img) {
  const k=Math.min(1,1600/Math.max(img.width,img.height))
  const out=canvas(Math.round(img.width*k),Math.round(img.height*k))
  const c=ctx(out)
  c.fillStyle='#fff'
  c.fillRect(0,0,out.width,out.height)
  c.drawImage(img,0,0,out.width,out.height)
  return out.toDataURL('image/jpeg',.94)
}
async function photo(blob) {
  const url=URL.createObjectURL(blob)
  try {return await decode(url)} finally {URL.revokeObjectURL(url)}
}
function whiteMatte(img) {
  const out=canvas(img.width,img.height), c=ctx(out)
  c.drawImage(img,0,0)
  const pixels=c.getImageData(0,0,out.width,out.height), d=pixels.data
  for(let i=0;i<d.length;i+=4) {
    const light=Math.min(d[i],d[i+1],d[i+2])
    if(light>235) d[i+3]*=Math.max(0,(252-light)/17)
  }
  c.putImageData(pixels,0,0)
  return out
}
// The selected item can change while the previous photograph stays on screen.
let displayed=null, scan=null, reveal=null
const light=$('#light'), curtain=$('#curtain')
function stopScan() {
  if(scan) cancelAnimationFrame(scan.frame)
  scan=null
  light.hidden=true
  main.classList.remove('scanning')
  if(reveal) { reveal.onfinish=null; reveal.cancel() }
  reveal=null
  curtain.hidden=true
}
function showFit(image,item) {
  const sweep=scan && !reduceMotion.matches && !shooting && !image.hit
  stopScan()
  if(sweep) {
    const previous=layers[0]
    curtain.width=previous.width
    curtain.height=previous.height
    ctx(curtain).drawImage(previous,0,0)
    curtain.hidden=false
    reveal=curtain.animate([
      {clipPath:'polygon(0 0,100% 0,100% 100%,0 130%)',opacity:1},
      {clipPath:'polygon(0 0,100% 0,100% 0,0 0)',opacity:0}
    ],{duration:520,easing:'ease-out',fill:'forwards'})
    if(reveal) reveal.onfinish=()=>{curtain.hidden=true;reveal.cancel();reveal=null}
  }
  rememberLook(item)
  displayed={image,item}
  fit=image
}
function beginScan(record) {
  if(shooting || scan) return
  main.classList.add('scanning')
  light.hidden=false
  const state=scan={frame:0,last:-100,percent:0}
  feedback('✦  Generating Try-On')
  const image=displayed?.image||person.layer
  const mask=canvas(600,1080), m=ctx(mask)
  m.scale(2,2)
  m.translate(150,455)
  drawPerson(m,image,false)
  m.translate(-150,-455)
  // Precompute a narrow rim once. Fade it before the mask boundaries.
  const rim=canvas(600,1080), edge=ctx(rim)
  edge.shadowColor='#e3f7ff'
  edge.shadowBlur=11
  edge.drawImage(mask,0,0)
  edge.globalCompositeOperation='destination-out'
  edge.drawImage(mask,0,0)
  edge.globalCompositeOperation='destination-in'
  const fade=edge.createLinearGradient(0,0,0,1080)
  for(const [at,a] of [[0,0],[.15,1],[.88,1],[1,0]]) fade.addColorStop(at,'rgba(0,0,0,'+a+')')
  edge.fillStyle=fade
  edge.fillRect(0,0,600,1080)
  const c=ctx(light)
  function draw(now) {
    if(scan!==state) return
    state.frame=requestAnimationFrame(draw)
    if(now-state.last<(reduceMotion.matches?500:33)) return
    state.last=now
    const elapsed=Math.max(0,Date.now()-record.started)/1000
    const percent=Math.min(96,Math.floor(5+92*(1-Math.exp(-elapsed/36))))
    if(percent!==state.percent) {
      state.percent=percent
      progress.textContent='✦  Generating Try-On · ≈'+percent+'%'
    }
    const size=300*scale
    Object.assign(light.style,{width:size+'px',height:540*scale+'px',left:anchor.x-size/2+'px',top:anchor.y-34*scale+'px'})
    const t=reduceMotion.matches?0:elapsed
    // The shoulder anchor is at 34 and the soles at 455 in this layer.
    const sweep=reduceMotion.matches ? .2 : (1-Math.cos(t*Math.PI/3.2))/2
    const y=44+423*sweep
    const taper=Math.max(0,(sweep-.69)/.31)
    const radius=119-34*taper
    const curve=u=>y+radius*((-.245+.14*taper)*u-.115*Math.sin(Math.PI*u))
    c.save()
    c.scale(2,2)
    c.clearRect(0,0,300,540)
    // An alpha-clipped mesh follows the current silhouette, including sleeves.
    const band=c.createLinearGradient(132,y-92,168,y+92)
    for(const [at,a] of [[0,0],[.28,.34],[.5,.74],[.72,.34],[1,0]]) band.addColorStop(at,'rgba(227,246,255,'+a+')')
    c.strokeStyle=band
    c.lineWidth=.55
    c.beginPath()
    for(let i=0;i<540;i+=3) {
      if(i<300) { c.moveTo(i,0); c.quadraticCurveTo(i+(150-i)*.17,260,i,540) }
      c.moveTo(0,i); c.quadraticCurveTo(150,i+10,300,i)
    }
    c.stroke()
    c.globalCompositeOperation='destination-in'
    c.drawImage(mask,0,0,300,540)
    c.globalCompositeOperation='source-over'
    c.save()
    c.globalAlpha=.72
    c.drawImage(rim,0,0,300,540)
    c.globalAlpha=1
    // Build every halo along the same S curve as the narrow white core.
    const silk=c.createLinearGradient(150-radius,0,150+radius,0)
    for(const [at,color] of [[0,'#ffffff00'],[.18,'#e8f8ff55'],[.42,'#f6fcffed'],[.62,'#fff'],[.85,'#f6fcff66'],[1,'#ffffff00']]) silk.addColorStop(at,color)
    c.strokeStyle=silk
    c.beginPath()
    for(let i=0;i<=64;i++) {
      const u=i/32-1
      c.lineTo(150+radius*u,curve(u))
    }
    const breath=.86+.09*Math.cos(t*2.8)
    for(const [width,alpha] of [[42,.04],[28,.06],[18,.09],[12,.12],[7,.18],[4,.25],[2,.36],[1.15,.96]]) {
      c.globalAlpha=alpha*breath
      c.lineWidth=width
      c.stroke()
    }
    c.restore()
    c.shadowBlur=5
    c.shadowColor='#f1fbff'
    c.fillStyle='#fff'
    for(let i=0;i<38;i++) {
      const u=((i*71)%218-109)/119
      const x=150+radius*u
      const phase=(i*.618+t*.29)%1
      const py=curve(u)+58-116*phase
      c.globalAlpha=.8*Math.sin(phase*Math.PI)**2
      const r=i%7===0?2.5:1
      c.fillRect(x-r,py-.48,r*2,.96)
      c.fillRect(x-.48,py-r,.96,r*2)
    }
    c.restore()
  }
  draw(0)
}

let feedbackTimer, noticeAnimation
function feedback(message,action=null,brief=false,delay=0) {
  clearTimeout(feedbackTimer)
  noticeAnimation?.cancel()
  const line=$('aside')
  function hide() {
    line.classList.add('idle')
    progress.hidden=true
    progress.onclick=null
    progress.disabled=true
  }
  if(!message || delay) {
    hide()
    if(message) feedbackTimer=setTimeout(()=>feedback(message,action,brief),delay)
    return
  }
  line.classList.remove('idle')
  progress.hidden=false
  progress.textContent=message
  progress.disabled=!action
  progress.onclick=action
  if(brief && !action) {
    if(!reduceMotion.matches) noticeAnimation=progress.animate([
      {opacity:0},{opacity:1,offset:.08},{opacity:1,offset:.82},{opacity:0}
    ],2000)
    feedbackTimer=setTimeout(()=>{
      if(shooting && !studioRedo.hidden) progress.hidden=true
      else hide()
    },2000)
  }
}
async function fingerprint(input) {
  const bytes=typeof input==='string'?new TextEncoder().encode(input):input
  const hash=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
const redo=$('#redo'), studioRedo=$('#studioRedo')
redo.onclick=studioRedo.onclick=()=>{
  if(confirm('重新生成将消耗 Kie 额度，成功后替换当前成片。继续吗？')) renderAI(shooting,true)
}
function updateSave() {
  $('#undoLook').hidden=$('#restoreLook').hidden=!lookHistory.length
  redo.hidden=!(enabled() && !shooting && fit)
  studioRedo.hidden=!(enabled() && shooting && shot)
  save.disabled=false
  save.textContent=shot?'导出写真海报':enabled()?'生成最终写真':'导出本地预览'
}
const baseLook={name:'BASE / 00',sourceId:'basewear-v1'}
function currentLook() {
  return enabled() && shooting ? displayed?.item||baseLook : worn
}
function preview(sceneOnly=false) {
  version++
  stopScan()
  fit=dressed?results.get(worn)?.image:null
  if(fit) {
    rememberLook(worn)
    displayed={image:fit,item:worn}
  }
  shot=shooting && results.get(currentLook())?.shots.get(pose+'-'+room)
  feedback(shot?'AI 成片':!shooting && enabled() && fit?'AI 试穿完成':'',null,true)
  updateSave()
  paint(sceneOnly)
}
function cached(record,id,run) {
  if (!record.pending.has(id)) {
    const promise=run().finally(()=>record.pending.delete(id))
    record.pending.set(id,promise)
  }
  return record.pending.get(id)
}
async function renderAI(studioShot=false,force=false) {
  if(!enabled() || !person || !worn) return
  if(!studioShot) dressed=true
  stopScan()
  const ticket=++version, item=studioShot?currentLook():worn, base=worker, token=key, id=pose+'-'+room
  const setting=poseText[pose]+', '+roomText[room]
  if(!results.has(item)) results.set(item,{shots:new Map(),pending:new Map()})
  const record=results.get(item)
  save.disabled=true
  redo.hidden=studioRedo.hidden=true
  const model=person, previous=displayed
  if(studioShot) save.textContent='正在准备写真…'
  let reused=false, unsaved=false
  async function make(mode,refs,prompt,parts,replace) {
    const cacheId=mode+'-'+await fingerprint(JSON.stringify(parts))
    const blob=await job(mode,refs,prompt,base,token,cacheId,replace,resuming=>{
      if(mode==='fitting' && results.get(item)===record) {
        record.started=Date.now()
        if(dressed && item===worn && model===person && !shooting) beginScan(record)
      }
      if(ticket===version && !scan) {
        const status=resuming?'正在恢复任务…':mode==='studio'?'写真生成中…':'试穿生成中…'
        if(studioShot) save.textContent=status
        else feedback(status)
      }
    })
    const image=await photo(blob)
    image.revision=blob.revision
    image.unsaved=blob.unsaved
    image.hit=blob.hit
    return image
  }
  try {
    if(studioShot) feedback('')
    else feedback('正在查找已保存的成片…',null,false,350)
    const parts=[model.sourceId||'atelier-model-v1',item.sourceId||await fingerprint(jpeg(item.image))]
    if(ticket!==version) return
    if(item===baseLook) record.image=model
    if(!record.image || (force && !studioShot)) {
      if(record.started && record.pending.has('fit')) beginScan(record)
      const image=await cached(record,'fit',()=>{
        const {refs,prompt}=fittingInput(model,item,previous)
        return make('fitting',refs,prompt,parts,force && !studioShot).finally(()=>{record.started=0})
      })
      if(record.image!==image) record.shots.clear()
      record.image=image
      reused=image.hit
    } else reused=true
    if(ticket!==version) return
    if(item!==baseLook) showFit(record.image,item)
    unsaved=record.image.unsaved
    paint()
    if(studioShot) {
      if(force || !record.shots.has(id)) {
        const reference=record.image
        const direction=item===baseLook
          ? 'Photograph the exact adult in the references, keeping the same face, hair, proportions, entire outfit and footwear. Full-length portrait, head and feet in frame, no text.'
          : preserve+' '+pattern(item)+' Image '+(2+(item.layers?.length||1))+' is the approved dressed model. Retain the entire outfit and identity from it.'
        const image=await cached(record,id+reference.revision,()=>make('studio',
          [jpeg(model),...clothingRefs(item,model),jpeg(reference)],direction+' Change only pose, setting and lighting: '+setting+'. 50mm lens, natural contact shadow, premium studio lighting.',[...parts,id,reference.revision],force))
        if(reference!==record.image) return
        record.shots.set(id,image)
        reused=image.hit
      } else reused=true
      if(ticket!==version) return
      shot=record.shots.get(id)
      unsaved ||= shot.unsaved
      main.animate([{opacity:.1},{opacity:1}],250)
      paint()
    }
    feedback(unsaved?'仅本页可用 · 云端保存失败':reused?'已复用 · 未消耗额度':studioShot?'AI 棚拍完成 · 已保存':'AI 试穿完成 · 已保存',null,!unsaved)
  } catch (error) {
    if(ticket!==version) return
    stopScan()
    feedback((error.stage || '图片处理失败')+' · 重试',()=>renderAI(studioShot,force))
  } finally {
    if(ticket===version) {
      updateSave()
      if(progress.onclick && shooting) save.textContent='导出预览 ↓'
    }
  }
}
function switchPerson(img,generated=false) {
  person=img
  person.layer=generated?img:img===original?original.layer:whiteMatte(img)
  displayed=null
  lookHistory.length=0
  results.clear()
  $('#identity').textContent=img===original?'默认 · AI 写实模特':generated?'AI 全身模特 · 本次会话':'已选择真人照片 · 本次会话'
  $('#modelDialog').close()
  preview()
  if(enabled() && dressed) feedback('确认上传并试穿 ↗',()=>renderAI())
}
$('#modelBtn').onclick=()=>worn?$('#modelDialog').showModal():toast('正在准备工作室')
$('#resetModel').onclick=()=>original && switchPerson(original)
$('#classic').onclick=async()=>{
  clearPortrait()
  const classic=await optional('model.png')
  if(selection || !modelDialog.open) return
  if(!classic) { modelStatus.textContent='暂时无法加载经典模特'; return }
  classic.sourceId='atelier-model-v1'
  switchPerson(classic)
  $('#identity').textContent='经典模特 · 可复用旧版试穿'
}
const modelPrompt=`Use this single adult portrait as identity reference. Create one photorealistic full-length fitting model, preserving exact facial features, age, skin tone, hair and distinctive physical features. Infer missing anatomy naturally. Replace the original pose and outfit, correcting selfie distortion. Dress in a plain fitted taupe crew-neck T-shirt and high-waisted ivory denim shorts with a clean straight hem on the upper thigh, about two finger widths above the relaxed fingertips. Tailored fit with full coverage, short visible inseam, straight leg openings, front pockets and a button waist. Tuck in the tee. Keep legs bare. Neutral expression facing camera, upright relaxed symmetric stance, arms slightly away from torso, fingers visible, bare feet flat slightly apart. Entire crown to soles visible with small margins, centered, level 70mm camera, diffuse daylight from right. No props or lettering.`
const modelDialog=$('#modelDialog'), modelStatus=$('#modelStatus'), makeModel=$('#makeModel')
const measurements=$('#measurements'), modelHeight=$('#modelHeight'), modelWeight=$('#modelWeight')
function showMeasurements() {
  $('#heightReadout').textContent=modelHeight.value+' cm'
  $('#weightReadout').textContent=modelWeight.value+' kg'
}
modelHeight.oninput=modelWeight.oninput=showMeasurements
let selection
function clearPortrait() {
  selection=null
  $('#portraitPanel').hidden=true
  $('#portraitPreview').src=''
  modelStatus.textContent=''
}
modelDialog.onclose=clearPortrait
$('#portrait').onchange=async e=>{
  const file=e.target.files[0]
  if(!file) return
  e.target.value=''
  clearPortrait()
  const current=selection={}
  modelStatus.textContent='正在读取照片…'
  try {
    const data=jpeg(await photo(file))
    if(selection!==current) return
    current.data=data
    measurements.disabled=false
    showMeasurements()
    $('#portraitPreview').src=data
    $('#portraitPanel').hidden=false
    makeModel.disabled=false
    makeModel.textContent=enabled()?'Nano Banana 3 · 生成全身模特':'配置 KEY 后生成'
    $('#localModel').hidden=enabled()
    modelStatus.textContent='仅本机预览 · 尚未上传'
  } catch {
    if(selection===current) modelStatus.textContent='无法读取照片，请换用 JPEG 或 PNG'
  }
}
$('#localModel').onclick=async()=>{
  const current=selection
  if(!current?.data || enabled()) return
  try {
    const image=await decode(current.data)
    image.sourceId=await fingerprint(current.data)
    if(current===selection && modelDialog.open) switchPerson(image)
  } catch { if(selection===current) modelStatus.textContent='无法读取照片' }
}
makeModel.onclick=async()=>{
  const current=selection
  if(!current?.data || makeModel.disabled) return
  if(!enabled()) return $('#key').onclick()
  const active=()=>current===selection && modelDialog.open
  const height=Number(modelHeight.value), weight=Number(modelWeight.value)
  const prompt=modelPrompt+' Target adult stature: '+height+' cm, weight: '+weight+' kg. Reflect these measurements in realistic body proportions, build and natural weight distribution. Keep identity intact. Do not print measurements.'
  measurements.disabled=makeModel.disabled=true
  modelStatus.textContent='正在查找已生成的模特…'
  try {
    const id='model-'+await fingerprint('portrait-shorts-v3:'+height+':'+weight+':'+current.data)
    if(!active()) return
    const progress=text=>{if(active()) modelStatus.textContent=text}
    const blob=await job('model',[current.data],prompt,worker,key,id,false,resuming=>{
      progress(resuming?'正在恢复生成任务…':'正在上传人物照…')
    },undefined,progress)
    if(!active()) return
    progress('正在处理模特轮廓…')
    const body=await cutout(blob,true)
    if(!active()) return
    body.sourceId=id+'-'+(blob.revision||await fingerprint(await blob.arrayBuffer()))
    if(!active()) return
    switchPerson(body,true)
    toast(blob.hit?'已复用全身模特':blob.unsaved?'模特已生成，未能缓存':'全身模特已就绪')
  } catch(error) {
    if(active()) modelStatus.textContent=error.stage||'无法处理生成结果，请换一张清晰单人照'
  } finally {
    if(current===selection) measurements.disabled=makeModel.disabled=false
  }
}
const requests=new Map()
async function receiptPrefix(base,token) {
  return 'atelier.pending.'+await fingerprint(JSON.stringify([base,token]))+'.'
}
// Recovery must only poll, never upload or create, even if a lock holder
// completed and removed its receipt while this tab was waiting.
async function recoverJobs() {
  const prefix=await receiptPrefix(worker,key)
  let recovered=0
  for(const name of Object.keys(localStorage)) {
    if(!name.startsWith(prefix)) continue
    const id=name.slice(prefix.length)
    if(!/^(model|garment|hanging|studio|fitting)-[a-f0-9]{64}$/.test(id)) continue
    try {
      const result=await job(id.split('-')[0],null,'',worker,key,id)
      if(result && !result.unsaved) {
        recovered++
        if(id.startsWith('hanging-')) {
          const item=items.get(rack.querySelector('[data-cloud="'+id.slice(8)+'"]'))
          if(item) { item.hanging=await cutout(result); item.refresh() }
        }
        if(id.startsWith('garment-')) {
          const sourceId=id.slice(8)
          if(!rack.querySelector('[data-cloud="'+sourceId+'"]')) {
            const image=await cutout(result)
            if(!rack.querySelector('[data-cloud="'+sourceId+'"]')) restoreItem(image,sourceId)
          }
        }
      }
    } catch { toast('未完成任务可稍后继续查询') }
  }
  if(recovered) toast('已恢复 '+recovered+' 张成片，可重新选择查看')
}
async function job(mode,images,prompt,base,token,cacheId,force=false,onMiss=()=>{},clock,progress=()=>{}) {
  const fail=stage=>{throw Object.assign(Error(),{stage})}
  const detail=message=>typeof message==='string' && /^Kie [0-9 ]{0,7}[一-龥]+$/.test(message)?message:''
  async function api(path,body) {
    const stage=path.startsWith('atelier/cache')?'读取缓存':path==='upload'?'上传':path==='atelier/create'?'创建':'查询'
    const response=await fetch(base+'/api/'+path,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(35000),
      headers:{'Content-Type':'application/json','X-Kie-Api-Key':token},
      body:body && JSON.stringify(body)
    }).catch(()=>fail(stage+'网络异常'))
    if(!response.ok) {
      const data=await response.json().catch(()=>({}))
      const http=data?.upstreamStatus
      const received=mode==='model' && Number.isInteger(http) && http>=100 && http<=599
      const suffix=received?'（上游 HTTP '+http+'）'+(stage==='创建'?' · 未收到任务编号':''):''
      fail(stage+' '+(detail(data?.error)||'HTTP '+response.status)+suffix)
    }
    if(response.status===204) return null
    if(response.headers.get('content-type')?.startsWith('image/')) {
      if(clock) {
        const timing=response.headers.get('X-Atelier-Result-Ms')
        clock.stage('下载成品')
        if(timing && /^\d+,\d+$/.test(timing)) {
          const [download,store]=timing.split(',').map(Number)
          clock.record('  其中 · 服务端取图',download)
          clock.record('  其中 · 服务端存储',store)
        }
      }
      const blob=await response.blob()
      blob.revision=response.headers.get('X-Atelier-Version')
      blob.unsaved=response.headers.get('X-Atelier-Storage')==='failed'||!blob.revision
      return blob
    }
    return response.json()
  }
  const slot=(await receiptPrefix(base,token))+cacheId
  async function execute() {
    let previous
    try { previous=JSON.parse(localStorage.getItem(slot)||'null') } catch {}
    const fresh=previous && Date.now()-previous.at<86400000
    let taskId=fresh && /^[\w-]{1,160}$/.test(previous.taskId||'') && previous.taskId
    if(!images && !taskId) {
      try {localStorage.removeItem(slot)} catch {}
      return null
    }
    if(!taskId && cacheId && !force) {
      clock?.stage('检查成品缓存')
      const saved=await api('atelier/cache?cache='+cacheId)
      if(saved instanceof Blob) {
        saved.hit=true
        return saved
      }
      if(saved!==null) fail('读取缓存失败')
    }
    onMiss(!!taskId)
    if(!taskId) {
      clock?.stage('准备参考图')
      const imageUrls=await Promise.all(images.map(async dataUrl=>{
        if(mode==='sheet' || (mode==='garment' && cacheId?.startsWith('garment-a719c0d'))) {
          return outfitURL(dataUrl,base,token,body=>api('upload',body))
        }
        return (await api('upload',{dataUrl})).url
      }))
      if(mode==='model') {
        progress('正在确认人物照可读取…')
        const ref=imageUrls[0]
        if(typeof ref!=='string' || !ref.startsWith(new URL(base).origin+'/image/')) fail('照片地址异常，未提交生成')
        // Only retry the public read, never the paid create request.
        for(let attempt=0;attempt<2;attempt++) {
          const r=await fetch(ref,{method:'HEAD',credentials:'omit',redirect:'error',cache:'no-store',
            signal:AbortSignal.timeout(6000)}).catch(()=>null)
          if(r?.ok && /^image\/(jpeg|png)\b/i.test(r.headers.get('content-type')) && r.headers.get('content-length')!=='0') break
          if(attempt) fail('人物照暂时无法读取，未提交生成')
          await wait(750)
        }
        progress('正在向 Kie 提交生成请求…')
      }
      clock?.stage('创建任务')
      const created=await api('atelier/create',{mode,imageUrls,prompt,cacheId})
      taskId=created.taskId
      if(!taskId) fail('未收到任务编号')
      if(cacheId) {
        try { localStorage.setItem(slot,JSON.stringify({taskId,at:Date.now()})) }
        catch { toast('本机无法保存任务，请保持页面打开') }
      }
    }
    progress('已取得任务编号 · 正在生成全身模特…')
    clock?.stage('AI 提取与等待结果')
    const start=performance.now()
    for(let i=0;i<90;i++) {
      const elapsed=performance.now()-start
      // Shorter intervals near typical completion, back off on long jobs.
      await wait(!clock?2000:elapsed<12000?2500:elapsed<40000?1200:3000)
      const result=await api('atelier/status?taskId='+encodeURIComponent(taskId)+(cacheId?'&cache='+cacheId:''))
      if(result instanceof Blob || result.state==='fail') {
        if(cacheId && !result.unsaved) {
          try {localStorage.removeItem(slot)} catch {}
        }
        if(result instanceof Blob) return result
        fail(detail(result.error)||'生成失败')
      }
    }
    fail('查询超时，保留任务')
  }
  // One active job per account + look. Other tabs recheck KV after the lock.
  if(!cacheId) return execute()
  if(requests.has(slot)) {
    const shared=await requests.get(slot)
    if(shared || !images) return shared
  }
  if(!requests.has(slot)) {
    const pending=window.navigator?.locks
      ? window.navigator.locks.request(slot,execute)
      : execute()
    requests.set(slot,pending.finally(()=>requests.delete(slot)))
  }
  return requests.get(slot)
}
// Separate display-only drape. Restoring a wardrobe never starts a paid job.
function restoreItem(image,sourceId) {
  const kind=restoredKind(sourceId)
  const item={image,sourceId,kind,name:kind?kinds[kind]:'Studio / '+sourceId.slice(0,6)}
  hang(item,true)
  fetch(worker+'/api/atelier/cache?cache=hanging-'+sourceId,{
    headers:{'X-Kie-Api-Key':key},redirect:'error',signal:AbortSignal.timeout(20000)
  }).then(async response=>{
    if(response.status!==200) return
    item.hanging=await cutout(await response.blob())
    item.refresh()
  }).catch(()=>{})
}
async function hangingView(item,base,token) {
  const prompt='Image 1 is the exact garment. '+(lower(item)?'Suspend it by the waistband from invisible clips.':'Photograph it hanging naturally on the invisible support of the wire hanger in image 2.')+' Keep neckline, fabric grain, seams, color, actual sleeve length and hem. Realistic shoulder tension, gravity folds, sleeves down. Camera straight on, soft daylight from the right. Single entire garment centered, collar at top. Transparent background, absolutely no hanger, wire, hook, shadow, human, rack or text visible.'
  const blob=await job('hanging',[jpeg(item.image),jpeg(hanger)],prompt,base,token,'hanging-'+item.sourceId)
  item.hanging=await cutout(blob)
  item.refresh()
  return !blob.unsaved
}
let generating=false
clearPad()
generate.onclick=()=>{
  if(generating || identifying || reading || !pad.sourceId) return
  if(enabled()) return extractBatch()
  hang({name:'本地预览',image:sample('#b95331',pad)},true)
  rack.scrollLeft=0
  $('#desk').close()
  toast('本地演示 · 已挂入衣轨')
}
// IDs 0–2 are already part of saved look keys. Display order is independent.
const poseChoices=[
  [0,'自然站立','M25 25L19 28L15 51L18 52L23 35L22 56L23 86H29L32 60L35 86H41L42 56L41 35L46 52L49 51L45 28L39 25M22 50H42M23 86L20 89H29V86M35 86V89H44L41 86'],
  [3,'双手插兜','M25 25L18 29L10 52L22 65L24 60L17 50L22 39L21 56L22 85M39 25L46 29L54 52L42 65L40 60L47 50L42 39L43 56L42 85M21 55H43M31 85L32 66L34 85M21 60L28 55M43 60L36 55'],
  [1,'侧身回眸','M26 25Q17 32 22 45L17 60L25 62L21 87H28L34 66L35 86H42L43 57Q38 45 42 34L37 24M30 32L34 51L24 63L28 66L41 53L39 36M17 60L43 57'],
  [2,'随性漫步','M26 25L19 31L13 52L5 62L9 65L20 53L24 41L22 54L39 56L41 39L46 52L58 56L59 53L50 47L41 28L37 25M24 54L18 68L7 82L14 87L16 85L14 82L31 66L34 59M28 55L38 75L47 88L57 87L56 84L51 83L39 56'],
  [4,'倚靠姿态','M25 25L18 30L22 51L18 61L5 85L13 87L29 65L23 87H30L42 54L48 36L39 25M20 33L27 45L43 38L44 42L26 51L19 45M44 34L37 42L24 38M22 51L42 54M51 5V86M3 77L60 91'],
  [5,'单手叉腰','M25 25L16 29L5 46L22 56L24 52L13 45L22 36L22 53L14 86H21L33 61L37 86H44L41 53L40 36L48 56L52 55L46 30L39 25M22 53H41']
]
function drawPose(node,path) {
  const c=ctx(node)
  c.save()
  c.scale(2,2)
  c.translate(16,1)
  c.strokeStyle=c.fillStyle='#3a3935'
  c.lineWidth=1.55
  c.lineJoin=c.lineCap='round'
  c.fill(new Path2D('M20 23Q23 19 22 12C22 -1 41 -1 42 12Q42 20 45 22L36 25L36 20Q42 16 35 9Q32 14 26 14Q25 19 29 21L28 25Z'))
  c.stroke(new Path2D('M26 14Q26 22 32 22Q39 21 38 13M29 21L26 25Q32 30 38 25L35 21'))
  c.stroke(new Path2D(path))
  c.restore()
}
const locations=[
  ['cafe','阳光咖啡馆','sunlit Paris cafe with large windows and bentwood chairs'],
  ['apartment','法式公寓','French apartment with wall moldings, chandelier, fireplace and parquet'],
  ['street','城市街头','Paris city street with Haussmann buildings and a zebra crossing'],
  ['cyclorama','极简影棚','minimal daylight photography studio with white cyclorama'],
  ['park','户外公园','tree-lined park path with gently filtered daylight'],
  ['cloister','石质长廊','Italian arched sandstone cloister in warm afternoon light']
]
const sceneChoices=[[0,'原图室内'],...locations.map(([,name],i)=>[3+i,name]),[1,'艺术展厅'],[2,'后台']]
for(const [name,,prompt] of locations) {
  scenes.push(name)
  roomText.push(prompt)
}
const cards=[]
function markChoices() {
  for(const {button,id,kind} of cards) {
    button.setAttribute('aria-pressed',String(id===(kind==='poses'?pose:room)))
  }
}
function choices(kind,entries) {
  const strip=$('#'+kind)
  for(const [id,label,path] of entries) {
    const button=document.createElement('button'), tile=canvas(192,192)
    button.setAttribute('aria-label',label)
    tile.setAttribute('aria-hidden','true')
    button.append(tile,label)
    cards.push({button,id,kind,tile})
    if(path) drawPose(tile,path)
    button.onclick=()=>{
      if(kind==='poses') pose=id
      else room=id
      markChoices()
      button.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduceMotion.matches?'instant':'smooth'})
      preview(true)
      if(!enabled() && pose) feedback('姿势变化需开启 AI 写真',null,true)
    }
    strip.append(button)
  }
}
choices('poses',poseChoices)
choices('scenes',sceneChoices)
function drawLocations(sheet) {
  for(const {id,tile,kind,button} of cards) {
    if(kind!=='scenes') continue
    if(id>=3 && sheet) {
      const i=id-3
      rooms[id]=canvas(508,508)
      ctx(rooms[id]).drawImage(sheet,i%3*512+2,Math.floor(i/3)*512+2,508,508,0,0,508,508)
    }
    button.hidden=!rooms[id]
    if(!button.hidden) {
      const img=rooms[id], size=Math.min(img.width,img.height)
      ctx(tile).drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,192,192)
    }
  }
}
function studio(on) {
  cancelRail()
  shooting=on
  if(on) {
    room=fittingRoom
    markChoices()
    for(const kind of ['poses','scenes']) {
      const selected=cards.find(c=>c.kind===kind && c.id===(kind==='poses'?pose:room))
      const strip=$('#'+kind)
      strip.scrollLeft=selected.button.offsetLeft-strip.offsetLeft-strip.clientWidth/2+selected.button.offsetWidth/2
    }
  }
  $('#director').inert=!on
  $('#caption').setAttribute('aria-hidden',String(!on))
  $('#rail').inert=on
  main.classList.toggle('shoot',on)
  preview()
  if(!on && dressed && enabled() && results.get(worn)?.pending.has('fit')) renderAI()
}
$('#shoot').onclick=()=>worn && studio(true)
$('#back').onclick=()=>studio(false)
$('#quickSave').onclick=()=>worn && exportPoster()
save.onclick=()=>{
  if(enabled() && !shot && !save.textContent.includes('预览')) return renderAI(true)
  exportPoster()
}
function exportPoster() {
  main.animate([{opacity:0},{opacity:1}],260)
  const poster=canvas(1080,1920), c=ctx(poster)
  c.fillStyle='#f7f5ee'
  c.fillRect(0,0,1080,1920)
  c.fillStyle='#181816'
  c.font='bold 108px Arial'
  c.fillText('ATELIER / 04',54,140)
  c.font='26px monospace'
  c.fillText('ISSUE 01 / '+scenes[shooting?room:fittingRoom].toUpperCase(),58,202)
  c.fillText('50MM F/2.0',864,202)
  c.save()
  c.translate(60,248)
  c.beginPath()
  c.rect(0,0,900,1420)
  c.clip()
  background(c,900,1420,shooting?room:fittingRoom)
  if(shot) {
    const width=1420*shot.width/shot.height
    c.drawImage(shot,(900-width)/2,0,width,1420)
  } else {
    figure(c,450,1330,2.48,false)
    figure(c,450,1330,2.48,true)
  }
  c.restore()
  c.save()
  c.translate(1022,248)
  c.rotate(Math.PI/2)
  const title=displayed?.item.name||(!enabled() && dressed?worn.name:'BASE / 00')
  c.fillText('LOOK 04    /    '+poses[shooting && shot?pose:0].toUpperCase()+'    /    '+title,0,0,1380)
  c.restore()
  c.fillRect(60,1710,960,3)
  c.font='bold 48px Arial'
  c.fillText(title,60,1790,610)
  c.font='25px monospace'
  c.fillText('GARMENT STUDY     —     04',60,1854)
  for(let x=740;x<1018;x+=9) c.fillRect(x,1754,2+x%7,98)
  poster.toBlob(blob=>{
    if(!blob) return toast('无法导出')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='atelier-04-'+poses[shooting && shot?pose:0]+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  },'image/png')
}
// The first slot scrolls with the strip but cannot be worn.
function drawEmptyHook() {
  const node=$('#emptyHook'), c=ctx(node)
  c.clearRect(0,0,360,270)
  c.save()
  c.scale(1.5,1.5)
  const y=14*240/(node.clientWidth||96)-17
  c.imageSmoothingQuality='high'
  c.shadowColor='#352a2155'
  c.shadowBlur=2
  c.shadowOffsetX=-1
  if(hanger) {
    c.save()
    c.beginPath()
    c.rect(118,0,122,180)
    c.rect(0,0,118,y+7)
    c.clip()
    c.drawImage(hanger,0,0,1296,256,12,y,216,91-y)
    c.restore()
    c.drawImage(hanger,0,256,1296,400,12,90,216,70)
  } else {
    c.lineWidth=3
    c.strokeStyle='#544c43'
    c.stroke(new Path2D('M105 36C105 9 151 14 129 46L120 57V91L14 151H226L120 91'))
  }
  c.restore()
}
const collection=[
  ['Sand trench',68,56,404,416,222,178,.8],
  ['Silk blouse',595,46,346,434,202,161,1.22],
  ['Olive trench',1114,8,312,502,192,176,.76],
  ['Oat knit',66,540,404,460,214,175,1.05],
  ['Graphite blazer',590,537,358,475,207,165,.88],
  ['Rose tee',1083,562,396,416,218,170,1.12]
]
const optional=src=>decode(src).catch(()=>null)
Promise.all([optional('sunroom.png'),optional('muse-shorts.png'),optional('collection.png'),
  loadHanger().catch(()=>null),...models]).then(async ([roomPhoto,muse,sheet,_,...images])=>{
  if(roomPhoto) { rooms[0]=roomPhoto; renderedRoom=-1 }
  drawLocations(null)
  optional('locations.png').then(drawLocations)
  original=person=muse||await optional('model.png')
  if(person) { person.layer=muse||whiteMatte(person); if(muse) person.sourceId='atelier-muse-shorts-v3' }
  models.splice(0,3,...images)
  collection.forEach(([name,x,y,w,h,span,fitWidth,weight],i)=>{
    const image=sheet?canvas(w,h):sample(['#c6ad94','#eee9dc','#59543a','#baa78e','#393837','#b57f76'][i])
    if(sheet) ctx(image).drawImage(sheet,x,y,w,h,0,0,w,h)
    const item={kind:[1,5].includes(i)?'top':'outer',sourceId:sheet?'atelier-collection-v2-'+i:null,name,image,span,fitWidth,weight}
    if(i===2) worn=item
    hang(item)
  })
  function align() {
    drawEmptyHook()
    for(const b of rack.querySelectorAll('.item')) items.get(b).refresh()
    lastScroll=rack.scrollLeft
    lineUp()
  }
  align()
  main.classList.remove('loading')
  window.addEventListener('resize',align)
  preview()
  if(enabled()) {
    restoreRail()
    recoverSheets().catch(()=>toast('部分合图未恢复'))
    recoverJobs().catch(()=>toast('无法读取之前的任务'))
  }
  window.addEventListener('resize',paint)
}).catch(()=>{main.classList.remove('loading');toast('画面加载失败，请刷新')})

// Only completed garments are listed. Never submit generation during restoration.
async function restoreRail(cursor='') {
  const rack=$('#rack')
  const read=async path=>{
    const response=await fetch(worker+'/api/atelier/'+path,{
      headers:{'X-Kie-Api-Key':key},redirect:'error',signal:AbortSignal.timeout(20000)
    })
    if(response.status!==200) throw Error()
    return response
  }
  try {
    const page=await (await read('wardrobe?cursor='+encodeURIComponent(cursor))).json()
    for(const id of page.ids) {
      if(!/^[a-f0-9]{64}$/.test(id)) continue
      const existing=()=>Array.from(rack.children).some(el=>el.dataset.cloud===id)
      if(existing()) continue
      try {
        const image=await cutout(await (await read('cache?cache=garment-'+id)).blob())
        if(!existing()) restoreItem(image,id)
      } catch { toast('部分云端衣物加载失败') }
    }
    if(page.cursor) {
      const more=document.createElement('button')
      more.textContent='更多衣物'
      more.onclick=()=>{more.remove();restoreRail(page.cursor)}
      rack.append(more)
    }
  } catch {toast('云端衣轨暂时不可用')}
}
