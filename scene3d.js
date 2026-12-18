// Coordinates are schematic. Facing the operator, +Y is up and +Z is forward.
(()=>{
try{
const T=THREE,canvas=$('machine3d'),scene=new T.Scene(),camera=new T.OrthographicCamera(-3,3,2,-2,.01,45);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const vec=(...p)=>new T.Vector3(...p),pi=Math.PI;
function texture(w,h,paint){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 paint(c.getContext('2d'),w,h);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
// Studio light strips reflected in the curved fittings and brushed panels.
const studio=texture(1024,512,(c,w,h)=>{
 const sky=c.createLinearGradient(0,0,0,h);
 for(const [t,color] of [[0,'#dbe8fe'],[.22,'#ffffff'],[.35,'#96a6be'],[.48,'#42516a'],[.50,'#1b2538'],[.54,'#bbc9db'],[.62,'#f7fbff'],[.77,'#728097'],[1,'#8593ab']])sky.addColorStop(t,color);
 c.fillStyle=sky;c.fillRect(0,0,w,h);
 for(const x of [0,133,273,453,591,720,840,970]){
 c.fillStyle='#f8fcff';c.fillRect(x,74,42,197);c.fillStyle='#495870';c.fillRect(x+46,133,15,178);
 }
});
studio.mapping=T.EquirectangularReflectionMapping;scene.environment=studio;
scene.add(new T.HemisphereLight(0xffffff,0xb0bbd1,.83));
function light(col,intensity,x,y,z){const lamp=new T.DirectionalLight(col,intensity);lamp.position.set(x,y,z);scene.add(lamp)}
light(0xfffbf3,1.85,-3,7,4);light(0xe2f2ff,1.25,5,3,-4);
const material=(color,metalness=.08,roughness=.4,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
const chrome=material(0xe4ecf6,.93,.21),frame=material(0xc0cfdf,.83,.31),gun=material(0x566776,.76,.34),rubber=material(0x172233,.16,.45),ivory=material(0xecebe2,.15,.37),brass=material(0xe9b464,.74,.26),blue=material(0x0f54c7,.25,.29),red=material(0xc93a22,.21,.3),navy=material(0x163966,.48,.33);
// Slight vertical grain and a polished edge, visible on the flat sheet metal.
const brushed=texture(768,512,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,w,h*.15);
 for(const [x,color] of [[0,'#9ca9ba'],[.09,'#f9fbff'],[.26,'#ced9e4'],[.55,'#f6faff'],[.89,'#b5c1d3'],[1,'#f8fcff']])g.addColorStop(x,color);
 c.fillStyle=g;c.fillRect(0,0,w,h);
 for(let y=0;y<h;y++){c.fillStyle='rgba(50,72,90,'+(.038+.037*Math.sin(y*63.3))+')';c.fillRect(0,y,w,1)}
});
frame.map=brushed;frame.metalness=.59;frame.color.set(0xe2eaf5);
const glass=material(0xd9f1f7,.12,.12,{transparent:true,opacity:.09,depthWrite:false,side:T.DoubleSide});
const rim=material(0x5a95aa,.3,.24,{transparent:true,opacity:.66,depthWrite:false});
const liquid=()=>material(0x176fc2,.08,.24,{transparent:true,opacity:.66,depthWrite:false});
const hit=[],geos=new Map();
function mesh(geo,m,x,y,z,parent=scene){const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o}
function geo(key,fn){if(!geos.has(key))geos.set(key,fn());return geos.get(key)}
function box(x,y,z,w,h,d,m=frame,parent){
 const o=mesh(geo('cube',()=>new T.BoxGeometry()),m,x,y,z,parent);o.scale.set(w,h,d);return o
}
function cyl(x,y,z,r,len,axis='y',m=chrome,parent,n=32){
 const o=mesh(geo('c'+n,()=>new T.CylinderGeometry(1,1,1,n)),m,x,y,z,parent);
 o.scale.set(r,len,r);if(axis==='x')o.rotation.z=pi/2;if(axis==='z')o.rotation.x=pi/2;return o
}
function ring(x,y,z,r,s,m,parent){return mesh(geo('t'+r+','+s,()=>new T.TorusGeometry(r,s,10,40)),m,x,y,z,parent)}
function group(x,y,z,parent=scene){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function plate(x,y,z,w,h,txt,bg='#133362',color='white',size=74){
 const map=texture(Math.round(128*w/h),128,(c,W,H)=>{
 c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=color;c.font='bold '+size+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(txt,W/2,68,W*.94)
 });
 return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
function shadow(x,y,z,w,d,amount){
 const map=geo('shadow',()=>texture(128,128,c=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#13253e');g.addColorStop(.5,'#13253e88');g.addColorStop(1,'#13253e00');c.fillStyle=g;c.fillRect(0,0,128,128)}));
 const o=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,opacity:amount,depthWrite:false}),x,y,z);o.rotation.x=-pi/2
}
function pipe(points,r=.044,m=chrome,round=.088,sides=18){
 const curve=new T.CurvePath(),pts=points.map(p=>vec(...p));let from=pts[0];
 for(let i=1;i<pts.length-1;i++){
 const p=pts[i],next=pts[i+1],a=p.clone().lerp(from,Math.min(.48,round/from.distanceTo(p))),b=p.clone().lerp(next,Math.min(.48,round/next.distanceTo(p)));
 curve.add(new T.LineCurve3(from,a));curve.add(new T.QuadraticBezierCurve3(a,p,b));from=b
 }
 curve.add(new T.LineCurve3(from,pts.at(-1)));
 return mesh(new T.TubeGeometry(curve,Math.max(32,Math.ceil(curve.getLength()*45)),r,sides,false),m,0,0,0)
}
function collar(x,y,z,axis='y',r=.065,m=chrome){
 cyl(x,y,z,r,.092,axis,m,scene,8);
 for(const s of [-.053,.053])cyl(x+(axis==='x'?s:0),y+(axis==='y'?s:0),z,r*.9,.013,axis,gun)
}
function bolt(x,y,z,r=.015){cyl(x,y,z,r,.016,'z',chrome,scene,6)}
function clickable(o,id){o.traverse(c=>{if(c.isMesh){c.userData.control=id;hit.push(c)}})}
// Base, casters, uprights and cross rails.
shadow(.18,.001,-.08,6.6,2.65,.33);shadow(0,.002,.07,5.4,1.87,.38);
for(const x of [-2.1,2.1])for(const z of [-.53,.53]){
 box(x,.995,z,.071,1.52,.071);box(x,.301,z,.086,.09,.086,gun);
 cyl(x,.21,z,.048,.11);box(x,.153,z,.104,.063,.123,gun);
 cyl(x,.087,z,.088,.071,'z',rubber);cyl(x,.087,z,.048,.083,'z',chrome);bolt(x,.087,z+.046,.022);shadow(x,.003,z,.51,.38,.72);
}
for(const y of [.28,1.72]){
 for(const x of [-2.1,2.1])box(x,y,0,.08,.084,1.08);
 for(const z of [-.53,.53])box(0,y,z,4.29,.087,.08);
 for(const x of [-2.1,-1.1,.92,2.1])bolt(x,y,.575)
}
box(0,.313,0,4.15,.026,1.02,gun);
for(const x of [-1.12,.8])box(x,1,-.51,.05,1.4,.05);
plate(-1.48,1.717,.576,1.1,.107,'雷 諾 數 實 驗 裝 置','#146b76');
plate(1.75,1.717,.576,.54,.068,'RE • 050','#1d304b');
// Transparent upper tank with metal corner guards and ruled level marks.
// Use the same rim elevation for the overflow inlet and the filled water surface.
const overflow={x:.87,z:-.27,top:2.488,outer:.057,inner:.046,mouth:.12,flare:.115};
const tankFloor=1.865;
function tankLayer(width,depth,height,y,finish){
 // Extrude a rectangle with a circular cutout so neither floor nor water caps the bore.
 const shape=new T.Shape(),w=width/2,d=depth/2;
 shape.moveTo(-w,-d);shape.lineTo(-w,d);shape.lineTo(w,d);shape.lineTo(w,-d);shape.closePath();
 const hole=new T.Path();
 hole.absarc(overflow.x-.29,-overflow.z,overflow.outer,0,2*pi,false);
 shape.holes.push(hole);
 const geometry=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:24});
 geometry.rotateX(-pi/2).translate(0,-height/2,0);
 return mesh(geometry,finish,.29,y,0);
}
tankLayer(3.43,.925,.085,1.809,gun);
for(const s of [-1,1]){
 const x=.29+s*1.68,z=s*.449;
 box(.29,2.217,z,3.39,.77,.013,glass);
 box(x,2.217,0,.014,.77,.91,glass);
 box(x,2.604,0,.055,.042,.935);
 box(.29,2.604,z,3.43,.045,.044);
 box(.29,1.85,z,3.42,.043,.036,chrome);
 for(const side of [-.447,.447]){box(x,2.22,side,.046,.78,.042);box(x-.035*s,2.22,side,.008,.73,.012,rim)}
}
for(let i=0;i<=16;i++)box(1.82,1.9+i*.038,.464,i%4?.04:.09,.006,.004,gun);
const upper=tankLayer(3.29,.875,1,tankFloor,liquid());
// Widen only the water surface's cutout as the level rises along the funnel.
const waterPoints=upper.geometry.attributes.position,waterEdge=[];
for(let i=0;i<waterPoints.count;i++){
 const dx=waterPoints.getX(i)+upper.position.x-overflow.x,dz=waterPoints.getZ(i)-overflow.z;
 if(waterPoints.getY(i)>0&&Math.abs(Math.hypot(dx,dz)-overflow.outer)<.0001)
   waterEdge.push([i,dx/overflow.outer,dz/overflow.outer]);
}
let edgeRadius=overflow.outer;
function fitSurface(height){
 const {x,z,outer,top,mouth,flare}=overflow;
 const radius=outer+(mouth-outer)*T.MathUtils.clamp((height-top+flare)/flare,0,1);
 if(edgeRadius===radius)return;
 edgeRadius=radius;
 for(const [i,nx,nz] of waterEdge){
   waterPoints.setX(i,x-upper.position.x+nx*radius);
   waterPoints.setZ(i,z+nz*radius);
 }
 waterPoints.needsUpdate=true;
}
const lower=box(-.21,.362,0,1.83,1,.796,liquid());
const spillSites=[...[-.9,-.45,0,.48].flatMap(x=>[[x,.459],[x,-.459]]),[-1.14,0],[.72,0]];
const rawSpills=spillSites.map(([x,z])=>{
 const side=Math.abs(x)>1;
 const sheet=box(x,.74,z,side?.012:.085,.72,side?.11:.012,material(0x168be8,.04,.16,{transparent:true,opacity:.82,depthWrite:false}));
 const drops=Array.from({length:3},()=>cyl(x,.5,z,.009,.035,'y',material(0xa9edff,.02,.12,{emissive:0x174f78})));
 return {x,z,sheet,drops};
});
for(const x of [-1.165,.745])box(x,.731,0,.052,.804,.89,glass);
box(-.21,.35,0,1.94,.05,.9,glass);
box(-.21,.735,-.425,1.938,.8,.03,glass);
box(-.21,.72,.425,1.91,.745,.024,glass);
for(const x of [-1.14,.72])box(x,.729,.448,.026,.76,.018,chrome);
for(const y of [.323,1.762])box(0,y,.575,4.245,.009,.009,chrome);
for(const x of [-2.082,2.082])box(x,.998,.569,.009,1.39,.008,chrome);
for(const z of [-.44,.44])box(-.21,1.12,z,1.973,.045,.045,chrome);
for(const x of [-1.17,.75])box(x,1.12,0,.045,.045,.92,chrome);
plate(-.76,1.033,.442,.54,.112,'原 水 儲 槽','#13477c','#fff',81);
box(.55,.743,.447,.14,.642,.024,gun);box(.55,.743,.462,.105,.606,.01,ivory);
const level=box(.55,.44,.47,.094,1,.008,blue);
for(let i=0;i<=10;i++)box(.52,.457+i*.057,.479,i%5?.032:.068,.006,.003,gun);
for(const x of [-1.09,.69])for(const y of [.41,1.04])bolt(x,y,.448);
shadow(-.22,.33,0,2.6,1.42,.59);
// Control cabinet with two needle instruments, switches and lamps.
box(-1.804,2.189,.026,.77,.843,.9,ivory);box(-1.804,2.194,.479,.748,.815,.022,gun);
box(-1.804,2.194,.496,.735,.803,.028,ivory);
for(const x of [-2.12,-1.49])for(const y of [1.84,2.54])bolt(x,y,.515,.012);
const switches={};
for(const [x,id,unit] of [[-1.97,'電源','V'],[-1.64,'馬達','A']]){
 const dial=texture(360,290,(c,w,h)=>{
 c.fillStyle='#fcf8eb';c.fillRect(0,0,w,h);c.strokeStyle='#0f2438';c.lineWidth=4;
 for(let i=0;i<=24;i++){const a=-.85+i*1.7/24;c.beginPath();for(const r of [180,i%4?170:155])c.lineTo(180+r*Math.sin(a),232-r*Math.cos(a));c.stroke()}
 c.fillStyle='#203141';c.font='bold 55px sans-serif';c.fillText(unit,161,150)
 });
 box(x,2.35,.534,.269,.224,.054,rubber);mesh(new T.PlaneGeometry(.24,.194),new T.MeshBasicMaterial({map:dial}),x,2.35,.564);
 const needle=group(x,2.29,.567);box(0,.057,0,.005,.114,.005,red,needle);
 const button=group(x,1.989,.526);cyl(0,0,0,.082,.046,'z',rubber,button);cyl(0,0,.03,.071,.021,'z',chrome,button);
 const knob=cyl(0,0,.066,.058,.063,'z',id==='電源'?red:blue,button);
 box(0,.026,.1,.01,.05,.006,ivory,button);
 const lamp=cyl(0,.129,0,.023,.027,'z',material(0x304559),button);
 clickable(button,id);switches[id]={needle,knob,lamp,button};
 plate(x,1.865,.512,.19,.068,id,'#f3f1e8','#101e2e',100);
}
// Motor, volute, couplings and water lines.
shadow(1.58,.333,0,1.35,1.2,.8);
box(1.6,.375,.02,.68,.08,.85,rubber);
box(1.6,.458,.02,.39,.147,.66,navy);
cyl(1.6,.658,-.105,.243,.615,'z',navy);
for(let i=0;i<18;i++){
 const a=i*pi/9;
 box(1.6+.25*Math.sin(a),.658+.25*Math.cos(a),-.105,.026,.064,.514,navy).rotation.z=-a;
}
box(1.6,.936,-.184,.284,.154,.232,navy);box(1.6,1.013,-.184,.316,.025,.25,gun);
cyl(1.6,.658,.281,.27,.2,'z',gun);cyl(1.6,.658,.392,.248,.04,'z',chrome);
cyl(1.6,.658,.426,.207,.036,'z',navy);ring(1.6,.658,.446,.17,.012,chrome);
const rotor=group(1.6,.658,.45);
for(let i=0;i<8;i++){
 const a=i*pi/4;bolt(1.6+.224*Math.sin(a),.658+.224*Math.cos(a),.42);
 box(.122*Math.sin(a),.122*Math.cos(a),0,.025,.083,.015,gun,rotor).rotation.z=-a
}
cyl(1.6,.658,.47,.095,.096,'z',chrome);
pipe([[.75,.48,.28],[1.27,.48,.28],[1.27,.658,.28],[1.6,.658,.28]],.059);
pipe([[1.6,.66,.284],[1.873,.66,.284],[1.873,1.509,.284],[1.46,1.509,.284],[1.46,1.63,.284],[1.89,1.63,.284],[1.89,1.91,.284]],.052);
pipe([[1.873,1.176,.284],[.469,1.176,.284],[.469,1.019,.284]],.048);
const recircStream=cyl(.469,.8,.284,.022,.1,'y',material(0x168be8,.05,.16,{transparent:true,opacity:.9,depthWrite:false}));
const recircDrops=Array.from({length:4},()=>cyl(.469,0,.284,.009,.026,'y',material(0xa9edff,.02,.12,{emissive:0x174f78})));
function drawRecirculation(t){
 const active=state.motor&&state.tank&&v.V2&&v.V3;
 const surface=.38+.59*reservoirLevel(),fall=Math.max(.012,1.019-surface);
 recircStream.visible=active;recircStream.position.y=surface+fall/2;recircStream.scale.y=fall;
 recircDrops.forEach((drop,i)=>{
   drop.visible=active;
   drop.position.y=1.01-fall*((t*1.8+i/recircDrops.length)%1);
 });
}
pipe([[-.67,1.756,-.21],[-.67,1.368,-.21],[-.67,1.368,.14],[-.67,1.225,.14]],.033,chrome,.051);
const feed=cyl(-.67,0,.14,.024,1,'y',material(0x219de6,.08,.18,{transparent:true,opacity:.85}));
const feedDrops=Array.from({length:5},()=>cyl(-.67,0,.16,.007,.021,'y',material(0xa7ebff)));
function drawInlet(t,surface){
 const height=1.225-surface;
 feed.visible=v.V1;
 feed.position.y=surface+height/2;feed.scale.y=height;
 feedDrops.forEach((drop,i)=>{
   drop.visible=feed.visible;
   const phase=(t*1.6+i/5)%1;
   drop.position.y=1.225-height*phase*phase;
 });
}
function drawRawSpill(t,active,amount){
 rawSpills.forEach(({x,z,sheet,drops})=>{
   sheet.visible=active;sheet.scale.y=.72*(.45+.55*amount);
   drops.forEach((drop,i)=>{
   drop.visible=active;
   const phase=(t*1.7+i/drops.length)%1;
   drop.position.set(x+.012*Math.sin(t*5+i),1.1-.7*phase,z);
 });
 });
}
for(const y of [.91,1.17,1.38])collar(1.873,y,.284,'y',.073);
collar(.81,.48,.28,'x',.085);collar(1.89,1.89,.284);
for(const x of [.68,1.52])collar(x,1.176,.284,'x');
// Continuous hollow alloy standpipe, including the bends leading to the lower tank.
function buildOverflow({x,z,top,outer,inner,mouth,flare}){
 const alloy=material(0xdce3e9,.88,.29);
 const bore=material(0x344252,.68,.43,{side:T.BackSide,envMapIntensity:.28});
 const points=[[x,top-flare,z],[x,1.315,z],[.19,1.315,z],[.19,1.215,z]];
 const wall=pipe(points,outer,alloy,.123,48);
 const {path,tubularSegments,radialSegments}=wall.geometry.parameters;
 mesh(new T.TubeGeometry(path,tubularSegments,inner,radialSegments,false),bore,0,0,0);
 // Two open frustums share the straight pipe's radii at their lower edges.
 const inlet=mouth-(outer-inner),mid=top-flare/2;
 const inside=material(0xb5c2d0,.82,.31,{side:T.BackSide,envMapIntensity:.65});
 mesh(new T.CylinderGeometry(mouth,outer,flare,radialSegments,1,true),alloy,x,mid,z);
 mesh(new T.CylinderGeometry(inlet,inner,flare,radialSegments,1,true),inside,x,mid,z);
 mesh(new T.RingGeometry(inlet,mouth,radialSegments),chrome,x,top,z).rotation.x=-pi/2;
 mesh(new T.RingGeometry(inner,outer,radialSegments),chrome,...points.at(-1)).rotation.x=pi/2;
 ring(x,top-.002,z,mouth-.002,.002,chrome).rotation.x=-pi/2;
 return path;
}
// Flow follows the metal standpipe's centerline. Only the cutaway shows through metal.
const spillPath=buildOverflow(overflow);
const spillRoot=group(0,0,0);
const spillTime={value:0},spillFront={value:0};
function runningWater(uvCode,bands,cutaway=false){
 return new T.ShaderMaterial({
   uniforms:{t:spillTime,front:spillFront},transparent:true,depthWrite:false,
   side:cutaway?T.FrontSide:T.DoubleSide,depthTest:!cutaway,
   vertexShader:`
    varying vec2 coords;
    varying vec3 normalEye;
    void main(){
      coords=uv;
      normalEye=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec2 coords;
    varying vec3 normalEye;
    uniform float t,front;
    void main(){
      ${uvCode}
      if(distanceAlong>front)discard;
      float a=angle*6.283185;
      float phase=along*${bands.toFixed(1)}-t*2.5;
      float shimmer=sin(5.*a+phase*2.2)+.4*sin(13.*a-phase*3.);
      float wave=fract(phase+.075*shimmer);
      float glint=smoothstep(.64,.98,wave)*(.7+.3*sin(3.*a+phase));
      float face=abs(normalize(normalEye).z);
      vec3 water=mix(vec3(.005,.105,.38),vec3(.006,.53,.94),face);
      water+=vec3(.018,.06,.07)*shimmer+vec3(.58,.56,.36)*glint;
      gl_FragColor=vec4(water,opacity);
      #include <colorspace_fragment>
    }`
 });
}
const {x:mouthX,z:mouthZ,top:mouthY,inner:throat,flare:coneHeight,mouth:lipR}=overflow;
// A thin annular film curves over the lip and follows the inside of the funnel.
const profile=[[lipR+.043,.001],[lipR+.022,.004],[lipR,.008],[lipR-.012,.006],
 [lipR-.018,-.002],[lipR-.026,-.017],[.078,-.05],[.057,-.09],[throat-.005,-coneHeight]];
const film=mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64),
 runningWater('float along=coords.y,angle=coords.x+along*.08,distanceAlong=0.1*along,opacity=.8*smoothstep(0.,.23,along);',2.5),
 mouthX,mouthY,mouthZ,spillRoot);
