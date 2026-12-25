
(() => {
'use strict';
// The same outline is used for the vector mark and the beveled glass sculpture.
// Coordinates are in logo space, with the origin at the core's center.
function brandPath(p) {
  p.moveTo(.642,1);
  p.lineTo(.012,1);
  p.bezierCurveTo(-.592,1,-1.06,.559,-1.06,-.018);
  p.bezierCurveTo(-1.06,-.593,-.59,-1,.01,-1);
  p.lineTo(.591,-1);
  p.bezierCurveTo(.887,-1,1.057,-.837,1.057,-.549);
  p.lineTo(1.057,-.03);
  p.bezierCurveTo(1.057,.101,.971,.175,.837,.175);
  p.lineTo(.147,.175);
  p.quadraticCurveTo(.123,.175,.109,.154);
  p.lineTo(-.121,-.191);
  p.quadraticCurveTo(-.145,-.23,-.1,-.23);
  p.lineTo(.582,-.23);
  p.lineTo(.401,-.502);
  p.quadraticCurveTo(.375,-.54,.329,-.54);
  p.lineTo(.01,-.54);
  p.bezierCurveTo(-.321,-.54,-.554,-.328,-.554,-.015);
  p.bezierCurveTo(-.554,.293,-.316,.536,.011,.536);
  p.lineTo(.343,.536);
  p.quadraticCurveTo(.377,.536,.394,.564);
  p.lineTo(.667,.951);
  p.quadraticCurveTo(.7,1,.642,1);
}
function cutGlass(T) {
  const shape = new T.Shape();
  brandPath(shape);
  const outline = shape.getPoints(44);
  outline.pop();
  const n=outline.length, verts=[],norms=[],uvs=[],faces=[];
  const front = T.ShapeUtils.triangulateShape(outline,[]);
  const edge=outline.map((pt,i)=>{
    const right=v=>new T.Vector2(v.y,-v.x).normalize();
    const a=right(pt.clone().sub(outline[(i+n-1)%n]));
    const b=right(outline[(i+1)%n].clone().sub(pt));
    const mid=a.add(b).normalize();
    return {normal:mid, offset:mid.clone().multiplyScalar(1/Math.max(.28,mid.dot(b)))};
  });
  const rows=[];
  const radius=.023;
  for(let i=0;i<=10;i++){
    const t=i*Math.PI/20;
    rows.push([radius*Math.sin(t), .179+radius*Math.cos(t),Math.sin(t),Math.cos(t)]);
  }
  rows.push([radius,.16,1,0],[radius,.09,1,0],[radius,.085,1,0],[radius,.077,1,0],[radius,-.10,1,0],[radius,-.105,1,0],[radius,-.15,1,0]);
  for(let i=10;i>=0;i--){
    const t=i*Math.PI/20;
    rows.push([radius*Math.sin(t),-.179-radius*Math.cos(t),Math.sin(t),-Math.cos(t)]);
  }
  rows.forEach(([offset,z,xy,nz],k)=>{
    outline.forEach((pt,i)=>{
      const b=edge[i], v=pt.clone().addScaledVector(b.offset,offset);
      verts.push(v.x,v.y,z*1.25);
      norms.push(b.normal.x*xy,b.normal.y*xy,nz);
      uvs.push(offset/radius,z);
      const a=k*n+i,c=k*n+(i+1)%n;
      if(k) faces.push(a,c,c-n,a,c-n,a-n);
    });
  });
  const last=(rows.length-1)*n;
  for(const [a,b,c] of front)faces.push(a,b,c,c+last,b+last,a+last);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norms,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(faces);
  return geo;
}
const glassVertex = `
  varying vec3 pos, N, V;
  varying vec2 edge;
  void main(){
    pos=position;
    edge=uv;
    N=normalMatrix*normal;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    V=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;
const glassFragment = `
  varying vec3 pos, N, V;
  varying vec2 edge;
  uniform vec3 uLight, uTint;
  uniform float uPhase;
  float glow(float x,float w){ x/=w; return exp(-x*x); }
  float ramp(float a,float b,float x){return a<b ? smoothstep(a,b,x) : 1.-smoothstep(b,a,x);}
  
  void main(){
    vec2 p=pos.xy;
    vec3 n=normalize(N), eye=normalize(V);
    
    float spec=1.-clamp(dot(n,eye),0.,1.);
    vec3 r=reflect(-eye,n);
    float X=p.x,Y=p.y,Z=edge.y;
    float l=length(p*vec2(.95,1.));
    float a=atan(Y,X);
    
    float wave= uLight.x*.22+.026*sin(uPhase*.5);
    vec3 ice=vec3(.29,.85,1.),blue=vec3(.085,.27,1.),violet=vec3(.35,.15,1.);
    vec3 hue=mix(blue,ice,ramp(.04,1.1,Y-.34*X));
    hue=mix(hue,violet,ramp(.0,1.37,-Y+.53*X));
    // Polished face with long studio reflections and refracted internal contours.
    float key=Y-.60*X+wave;
    float fill=.79+.225*sin(4.*Y-2.6*X+wave)+.16*cos(4.*X+3.*Y);
    vec3 face=hue*fill;
    face+=vec3(.03,.17,.25)*glow(key-.89,.4);
    face+=ice*.27*glow(key-1.03,.14);
    face+=blue*.32*glow(Y+.62*X+.62+wave,.39);
    face+=violet*.41*glow(Y-.44*X+1.3,.21);
    float caustic=length((p+vec2(.098+wave*.28,.035))*vec2(.92,1.));
    float cut=Y+.37+.43*X-wave*.18;
    float back=length((p-vec2(.04,-.035))*vec2(.97,1.));
    float band=Y-.28*X+.16*X*X+wave;
    face+=vec3(.22,.41,.39)*glow(caustic-.951,.051)*ramp(.1,.97,key);
    face+=ice*.23*glow(caustic-.966,.007)*ramp(-.32,.8,key);
    face+=hue*.32*glow(back-.933,.018)*ramp(.2,-.6,Y);
    face+=vec3(.29,.2,.58)*glow(back-.94,.0035)*ramp(.1,-.45,Y);
    face*=1.-.12*ramp(.47,.51,band)*ramp(.97,.5,Y);
    face+=ice*.09*glow(band-.51,.026)*ramp(.38,-.4,X);
    face+=vec3(.18,.24,.49)*ramp(.0,.55,X)*glow(Y-.116,.06);
    face+=vec3(.22,.20,.34)*ramp(-.12,.43,X)*glow(Y+.197,.02);
    face+=vec3(.17,.07,.25)*ramp(-.02,.79,X)*glow(cut,.16);
    // Color bleeding along the inside and outside of the curved stroke.
    float m=1.-ramp(-.22,.02,X);
    float curve=glow(l-.99,.035)+glow(l-.54,.022);
    face+=hue*curve*.42*m;
    face+=vec3(.12,.15,.2)*glow(l-.543,.011)*m;
    face+=vec3(.18,.32,.4)*glow(Y-.98,.021)*ramp(-.35,.04,X);
    face+=vec3(.29,.23,.53)*glow(Y+.985,.029)*ramp(-.3,.05,X);
    face+=vec3(.14,.18,.29)*glow(X-1.04,.025);
    face+=.15*ice*glow(X+.64*Y-.94,.018)*ramp(.5,.62,Y);
    // Layered glass sides. Reflect an abstract strip-light studio in the polished bevel.
    float h=.45*r.x+.62*r.y+.25*r.z;
    float k=r.y-.42*r.x;
    float b=r.y+.74*r.x;
    float rim=glow(k-.59,.15)*.89+glow(h+.47,.053)*.8+glow(b+.16,.11)*.57+
      glow(h-.69,.04)*1.5+glow(b-.9,.2)*.45+glow(k+.14,.038)*.67;
    float layer=glow(Z-.128,.038)*.18+glow(Z-.094,.005)*.38+
      glow(Z+.154,.029)*.44+glow(Z+.159,.005)*.67+glow(Z-.172,.008)*.79+
      glow(Z+.075,.006)*.18;
    vec3 walls=(.095+.47*(.5+.5*sin(31.*Z+.37*a))+.9*layer)*hue*hue;
    walls+=hue*rim*.68 + vec3(.13,.19,.34)*rim*rim;
    walls+=vec3(.14,.23,.39)*layer;
    walls+=hue*.29*glow(spec-.79,.22);
    float e=edge.x;
    vec3 color=mix(face,walls,ramp(.008,.94,e));
    color+=vec3(.48,.64,.81)*glow(e-.23,.25)*ramp(.02,.1,e);
    color+=vec3(.43,.62,.7)*pow(rim,1.9)*sin(e*3.14159);
    color+=hue*glow(e-.93,.055)*.6;
    color+=vec3(.62,.72,.9)*pow(spec,3.5);
    color+=vec3(.07,.12,.21)*glow(Z+.19,.01);
    color+=vec3(.15,.22,.31)*glow(p.y-.174,.008)*ramp(.14,.17,X);
    color+=vec3(.32,.34,.59)*glow(Y+.52,.019)*ramp(.0,.16,X)*ramp(.45,.37,X);
    color+=uTint*pow(max(0.,dot(n,normalize(uLight))),5.)*.19;
    float noise=fract(52.982*fract(dot(floor(p*940.),vec2(.06711056,.00583715))));
    color+=.023*(noise-.5);
    color+=noise*noise*noise*.08*glow(Y+.72,.17);
    color+=vec3(.46,.6,.72)*glow(length((p-vec2(-.84,.61))*vec2(1.,1.)),.1);
    color+=ice*.36*glow(length(p-vec2(.55,.935)),.09);
    color+=vec3(.27,.36,.62)*glow(length(p-vec2(.64,-.93)),.14);
    color+=ice*.23*glow(length(p-vec2(.1,.13)),.069);
    gl_FragColor=vec4(color,1.);
  }`;

const $=(selector,root=document)=>root.querySelector(selector);
const $$=(selector,root=document)=>[...root.querySelectorAll(selector)];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
const touch=()=>innerWidth<768||matchMedia('(pointer:coarse)').matches;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let paused=motion.matches, route='home', animTime=0;
const stage=$('#artboard'), space=$('#space'), sky=$('#stars');
const core=makeStage(THREE);
function makeStage(T){
  const canvas=$('#webgl'), fallback=$('#replica'),dust=$('#dust canvas');
  const front=$('#fore'),behind=$('#behind'),moon=$('#sat'),spark=$('#shine'),bloom=$('#bloom');
  const innerOrbit=$('#fore svg'),outerOrbit=$('#behind svg');
  const world=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.1,60);
  let width=1,height=1,ratio=1,quality=1,renderer,glass,stars;
  let hoverColor=null, prevSize=0, lastColor,skyWidth,skyHeight,tx=0,ty=0,x=0,y=0,dragX=0,dragY=0,drag=null;
  let center,goal,rect,stable=0,slow=0,frames=0,dirty=true,broken=false;
  let num=2846;
  const random=()=>((num=Math.imul(num,1664525)+1013904223>>>0)/4294967296);
  const normal=()=>Math.sqrt(-2*Math.log(.00001+random()))*Math.cos(6.283*random());
  const flight={
    home:    {fov:26,z:6,dx:0,dy:0,glow:1,mesh:1,rings:1,grid:0,rot:0,hue:0x4477ff},
    products:{fov:40,z:9,dx:1,dy:-.4,glow:.24,mesh:0,rings:.07,grid:.44,rot:19,hue:0x649aff},
    about:   {fov:32,z:7,dx:.68,dy:.1,glow:.47,mesh:0,rings:.36,grid:0,rot:-26,hue:0x9a73ff},
    contact: {fov:38,z:8,dx:-.85,dy:.55,glow:.43,mesh:0,rings:.39,grid:.96,rot:42,hue:0x19d5ff}
  };
  const tint=new T.Color(),nextTint=new T.Color();
  const uniforms={
    uPhase:{value:0},uLight:{value:new T.Vector3(-.3,.45,.7)},uTint:{value:new T.Vector3(.13,.32,1)}
  };
  const field={uPhase:{value:0},uTint:{value:tint},uMix:{value:0},uRatio:{value:1}};
  // Static stars and a broad belt of stardust stay cached between resizes.
  function paintSky(){
    sky.width=Math.floor(width*ratio);sky.height=Math.floor(height*ratio);
    const ctx=sky.getContext('2d');ctx.scale(ratio,ratio);
    num=286;
    for(let i=0;i<width*height/(touch()?1720:1250);i++){
      const sx=random()*width,sy=random()*height;
      const power=Math.pow(random(),6),r=.32+power*.93;
      ctx.fillStyle=i%3?'#93beff':'#f1f7ff';
      ctx.globalAlpha=(.23+random()*.66)*(sx<width*.4?.47:.82);
      ctx.beginPath();ctx.arc(sx,sy,r,0,Math.PI*2);ctx.fill();
      if(power>.92){
        ctx.globalAlpha*=.6;ctx.fillRect(sx-.37,sy-3.2,.74,6.4);ctx.fillRect(sx-3.2,sy-.37,6.4,.74);
        const grad=ctx.createRadialGradient(sx,sy,.4,sx,sy,9);
        grad.addColorStop(0,'#6daaffbd');grad.addColorStop(1,'#154aff00');
        ctx.fillStyle=grad;ctx.fillRect(sx-9,sy-9,18,18);
      }
    }
    const res=touch()?1:1.42;
    dust.width=Math.ceil(1760*res);dust.height=Math.ceil(1300*res);
    const d=dust.getContext('2d');d.scale(res,res);d.translate(880,650);
    d.globalCompositeOperation='lighter';d.rotate(-.397);
    const colors=['#649afa','#498aff','#c2ecff','#7a76ff','#5070f8'];
    const count=touch()?8900:22800;
    for(let i=0;i<count;i++){
      const u=random(),a=random()*Math.PI*2;
      const f=normal(),r=normal()*normal();
      let dx=Math.cos(a)*(517+89*f),dy=62+Math.sin(a)*(154+56*f)+r*18;
      if(u<.42){dx=normal()*390;dy=normal()*73+42*Math.sin(dx*.006)+normal()*normal()*48+85}
      if(u>.89){dx=normal()*395;dy=normal()*304}
      const alpha=random()**3*.76+.064;
      const size=.45+random()**9*1.45;
      d.globalAlpha=alpha*Math.max(0,1-(dx/880)**4);
      d.fillStyle=colors[i%5];
      d.fillRect(dx,dy,size,size);
    }
    for(let i=0;i<14;i++){
      d.beginPath();d.ellipse(0,58,489+i*5,153+i*2,.015*normal(),.1+random()*.9,2.9+random()*3);
      d.strokeStyle='#8ebfff';d.globalAlpha=random()*.13;d.lineWidth=random()*.84;d.stroke();
    }
  }
  function populate(){
    if(stars){world.remove(stars);stars.geometry.dispose();stars.material.dispose()}
    let count=touch()?410:1500;
    const geo=new T.BufferGeometry(),pos=[],flat=[];
    for(let i=0;i<count;i++){
      const t=random()*6.283,r=1.92+normal()*.56;
      pos.push(Math.cos(t)*r,-.28+Math.sin(t)*(.71+normal()*.4)+Math.cos(t)*r*.41,random()*2-1);
      flat.push(((i%55)-27)*.175,((i/55|0)-13)*.17,random()*.2);
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('flatPos',new T.Float32BufferAttribute(flat,3));
    stars=new T.Points(geo,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:field,
      vertexShader:`
      attribute vec3 flatPos;
      uniform float uPhase,uMix,uRatio;
      varying float power;
      void main(){
        vec3 p=position;
        float idx=dot(position,vec3(230.,690.,150.));
        p+=vec3(.06*cos(idx+uPhase*.17),.054*sin(idx+uPhase*.22),.08*sin(uPhase*.13+idx));
        p=mix(p,flatPos,uMix);
        power=.38+.3*sin(idx+uPhase*.66);
        gl_PointSize=uRatio*(.8+1.8*power);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader:`
      varying float power;uniform vec3 uTint;
      void main(){
        float a=1.-smoothstep(.14,.5,distance(gl_PointCoord,vec2(.5)));
        gl_FragColor=vec4(mix(uTint,vec3(1.),power*.9),power*a);
      }`
    }));
    stars.frustumCulled=false;world.add(stars);
  }
  // Make the color/vector conversion explicit. THREE.Color has r,g,b rather than x,y,z.
  function applyGlassTint(color){
    uniforms.uTint.value.set(color.r,color.g,color.b).multiplyScalar(.87);
  }
  function useReplica(){
    broken=true;
    dirty=true;
    canvas.hidden=true;
    fallback.hidden=false;
  }
  // Check the actual glass pixels once per context, before hiding the embedded render.
  // A linked shader can still draw black or transparent pixels on a failing GPU.
  function checkGlass(){
    const side=48;
    const target=new T.WebGLRenderTarget(side,side,{depthBuffer:true,stencilBuffer:false});
    const previewCamera=new T.PerspectiveCamera(26,1,.1,60);
    previewCamera.position.z=6;
    const preview=new T.Scene();
    const sample=new T.Mesh(glass.geometry,glass.material);
    sample.rotation.set(.18,-.48,.115,'YXZ');
    preview.add(sample);
    const previous=renderer.getRenderTarget();
    try{
      applyGlassTint(new T.Color(flight.home.hue));
      renderer.setRenderTarget(target);
      renderer.render(preview,previewCamera);
      const rgba=new Uint8Array(side*side*4);
      renderer.readRenderTargetPixels(target,0,0,side,side,rgba);
      let colored=0;
      for(let i=0;i<rgba.length;i+=4){
        if(rgba[i+3]>192 && rgba[i+2]>70 && rgba[i+2]>rgba[i]+18)colored++;
      }
      return colored>side*side*.075;
    }catch{
      return false;
    }finally{
      renderer.setRenderTarget(previous);
      target.dispose();
    }
  }
  function verifyContext(){
    if(!checkGlass()){useReplica();return}
    broken=false;
    canvas.hidden=false;
    dirty=true;
  }
  function init(){
    const flags={alpha:true,antialias:true,powerPreference:'high-performance'};
    const context=canvas.getContext('webgl2',flags)||canvas.getContext('webgl',flags);
    if(!context)return;
    renderer=new T.WebGLRenderer({...flags,canvas,context});
    renderer.setClearColor(0x000000,0);
    glass=new T.Mesh(cutGlass(T),new T.ShaderMaterial({uniforms,vertexShader:glassVertex,fragmentShader:glassFragment}));
    glass.frustumCulled=false;
    world.add(glass);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useReplica()});
    canvas.addEventListener('webglcontextrestored',()=>{skyWidth=skyHeight=0;verifyContext();resize()});
    verifyContext();
  }
  try{init()}catch{renderer=null;useReplica()}
  function dimensions(){
    const f=flight[route],mobile=width<768;
    const state={...f};
    if(route==='home'){
      const scroll=clamp(scrollY/height,0,1);
      state.cx=rect.left+rect.width*.50;
      state.cy=rect.top+rect.height*.5;
      state.size=mobile?Math.min(rect.width*1.15,rect.height*1.44):Math.min(rect.width*1.07,rect.height*1.47,1020);
      state.cy+=mobile?-scrollY+scroll*height*.25:height*.06*scroll;
      state.size*=1-.28*scroll;
      state.dx=scroll*1.5;state.dy=scroll*.68;state.rot=scroll*-52;
      if(mobile && scrollY>height*.58){
        state.cy=mix(state.cy,height*.19,clamp((scrollY/height-.58)*3.3,0,1));
        state.mesh=1-clamp((scroll-.85)*3,0,.34);
      }
    }else{
      state.size=mobile?width*1.35:Math.min(1150,width*.78);
      state.cx=route==='contact'?width*.79:width*.77;
      state.cy=(route==='products'?.42:route==='about'?.22:.5)*height-scrollY*.16;
      state.rot+=scrollY*.052;
    }
    goal=state;dirty=true;
  }
  function resize(){
    width=space.clientWidth;height=space.clientHeight;
    if(!width||!height)return;
    if(route==='home'&&!$('[data-page="home"]').hidden){
      const b=stage.getBoundingClientRect();
      rect={width:b.width,height:b.height,left:b.left,top:stage.offsetTop+$('.hero').offsetTop};
    }
    ratio=Math.min(devicePixelRatio||1,touch()?1.75:2);
    if(skyWidth!==width||skyHeight!==height){
      skyWidth=width;skyHeight=height;
      if(renderer&&!broken){
        renderer.setPixelRatio(Math.max(.95,ratio*quality));renderer.setSize(width,height,false);
        populate();
      }
      paintSky();
    }
    dimensions();
    if(!center){center={...goal};tint.setHex(goal.hue)}
  }
  function setMood(value){
    hoverColor=value;
    dirty=true;

  }
  function frame(dt){
    if(!goal||document.hidden)return;
    if(paused&&!dirty&&!drag)return;
    dirty=false;
    const k=paused?1:1-Math.exp(-dt*7.5);
    for(const name in center)if(name!=='hue'){
      center[name]=Math.abs(goal[name]-center[name])<.0002?goal[name]:mix(center[name],goal[name],k);
    }
    const c=center;
    if(hoverColor)nextTint.set(hoverColor);else nextTint.setHex(goal.hue);
    tint.lerp(nextTint,k);
    x=mix(x,tx,k);y=mix(y,ty,k);
    if(!drag){dragX=mix(dragX,0,k*.37);dragY=mix(dragY,0,k*.37)}
    const t=animTime,mask=c.mesh;
    const cx=c.cx+x*6,cy=c.cy+y*4+Math.sin(t*.78)*4;
    const yaw=-.48+x*.145+Math.sin(t*.51)*.059+dragX, pitch=.18+y*.108+Math.cos(t*.47)*.04+dragY;
    const roll=.115+Math.sin(t*.59)*.028-x*.022;
    const spin=-23+Math.sin(t*.6)*2.6+y*6+c.rot;
    if(!prevSize||Math.abs(goal.size-prevSize)>Math.max(80,prevSize*.25)){
      prevSize=goal.size;
      space.style.setProperty('--size',prevSize+'px');
    }
    const orbitScale=c.size/prevSize;
    const group='translate3d('+(cx-prevSize*.5)+'px,'+(cy-prevSize*.5)+'px,0) scale('+orbitScale+')';
    const color=hoverColor||'#'+goal.hue.toString(16).padStart(6,'0');
    if(color!==lastColor){bloom.style.setProperty('--accent',color);lastColor=color}
    bloom.style.transform='translate3d('+(c.cx-width*.5)+'px,'+(c.cy-height*.5)+'px,0)';
    dust.parentNode.style.transform=behind.style.transform=front.style.transform=group;
    dust.parentNode.style.opacity=c.glow.toFixed(3);
    const rings=c.rings*(hoverColor && route==='products'?2:1);
    behind.style.opacity=front.style.opacity=rings.toFixed(3);
    outerOrbit.style.transform=innerOrbit.style.transform='rotate('+(spin+23)+'deg)';
    const distance=2.18+.28*Math.sin(t*.51)+x*.085;
    const mx=457*Math.cos(distance),my=55+135*Math.sin(distance),rad=spin*Math.PI/180;
    const px=mx*Math.cos(rad)-my*Math.sin(rad),py=mx*Math.sin(rad)+my*Math.cos(rad);
    moon.style.transform='translate3d('+(px/2.8-50)+'%,'+(py/2.2-50)+'%,0) rotate('+spin+'deg)';
    spark.style.transform='translate3d('+((218-x*10)/2.2-50)+'%,'+((-227+8*Math.sin(t*.66)-y*10)/2.2-50)+'%,0) scale('+(.89+Math.sin(t*1.3)*.095)+')';
    spark.style.opacity=mask.toFixed(3);
    if(renderer&&!broken){
      camera.position.set(c.dx,c.dy,c.z);
      camera.lookAt(0,0,0);camera.fov=c.fov;
      const sz=Math.max(1,c.size*.67);
      camera.setViewOffset(sz,sz,sz*.5-cx,sz*.5-cy,width,height);
      glass.rotation.set(pitch,yaw,roll,'YXZ');
      glass.visible=mask>.008;
      glass.scale.setScalar(Math.max(.001,mask));
      uniforms.uPhase.value=t;
      uniforms.uLight.value.set(-.3+x*.47,.45-y*.3,.7);
      applyGlassTint(tint);
      field.uPhase.value=t;field.uRatio.value=renderer.getPixelRatio();field.uMix.value=c.grid;
      stars.rotation.z=c.rot*.014+.017*Math.sin(t*.25);
      stars.position.x=-x*.07;stars.position.y=-y*.06;
      try{renderer.render(world,camera)}catch{useReplica()}
      if(!broken&&!fallback.hidden)fallback.hidden=true;
      // Keep the same scene and lower its drawing resolution if the GPU falls behind.
      if(!paused&&quality>.53&&stable++>65){
        slow+=dt>.024?1:0;
        if(++frames>90){
          if(slow>36&&renderer.getPixelRatio()>.95){
            quality*=.79;
            renderer.setPixelRatio(Math.max(.95,ratio*quality));
          }
          slow=frames=0;
        }
      }
    }
    if(!renderer||broken){
      fallback.style.transform=group;fallback.style.opacity=mask.toFixed(3);
      fallback.firstElementChild.style.transform='rotateX('+((.18-pitch)*.8)+'rad) rotateY('+((yaw+.48)*.8)+'rad) rotateZ('+(.115-roll)+'rad) scale('+(1+.04*x)+')';
    }
  }
  addEventListener('pointermove',e=>{
    if(!touch()&&!paused){tx=e.clientX/width*2-1;ty=e.clientY/height*2-1}
    if(!drag||drag.id!==e.pointerId)return;
    dragX=clamp((e.clientX-drag.x)*.009,-2.7,2.7);
    dragY=clamp((e.clientY-drag.y)*.006,-.84,.84);dirty=true;
  },{passive:true});
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  stage.addEventListener('lostpointercapture',()=>{drag=null;if(paused){dragX=dragY=0;dirty=true}});
  document.documentElement.addEventListener('pointerleave',()=>{tx=ty=0});
  return {frame,resize,measure:dimensions,setMood};
}

