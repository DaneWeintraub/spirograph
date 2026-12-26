(() => {
  'use strict';
  const studio = document.getElementById('studio');
  const drawCanvas = document.getElementById('drawingCanvas');
  const gearCanvas = document.getElementById('gearCanvas');
  const draw = drawCanvas.getContext('2d');
  const overlay = gearCanvas.getContext('2d');
  const playButton = document.getElementById('playButton');
  const mobilePlayButton = document.getElementById('mobilePlayButton');
  const status = document.getElementById('status');
  const colorInput = document.getElementById('colorInput');
  const holeInput = document.getElementById('holeInput');
  const widthInput = document.getElementById('widthInput');
  const speedInput = document.getElementById('speedInput');
  const radiusInput = document.getElementById('radiusInput');
  const radiusOutput = document.getElementById('radiusOutput');
  const gearScaleNote = document.getElementById('gearScaleNote');
  const keepCenterInput = document.getElementById('keepCenterInput');
  const completionInfo = document.getElementById('completionInfo');
  const rainbowInput = document.getElementById('rainbowInput');
  const stopCompleteInput = document.getElementById('stopCompleteInput');
  const gearSpecs = {
    classic:  { innerTeeth: 43, lobes: 0, wobble: 0, label: 'Classic' },
    petal:    { innerTeeth: 36, lobes: 5, wobble: .075, label: 'Petal' },
    orbit:    { innerTeeth: 29, lobes: 3, wobble: .04, label: 'Orbit' },
    ribbon:   { innerTeeth: 23, lobes: 2, wobble: .085, label: 'Ribbon' },
    triangle: { innerTeeth: 34, lobes: 3, wobble: .14, label: 'Triangle', profile: 'triangle' },
    star:     { innerTeeth: 37, lobes: 5, wobble: .16, label: 'Star', profile: 'star' },
    clover:   { innerTeeth: 38, lobes: 4, wobble: .13, label: 'Clover' },
    hexagon:  { innerTeeth: 33, lobes: 6, wobble: .07, label: 'Hexagon', profile: 'hexagon' }
  };
  const state = {
    playing: false, gear: 'classic', hole: 7, color: '#ff4f9a', width: 2,
    speed: 1, theta: 0, anchor: { x: 0, y: 0 }, radius: 245, defaultRadius: 245,
    lastPoint: null, previousPoint: null, lastTime: 0, dragging: false,
    dragOffset: {x:0,y:0}, resized: false, userMoved: false,
    stopWhenComplete: true, patternStartTheta: 0, completed: false,
    previousAnchor: null, strokes: [], rainbowInk: false,
    canvasWidth: 0, canvasHeight: 0, dragMode: null, panOrigin: null,
    panBaseAnchor: null, panBasePreviousAnchor: null, panDelta: {x:0,y:0},
    gridOffset: {x:0,y:0}, panBaseGrid: null, viewScale: 1,
    viewOffset: {x:0,y:0}, pointers: new Map(), pinching: false,
    pinchStartScale: 1, pinchStartOffset: null, pinchWorldFocus: null
  };
  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  function redrawDrawing(){
    const rect=studio.getBoundingClientRect();draw.clearRect(0,0,rect.width,rect.height);draw.save();draw.translate(state.viewOffset.x,state.viewOffset.y);draw.scale(state.viewScale,state.viewScale);draw.lineCap='round';draw.lineJoin='round';let activeStyle='';
    state.strokes.forEach(stroke=>{const style=`${stroke[4]}|${stroke[5]}`;if(style!==activeStyle){draw.strokeStyle=stroke[4];draw.lineWidth=stroke[5];activeStyle=style}draw.beginPath();draw.moveTo(stroke[0],stroke[1]);draw.lineTo(stroke[2],stroke[3]);draw.stroke()});
    draw.restore();
  }

  function fitCanvas() {
    const rect = studio.getBoundingClientRect();
    const scale = dpr();
    const firstLayout=!state.resized;
    if(!firstLayout&&state.canvasWidth&&state.canvasHeight){
      const screenDx=(rect.width-state.canvasWidth)/2,screenDy=(rect.height-state.canvasHeight)/2,dx=screenDx/state.viewScale,dy=screenDy/state.viewScale;
      state.anchor.x+=dx;state.anchor.y+=dy;
      if(state.previousAnchor){state.previousAnchor.x+=dx;state.previousAnchor.y+=dy}
      if(state.previousPoint){state.previousPoint.x+=dx;state.previousPoint.y+=dy}
      if(state.lastPoint){state.lastPoint.x+=dx;state.lastPoint.y+=dy}
      state.strokes.forEach(stroke=>{stroke[0]+=dx;stroke[1]+=dy;stroke[2]+=dx;stroke[3]+=dy});
    }
    [drawCanvas, gearCanvas].forEach(canvas => {
      canvas.width = Math.round(rect.width * scale); canvas.height = Math.round(rect.height * scale);
      canvas.style.width = rect.width + 'px'; canvas.style.height = rect.height + 'px';
      const ctx = canvas.getContext('2d'); ctx.setTransform(scale, 0, 0, scale, 0, 0);
    });
    state.canvasWidth=rect.width;state.canvasHeight=rect.height;
    const startingRadius = Math.round(Math.min(245, Math.max(105, Math.min(rect.width, rect.height) * .3)) / 5) * 5;
    const availableMax = Math.round(Math.max(startingRadius,state.radius,Math.min(380, Math.min(rect.width, rect.height) * .46)) / 5) * 5;
    if (!state.resized) {
      state.defaultRadius = startingRadius; state.radius = startingRadius;
      state.anchor.x = rect.width * .57; state.anchor.y = rect.height * .5; state.resized = true;
    }
    radiusInput.min = String(Math.max(60, Math.round(state.defaultRadius * .38 / 5) * 5));
    radiusInput.max = String(availableMax); radiusInput.value = String(state.radius);
    radiusOutput.textContent = `${Math.round(state.radius)} px`;
    updateGearScaleNote();
    updateCompletionInfo();
    if (state.resized && !state.anchor.x) { state.anchor.x = rect.width * .57; state.anchor.y = rect.height * .5; }
    redrawDrawing();
    state.previousPoint = penPoint();
    renderGear();
  }

  function geometry(theta = state.theta) {
    const spec = gearSpecs[state.gear];
    const R = state.radius;
    const shrinking = R < state.defaultRadius;
    const outerTeeth = shrinking ? 100 : Math.max(100, Math.round(100 * R / state.defaultRadius));
    const innerTeeth = spec.innerTeeth;
    const r = R * innerTeeth / outerTeeth;
    const gearScale = shrinking ? R / state.defaultRadius : r / (state.defaultRadius * innerTeeth / 100);
    const holeFraction = .16 + (state.hole - 1) / 11 * .74;
    const d = r * holeFraction;
    const roll = (R - r) / r;
    const wobble = spec.lobes ? 1 + spec.wobble * Math.sin(spec.lobes * roll * theta) : 1;
    const orbit = (R - r) * wobble;
    const cx = state.anchor.x + orbit * Math.cos(theta);
    const cy = state.anchor.y + orbit * Math.sin(theta);
    const penAngle = -roll * theta;
    return { R, r, d, cx, cy, penAngle, x: cx + d * Math.cos(penAngle), y: cy + d * Math.sin(penAngle), spec, outerTeeth, innerTeeth, gearScale };
  }
  function penPoint() { const g = geometry(); return {x:g.x, y:g.y}; }
  function currentInkColor(){return state.rainbowInk?`hsl(${((state.theta/(Math.PI*2))*45)%360} 78% 42%)`:state.color}
  function screenToWorld(point){return{x:(point.x-state.viewOffset.x)/state.viewScale,y:(point.y-state.viewOffset.y)/state.viewScale}}
  function applyZoomAt(screenPoint,nextScale){
    const focus=screenToWorld(screenPoint);state.viewScale=Math.max(.35,Math.min(3,nextScale));state.viewOffset.x=screenPoint.x-focus.x*state.viewScale;state.viewOffset.y=screenPoint.y-focus.y*state.viewScale;redrawDrawing();renderGear();
  }

  function gearPath(ctx, cx, cy, radius, spec, angle) {
    const teeth = spec.profile === 'star' ? 40 : 28;
    ctx.beginPath();
    for (let i=0; i<=teeth*2; i++) {
      const a = angle + i * Math.PI / teeth;
      const tooth = i % 2 ? 0 : 3.2;
      let shapeWave = spec.lobes ? radius * spec.wobble * .46 * Math.sin(spec.lobes * a) : 0;
      if (spec.profile === 'star') shapeWave += radius * .12 * Math.cos(5*a);
      if (spec.profile === 'triangle') shapeWave += radius * .09 * Math.cos(3*a);
      if (spec.profile === 'hexagon') shapeWave += radius * .045 * Math.cos(6*a);
      const rr = radius + tooth + shapeWave;
      const x = cx + Math.cos(a)*rr, y = cy + Math.sin(a)*rr;
      if (!i) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
  }

  function renderGear() {
    const rect = studio.getBoundingClientRect();
    overlay.clearRect(0,0,rect.width,rect.height);
    const g = geometry(),inkColor=currentInkColor();
    overlay.save();overlay.translate(state.viewOffset.x,state.viewOffset.y);overlay.scale(state.viewScale,state.viewScale);
    if(state.previousAnchor){
      const marker=state.previousAnchor;
      overlay.strokeStyle='rgba(255,79,154,.72)';overlay.fillStyle='rgba(255,255,255,.78)';overlay.lineWidth=1.5;overlay.setLineDash([3,3]);
      overlay.beginPath();overlay.arc(marker.x,marker.y,11,0,Math.PI*2);overlay.fill();overlay.stroke();overlay.setLineDash([]);
      overlay.beginPath();overlay.arc(marker.x,marker.y,4,0,Math.PI*2);overlay.strokeStyle='rgba(255,79,154,.95)';overlay.lineWidth=2;overlay.stroke();
    }
    overlay.setLineDash([3,5]); overlay.lineWidth=1; overlay.strokeStyle='rgba(23,27,46,.18)';
    overlay.beginPath(); overlay.arc(state.anchor.x,state.anchor.y,g.R,0,Math.PI*2); overlay.stroke(); overlay.setLineDash([]);
    overlay.fillStyle='rgba(255,255,255,.74)'; overlay.strokeStyle='rgba(23,27,46,.45)'; overlay.lineWidth=1.2;
    gearPath(overlay,g.cx,g.cy,g.r,g.spec,g.penAngle*.08); overlay.fill(); overlay.stroke();
    for(let i=1;i<=12;i++){
      const frac=.16+(i-1)/11*.74, a=g.penAngle;
      const x=g.cx+g.r*frac*Math.cos(a), y=g.cy+g.r*frac*Math.sin(a);
      overlay.beginPath(); overlay.arc(x,y,i===state.hole?4.5:2.1,0,Math.PI*2);
      overlay.fillStyle=i===state.hole?inkColor:'rgba(23,27,46,.28)'; overlay.fill();
      if(i===state.hole){overlay.strokeStyle='white';overlay.lineWidth=2;overlay.stroke()}
    }
    overlay.beginPath(); overlay.moveTo(g.cx,g.cy); overlay.lineTo(g.x,g.y); overlay.strokeStyle='rgba(23,27,46,.2)'; overlay.lineWidth=1; overlay.stroke();
    overlay.beginPath(); overlay.arc(g.x,g.y,6,0,Math.PI*2); overlay.fillStyle=inkColor; overlay.shadowColor=inkColor; overlay.shadowBlur=10; overlay.fill(); overlay.shadowBlur=0;
    overlay.beginPath(); overlay.arc(state.anchor.x,state.anchor.y,7,0,Math.PI*2); overlay.fillStyle='#fff';overlay.strokeStyle=state.dragging?state.color:'#20253c';overlay.lineWidth=2;overlay.fill();overlay.stroke();
    overlay.restore();
  }

  function frame(time) {
    if (!state.lastTime) state.lastTime=time;
    const elapsed=Math.min(40,time-state.lastTime); state.lastTime=time;
    if(state.playing){
      const steps=Math.max(1,Math.ceil(elapsed*state.speed/3));
      for(let i=0;i<steps;i++){
        state.theta += .00165 * state.speed * elapsed / steps;
        const point=penPoint();
        if(state.previousPoint){
          const strokeColor=currentInkColor();draw.save();draw.translate(state.viewOffset.x,state.viewOffset.y);draw.scale(state.viewScale,state.viewScale);draw.beginPath();draw.moveTo(state.previousPoint.x,state.previousPoint.y);draw.lineTo(point.x,point.y);draw.strokeStyle=strokeColor;draw.lineWidth=state.width;draw.lineCap='round';draw.lineJoin='round';draw.stroke();draw.restore();
          state.strokes.push([state.previousPoint.x,state.previousPoint.y,point.x,point.y,strokeColor,state.width]);
        }
        state.previousPoint=point;state.lastPoint={...point};
      }
      renderGear();
      if(state.stopWhenComplete && state.theta-state.patternStartTheta >= patternPeriod()) setPlaying(false,true);
    }
    requestAnimationFrame(frame);
  }

  function greatestCommonDivisor(a,b){while(b){const remainder=a%b;a=b;b=remainder}return a}
  function patternPeriod(){const g=geometry();return Math.PI*2*(g.innerTeeth/greatestCommonDivisor(g.outerTeeth-g.innerTeeth,g.innerTeeth))}
  function updateCompletionInfo(){
    if(!state.resized)return;const revolutions=Math.round(patternPeriod()/(Math.PI*2));completionInfo.textContent=`${revolutions} ${revolutions===1?'revolution':'revolutions'}`;
  }
  function updateGearScaleNote(){
    if(!state.resized)return;const g=geometry(0);const scale=g.gearScale;const shrinking=state.radius<state.defaultRadius;
    gearScaleNote.classList.toggle('shrinking',shrinking);gearScaleNote.querySelector('span').textContent=shrinking?`Drawing gear scaled to ${Math.round(scale*100)}% to fit`:'Drawing gear at normal size';
  }
  function setPlaying(value,completed=false){
    state.playing=value;state.completed=completed;studio.classList.toggle('paused',!value);status.classList.toggle('paused',!value);
    status.querySelector('span').textContent=value?'Drawing':completed?'Complete':'Paused';
    playButton.querySelector('.button-icon').textContent=value?'Ⅱ':'▶';
    playButton.querySelector('.button-text').textContent=value?'Pause':'Continue';
    mobilePlayButton.textContent=value?'Ⅱ':'▶';mobilePlayButton.setAttribute('aria-label',value?'Pause drawing':'Continue drawing');
    document.getElementById('dragHint').classList.toggle('ready',!value);renderGear();
  }
  function changePattern(change) {
    const keepCenter = keepCenterInput.checked || state.userMoved;
    const before = state.lastPoint || penPoint();
    state.previousAnchor = keepCenter ? null : { ...state.anchor };
    change();
    if (!keepCenter) {
      const after = penPoint();
      state.anchor.x += before.x - after.x;
      state.anchor.y += before.y - after.y;
    }
    // Start a fresh stroke at the new pen position without bridging the two patterns.
    state.previousPoint = penPoint();
    state.lastPoint = { ...state.previousPoint };
    state.userMoved = false;
    state.patternStartTheta = state.theta;
    state.completed = false;
    updateGearScaleNote();
    updateCompletionInfo();
    renderGear();
  }
  function restart(){
    const rect=studio.getBoundingClientRect();draw.clearRect(0,0,rect.width,rect.height);state.theta=0;state.patternStartTheta=0;state.viewScale=1;state.viewOffset={x:0,y:0};state.gridOffset={x:0,y:0};studio.style.backgroundPosition='0 0';state.anchor={x:rect.width*.57,y:rect.height*.5};state.previousAnchor=null;state.lastPoint=null;state.previousPoint=penPoint();state.strokes=[];state.userMoved=false;state.completed=false;setPlaying(true);
  }
  function pointerPosition(event){const rect=gearCanvas.getBoundingClientRect();return{x:event.clientX-rect.left,y:event.clientY-rect.top}}
  function beginPinch(){
    if(state.dragMode==='canvas'){
      state.anchor={...state.panBaseAnchor};state.previousAnchor=state.panBasePreviousAnchor?{...state.panBasePreviousAnchor}:null;state.gridOffset={...state.panBaseGrid};studio.style.backgroundPosition=`${state.gridOffset.x}px ${state.gridOffset.y}px`;drawCanvas.style.transform='';
    }else if(state.dragMode==='gear'){state.previousPoint=penPoint();state.lastPoint={...state.previousPoint};state.userMoved=false}
    state.dragging=false;state.dragMode=null;studio.classList.remove('dragging','canvas-panning');
    const points=[...state.pointers.values()],a=points[0],b=points[1],center={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    state.pinching=true;state.pinchStartDistance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));state.pinchStartScale=state.viewScale;state.pinchStartOffset={...state.viewOffset};state.pinchWorldFocus=screenToWorld(center);
  }
  gearCanvas.addEventListener('pointerdown',e=>{
    if(state.playing)return;const screen=pointerPosition(e);state.pointers.set(e.pointerId,screen);gearCanvas.setPointerCapture(e.pointerId);
    if(state.pointers.size===2){beginPinch();return}
    const p=screenToWorld(screen),dist=Math.hypot(p.x-state.anchor.x,p.y-state.anchor.y);state.dragging=true;studio.classList.add('dragging');
    if(dist<=state.radius+8/state.viewScale){state.dragMode='gear';state.userMoved=true;state.dragOffset={x:p.x-state.anchor.x,y:p.y-state.anchor.y}}
    else{state.dragMode='canvas';state.panOrigin=screen;state.panBaseAnchor={...state.anchor};state.panBasePreviousAnchor=state.previousAnchor?{...state.previousAnchor}:null;state.panBaseGrid={...state.gridOffset};state.panDelta={x:0,y:0};studio.classList.add('canvas-panning')}
  });
  gearCanvas.addEventListener('pointermove',e=>{
    const screen=pointerPosition(e);if(state.pointers.has(e.pointerId))state.pointers.set(e.pointerId,screen);
    if(state.pinching&&state.pointers.size>=2){
      const points=[...state.pointers.values()],a=points[0],b=points[1],center={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
      state.viewScale=Math.max(.35,Math.min(3,state.pinchStartScale*distance/state.pinchStartDistance));state.viewOffset={x:center.x-state.pinchWorldFocus.x*state.viewScale,y:center.y-state.pinchWorldFocus.y*state.viewScale};
      const factor=state.viewScale/state.pinchStartScale,tx=state.viewOffset.x-factor*state.pinchStartOffset.x,ty=state.viewOffset.y-factor*state.pinchStartOffset.y;drawCanvas.style.transform=`matrix(${factor},0,0,${factor},${tx},${ty})`;renderGear();return;
    }
    const p=screenToWorld(screen);
    if(!state.dragging){if(!state.playing){const dist=Math.hypot(p.x-state.anchor.x,p.y-state.anchor.y);gearCanvas.style.cursor=dist<=state.radius+8/state.viewScale?'grab':'move'}return}
    if(state.dragMode==='canvas'){
      const screenDx=screen.x-state.panOrigin.x,screenDy=screen.y-state.panOrigin.y,dx=screenDx/state.viewScale,dy=screenDy/state.viewScale;state.panDelta={x:dx,y:dy};state.anchor.x=state.panBaseAnchor.x+dx;state.anchor.y=state.panBaseAnchor.y+dy;
      if(state.panBasePreviousAnchor)state.previousAnchor={x:state.panBasePreviousAnchor.x+dx,y:state.panBasePreviousAnchor.y+dy};
      state.gridOffset={x:state.panBaseGrid.x+screenDx,y:state.panBaseGrid.y+screenDy};studio.style.backgroundPosition=`${state.gridOffset.x}px ${state.gridOffset.y}px`;
      drawCanvas.style.transform=`translate(${screenDx}px,${screenDy}px)`;renderGear();return;
    }
    let x=p.x-state.dragOffset.x,y=p.y-state.dragOffset.y;if(state.previousAnchor&&Math.hypot(x-state.previousAnchor.x,y-state.previousAnchor.y)<18){x=state.previousAnchor.x;y=state.previousAnchor.y}state.anchor.x=x;state.anchor.y=y;state.previousPoint=penPoint();renderGear()
  });
  const endDrag=e=>{
    if(!state.dragging)return;
    if(state.dragMode==='canvas'){
      const {x:dx,y:dy}=state.panDelta;state.strokes.forEach(stroke=>{stroke[0]+=dx;stroke[1]+=dy;stroke[2]+=dx;stroke[3]+=dy});
      if(state.previousPoint){state.previousPoint.x+=dx;state.previousPoint.y+=dy}if(state.lastPoint){state.lastPoint.x+=dx;state.lastPoint.y+=dy}
      drawCanvas.style.transform='';redrawDrawing();
    }else{
      state.previousPoint=penPoint();state.lastPoint={...state.previousPoint};state.userMoved=false;if(state.previousAnchor&&Math.hypot(state.anchor.x-state.previousAnchor.x,state.anchor.y-state.previousAnchor.y)<1)state.previousAnchor=null;
    }
    state.dragging=false;state.dragMode=null;state.panOrigin=null;studio.classList.remove('dragging','canvas-panning');renderGear()
  };
  const endPointer=e=>{
    state.pointers.delete(e.pointerId);
    if(state.pinching){if(state.pointers.size<2){state.pinching=false;drawCanvas.style.transform='';redrawDrawing();renderGear()}if(gearCanvas.hasPointerCapture(e.pointerId))gearCanvas.releasePointerCapture(e.pointerId);return}
    endDrag(e);if(gearCanvas.hasPointerCapture(e.pointerId))gearCanvas.releasePointerCapture(e.pointerId);
  };
  gearCanvas.addEventListener('pointerup',endPointer);gearCanvas.addEventListener('pointercancel',endPointer);
  gearCanvas.addEventListener('wheel',e=>{if(state.playing)return;e.preventDefault();const screen=pointerPosition(e),factor=e.deltaY<0?1.12:.89;applyZoomAt(screen,state.viewScale*factor)},{passive:false});

  document.getElementById('gearPicker').addEventListener('click',e=>{const button=e.target.closest('[data-gear]');if(!button)return;changePattern(()=>state.gear=button.dataset.gear);document.querySelectorAll('.gear-option').forEach(b=>{const active=b===button;b.classList.toggle('active',active);b.setAttribute('aria-checked',active)})});
  holeInput.addEventListener('input',()=>{changePattern(()=>state.hole=Number(holeInput.value));document.getElementById('holeOutput').textContent=`Hole ${state.hole}`});
  widthInput.addEventListener('input',()=>{state.width=Number(widthInput.value);document.getElementById('widthOutput').textContent=`${state.width.toFixed(1)} px`});
  speedInput.addEventListener('input',()=>{state.speed=Number(speedInput.value);document.getElementById('speedOutput').textContent=`${state.speed.toFixed(2).replace(/0$/,'')}×`});
  rainbowInput.addEventListener('change',()=>{state.rainbowInk=rainbowInput.checked;renderGear()});
  radiusInput.addEventListener('input',()=>{
    changePattern(()=>state.radius=Number(radiusInput.value));
    radiusOutput.textContent=`${Math.round(state.radius)} px`;
  });
  stopCompleteInput.addEventListener('change',()=>{state.stopWhenComplete=stopCompleteInput.checked;if(state.stopWhenComplete){state.patternStartTheta=state.theta;state.completed=false}});
  function setColor(color){state.color=color;colorInput.value=color;document.querySelector('.color-well').style.setProperty('--chosen-color',color);document.querySelectorAll('.swatch').forEach(s=>s.classList.toggle('active',s.dataset.color.toLowerCase()===color.toLowerCase()));renderGear()}
  colorInput.addEventListener('input',()=>setColor(colorInput.value));document.getElementById('swatches').addEventListener('click',e=>{const b=e.target.closest('[data-color]');if(b)setColor(b.dataset.color)});
  function togglePlay(){if(!state.playing&&state.completed){state.patternStartTheta=state.theta;state.completed=false}setPlaying(!state.playing)}
  playButton.addEventListener('click',togglePlay);mobilePlayButton.addEventListener('click',togglePlay);
  document.getElementById('restartButton').addEventListener('click',restart);document.getElementById('mobileRestartButton').addEventListener('click',restart);
  document.getElementById('saveButton').addEventListener('click',()=>{
    const out=document.createElement('canvas');
    if(!state.strokes.length){out.width=drawCanvas.width;out.height=drawCanvas.height;const blankCtx=out.getContext('2d');blankCtx.fillStyle='#f7f5f1';blankCtx.fillRect(0,0,out.width,out.height);blankCtx.drawImage(drawCanvas,0,0)}
    else{
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,maxWeight=0;
      state.strokes.forEach(stroke=>{minX=Math.min(minX,stroke[0],stroke[2]);minY=Math.min(minY,stroke[1],stroke[3]);maxX=Math.max(maxX,stroke[0],stroke[2]);maxY=Math.max(maxY,stroke[1],stroke[3]);maxWeight=Math.max(maxWeight,stroke[5])});
      const padding=Math.max(36,maxWeight*6),contentWidth=Math.max(1,maxX-minX+padding*2),contentHeight=Math.max(1,maxY-minY+padding*2);
      const exportScale=Math.min(2,2400/Math.max(contentWidth,contentHeight));
      out.width=Math.max(1,Math.ceil(contentWidth*exportScale));out.height=Math.max(1,Math.ceil(contentHeight*exportScale));
      const ctx=out.getContext('2d');ctx.fillStyle='#f7f5f1';ctx.fillRect(0,0,out.width,out.height);ctx.scale(exportScale,exportScale);ctx.translate(-minX+padding,-minY+padding);ctx.lineCap='round';ctx.lineJoin='round';
      let activeStyle='';state.strokes.forEach(stroke=>{const style=`${stroke[4]}|${stroke[5]}`;if(style!==activeStyle){ctx.strokeStyle=stroke[4];ctx.lineWidth=stroke[5];activeStyle=style}ctx.beginPath();ctx.moveTo(stroke[0],stroke[1]);ctx.lineTo(stroke[2],stroke[3]);ctx.stroke()});
    }
    const link=document.createElement('a');link.download=`orbit-and-ink-${new Date().toISOString().slice(0,10)}.png`;link.href=out.toDataURL('image/png');link.click();
  });
  const panel=document.getElementById('controlPanel'),panelButton=document.getElementById('panelButton');
  function setPanelOpen(open){if(open&&state.playing)setPlaying(false);panel.classList.toggle('open',open);panelButton.classList.toggle('active',open);panelButton.setAttribute('aria-expanded',String(open));panelButton.setAttribute('aria-label',open?'Close drawing controls':'Show drawing controls')}
  panelButton.addEventListener('click',()=>setPanelOpen(!panel.classList.contains('open')));document.getElementById('panelClose').addEventListener('click',()=>setPanelOpen(false));
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&e.target.tagName!=='INPUT'&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePlay()}if(e.key==='Escape')setPanelOpen(false)});
  window.addEventListener('resize',fitCanvas);fitCanvas();setColor(state.color);setPlaying(false);requestAnimationFrame(frame);
})();