film.renderOrder=6;
const cutPipe=mesh(new T.TubeGeometry(spillPath,128,throat*.87,24,false),
 runningWater('float along=coords.x,angle=coords.y,distanceAlong=.1+.9*along,opacity=.95;',10,true),
 0,0,0,spillRoot);
cutPipe.renderOrder=8;
const outlet=spillPath.getPoint(1);
const jet=mesh(new T.CylinderGeometry(.037,.026,1,28,1,true),
 runningWater('float along=1.-coords.y,angle=coords.x,distanceAlong=1.,opacity=.9;',1.65),
 outlet.x,0,outlet.z,spillRoot);
jet.renderOrder=5;
const foam=new T.MeshBasicMaterial({color:0xe2fcff,transparent:true,opacity:.85,depthWrite:false});
const drops=new T.InstancedMesh(new T.SphereGeometry(.008,6,5),foam,30);
const dropPose=new T.Object3D();
drops.frustumCulled=false;drops.renderOrder=7;spillRoot.add(drops);
const waves=Array.from({length:3},()=>{
 const m=new T.MeshBasicMaterial({color:0xdbfbff,transparent:true,depthWrite:false});
 const ripple=ring(outlet.x,0,outlet.z,.1,.003,m,spillRoot);
 ripple.rotation.x=-pi/2;ripple.renderOrder=6;return ripple;
});
function drawOverflow(dt,surface){
 spillRoot.visible=isOverflowing();
 if(!spillRoot.visible){spillFront.value=0;return}
 spillTime.value+=dt;
 spillFront.value=Math.min(1.1,spillFront.value+dt/1.65);
 cutPipe.visible=view==='overflow';
 const fall=T.MathUtils.clamp((spillFront.value-1)*10,0,1);
 const height=(outlet.y-surface)*fall*fall;
 jet.visible=fall>0;
 jet.scale.y=Math.max(.001,height);jet.position.y=outlet.y-height/2;
 const impact=fall>=1;
 drops.visible=impact;
 waves.forEach((r,i)=>{
   r.visible=impact;
   const f=(spillTime.value*.98+i/3)%1;
   r.position.y=surface+.004;
   r.scale.setScalar(.27+f*1.18);r.material.opacity=(1-f)*.92;
 });
 if(!impact)return;
 for(let i=0;i<drops.count;i++){
   const f=(spillTime.value*(2.1+i%7*.14)+i*.618)%1,a=i*2.4;
   const r=.017+f*(.035+(i%5)*.015);
   dropPose.position.set(outlet.x+Math.sin(a)*r,surface+.006+f*(1-f)*(.09+.035*(i%6)),outlet.z+Math.cos(a)*r);
   dropPose.scale.setScalar(.52+(i%4)*.19);dropPose.updateMatrix();drops.setMatrixAt(i,dropPose.matrix);
 }
 drops.instanceMatrix.needsUpdate=true;
}
// A second camera shows the same inlet from above, with the cutaway hidden.
const detail=$('overflowDetail'),inletCamera=new T.OrthographicCamera(-.19,.19,.19,-.19,.01,1.28);
inletCamera.position.set(mouthX,mouthY+.8,mouthZ+.46);
inletCamera.lookAt(mouthX,mouthY-.032,mouthZ);
function drawDetail(){
 detail.hidden=view!=='overflow';
 if(detail.hidden)return;
 const side=Math.floor(Math.min(width*.315,height*.39,216)),left=width-side-(width<550?10:20),top=width<550?55:75;
 const bottom=height-side-top;
 detail.style.cssText='left:'+left+'px;top:'+top+'px;width:'+side+'px;height:'+side+'px';
 cutPipe.visible=false;
 renderer.setScissorTest(true);
 renderer.setScissor(left,bottom,side,side);renderer.setViewport(left,bottom,side,side);
 renderer.setClearColor(0xdcebf4,1);
 renderer.render(scene,inletCamera);
 renderer.setClearColor(0,0);
 renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
}
// The feed enters the observation tube from the dye reservoir on the right.
const tube=material(0xdffaff,.2,.08,{transparent:true,opacity:.34,depthWrite:false});
cyl(.188,2.174,.122,.089,2.59,'x',tube);
for(const angle of [.84,-1.05])cyl(.188,2.174+.087*Math.sin(angle),.122+.087*Math.cos(angle),.0035,2.59,'x',angle>0?ivory:rim);
for(const x of [-1.105,1.487]){
 cyl(x,2.174,.122,.098,.025,'x',rim);cyl(x,2.174,.122,.092,.01,'x',chrome).material=rim
}
mesh(new T.CylinderGeometry(.143,.089,.14,40,1,true),tube,1.56,2.174,.122).rotation.z=-pi/2;
// The needle passes through a clearance hole in the flow straightener.
const screen=new T.Shape();
screen.moveTo(-.43,-.35);screen.lineTo(.43,-.35);screen.lineTo(.43,.35);screen.lineTo(-.43,.35);screen.closePath();
for(let row=-7;row<=7;row++)for(let col=-9;col<=9;col++){
 const u=.043*col+(row%2)*.01,h=.043*row;
 if(Math.hypot(u+.122,h+.041)<.049)continue;
 const hole=new T.Path();hole.absarc(u,h,.0145,0,2*pi,false);screen.holes.push(hole);
}
const port=new T.Path();port.absarc(-.122,-.041,.026,0,2*pi,false);screen.holes.push(port);
const grid=mesh(new T.ExtrudeGeometry(screen,{depth:.009,bevelEnabled:false,curveSegments:5}),
 material(0x788795,.38,.48,{side:T.DoubleSide}),1.775,2.215,0);