// Text and accessibility labels share the same persistent language setting.
const copy={
  uz:{
    home:'Bosh sahifa',products:'Mahsulotlar',about:'Biz haqimizda',contact:'Aloqa',language:'Tilni tanlash',nav:'Asosiy menyu',
    skip:'Asosiy qismga o‘tish',brand:'Empire of Geni bosh sahifasi',city:'Toshkent',place:'Toshkent, UZ',
    lead:'Toshkentda yaratilgan mustaqil texnologiyalar va sun’iy intellekt ekotizimi.',
    explore:'Mahsulotlarni ko‘rish',story:'Hikoyamiz',quick:'Mahsulotlar haqida qisqacha',
    art:'Atrofida yo‘ldosh aylanadigan shisha G harfi. Burish uchun suring.',drag:'Suring',
    approach:'Yondashuvimiz',statement:'G‘oya kundalik hayotdan boshlanadi.',
    mission:'Har kungi yugurishni qanday qilib qiziqarliroq qilish mumkin? Kun davomida pulimiz nimaga sarflandi? Gavjum joyda do‘stlarni qanday topamiz? Biz ilovalarimizni ana shunday savollarga javob izlab yaratamiz.',
    team:'Jamoa bilan tanishish',productsTitle:'<span class="product-heading">Mahsulotlarimiz</span>',
    aboutTitle:'Bizning <span class="geni">jamoamiz</span>',aboutText:'Biz Toshkentda ishlaydigan mustaqil jamoamiz. Yugurish, xarajatlarni kuzatish, do‘stlarni topish va onlayn uchrashuvlar uchun ilovalar yaratamiz.',
    contactTitle:'Biz bilan <span class="geni">bog‘laning.</span>',contactText:'Tez orada bizga yozishingiz va hamjamiyatimizga qo‘shilishingiz mumkin bo‘ladi.',
    channels:['Telegram kanali','Telegram orqali yordam','Instagram','GitHub','Elektron pochta'],
    soon:'Tez orada',notice:['Tez orada Telegram kanalimizga qo‘shilishingiz mumkin.','Tez orada Telegram orqali yordam so‘rashingiz mumkin.','Instagram sahifamiz tez orada ochiladi.','GitHub sahifamiz tez orada ochiladi.','Elektron pochta manzilimiz tez orada e’lon qilinadi.'],
    openMenu:'Menyuni ochish',closeMenu:'Menyuni yopish',close:'Tafsilotlarni yopish',pause:'Animatsiyani to‘xtatish',resume:'Animatsiyani yoqish',
    more:name=>name+' haqida',newTab:'yangi varaqda ochiladi',
    people:[
      ['Bosh direktor va texnik rahbar','Full-stack dasturchi va sun’iy intellekt muhandisi','Dasturlash tajribasi'],
      ['Bosh direktor, rivojlanish va marketing rahbari','Mentor va dasturchi','Ish tajribasi']
    ],
    year:'yil tajriba',pick:name=>name+' uchun rasm tanlash',reset:name=>name+'ning asl rasmini qaytarish',
    uploadHint:'Rasm tanlang yoki shu yerga tashlang. Faqat shu brauzerda saqlanadi.',
    invalid:'12 MB gacha bo‘lgan JPG, PNG, WebP yoki AVIF faylini tanlang.',saved:'Rasm shu brauzerda saqlandi.',temporary:'Rasm faqat shu safar ko‘rinadi.',badImage:'Rasm ochilmadi. Boshqa faylni tanlang.',restored:'Asl rasm qaytarildi.',
    apps:{
      run:['Google Play’dan olish','Yugurib, 100 × 100 metrlik hududlarni egallang.','GeniRun GPS orqali yugurgan yo‘lingizni xaritada belgilaydi. Har bir sektor 100 × 100 metr. Yangi ko‘chalar bo‘ylab yugurib, xaritadagi hududingizni kengaytiring.'],
      spend:['Telegramda ochish','Kundalik xarajatlaringizni Telegramda hisobga oling.','Xarid qilganingizda qancha pul sarflaganingizni GeniSpend botiga yozib boring. Kun oxirida pulingiz nimalarga ketganini ko‘rib chiqing.'],
      map:['Telegramda ochish','Do‘stlaringiz bilan joylashuvingizni ulashing.','Gavjum joyda uchrashmoqchimisiz? Joylashuvingizni real vaqtda ulashing va do‘stlaringiz qayerdaligini bitta xaritada ko‘ring.'],
      meet:['GeniMeet’ni ochish','Onlayn uchrashuv va suhbatlar o‘tkazing.','GeniMeet orqali do‘stlaringiz bilan suhbatlashing yoki jamoangiz bilan onlayn uchrashuv o‘tkazing.']
    }
  },
  en:{
    home:'Home',products:'Our Products',about:'About Us',contact:'Contact',language:'Choose language',nav:'Main navigation',
    skip:'Skip to content',brand:'Empire of Geni home',city:'Tashkent',place:'Tashkent, UZ',
    lead:'An independent tech & AI ecosystem built in Tashkent, Uzbekistan.',explore:'Explore Products',story:'Our Story',quick:'Quick product details',
    art:'A floating glass G with a white satellite in orbit. Drag to turn the sculpture.',drag:'Drag',
    approach:'Our approach',statement:'Ideas start with everyday life.',
    mission:'What would make a daily run more fun? Where did today’s spending go? How do we find friends in a crowd? We build our apps around questions like these.',
    team:'Meet the team',productsTitle:'Our <span class="geni">Products</span>',
    aboutTitle:'Our <span class="geni">team</span>',aboutText:'We’re an independent team based in Tashkent. We build apps for running, tracking expenses, finding friends and meeting online.',
    contactTitle:'Get in <span class="geni">touch.</span>',contactText:'Our community and support channels are coming soon.',
    channels:['Telegram channel','Telegram support','Instagram','GitHub','Email'],soon:'Soon',
    notice:['Our Telegram channel is coming soon.','Telegram support is coming soon.','Our Instagram page is coming soon.','Our GitHub page is coming soon.','Our email address will be available soon.'],
    openMenu:'Open menu',closeMenu:'Close menu',close:'Close details',pause:'Pause motion',resume:'Resume motion',
    more:name=>'About '+name,newTab:'opens in a new tab',
    people:[['CEO & Tech Lead','Full-Stack & AI Engineer','Coding experience'],['CEO & Head of Growth / Marketing','Mentor & Developer','Experience']],
    year:'years',pick:name=>'Choose a photo for '+name,reset:name=>'Restore original photo of '+name,
    uploadHint:'Choose a photo or drop it here. Saved in this browser only.',invalid:'Choose a JPG, PNG, WebP or AVIF up to 12 MB.',saved:'Photo saved in this browser only.',temporary:'Photo added for this session only.',badImage:'Couldn’t open that photo. Try another image.',restored:'Original photo restored.',
    apps:{
      run:['Get on Google Play','Run with GPS to claim 100 × 100 m sectors.','Each GPS sector is a 100 × 100 metre square. Run through your neighbourhood to claim territory and see which blocks you can add to your map.'],
      spend:['Open in Telegram','Track your daily spending in Telegram.','Log each purchase in the GeniSpend bot as you go. At the end of the day, look back at what you spent and where your money went.'],
      map:['Open in Telegram','Share your live location with friends.','Meeting up somewhere busy? Share your location in real time and see where your friends are on the same map.'],
      meet:['Open GeniMeet','Bring everyone together for a conversation.','Use GeniMeet for online meetings and everyday conversations, from quick catch-ups with friends to team discussions.']
    }
  }
};
const homeTitle=document.title;
const homeDescription=document.querySelector('meta[name="description"]').content;
function updateTitle(page){
  document.title=page==='home'?(locale==='en'?'GeniApp — GeniRun, GeniMap, GeniSpend and GeniMeet apps':homeTitle):t[page]+' · Empire of Geni';
}
let locale='uz';
try{if(localStorage.getItem('geni-language')==='en')locale='en'}catch{}
let t=copy[locale];
const products=[
  {id:'run',name:'GeniRun',color:'#5df388',url:'https://play.google.com/store/apps/details?id=com.genirun.app'},
  {id:'spend',name:'GeniSpend',color:'#c392ff',url:'https://t.me/genispend_bot'},
  {id:'map',name:'GeniMap',color:'#7bb7ff',url:'https://t.me/GeniMapBot'},
  {id:'meet',name:'GeniMeet',color:'#a2a2ff',url:'https://genimeet.onrender.com/'}
];
const icon=(id,cls='ico')=>'<svg class="'+cls+'" aria-hidden="true"><use href="#'+id+'"/></svg>';
const art=p=>'<div class="art mark-'+p.id+'" aria-hidden="true"><div class="halo"></div>'+icon(p.id,'product-mark')+'</div>';
const external=p=>'<a class="launch" href="'+p.url+'" target="_blank" rel="noopener noreferrer" aria-label="'+p.name+' · '+t.apps[p.id][0]+' ('+t.newTab+')">'+t.apps[p.id][0]+'</a>';
const details=$('#details'),message=$('#toast');
let opener,timeout;
function notify(text){
  clearTimeout(timeout);
  message.textContent=text;message.classList.add('on');
  timeout=setTimeout(()=>message.classList.remove('on'),2850);
}
function showDetails(p,button){
  opener=button;
  details.style.setProperty('--c',p.color);
  $('#detail-content').innerHTML='<div class="detail-art">'+art(p)+'</div><div class="detail-copy"><h2 id="detail-title">'+p.name+'</h2><p>'+t.apps[p.id][2]+'</p>'+external(p)+'</div>';
  core.setMood(p.color);
  details.showModal();
  document.body.classList.add('locked');lenis.stop();
  details.scrollTop=0;
  if(!paused)gsap.fromTo(details,{opacity:0,y:24,scale:.965},{opacity:1,y:0,scale:1,duration:.42,ease:'power3.out',overwrite:true});
}
details.addEventListener('close',()=>{
  document.body.classList.remove('locked');lenis.start();core.setMood(null);
  if(opener&&opener.offsetParent)opener.focus({preventScroll:true});
});
$('.close').onclick=()=>details.close();
details.addEventListener('click',e=>{
  const b=details.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)details.close();
});
function mood(node,p){
  for(const event of ['pointerenter','focusin'])node.addEventListener(event,()=>{if(!details.open)core.setMood(p.color)});
  for(const event of ['pointerleave','focusout'])node.addEventListener(event,()=>{if(!details.open)core.setMood(null)});
}
for(const p of products){
  const quick=document.createElement('button');
  quick.className='quick';quick.setAttribute('aria-haspopup','dialog');quick.style.setProperty('--c',p.color);
  quick.innerHTML=icon(p.id)+p.name;
  quick.addEventListener('click',()=>showDetails(p,quick));mood(quick,p);
  $('.lineup').append(quick);
  const card=document.createElement('article');
  card.className='tile';card.style.setProperty('--c',p.color);
  card.innerHTML=art(p)+'<h3><button class="open-detail" aria-label="'+t.more(p.name)+'" aria-haspopup="dialog">'+p.name+'<span class="circle more">'+icon('plus')+'</span></button></h3><p>'+t.apps[p.id][1]+'</p>'+external(p);
  const trigger=$('.open-detail',card);
  trigger.onclick=()=>showDetails(p,trigger);
  mood(card,p);$('.bento').append(card);
}
const people=[
  {name:'Abdulloh Mirasqarov',years:2,initials:'AM'},
  {name:'Mutalov Nuriddin',years:4,initials:'MN'}
];
for(const person of people){
  const {name,years,initials}=person;
  const card=document.createElement('article');
  card.className='person';
  card.innerHTML=`
    <div class="portrait">
      <div class="portrait-orbits" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="photo photo-${initials}" role="img" aria-label="${name}"></div>
      <img hidden alt="${name}" class="replacement">
      <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden>
      <div class="photo-tools"><button class="circle remove-photo" hidden>${icon('close')}</button><button class="circle upload">${icon('camera')}</button></div>
    </div>
    <div class="identity">
      <h3>${name}</h3>
      <p class="role"></p>
      <div class="bio"><p class="job"></p><div class="experience"><strong>${years}+</strong><span></span></div></div>
    </div>
    <div class="border-beam" aria-hidden="true"></div>`;
  const frame=$('.portrait',card),input=$('input',card),img=$('img',card),remove=$('.remove-photo',card);
  const key='geni-team-portrait-02-'+initials;
  function setPhoto(src){
    if(src)img.src=src;else img.removeAttribute('src');
    $('.photo',card).style.display=src?'none':'block';
    remove.hidden=img.hidden=!src;
  }
  try{const src=localStorage.getItem(key);if(src&&src.startsWith('data:image/jpeg;base64,'))setPhoto(src)}catch{}
  async function select(file){
    if(!file)return;
    if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type)||file.size>12582912){notify(t.invalid);return}
    const source=URL.createObjectURL(file);
    try{
      const photo=new Image();photo.src=source;await photo.decode();
      const scale=Math.min(1,1450/Math.max(photo.naturalWidth,photo.naturalHeight));
      const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(photo.naturalWidth*scale));cv.height=Math.max(1,Math.round(photo.naturalHeight*scale));
      cv.getContext('2d').drawImage(photo,0,0,cv.width,cv.height);
      const saved=cv.toDataURL('image/jpeg',.92);
      setPhoto(saved);
      try{localStorage.setItem(key,saved);notify(t.saved)}catch{notify(t.temporary)}
    }catch{notify(t.badImage)}finally{URL.revokeObjectURL(source)}
  }
  $('.upload',card).onclick=()=>input.click();
  input.onchange=()=>{select(input.files[0]);input.value=''};
  remove.onclick=()=>{setPhoto(null);try{localStorage.removeItem(key)}catch{}$('.upload',card).focus();notify(t.restored)};
  frame.ondragover=e=>{e.preventDefault();frame.classList.add('hover')};
  frame.ondragleave=()=>frame.classList.remove('hover');
  frame.ondrop=e=>{e.preventDefault();frame.classList.remove('hover');select(e.dataTransfer.files[0])};
  $('.team').append(card);
}
const channels=[
  ['Telegram channel','<path d="M21 3 2 11l7 2 3 7 3-4 4 2 2-15ZM9 13l7-5-4 7 3 1"/>'],
  ['Telegram support','<path d="M4 13v-2a8 8 0 0 1 16 0v6q0 4-6 4h-2"/><rect x="3" y="11" width="4" height="7" rx="2"/><rect x="17" y="11" width="4" height="7" rx="2"/>'],
  ['Instagram','<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>'],
  ['GitHub','<path d="M9 21v-3c-4 1-4-2-6-3M15 21v-2.5c0-1-.4-2-1-2.5 3-.4 6-1 6-6 0-1.5-.7-3-1.5-3.5.3-1 .3-2.4-.3-3.5-1.3 0-3 .6-4 1.4a10 10 0 0 0-4.4 0C8.5 3.5 7 3 5.7 3a6 6 0 0 0-.3 3.5A4.7 4.7 0 0 0 4 10c0 5 3 5.6 6 6-.7.5-1 1-1 2"/>'],
  ['Email','<rect x="2.5" y="5" rx="2" width="19" height="14"/><path d="m3 6 9 7 9-7"/>']
];
for(const [i,[,path]] of channels.entries()){
  const b=document.createElement('button');b.className='channel';
  b.innerHTML='<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true">'+path+'</svg><span></span><small></small>';
  b.onclick=()=>notify(t.notice[i]);
  $('.channel-list').append(b);
}
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Tashkent',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
function updateTime(){$$('.clock').forEach(n=>{n.textContent=clock.format(new Date())})}
updateTime();setInterval(updateTime,1000);$('#year').textContent=new Date().getFullYear();
// Scroll orchestration and in-page routing
gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);
const lenis=new Lenis({lerp:.105,smoothWheel:!paused,anchors:false,allowNestedScroll:true});
lenis.on('scroll',ScrollTrigger.update);
history.scrollRestoration='manual';
const views=$$('[data-page]'),links=$$('#nav a'),menu=$('#menu');
const view=name=>views.find(v=>v.dataset.page===name);
const getRoute=()=>view(location.hash.slice(1))?location.hash.slice(1):'home';
function drawer(open){
  document.body.classList.toggle('menu-open',open);
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?t.closeMenu:t.openMenu);
  if(open){
    lenis.stop();
    requestAnimationFrame(()=>links.find(a=>a.hasAttribute('aria-current')).focus({preventScroll:true}));
  }else if(!details.open)lenis.start();
}
menu.onclick=()=>drawer(!document.body.classList.contains('menu-open'));
$('.veil').onclick=()=>drawer(false);
document.addEventListener('keydown',e=>{
  if(!document.body.classList.contains('menu-open'))return;
  if(e.key==='Escape'){drawer(false);menu.focus()}
  if(e.key==='Tab'){
    const items=[menu,...links,...$$('[data-lang]')];
    const i=items.indexOf(document.activeElement);
    e.preventDefault();items[(i+(e.shiftKey?-1:1)+items.length)%items.length].focus();
  }
});
let revision=0,outTween,entrance,sceneScroll;
function clearTweens(){
  if(outTween)outTween.kill();
  if(entrance)entrance.revert();
  if(sceneScroll){sceneScroll.scrollTrigger?.kill();sceneScroll.revert();sceneScroll=null}
}
function routeTo(name,initial=false){
  drawer(false);
  if(details.open)details.close();
  core.setMood(null);
  const job=++revision;
  const old=view(route),next=view(name);
  clearTweens();
  const inView=()=>{
    if(job!==revision)return;
    route=name;
    views.forEach(v=>{v.hidden=v!==next;gsap.set(v,{clearProps:'opacity,filter,transform'})});
    document.body.dataset.world=name;
    updateTitle(name);
    links.forEach(a=>{if(a.hash==='#'+name)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    lenis.scrollTo(0,{immediate:true,force:true});window.scrollTo(0,0);
    if(!initial)$('#main').focus({preventScroll:true});
    core.resize();
    if(!paused){
      entrance=gsap.timeline({defaults:{ease:'power3.out'},delay:initial?.36:0});
      if(!initial)entrance.from(next,{opacity:0,y:26,filter:'blur(10px)',duration:.56,clearProps:'opacity,filter,transform'},0);
      if(name==='home'){
        entrance.from($$('.line>span',next),{yPercent:112,duration:.91,ease:'power4.out',stagger:.072,clearProps:'transform'},0);
        const words=$('[data-reveal]',next);
        sceneScroll=gsap.fromTo(words,{y:50,opacity:.01},{y:0,opacity:1,ease:'none',scrollTrigger:{trigger:words,start:'top 95%',end:'top 69%',scrub:true}});
      }
      entrance.from($$('[data-intro],.tile,.person',next),{y:19,opacity:0,duration:.63,stagger:.068,clearProps:'opacity,transform'},name==='home'?.21:.045);
    }
    lenis.resize();ScrollTrigger.refresh();
  };
  if(initial||paused||old===next)inView();
  else outTween=gsap.to(old,{opacity:0,y:-24,filter:'blur(10px)',duration:.254,ease:'power2.in',onComplete:inView});
}
for(const a of $$('a[href^="#"]'))a.addEventListener('click',e=>{
  if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return;
  e.preventDefault();
  const name=a.hash.slice(1);
  if(name==='main'){$('#main').focus();return}
  if(location.hash===a.hash||(!location.hash&&name==='home'&&route===name)){
    drawer(false);lenis.scrollTo(0,{immediate:paused,force:true});
    if(getRoute()!==route)routeTo(getRoute());
  }else location.hash=a.hash;
});
addEventListener('hashchange',()=>routeTo(getRoute()));
function onScroll(){
  $('header').classList.toggle('scrolled',scrollY>20);
  core.measure();
}
addEventListener('scroll',onScroll,{passive:true});
let handle;
addEventListener('resize',()=>{
  if(innerWidth>767&&document.body.classList.contains('menu-open'))drawer(false);
  clearTimeout(handle);handle=setTimeout(()=>{core.resize();lenis.resize();ScrollTrigger.refresh()},115);
});
// Pointer feedback only augments the visible, keyboard-operable controls.
for(const el of $$('[data-magnet],.person,.tile')){
  const magnetic=el.hasAttribute('data-magnet');
  const reset=()=>{gsap.to(el,{x:0,y:0,rotateX:0,rotateY:0,duration:.56,ease:'power3.out',overwrite:'auto'})};
  el.onpointermove=e=>{
    if(touch()||paused)return;
    const b=el.getBoundingClientRect(),u=(e.clientX-b.left)/b.width,v=(e.clientY-b.top)/b.height;
    el.style.setProperty('--mx',u*100+'%');el.style.setProperty('--my',v*100+'%');
    const target=magnetic?{x:(u-.5)*10,y:(v-.5)*8}:{rotateX:(.5-v)*7,rotateY:(u-.5)*8};
    gsap.to(el,{...target,ease:'power2.out',duration:.38,overwrite:'auto'});
  };
  el.onpointerleave=reset;
}
const pointer=$('#pointer');
const trackX=gsap.quickTo(pointer,'x',{duration:.17,ease:'power2.out'}),trackY=gsap.quickTo(pointer,'y',{duration:.17,ease:'power2.out'});
gsap.set(pointer,{xPercent:-50,yPercent:-50});
stage.addEventListener('pointerenter',e=>{
  if(touch()||paused)return;
  gsap.set(pointer,{x:e.clientX,y:e.clientY});
  stage.style.cursor='none';gsap.to(pointer,{opacity:1,duration:.25});
});
stage.addEventListener('pointermove',e=>{if(!touch()&&!paused){trackX(e.clientX);trackY(e.clientY)}});
function hidePointer(){stage.style.cursor='';gsap.to(pointer,{opacity:0,duration:.15})}
stage.addEventListener('pointerleave',hidePointer);
stage.addEventListener('pointerdown',hidePointer);
addEventListener('hashchange',hidePointer);
function updateMotion(){
  document.documentElement.classList.toggle('paused',paused);
  $('#motion').textContent=paused?t.resume:t.pause;
  $('#motion').setAttribute('aria-pressed',String(paused));
  lenis.options.smoothWheel=!paused;
  if(paused){hidePointer();entrance?.progress(1);sceneScroll?.scrollTrigger?.kill();sceneScroll?.revert();sceneScroll=null}
  core.resize();
}
$('#motion').onclick=()=>{paused=!paused;updateMotion()};
motion.addEventListener('change',e=>{paused=e.matches;updateMotion()});
// Keep the current view, its scroll position and the same 3D stage across language changes.
function localize(code){
  locale=code;t=copy[code];
  document.documentElement.lang=code;
  updateTitle(route);
  $('meta[name="description"]').content=code==='uz'?homeDescription:'Discover Empire of Geni apps built in Tashkent for running, sharing your location with friends, tracking expenses and meeting online.';
  $('#replica img').alt=code==='uz'?'Empire of Geni logotipi — ko‘k va binafsha rangli shisha G harfi':'Empire of Geni logo, a blue and violet glass G';
  for(const node of $$('[data-t]'))node.textContent=t[node.dataset.t];
  for(const node of $$('[data-rich]'))node.innerHTML=t[node.dataset.rich];
  for(const node of $$('[data-label]'))node.setAttribute('aria-label',t[node.dataset.label]);
  for(const btn of $$('[data-lang]'))btn.setAttribute('aria-pressed',String(btn.dataset.lang===code));
  $('#motion').textContent=paused?t.resume:t.pause;
  menu.setAttribute('aria-label',document.body.classList.contains('menu-open')?t.closeMenu:t.openMenu);
  $$('.tile').forEach((card,i)=>{
    const p=products[i];
    $('p',card).textContent=t.apps[p.id][1];
    $('.open-detail',card).setAttribute('aria-label',t.more(p.name));
    $('.launch',card).outerHTML=external(p);
  });
  $$('.person').forEach((card,i)=>{
    const person=people[i];
    const [role,job,level]=t.people[i];
    $('.role',card).textContent=role;
    $('.job',card).textContent=job;
    $('.experience span',card).textContent=t.year;
    $('.experience',card).setAttribute('aria-label',level+' — '+person.years+'+ '+t.year);
    $('.experience',card).title=level;
    $('.upload',card).setAttribute('aria-label',t.pick(person.name));
    $('.upload',card).title=t.uploadHint;
    $('.remove-photo',card).setAttribute('aria-label',t.reset(person.name));
    $('.remove-photo',card).title=t.reset(person.name);
  });
  $$('.channel').forEach((btn,i)=>{
    $('span',btn).textContent=t.channels[i];$('small',btn).textContent=t.soon;
  });
  clearTimeout(timeout);message.classList.remove('on');message.textContent='';
}
for(const btn of $$('[data-lang]')){
  btn.addEventListener('click',()=>{
    if(locale===btn.dataset.lang)return;
    localize(btn.dataset.lang);
    try{localStorage.setItem('geni-language',locale)}catch{}
    lenis.resize();core.resize();ScrollTrigger.refresh();
  });
}
localize(locale);
routeTo(getRoute(),true);updateMotion();
document.fonts.ready.then(()=>{core.resize();ScrollTrigger.refresh()});
gsap.ticker.add((seconds,delta)=>{
  const dt=Math.min(delta/1000,.066);
  if(!paused)animTime+=dt;
  lenis.raf(seconds*1000);
  core.frame(dt);
});

})();
