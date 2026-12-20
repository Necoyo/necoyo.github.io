// The only per-vertex asset is optional visibility from the static assembly.
// A failed or outdated bake should never prevent the reward from opening.
export async function loadShading() {
  try {
    const response=await fetch(new URL("./pit-shade.dat?v=27",import.meta.url),
      {signal:AbortSignal.timeout(4000)});
    if(!response.ok)return;
    const stream=response.body.pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return undefined; }
}

const noise=`
  float hash(vec3 p){
    p=fract(p*vec3(.1031,.103,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float patina(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec2 k=vec2(0.,1.);
    return mix(
      mix(mix(hash(i),hash(i+k.yxx),f.x),mix(hash(i+k.xyx),hash(i+k.yyx),f.x),f.y),
      mix(mix(hash(i+k.xxy),hash(i+k.yxy),f.x),mix(hash(i+k.xyy),hash(i+k.yyy),f.x),f.y),f.z);
  }`;

// Break up the enamel in object space so the scratches rotate with the hull.
// Extra wear follows the two lips of the belt, the hatch and the toe caps.
const enamel=`
  vec3 p=vHull;
  float dust=patina(p*14.1);
  float flecks=patina(p*98.);
  float belt=abs(abs(p.y-1.66)-.087);
  float hatch=abs(abs(p.y-2.56)-.066);
  float shoe=abs(length(p.xz)-1.928);
  float lip=1.-smoothstep(.0,.018,min(min(belt,hatch),shoe));
  float scuff=patina(p*43.)*.54+flecks*.46;
  float wear=smoothstep(.815,.871,scuff+.257*lip);
  vec3 brush=vec3(dot(p,vec3(.47,.37,.802)),dot(p,vec3(.77,.64,-.43)),p.z);
  float scrape=patina(brush*vec3(7.,202.,12.));
  wear=max(wear,smoothstep(.79,.92,scrape)*smoothstep(.6,.81,dust));
  diffuseColor.rgb*=.79+.18*dust+.11*flecks-.19*smoothstep(.72,.79,scuff);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.36,.25)*(.55+flecks),wear);
`;

export function finish(T,body,data,armor,lamps) {
  const count=body.children.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0);
  const bytes=data?.length===count ? data : new Uint8Array(count).fill(255);
  let start=0;
  for(const {geometry,material:m} of body.children) {
    const end=start+geometry.attributes.position.count;
    geometry.setAttribute("visibility",new T.BufferAttribute(bytes.subarray(start,end),1,true));
    start=end;
    if(lamps.includes(m))continue;
    const hard=armor.includes(m);
    const original=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+(hard?"-enamel":"-soft");
    m.onBeforeCompile=(s,renderer)=>{
      original.call(m,s,renderer);
      const varyings="varying float vVisibility; varying vec3 vHull;\n";
      s.vertexShader=varyings+"attribute float visibility;\n"+s.vertexShader
        .replace("#include <begin_vertex>",`#include <begin_vertex>
          vHull=position;
          vVisibility=visibility;`);
      let frag=s.fragmentShader;
      if(hard)frag=noise+"\n"+frag
        .replace("#include <color_fragment>","#include <color_fragment>\n"+enamel)
        .replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
           roughnessFactor=clamp(roughnessFactor+.1*(flecks-.5)+.07*(dust-.5)-.08*wear,.15,.65);`)
        .replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
           metalnessFactor=mix(metalnessFactor,.88,wear);`);
      s.fragmentShader=varyings+frag.replace("#include <opaque_fragment>",`
        vec3 refl=reflect(vec3(0.,0.,-1.),normal);
        float highlight=pow(max(0.,dot(refl,normalize(vec3(.54,.51,.69)))),28.);
        float sidebox=pow(max(0.,dot(refl,normalize(vec3(-.84,.52,-.13)))),36.);
        float keyline=pow(max(0.,dot(refl,normalize(vec3(.8,.33,-.43)))),55.);
        float spec=pow(1.-roughnessFactor,3.)*(.25+.75*metalnessFactor);
        outgoingLight+=spec*((highlight*2.7+keyline*5.)*vec3(1.,.73,.46)+sidebox*5.*vec3(.68,.81,1.));
        float openness=pow(clamp(vVisibility,0.,1.),1.56);
        outgoingLight*=mix(vec3(.139,.086,.07),vec3(1.),openness);
        #include <opaque_fragment>`);
    };
  }
}