grid.rotation.y=pi/2-.1;
for(const z of [-.427,.427])box(1.78-z*.1,2.215,z,.023,.704,.019,gun);
clickable(grid,'injection');
const nozzle=group(0,0,0);
pipe([[1.927,2.787,.115],[1.927,2.174,.122],[1.824,2.174,.122]],.015,gun,.035);
cyl(1.853,2.174,.122,.026,.038,'x',chrome,nozzle,8);
cyl(1.777,2.174,.122,.012,.122,'x',gun,nozzle);
cyl(1.72,2.174,.122,.018,.022,'x',brass,nozzle,8);
mesh(new T.CylinderGeometry(.006,.014,.041,24,1,true),chrome,1.689,2.174,.122,nozzle).rotation.z=pi/2;
cyl(1.651,2.174,.122,.006,.036,'x',gun,nozzle);
cyl(1.6328,2.174,.122,.004,.001,'x',navy,nozzle);
clickable(nozzle,'injection');
const thread=cyl(1.633,2.174,.122,.004,.145,'x',new T.MeshBasicMaterial({color:0x041b87}));
thread.renderOrder=4;
cyl(1.927,2.76,.115,.056,.19,'y',brass);
cyl(1.927,2.928,.115,.127,.257,'y',glass);
cyl(1.927,2.895,.115,.12,.19,'y',material(0x092587));
for(const y of [2.796,3.058])cyl(1.927,y,.115,.134,.028);
cyl(1.927,3.089,.115,.043,.044,'y',rubber);
const dyeWheel=group(1.927,2.695,.196);
ring(0,0,0,.069,.012,blue,dyeWheel);box(0,0,0,.14,.017,.017,blue,dyeWheel);
clickable(dyeWheel,'染料旋鈕');
// The glass tube meets a tee. Only the upward branch is vented by V7.
const teeX=-1.335,teeY=2.43,teeZ=.122,ventTop=2.948;
pipe([[-1.105,2.174,teeZ],[-1.21,2.174,teeZ],[-1.21,teeY,teeZ],[teeX,teeY,teeZ]],.04,chrome,.055);
cyl(teeX,teeY,teeZ,.054,.156);
cyl(teeX+.035,teeY,teeZ,.052,.076,'x');
for(const y of [teeY-.072,teeY+.072])cyl(teeX,y,teeZ,.06,.023,'y',gun);
cyl(teeX,(teeY+ventTop)/2,teeZ,.04,ventTop-teeY);
cyl(teeX,ventTop-.018,teeZ,.052,.036);
cyl(teeX,ventTop+.001,teeZ,.033,.003,'y',rubber);
// Water goes down behind the return line, then UP through V5 and the meter.
pipe([[teeX,teeY,teeZ],[teeX,.388,teeZ],[-1.68,.388,.244],[-1.68,.5,.244]],.04,chrome,.062);
collar(teeX,1.013,teeZ,'y',.058);
// Show direction on the descending line only when the circuit is flowing.
const flowBand=cyl(teeX,.741,teeZ,.043,.34,'y',navy);
const arrows=Array.from({length:3},()=>{
 const arrow=group(teeX,.73,teeZ+.045);
 for(const side of [-1,1])box(side*.013,0,0,.012,.046,.007,ivory,arrow).rotation.z=-side*.69;
 return arrow;
});
const outletX=-.878;
pipe([[-1.68,1.24,.244],[-1.68,1.342,.244],[outletX,1.342,.244],[outletX,1.245,.244]],.042,chrome,.069);
cyl(outletX,1.246,.244,.048,.033);
const stream=cyl(outletX,1.10,.244,.03,.26,'y',material(0x138be5,.06,.18,{transparent:true,opacity:.82,depthWrite:false}));
const glints=Array.from({length:4},()=>cyl(outletX,0,.244,.01,.024,'y',material(0x92ebff,.1,.16)));
function returnWater(q,t){
 const radius=.034*Math.sqrt(q/maxFlow);
 const fall=1.23-(.38+.59*reservoirLevel());
 stream.position.y=1.23-fall/2;stream.scale.y=fall;
 flowBand.visible=q>0;
 arrows.forEach((arrow,i)=>{
   arrow.visible=q>0;
   arrow.position.y=.877-.272*((t*(.43+q*.085)+i/3)%1);
 });
 stream.visible=q>0;
 stream.scale.x=stream.scale.z=radius;
 glints.forEach((part,i)=>{
   part.visible=q>0;
   part.position.y=1.217-(fall-.023)*((t*(1.4+q*.12)+i/4)%1);
   part.position.z=.244+radius*.82;
   part.scale.x=part.scale.z=radius*.32;
 });
}
for(const y of [.646,1.249])collar(-1.68,y,.244,'y',.091);
cyl(-1.68,.948,.244,.085,.543,'y',tube);
box(-1.68,.95,.289,.114,.523,.012,ivory);
const bob=group(-1.68,.724,.318);
cyl(0,0,0,.028,.036,'y',red,bob);
cyl(0,0,0,.033,.006,'y',rubber,bob);
for(let i=0;i<=24;i++){
 const y=.724+i*.019;
 box(-1.65,y,.337,i%2?.022:.048,.004,.004,rubber);
 if(i%4===0)plate(-1.71,y,.34,.053,.039,String(i/2),'#fafafa','#132f48',106)
}

plate(-1.68,1.263,.343,.163,.056,'L / min');
for(const y of [.65,1.24])cyl(-1.68,y,.244,.104,.04);
const valves={};
function valve(id,x,y,z,axis='x'){
 const hand=id==='V5',g=group(x,y,z);
 cyl(0,0,0,.074,.22,axis,brass,g,8);
 if(!hand)for(const s of [-.124,.124])cyl(axis==='x'?s:0,axis==='y'?s:0,axis==='z'?s:0,.07,.041,axis,chrome,g,8);
 cyl(0,0,.093,.045,.17,'z',brass,g);
 const arm=group(0,0,.175,g);
 if(hand){
 ring(0,0,0,.104,.021,red,arm);
 for(let i=0;i<3;i++)box(0,0,0,.016,.204,.021,red,arm).rotation.z=i*pi/3
 }else{
 if(id==='V2')arm.scale.y=.65;
 if(id==='V7'||id==='V9'||id==='V10')arm.scale.y=.73;
 box(0,-.076,0,.041,.183,.023,chrome,arm);
 box(0,-.174,.004,.058,.181,.032,blue,arm);
 cyl(0,-.26,.004,.029,.032,'z',blue,arm);
 }
 cyl(0,0,.014,.034,.035,'z',chrome,arm,6);
 clickable(g,id);valves[id]=arm
}
valve('V1',-.67,1.368,.008,'z');valve('V2',1.051,.48,.28);
valves.V1.rotation.z=-pi/2;
valve('V3',1.055,1.176,.284);valve('V4',1.66,1.509,.284);
valve('V5',-1.68,.5,.244,'y');valve('V6',-1.165,1.342,.244);
valve('V7',teeX,2.758,teeZ,'y');
valves.V7.rotation.z=-pi/2;
// Gravity drains. V9 discharges inside the reservoir. V10 exits over a floor grate.
const drainX=-.24,drainZ=.205,spoutY=1.235;
cyl(drainX,tankFloor,drainZ,.088,.025,'y',chrome);
cyl(drainX,tankFloor+.013,drainZ,.045,.004,'y',rubber);
pipe([[drainX,tankFloor,drainZ],[drainX,spoutY,drainZ]],.047);
collar(drainX,1.665,drainZ);
cyl(drainX,spoutY,drainZ,.052,.036);
valve('V9',drainX,1.46,drainZ,'y');
valves.V9.rotation.z=-pi/2;
const sewerX=.34,sewerZ=.895,sewerY=.143;
pipe([[-.82,.39,.21],[-.82,.216,.21],[-.82,.216,sewerZ],[sewerX,.216,sewerZ],[sewerX,sewerY,sewerZ]],.042,chrome,.083);
cyl(-.82,.378,.21,.082,.019,'y',chrome);
cyl(-.82,.389,.21,.042,.008,'y',rubber);
collar(-.62,.216,sewerZ,'x',.062);
cyl(sewerX,sewerY,sewerZ,.047,.03);
valve('V10',-.21,.216,sewerZ);
valves.V10.rotation.z=pi;
box(sewerX,.011,sewerZ,.52,.022,.36,gun);
box(sewerX,.023,sewerZ,.46,.009,.306,rubber);
for(let i=-5;i<=5;i++)box(sewerX+i*.04,.029,sewerZ,.017,.012,.3,chrome);
box(sewerX,.031,sewerZ,.47,.015,.013,frame);
plate(sewerX+.485,.056,sewerZ+.1,.39,.089,'下水道','#293c50');
shadow(-.22,.001,.84,1.42,.39,.3);