export function displayBase(T,parent,gloss) {
  // The four balls on the brass stand are part of the display. They sit
  // outside the three chambers that simulate the moving balls.
  const positions=[[-1.42,1.63],[-.424,1.92],[-.004,1.53],[.395,1.62]];
  const colors=[0xf50f1e,0x04cddd,0xffbd02,0xff357d];
  const balls=new T.InstancedMesh(new T.SphereGeometry(.078,24,16),gloss,4);
  const centers=positions.map(([a,r],i)=>{
    const x=r*Math.sin(a),z=r*Math.cos(a);
    balls.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.079,z));
    balls.setColorAt(i,new T.Color(colors[i]));
    return new T.Vector2(x,z);
  });
  parent.add(balls);
  // Satin brass with a brighter rolled edge and a strip of light below it.
  const metal=new T.ShaderMaterial({
    uniforms:{centers:{value:centers},tints:{value:colors.map(c=>new T.Color(c))}},
    vertexShader:`
      varying vec3 vLocal, vNormalView, vView;
      void main(){
        vLocal=position;
        vView=mat3(modelViewMatrix)*position;
        vNormalView=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noise+`
      uniform vec2 centers[4];
      uniform vec3 tints[4];
      varying vec3 vLocal, vNormalView, vView;
      void main(){
        vec3 n=normalize(vNormalView);
        float polished=pow(max(0.,dot(n,normalize(vec3(-.72,.1,.76)))),63.);
        float sweep=pow(max(0.,dot(n,normalize(vec3(.64,.1,.78)))),14.);
        float bands=pow(max(0.,cos(n.x*14.+.9)),10.);
        float brush=patina(vec3(78.*vLocal.y,26.*length(vLocal.xz),vLocal.x*15.));
        float grit=hash(floor(vLocal*470.));
        float rim=smoothstep(.087,.097,abs(vLocal.y));
        float top=step(.8,n.y);
        float gold=.295+.35*sweep+.74*polished+.19*bands+.105*brush+.08*grit;
        float grain=patina(vec3(vLocal.xz*26.,1.));
        float streak=.37*pow(max(0.,cos(vView.x*3.1+.36)),12.)+.22*pow(max(0.,cos(vView.x*6.7+.77)),7.);
        gold=mix(gold,.46+grain*.126+grit*.062+.056*brush+streak+.34*smoothstep(2.02,2.053,length(vLocal.xz)),top);
        vec3 color=mix(vec3(.82,.51,.31),vec3(1.,.845,.58),gold*.85)*gold;
        color+=vec3(.31,.22,.11)*rim*(1.-top);
        color+=vec3(1.,.65,.24)*(1.-smoothstep(.004,.012,abs(vLocal.y+.086)));
        if(top>.5)for(int i=0;i<4;i++){
          vec2 offset=vLocal.xz-centers[i];
          float shadow=1.-smoothstep(.028,.115,length(offset));
          float pool=1.-smoothstep(.065,.236,length(offset));
          color=mix(color,tints[i],.42*pool)*(1.-.84*shadow);
        }
        gl_FragColor=vec4(color,1.);
      }`
  });
  const drum=new T.Mesh(new T.CylinderGeometry(2.055,2.055,.198,128),metal);
  drum.position.y=-.1;
  parent.add(drum);
}

// Two sizes of studio windows plus narrow streaks at grazing incidence.
// A separate cylinder treatment keeps the dispenser highlights vertical.
export function acrylic(T) {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 vN;
      varying vec3 coord;
      void main(){
        vN=normalMatrix*normal;
        coord=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vN;
      varying vec3 coord;
      void main(){
        vec3 n=normalize(vN);
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        vec2 p=r.xy;
        float edge=pow(1.-clamp(n.z,0.,1.),2.);
        float pod=1.-step(.4,length(coord));
        float upper=smoothstep(.09,.67,p.y);
        float box=(1.-smoothstep(.106,.121,abs(abs(p.x)-.783)))*
          (1.-smoothstep(.111,.127,abs(p.y-.52)))*smoothstep(-.05,.17,r.z);
        float strip=(1.-smoothstep(.009,.025,abs(abs(p.x)-.51)))*
          smoothstep(-.39,.51,p.y)*smoothstep(.06,.32,r.z);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.596,.574,.548)))),280.);
        float thin=1.-smoothstep(.004,.017,abs(abs(p.x)-.643));
        float arc=(1.-smoothstep(.008,.025,abs(abs(n.x)-.82+.64*n.y*n.y)))*
          smoothstep(-.67,.43,n.y);
        float rim=1.-smoothstep(.006,.026,abs(n.z-.264));
        float facet=1.-smoothstep(.0012,.0038,abs(abs(coord.y)-.728));
        float glow=pow(max(0.,-n.y),5.);
        float white=.66*box+.20*strip+.88*glint+.47*arc+.31*rim+.119*facet+
          thin*max(.31*pod,upper*.44)*smoothstep(-.02,.16,r.z);
        vec3 tint=mix(vec3(.46,.71,1.),vec3(1.,.72,.45),clamp(.42+.35*n.x+.34*glow,0.,1.));
        tint=mix(tint,vec3(1.,.93,.79),upper*.3);
        float lamp=pod*smoothstep(.05,.21,coord.y);
        tint=mix(tint,vec3(.12,.87,1.),lamp);
        gl_FragColor=vec4(mix(tint,vec3(1.,.992,.96),min(1.,white*1.53)),
          min(1.,.092+upper*.12+edge*.74+glow*.14+lamp*.46+white));
      }`
  });
}

// One instanced quad per lamp, attached to its housing. Depth testing
// lets the silhouette hide the glows on the other side of the machine.
export function lightSpill(T,root,lights) {
  const halo=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 offset;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        offset=uv*2.-1.;
      }`,
    fragmentShader:`
      varying vec2 offset;
      void main(){
        vec2 d=vec2(max(0.,abs(offset.x)-.24)*1.32,offset.y);
        float a=1.-smoothstep(.0,1.,length(d));
        gl_FragColor=vec4(.0,.79,1.,a*a*.61);
      }`
  });
  const panels=new T.InstancedMesh(new T.PlaneGeometry(),halo,lights.length);
  lights.forEach(([parent,x,y,z,w,h],i)=>{
    const mat=new T.Matrix4().makeScale(w+.21,h+.18,1);
    mat.setPosition(x,y,z+.046);
    panels.setMatrixAt(i,mat.premultiply(parent.matrixWorld));
  });
  panels.renderOrder=5;
  root.add(panels);
}