function drainStream(x,z,y){
 const root=group(x,0,z);
 const water=mesh(new T.CylinderGeometry(.018,.013,1,24,1,true),
   material(0x118fe4,.08,.18,{transparent:true,opacity:.92}),0,0,0,root);
 const shine=new T.MeshBasicMaterial({color:0xc6f7ff});
 const streaks=Array.from({length:5},()=>cyl(0,0,0,.006,.022,'y',shine,root));
 const spray=Array.from({length:14},()=>mesh(geo('spray',()=>new T.SphereGeometry(.009,6,5)),shine,0,0,0,root));
 const ripples=Array.from({length:2},()=>ring(0,0,0,.1,.004,
   new T.MeshBasicMaterial({color:0xc8faff,transparent:true,depthWrite:false}),root));
 for(const o of [...streaks,...spray,...ripples])o.renderOrder=5;
 return (t,head,floor)=>{
   root.visible=head>0;
   if(!root.visible)return;
   const length=y-floor,radius=Math.pow(head,.25);
   water.position.y=y-length*.5;
   water.scale.set(radius,length,radius);
   streaks.forEach((m,i)=>{
     const f=(t*1.7+i/5)%1;
     m.position.set(.006*Math.sin(i*4)*radius,y-length*f*f,(.017-.005*f*f)*radius);
     m.scale.x=m.scale.z=.003*radius;
   });
   spray.forEach((m,i)=>{
     const f=(t*(2.2+i%3*.21)+i*.618)%1,r=(.012+.045*f)*radius;
     m.position.set(Math.sin(i*2.4)*r,floor+.008+f*(1-f)*.18*radius,Math.cos(i*2.4)*r);
     m.scale.setScalar(radius*.54);
   });
   ripples.forEach((m,i)=>{
     const f=(t+i/2)%1;
     m.visible=x===drainX;
     m.position.y=floor+.006;m.rotation.x=-pi/2;
     m.scale.setScalar(.25+f*1.3);m.material.opacity=(1-f)*radius;
   });
 };
}
const returnDrain=drainStream(drainX,drainZ,spoutY),floorDrain=drainStream(sewerX,sewerZ,sewerY);
box(0,.10,.003,.014,.023,.03,ivory,valves.V5);
const bubbles=new T.InstancedMesh(new T.SphereGeometry(.021,10,8),new T.MeshBasicMaterial({color:0xffffff}),18);
scene.add(bubbles);
const dummy=new T.Object3D();
// Sample an advected dye field along the viewing ray through the glass bore.
// Speeds are accelerated for classroom viewing. The numerical Re stays unscaled.
const uniforms=Object.fromEntries(['phase','front','clock','regime','jet','dose'].map(k=>[k,{value:0}]));
const inkMat=new T.ShaderMaterial({
 uniforms,transparent:true,depthWrite:false,
 vertexShader:`
 varying vec3 p;
 varying vec3 sight;
 void main(){
  p=vec3((position.y+1.2935)/2.587,position.x/.083,position.z/.083);
  sight=vec3(0.,0.,1.)*mat3(modelViewMatrix);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 p;
 varying vec3 sight;
 uniform float phase,front,clock,regime,jet,dose;
 float hash(vec2 a){
   vec3 r=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
   r+=dot(r,r.yzx+33.33);
   return fract((r.x+r.y)*r.z);
 }
 float noise(vec2 p){
   vec2 b=floor(p), f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(b),hash(b+vec2(1,0)),f.x),mix(hash(b+vec2(0,1)),hash(b+1.),f.x),f.y);
 }
 void main(){
   float x=p.x;
   if(x>front+.012)discard;
   vec2 dir=normalize(sight.xz+vec2(.0001));
   vec2 n=vec2(dir.y,-dir.x);
   float y=dot(p.yz,n);
   float t=clock;
   float adv=(x-phase)*12.;
   float trans=step(.5,regime);
   float turb=step(1.5,regime);
   float rise=smoothstep(0.,mix(.57,.23,turb),x);
   float mixRate=max(jet,trans)*rise;
   float curl=.31*sin(adv*1.4+t)*sin(adv*.76-t*.42)+.15*sin(adv*2.9+t*.7);
   float lobes=mix(.28,1.,smoothstep(.1,.85,noise(vec2(adv,t*.42))));
   float radius=.068+.042*dose+mixRate*mix(.46*lobes,1.25,turb);
   vec2 pos=vec2(adv,y*1.4);
   float swirl=noise(pos*1.3+vec2(0.,t*.37))-.5;
   float rolls=noise(pos*3.+swirl*3.-vec2(t*.25,0.))-.5;
   float fine=noise(pos*7.+rolls*2.)-.5;
   float center=mixRate*(curl+swirl*.4+rolls*.21+fine*.09)*mix(1.,.35,turb);
   float dist=abs(y-center)/radius;
   float core=exp(-dist*dist*1.8);
   float cloud=exp(-dist*dist*.67)*(.52+swirl*.5+rolls*.35+fine*.17);
   float density=mix(core*1.35,cloud+core*.32,mixRate);
   density*=1.-smoothstep(.82,1.,abs(y));
   density*=1.-smoothstep(front-.009,front+.009,x);
   gl_FragColor=vec4(mix(vec3(.018,.115,.5),vec3(.002,.014,.22),min(1.,density)),clamp(density,0.,.99));
   #include <colorspace_fragment>
 }`
});
const ink=mesh(new T.CylinderGeometry(.083,.083,2.587,56,1,true),inkMat,.1945,2.174,.122);
ink.rotation.z=pi/2;ink.renderOrder=4;bubbles.frustumCulled=false;
let phase=0,front=0,mix=0;
const wave=i=>Math.sin(i*127.1+311.7)*43758.5453%1;
function dye(dt,t){
 const {q,d,re,active}=flowData();
 const jet=T.MathUtils.smoothstep(d,54,78);
 const speed=.12+q*.033+jet*.25;
 phase+=dt*speed;front=active?Math.min(1.09,front+dt*speed):0;
 const reach=Math.min(.146,front*2.587);
 thread.visible=active;
 thread.position.x=1.633-reach/2;
 const thickness=.0035+.0025*d/100;
 thread.scale.set(thickness,reach,thickness);
 const target=active&&re>=2100?1:0;
 mix+=(target-mix)*(1-Math.exp(-dt*(target?.29+d*.004:q?.52:.14)));
 upper.material.color.copy(clearBlue).lerp(darkBlue,mix);
 upper.material.opacity=.37+.36*mix;
 returnWater(q,t);
 bob.position.y=.724+q*.038;dyeWheel.rotation.z=d*.059;
 ink.visible=active;
 if(!active)return;
 uniforms.clock.value=t;uniforms.phase.value=phase;uniforms.front.value=front-.145/2.587;
 uniforms.regime.value=re<2100?0:re<=4000?1:2;
 uniforms.jet.value=jet;uniforms.dose.value=d/100;
}
const clearBlue=new T.Color(0x62c7ee),darkBlue=new T.Color(0x104ab6);
const views={
 all:[0,1.48,0,4.98,3.85,.236,.165],
 pump:[1.24,1,.26,2.35,2.07,.28,.18],
 overflow:[.46,1.72,-.27,4.12,2.34,-.115,.385],
 drain:[-.23,1.22,.30,2.46,3.42,.175,.165],
 sewer:[-.23,.59,.57,2.67,1.98,.20,.29],
 vent:[-.92,2.46,.16,2.13,1.80,.16,.09],
 meter:[-1.33,.904,.26,1.64,1.55,-.08,.135],
 injection:[1.655,2.174,.122,.86,.58,-.255,.115],
 tube:[.199,2.201,.112,3.57,1.19,.008,.055]
};
let view='all',goal=views.all.slice(),params=goal.slice(),zoom=1,width=0,height=0;
let returnView='all';
$('inspect').onclick=()=>setView('injection');
$('backPart').onclick=()=>setView(returnView);
window.setView=name=>{
 if(name==='injection'&&view!=='injection')returnView=view;
 $('partNote').hidden=name!=='injection';
 $('inspect').hidden=!['all','tube'].includes(name)||state.step===drainStep;
 if(name==='drain'&&state.step===drainStep&&!state.upperLevel&&!v.V9&&v.V10)name='sewer';
 view=name;goal=views[name].slice();zoom=1;
 document.querySelectorAll('button[data-view]').forEach(el=>el.classList.toggle('current',el.dataset.view===(name==='sewer'?'drain':name)));
};
document.querySelectorAll('button[data-view]').forEach(el=>el.onclick=()=>setView(el.dataset.view));
$('home').onclick=()=>setView('all');setView('all');
function magnify(k){zoom=T.MathUtils.clamp(zoom*k,.44,1.5)}
document.querySelectorAll('[data-zoom]').forEach(el=>el.onclick=()=>magnify(+el.dataset.zoom));
const offsets={V1:[-1,29],V2:[-41,7],V3:[-48,-9],V4:[48,-14],V5:[-46,0],V6:[25,-29],V7:[38,-16],V9:[39,-18],V10:[-46,-19]};
const markers=Object.entries(valves).map(([id,arm])=>{
 const line=document.createElement('i'),button=document.createElement('button');
 button.dataset.action=id;button.textContent=id;button.title=id==='V7'?'玻璃管排氣閥':id==='V5'?'浮子流量計調流閥':names[id]+'閥';
 $('markers').append(line,button);return {id,arm,line,button}
});
const point=new T.Vector3();
function labels(){
 const compact=width<550;
 for(const {id,arm,button,line} of markers){
 arm.getWorldPosition(point).project(camera);
 const x=(point.x+1)*width/2,y=(1-point.y)*height/2;
 const hide=(view==='drain'&&id!=='V9'&&id!=='V10'||view==='sewer'&&id!=='V10'||(view==='overflow'&&id!=='V7')||view==='injection'||view==='tube'||(view==='vent'&&id!=='V7')||(view==='pump'&&!['V2','V3','V4'].includes(id))||(view==='meter'&&!['V5','V6'].includes(id))||x<4||x>width-4||y<10||y>height-8||Math.cos(params[5])<.25);
 line.hidden=button.hidden=hide;
 if(hide)continue;
 const [dx,dy]=offsets[id],k=compact?.67:1;
 const wheelRadius=.125*height/(2*camera.top);
 const offsetX=id==='V5'&&view==='meter'?-Math.max(k*46,wheelRadius+21):k*dx;
 const X=T.MathUtils.clamp(x+offsetX,20,width-20),Y=T.MathUtils.clamp(y+k*dy,y<70&&x<355?70:18,height-18);
 button.style.left=X+'px';button.style.top=Y+'px';
 line.style.left=x+'px';line.style.top=y+'px';line.style.width=Math.hypot(X-x,Y-y)+'px';line.style.transform='rotate('+Math.atan2(Y-y,X-x)+'rad)';
 }
}
const ray=new T.Raycaster();
function pick(e){
 const r=canvas.getBoundingClientRect();
 ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
 const id=ray.intersectObjects(hit,false)[0]?.object.userData.control;
 if(id==='關閉染料閥'&&(state.step!==resetStep||!opened.has('染料閥')))return;
 return id
}
let drag=null;
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,a:goal[5],b:goal[6],moved:false,
       wheel:canAdjustV5()&&pick(e)==='V5',dyeWheel:pick(e)==='染料旋鈕',
       start:+$('flow').value,dyeStart:+$('dye').value};
};
canvas.onpointermove=e=>{
 if(!drag){
   const id=pick(e);
   canvas.style.cursor=id==='V5'&&canAdjustV5()?'ns-resize':id==='染料旋鈕'?'ew-resize':id?'pointer':'grab';return
 }
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(Math.hypot(dx,dy)>4)drag.moved=true;
 if(drag.moved&&drag.wheel){
   canvas.style.cursor='ns-resize';
   adjustV5(T.MathUtils.clamp(drag.start-dy*maxFlow/180,0,maxFlow));return
 }
 if(drag.moved&&drag.dyeWheel){
   canvas.style.cursor='ew-resize';
   setDye(T.MathUtils.clamp(drag.dyeStart+dx*100/150,0,100));updateFlow();notify(flowHint(),!!values().q&&values().d>60);return
 }
 if(drag.moved){canvas.style.cursor='grabbing';goal[5]=drag.a-dx*.009;goal[6]=T.MathUtils.clamp(drag.b+dy*.006,-.06,1.29)}
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{if(drag&&!drag.moved){const id=pick(e);if(id==='injection')setView(id);else if(id==='染料旋鈕')action('關閉染料閥');else if(id)action(id)}drag=null;canvas.style.cursor='grab'};
canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(e.deltaY*.001))},{passive:false});
let previous=0,last='',until=0,lastLevel=-1;
function draw(ms){
 requestAnimationFrame(draw);
 const t=ms/1000,dt=Math.min(.08,t-previous);
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h||document.hidden)return;
 const sig=[w,h,view,...goal,zoom,state.step,state.power,state.motor,$('dye').value,...Object.values(v),$('markers').hidden].join('/');
 if(last!==sig){last=sig;until=t+1.5}
 if(!state.motor&&!isFilling()&&!isDraining()&&t>until&&lastLevel===reservoirLevel())return;
 if(dt<.016)return;
 previous=t;
 if(width!==w||height!==h){width=w;height=h;renderer.setSize(w,h,false)}
 const rate=1-Math.exp(-dt*10);
 params=params.map((x,i)=>x+(goal[i]-x)*rate);
 const [x,y,z,sx,sy,a,b]=params;
 if(canvas.parentElement.dataset.view!==view)canvas.parentElement.dataset.view=view;
 const H=Math.max(sx*h/w,sy,view==='overflow'?2.35*h/Math.max(1,h-104):view==='injection'?.62*h/Math.max(1,h-165):view==='drain'?2.77*h/Math.max(1,h-116):view==='sewer'?1.48*h/Math.max(1,h-116):view==='all'?(3.21+Math.abs(Math.sin(b))*.91)*h/Math.max(1,h-102):0)*zoom;
 const W=H*w/h;
 camera.left=-W/2;camera.right=W/2;camera.top=H/2;camera.bottom=-H/2;camera.updateProjectionMatrix();
 camera.position.set(x+10*Math.cos(b)*Math.sin(a),y+10*Math.sin(b),z+10*Math.cos(b)*Math.cos(a));
 camera.lookAt(x,y,z);camera.updateMatrixWorld();
 const raw=reservoirLevel(),up=state.upperLevel;
 lastLevel=raw;
 returnDrain(t,v.V9?up:0,.38+raw*.59);
 floorDrain(t,v.V10?raw:0,.033);
 const rawOverflow=state.step===1&&state.tank&&v.V1;
 const rawFill=rawOverflow?.72:raw*.59;
 drawInlet(t,.38+rawFill);
 drawRawSpill(t,rawOverflow,state.spillAmount);
 drawRecirculation(t);
 fitSurface(tankFloor+up*(overflow.top-tankFloor));
 for(const [m,floor,fill] of [[lower,.38,rawFill],[upper,tankFloor,up*(overflow.top-tankFloor)],[level,.457,raw*.456]]){
 m.visible=fill>0;m.scale.y=Math.max(.001,fill);m.position.y=floor+fill/2
 }
 for(const [id,arm] of Object.entries(valves)){
 let angle=v[id]?(id==='V3'?pi/4:pi/2):0;
 if(id==='V1')angle=v.V1?0:-pi/2;
 if(id==='V7')angle=v.V7?-pi:-pi/2;
 if(id==='V9')angle=v.V9?0:-pi/2;
 if(id==='V10')angle=v.V10?pi/2:pi;
 if(id==='V5')angle=pi*2.5*$('flow').value/maxFlow;
 arm.rotation.z+=(angle-arm.rotation.z)*rate
 }
 for(const [id,{button,needle,lamp}] of Object.entries(switches)){
 const on=isOpen(id);needle.rotation.z+=((on?-.49:.76)-needle.rotation.z)*rate;
 button.position.z=on?.512:.526;lamp.material.emissive.setHex(on?0x22ef8b:0)
 }
 if(state.motor)rotor.rotation.z+=dt*3.7;
 bubbles.visible=state.upper&&state.air;
 if(bubbles.visible){
   const travel=progress(state.ventStart,ventMs)*3.64;
   for(let i=0;i<18;i++){
     // Leave the glass at the left elbow, rise through V7, then disappear.
     const x=1.41-i*.142-travel,dist=-1.21-x;
     const wobble=.012*Math.sin(i+t*3);
     let size=.6+Math.abs(wave(i))*.53;
     if(dist<=0)dummy.position.set(x,2.213+wobble,.139);
     else if(dist<.22)dummy.position.set(-1.21+wobble,2.21+dist,teeZ+.042);
     else if(dist<.345)dummy.position.set(-1.21-(dist-.22),teeY,teeZ+.05);
     else{
       const y=teeY+dist-.345;
       dummy.position.set(teeX+wobble,y,y>ventTop?teeZ:teeZ+.044);
       size*=T.MathUtils.clamp((ventTop+.15-y)/.15,0,1);
     }
     dummy.scale.setScalar(size);dummy.updateMatrix();bubbles.setMatrixAt(i,dummy.matrix);
   }
   bubbles.instanceMatrix.needsUpdate=true;
 }
 dye(dt,t);
 lower.material.color.copy(upper.material.color);
 lower.material.opacity=upper.material.opacity;
 drawOverflow(dt,.38+raw*.59);
 renderer.render(scene,camera);drawDetail();if(!$('markers').hidden)labels()
}
requestAnimationFrame(draw)
}catch(e){console.error(e);$('sceneError').hidden=false}
})();
