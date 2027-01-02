// Starts the renderer, then the game.
// The picture is drawn by three's WebGPURenderer: on WebGPU where the browser has it, otherwise on WebGL 2, from the same shaders.
// The rest of the game is plain scripts in one global scope, written against the names in `THREE`; this file provides those names on
// top of the present three, and then loads every <script type="game" src="..."> of the page in order.
// Address switches: #gl forces WebGL 2. Before loading, a test page may set window.GPU0={gl:true,plain:true,trackTimestamp:true} (plain: no compute, as on old phones).
import * as THREE0 from 'three/webgpu';
const THREE = (window.THREE = { ...THREE0 }),
  TSL = (window.TSL = THREE0.TSL),
  SL = (window.SL = window.makeSL(THREE, TSL));
const GPU = (window.GPU = { ready: false, backend: '', errors: [], lost: null, direct: false }); // direct: drawn straight to the screen, without the film pass

/* ---------- lights keep the numbers they have always had ---------- */
// Lamps are measured without the factor pi that newer versions of the library expect.
const LIN = THREE.LinearSRGBColorSpace;
THREE.sRGBEncoding = 3001;
THREE.LinearEncoding = 3000;
Object.defineProperty(THREE.Texture.prototype, 'encoding', {
  get() {
    return this.colorSpace === THREE.SRGBColorSpace ? 3001 : 3000;
  },
  set(v) {
    this.colorSpace = v === 3001 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  },
});
{
  const P = THREE.AnalyticLightNode.prototype,
    u = P.update;
  P.update = function (f) {
    u.call(this, f);
    this.color.multiplyScalar(Math.PI);
  };
  const h = THREE.HemisphereLightNode.prototype,
    v = h.update;
  h.update = function (f) {
    v.call(this, f);
    this.groundColorNode.value.multiplyScalar(Math.PI);
  };
  // the glow of the sky's two halves has no highlight of its own
  h.setup = function (b) {
    const w = TSL.normalWorld.dot(this.lightDirectionNode).mul(0.5).add(0.5);
    b.context.irradiance.addAssign(TSL.mix(this.groundColorNode, this.colorNode, w));
  };
  // a lamp fades to nothing at its stated reach
  THREE.PointLightNode.prototype.setupDirect = function (b) {
    const L = this.getLightVector(b).toVar(),
      k = L.length().div(this.cutoffDistanceNode).oneMinus().clamp(0, 1).pow(this.decayExponentNode);
    return { lightDirection: L.normalize(), lightColor: this.colorNode.mul(k) };
  };
}
// All callers rewrite a contiguous prefix. Several simulation steps may
// happen before the same mesh is drawn. Only the last prefix is visible.
function updatePrefix(attribute, count) {
  attribute.clearUpdateRanges();
  if (!count) return;
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}
GPU.updatePrefix = updatePrefix;
GPU.instances = (mesh, count) => {
  mesh.count = count;
  mesh.visible = count > 0;
  updatePrefix(mesh.instanceMatrix, count);
};
TSL.materialEnvIntensity.onObjectUpdate(({ material: m }) => m.envMapIntensity ?? 1);

/* ---------- materials ---------- */
// The pieces a material is made of. A material's onBeforeCompile may replace any `#include <...>` below, as look.js and world.js do.
const CH = (THREE.ShaderChunk = {
  common: '',
  uv_vertex: 'vUv=uv;',
  beginnormal_vertex: 'vec3 objectNormal=normal;',
  defaultnormal_vertex:
    '#ifdef USE_INSTANCING\n { mat3 im=mat3(instanceMatrix); objectNormal=im*(objectNormal/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]))); }\n#endif\n vNormal=normalize(normalMatrix*objectNormal);',
  color_vertex:
    '#ifdef USE_COLOR\n vColor=color.xyz;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vColor=instanceColor;\n#ifdef USE_COLOR\n vColor*=color.xyz;\n#endif\n#endif',
  begin_vertex: 'vec3 transformed=position;',
  project_vertex: '#ifdef USE_INSTANCING\n transformed=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif',
  map_fragment: '#ifdef USE_MAP\n diffuseColor*=texture2D(map,vUv);\n#endif',
  color_fragment: '#ifdef USE_VCOLOR\n diffuseColor.rgb*=vColor;\n#endif',
  alphatest_fragment: '#ifdef USE_ALPHATEST\n if(diffuseColor.a<alphaTest) discard;\n#endif',
  roughnessmap_fragment:
    'float roughnessFactor=roughness;\n#ifdef USE_ROUGHNESSMAP\n roughnessFactor*=texture2D(roughnessMap,vUv).g;\n#endif',
  metalnessmap_fragment:
    'float metalnessFactor=metalness;\n#ifdef USE_METALNESSMAP\n metalnessFactor*=texture2D(metalnessMap,vUv).b;\n#endif',
  normal_fragment_begin:
    'vec3 normal=normalize(vNormal);\n#ifdef DOUBLE_SIDED\n normal*=gl_FrontFacing?1.:-1.;\n#endif',
  normal_fragment_maps: `#ifdef USE_NORMALMAP
 { vec3 mN=texture2D(normalMap,vUv).xyz*2.-1.; vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vUv),s1=dFdy(vUv); vec3 N=normal,p1=cross(q1,N),p0=cross(N,q0),T=p1*s0.x+p0*s1.x,B=p1*s0.y+p0*s1.y; float de=max(dot(T,T),dot(B,B)); float sc=de==0.?0.:(gl_FrontFacing?1.:-1.)*inversesqrt(max(de,1e-20)); normal=normalize(T*(mN.x*sc)+B*(mN.y*sc)+N*mN.z); }
#endif
#ifdef USE_BUMPMAP
 { vec2 dx=dFdx(vUv),dy=dFdy(vUv); float h0=texture2D(bumpMap,vUv).x; vec2 dh=vec2(texture2D(bumpMap,vUv+dx).x-h0,texture2D(bumpMap,vUv+dy).x-h0)*bumpScale; vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx); float fd=dot(sx,R1)*(gl_FrontFacing?1.:-1.); normal=normalize(abs(fd)*normal-sign(fd)*(dh.x*R1+dh.y*R2)); }
#endif`,
  map_particle_fragment: '',
  output_fragment: '',
  lights_fragment_end: '',
  tonemapping_pars_fragment:
    'uniform float toneMappingExposure;\nvec3 CustomToneMapping( vec3 color ) { return color; }\nvec3 toneMapping(vec3 c){ return CustomToneMapping(c); }',
  tonemapping_fragment: '#ifdef TONE_MAPPING\n gl_FragColor.rgb=toneMapping(gl_FragColor.rgb);\n#endif',
  encodings_pars_fragment:
    'vec4 linearToOutputTexel(vec4 v){\n#ifdef DIRECT\n vec3 a=max(v.rgb,vec3(0.)); return vec4(mix(pow(a,vec3(.41666))*1.055-.055,a*12.92,vec3(a.r<=.0031308?1.:0.,a.g<=.0031308?1.:0.,a.b<=.0031308?1.:0.)),v.a);\n#else\n return v;\n#endif\n}',
  encodings_fragment: 'gl_FragColor=linearToOutputTexel(gl_FragColor);',
  fog_pars_vertex: '',
  fog_vertex: '',
  fog_pars_fragment: '',
  fog_fragment: '',
});
THREE.ShaderLib = {};
for (const k of ['basic', 'lambert', 'phong', 'standard', 'points', 'sprite'])
  THREE.ShaderLib[k] = { uniforms: { fogColor: { value: null } } };
const expo = {
  get value() {
    return renderer.toneMappingExposure;
  },
};
// light.js supplies the reusable probe, shadow and haze functions. These are
// the inputs to the standard physical light model after the material's own
// normal and surface patches have run. The sun and lens effects share one sky.
CH.field_light = `
#if defined(USE_FOG) && !defined(LG_OWN)
  lgW=cameraPosition+vHz;
  vec3 lgN=normalize(normal*mat3(viewMatrix));
  vec4 lgS=vLs;
  float lgAo=1.;
  #ifdef LG_GROUND
    vec4 lgGround=texture2D(lgG,(lgW.xz-lgO.xy)*lgO.z);
    lgS.w=lgGround.r;
    lgS.x=min(lgS.x,lgGround.g*1.1);
  #endif
  #ifdef LG_MAN
    lgAo=mix(.34,1.,smoothstep(-.1,1.5,vLb.w));
  #endif
  #if LGQ>0
    lgSh=lgSun(lgW,lgN,lgS.w);
  #else
    lgSh=lgS.w;
  #endif
  lgSh*=vCl;
  #ifdef LG_GROUND
    lgSh*=smoothstep(0.,.14,dot(normalize(vNn),hzD));
  #endif
  vec3 lgI=slSun*lgSh;
  float lgL0=dot(lgN,hzD);
  vec3 lgView=normalize(vHz);
  vec3 lgExtra=vec3(0.);
  #ifdef LG_LEAF
    float lgVd=dot(lgView,hzD);
    lgExtra+=diffuseColor.rgb*vec3(1.1,1.12,.5)*lgI*LG_LEAF*(.16+.84*pow(max(lgVd,0.),3.))*(1.-.5*max(lgL0,0.));
  #endif
  #ifdef LG_MAN
    if(lgSk>0.) lgExtra+=diffuseColor.rgb*vec3(.9,.3,.16)*lgI*lgSk*smoothstep(-.45,.05,lgL0)*smoothstep(.55,0.,lgL0)*.42;
    if(lgCl>0.){
      float edge=1.-max(dot(lgN,-lgView),0.);
      edge*=edge*edge;
      lgExtra+=(diffuseColor.rgb*.8+.03)*lgI*lgCl*edge*(.3+.7*max(lgL0,0.))*1.1;
      lgV=1.+lgCl*edge*.7;
    }
  #endif
  if(lgK>0.) lgExtra+=mix(diffuseColor.rgb,vec3(.8,.72,.6),metalnessFactor*.6)*lgLamps(lgW,lgN,.35);
  vec3 lgSky=lgAmb(lgN,lgS,vLb)*lgAo*lgV;
  vec3 lgRay=normalize(mix(reflect(lgView,lgN),lgN,roughnessFactor*roughnessFactor));
  float lgReflection=lgAo*mix(1.,.45+.55*lgSh,.5);
  vec3 lgBase=lgSee(vec3(0.),lgRay,lgS,vLb);
  vec3 lgTint=lgSee(vec3(1.),lgRay,lgS,vLb)-lgBase;
#endif`;

// Keep three's BRDF, metalness and prefiltered reflections. Only replace
// the incoming sun, sky and ground light with the battlefield measurements.
class FieldLighting extends THREE.PhysicalLightingModel {
  constructor(run) {
    super();
    this.surface = run.ms[0];
    this.sunVisibility = run.g.get('lgSh');
  }
  direct(input, builder) {
    const color = input.lightNode.light === sunL ? input.lightColor.mul(this.sunVisibility) : input.lightColor;
    super.direct({ ...input, lightColor: color }, builder);
  }
  indirect(builder) {
    const { irradiance, radiance, reflectedLight } = builder.context;
    const q = this.surface;
    irradiance.assign(q.get('lgSky').mul(Math.PI));
    radiance.assign(radiance.mul(q.get('lgTint')).add(q.get('lgBase')).mul(q.get('lgReflection')));
    reflectedLight.directDiffuse.addAssign(q.get('lgExtra'));
    super.indirect(builder);
  }
}
const VPARS =
    'attribute vec3 position,normal; attribute vec2 uv;\n#ifdef USE_COLOR\n#ifdef USE_COLOR_ALPHA\nattribute vec4 color;\n#else\nattribute vec3 color;\n#endif\n#endif\n#ifdef USE_INSTANCING\nattribute mat4 instanceMatrix;\n#endif\n#ifdef USE_INSTANCING_COLOR\nattribute vec3 instanceColor;\n#endif\n',
  VSTD = `varying vec3 vNormal,vColor; varying vec2 vUv;
#include <fog_pars_vertex>
void main(){
#include <uv_vertex>
#include <color_vertex>
#include <beginnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <project_vertex>
#ifdef USE_FOG
 {
 #ifndef CUSTOM_VIEW
  vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
 #endif
 #include <fog_vertex>
 }
#endif
}`,
  FPARS = '#include <tonemapping_pars_fragment>\n#include <encodings_pars_fragment>\n',
  FSTD = `varying vec3 vNormal,vColor; varying vec2 vUv;
#include <fog_pars_fragment>
void main(){
 vec4 diffuseColor=vec4(diffuse,opacity);
#include <map_fragment>
#include <color_fragment>
#include <alphatest_fragment>
#ifdef LIT
#include <roughnessmap_fragment>
#include <metalnessmap_fragment>
#include <normal_fragment_begin>
#include <normal_fragment_maps>
#include <field_light>
#endif
 __light__;
 gl_FragColor=slLit;
#ifdef MORE_LIGHT
#include <lights_fragment_end>
 gl_FragColor.rgb+=reflectedLight.directDiffuse+reflectedLight.directSpecular+reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular;
#endif
#ifdef OPAQUE
 gl_FragColor.a=1.;
#endif
#include <output_fragment>
#include <tonemapping_fragment>
#include <encodings_fragment>
#include <fog_fragment>
}`;
const gone = new THREE.Vector2();
// names every shader may use
function common(b, V) {
  const T = TSL;
  switch (V) {
    case 'slSun':
      return sunC;
    case 'cameraPosition':
      return T.cameraPosition;
    case 'viewMatrix':
      return T.cameraViewMatrix;
    case 'projectionMatrix':
      return T.cameraProjectionMatrix;
    case 'modelMatrix':
      return T.modelWorldMatrix;
    case 'modelViewMatrix':
      return T.modelViewMatrix;
    case 'normalMatrix':
      return T.mat3(T.cameraViewMatrix).mul(T.modelNormalMatrix);
    case 'vViewPosition':
      return T.positionView.negate();
    case 'gl_FrontFacing':
      return T.frontFacing;
    case 'gl_FragCoord':
      return T.vec4(T.screenCoordinate.x, T.screenSize.y.sub(T.screenCoordinate.y), 0, 1);
    case 'gl_InstanceID':
      return T.int(T.instanceIndex);
    case '__light__':
      return T.float(0);
  }
}
const BYB = new WeakMap(); // one node for each of these in one shader: a second one would take up attributes of its own
const attr = (b, n, ty) => {
  if (n === 'instanceMatrix' || n === 'instanceColor') {
    let q = BYB.get(b);
    if (!q) BYB.set(b, (q = {}));
    return q[n] || (q[n] = TSL.referenceAttribute(n, ty));
  }
  return b.geometry.hasAttribute(n) ? TSL.attribute(n, ty) : TSL[ty](0);
};
const REFS = new WeakMap(); // a material's own plain values, as things that can change while the game runs
function ref(m, n, ty) {
  let r = REFS.get(m);
  if (!r) REFS.set(m, (r = {}));
  return (
    r[n] ||
    (r[n] =
      ty === 'sampler2D'
        ? {
            get value() {
              return m[n];
            },
          }
        : {
            get value() {
              return m[n];
            },
          })
  );
}
const MATU = {
  diffuse: 'color',
  opacity: 'opacity',
  roughness: 'roughness',
  metalness: 'metalness',
  map: 'map',
  normalMap: 'normalMap',
  roughnessMap: 'roughnessMap',
  metalnessMap: 'metalnessMap',
  bumpMap: 'bumpMap',
  bumpScale: 'bumpScale',
  alphaTest: 'alphaTest',
};
const MATT = {
  diffuse: 'vec3',
  map: 'sampler2D',
  normalMap: 'sampler2D',
  roughnessMap: 'sampler2D',
  metalnessMap: 'sampler2D',
  bumpMap: 'sampler2D',
};
// WebGPU allows 16 interpolated locations, including front-facing on two-sided
// meshes. Keep the three scalar properties of a dressed body in one location.
const bodyFields = { vM: 'x', vSeed: 'y', vDye: 'z' };
function varying(ast, name) {
  if (bodyFields[name] && ast.varying.vDye) {
    return TSL.varyingProperty('vec3', 'v_body')[bodyFields[name]];
  }
  return TSL.varyingProperty(ast.varying[name], 'v_' + name);
}
function envOf(b, ast, uniforms, stage, extra) {
  const made = new Map(),
    m = b.material;
  return (n) => {
    const x = extra[n];
    if (x !== undefined) return typeof x === 'function' && !x.isNode ? (x.lazy ? x() : x) : x;
    if (made.has(n)) return made.get(n);
    let v;
    if (ast.attribute[n]) v = attr(b, n, ast.attribute[n]);
    else if (ast.varying[n]) v = varying(ast, n);
    else if (ast.uniform[n]) {
      const o = n === 'toneMappingExposure' ? expo : uniforms[n];
      if (o) {
        // The same light and haze values reach every mesh in this pass.
        // Keep material and instance inputs in their own object bindings.
        const shared = (typeof LGU !== 'undefined' && o === LGU[n]) || (typeof HZ !== 'undefined' && o === HZ[n]);
        v = SL.uni(o, ast.uniform[n], shared);
      } else if (MATU[n]) v = SL.uni(ref(m, MATU[n], ast.uniform[n]), ast.uniform[n]);
      else throw Error('shader text: uniform ' + n + ' has no value');
    } else if (MATU[n] && MATU[n] in m) v = SL.uni(ref(m, MATU[n], MATT[n]), MATT[n] || 'float');
    else v = common(b, n);
    made.set(n, v);
    return v;
  };
}
// What a shader piece in lights_fragment_end may use: material, geometry, reflectedLight, directionalLights[0] (the sun, without its shadow) and
// RE_Direct, which adds one more lamp. Both have their colour already times pi; slSun in the field's own lighting has not.
const sunC = TSL.uniform(new THREE.Color()).onRenderUpdate((f, n) => {
    n.value.copy(sunL.color).multiplyScalar(sunL.intensity);
  }),
  sunD = TSL.uniform(new THREE.Vector3()).onRenderUpdate((f, n) => {
    n.value.copy(sunL.position).sub(sunL.target.position).normalize();
  }),
  LAMP = '#include <lights_fragment_end>\n gl_FragColor.rgb+=';
function moreLight(q) {
  const T = TSL,
    c = q.get('diffuseColor').rgb,
    m = q.get('metalnessFactor'),
    ro = q.get('roughnessFactor').clamp(0.05, 1),
    n = q.get('normal'),
    v = T.positionViewDirection,
    z = () => T.vec3(0).toVar(),
    dif = c.mul(T.float(1).sub(m)).toVar(),
    spc = T.mix(T.vec3(0.04), c, m).toVar(),
    a2 = ro.mul(ro).pow(2).toVar(),
    L = { directDiffuse: z(), directSpecular: z(), indirectDiffuse: z(), indirectSpecular: z() };
  return {
    directionalLights: {
      isList: true,
      list: [{ struct: { color: sunC.mul(Math.PI), direction: sunD.transformDirection(T.cameraViewMatrix).toVar() } }],
    },
    material: { struct: { diffuseColor: dif, specularColor: spc, roughness: ro } },
    geometry: { struct: { normal: n, viewDir: v } },
    reflectedLight: { struct: L },
    RE_Direct: (f) => {
      const l = f.struct.direction,
        h = l.add(v).normalize().toVar(),
        nl = n.dot(l).clamp(0, 1).toVar(),
        nv = n.dot(v).clamp(1e-3, 1).toVar(),
        nh = n.dot(h).clamp(0, 1).toVar(),
        irr = f.struct.color.mul(nl).toVar(),
        d = nh.mul(nh).mul(a2.sub(1)).add(1),
        D = a2.div(d.mul(d).mul(Math.PI)),
        G = T.float(0.5).div(
          nl
            .mul(nv.mul(nv).mul(T.float(1).sub(a2)).add(a2).sqrt())
            .add(nv.mul(nl.mul(nl).mul(T.float(1).sub(a2)).add(a2).sqrt()))
            .max(1e-5)
        ),
        F = spc.add(
          T.float(1)
            .sub(spc)
            .mul(T.float(1).sub(v.dot(h).clamp(0, 1)).pow(5))
        );
      L.directDiffuse.addAssign(irr.mul(dif).mul(1 / Math.PI));
      L.directSpecular.addAssign(irr.mul(F).mul(D.mul(G).min(40)));
    },
  };
}
let keyN = 0;
const KEYS = new WeakMap();
const colors = (D, m, g) => {
  if (m.vertexColors && g.hasAttribute('color')) {
    D.USE_COLOR = '';
    if (g.attributes.color.itemSize === 4) D.USE_COLOR_ALPHA = '';
  }
  return D;
};
const mixin = (Base, lit) =>
  class extends Base {
    constructor(p) {
      super();
      this.sl = true;
      this.slOn = TSL.float(1);
      if (p) this.setValues(p);
    }
    copy(source) {
      // NodeMaterial.copy visits setters. Its cached-key getter returns
      // our wrapper, so retain only the underlying material callback.
      super.copy(source);
      this.slOwn = source.slOwn;
      return this;
    }
    onBeforeCompile() {}
    // Here a shader is bound to the pictures and numbers of the one material it was made for, so a key the game sets is only ever added to it.
    get customProgramCacheKey() {
      return this.slKeyAll;
    }
    set customProgramCacheKey(f) {
      if (f !== this.slKeyAll) this.slOwn = f;
    }
    slKeyAll() {
      return (
        'sl' +
        this.slKey() +
        (this.slOwn?.() || '') +
        (GPU.direct ? 'd' : '') +
        (this.toneMapped ? 't' : '') +
        (this.fog ? 'f' : '') +
        (this.map ? 'm' : '')
      );
    }
    slKey() {
      let k = KEYS.get(this);
      if (!k) KEYS.set(this, (k = ++keyN));
      return k;
    }
    slSource(b, stage, shadow = false) {
      const o = b.object,
        g = b.geometry,
        D = { ...this.defines, LGQ: LIGHT.q };
      if (lit) {
        D.LIT = D.RE_Direct = '';
        D.NUM_DIR_LIGHTS = '1';
      }
      if (o.isInstancedMesh || o.slBind?.placed) D.USE_INSTANCING = '';
      if (o.instanceColor) D.USE_INSTANCING_COLOR = '';
      colors(D, this, g);
      if (D.USE_COLOR === '' || o.instanceColor) D.USE_VCOLOR = '';
      if (this.map) D.USE_MAP = '';
      if (this.normalMap) D.USE_NORMALMAP = '';
      if (this.bumpMap) D.USE_BUMPMAP = '';
      if (this.roughnessMap) D.USE_ROUGHNESSMAP = '';
      if (this.metalnessMap) D.USE_METALNESSMAP = '';
      if (this.alphaTest > 0) D.USE_ALPHATEST = '';
      if (this.side === 2) D.DOUBLE_SIDED = '';
      if (!this.transparent) D.OPAQUE = '';
      if (!shadow && this.fog && THREE.scene?.fog) D.USE_FOG = '';
      if (GPU.direct) {
        D.DIRECT = '';
        if (this.toneMapped) D.TONE_MAPPING = '';
      }
      const s = {
        uniforms: { ...THREE.ShaderLib.standard.uniforms, ...this.uniforms, fogDensity: fogD },
        vertexShader: VPARS + VSTD,
        fragmentShader: FPARS + FSTD,
        defines: D,
      };
      this.onBeforeCompile(s, renderer);
      // Camera-facing vegetation supplies its own view-space position.
      if (!s.vertexShader.includes('#include <project_vertex>')) D.CUSTOM_VIEW = '';
      if (lit && (CH.lights_fragment_end || !s.fragmentShader.includes(LAMP))) D.MORE_LIGHT = '';
      return {
        more: 'MORE_LIGHT' in D,
        ast: SL.read(stage === 'vertex' ? s.vertexShader : s.fragmentShader, D, CH),
        u: s.uniforms,
        s,
      };
    }
    vertexInputs(b) {
      // Skin once in local space before both the normal and position patches.
      if (b.object.isSkinnedMesh) {
        TSL.skinning(b.object);
        return { position: TSL.positionLocal, normal: TSL.normalLocal };
      }
      return b.object.slBind?.(b);
    }
    setupPosition(b) {
      const { ast, u } = this.slSource(b, 'vertex'),
        clip = TSL.vec4(0).toVar(),
        ex = { gl_Position: clip, ...this.vertexInputs(b) },
        r = new SL.Run(ast, envOf(b, ast, u, 'vertex', ex));
      const top = new Map();
      r.globals();
      const body = ast.fn.main.b;
      const sc = [top];
      for (const s of body) r.stmt(s, sc, null);
      // a shader may place its points in view space by itself (trees do); everything after this works from the place in the world
      if (top.has('mvPosition')) TSL.positionLocal.assign(TSL.cameraWorldMatrix.mul(top.get('mvPosition')).xyz);
      else TSL.positionLocal.assign(top.get('transformed'));
      if (b.geometry.hasAttribute('normal')) TSL.normalLocal.assign(top.get('objectNormal'));
      this._clip = top.has('mvPosition') ? clip : null;
      return TSL.positionLocal;
    }
    setupModelViewProjection(b) {
      return this._clip || super.setupModelViewProjection(b);
    }
    setupDiffuseColor(b) {
      const { ast, u, more } = this.slSource(b, 'fragment'),
        out = TSL.vec4(0).toVar(),
        ex = { gl_FragColor: out },
        r = new SL.Run(ast, envOf(b, ast, u, 'fragment', ex));
      r.main(0);
      const q = r.ms[0];
      this._run = { r, out, ex, q, more };
      TSL.diffuseColor.assign(q.get('diffuseColor'));
    }
    setupVariants(b) {
      const q = this._run.q;
      this.roughnessNode = q.get('roughnessFactor');
      this.metalnessNode = q.get('metalnessFactor');
      super.setupVariants(b);
      this.roughnessNode = this.metalnessNode = null;
    }
    setupNormal(b) {
      return lit ? this._run.q.get('normal') : super.setupNormal(b);
    }
    setupLightingModel(b) {
      if (lit && this._run.q.has('lgSky')) return new FieldLighting(this._run.r);
      return super.setupLightingModel(b);
    }
    setupOutput(b, o) {
      const { r, out, ex } = this._run;
      ex.slLit = TSL.vec4(o).toVar();
      if (this._run.more) Object.assign(ex, moreLight(this._run.q));
      r.main(1);
      return out;
    }
    get castShadowPositionNode() {
      return (
        this._csp ||
        (this._csp = TSL.Fn((b) => {
          const man = this.vertexInputs(b),
            { ast, u } = this.slSource(b, 'vertex', true),
            r = new SL.Run(ast, envOf(b, ast, u, 'vertex', { gl_Position: TSL.vec4(0).toVar(), ...man }));
          r.globals();
          const sc = [new Map()];
          for (const s of ast.fn.main.b) r.stmt(s, sc, null);
          return sc[0].get('transformed');
        })())
      );
    }
    set castShadowPositionNode(v) {}
  };
// Shadows: the vertex text above has already put every copy of a mesh in its place, so the library must not do it again (that would also need more attributes than there are).
{
  const P = THREE.NodeMaterial.prototype,
    u = P.setupPosition;
  P.setupPosition = function (b) {
    if (this.isShadowPassMaterial && b.object.material?.sl && this.positionNode) {
      TSL.positionLocal.assign(this.positionNode);
      return TSL.positionLocal;
    }
    return u.call(this, b);
  };
}
// A camera without a lens, for passes whose shader places its own corners.
THREE.Camera.prototype.updateProjectionMatrix = function () {};
const fogD = {
  get value() {
    return THREE.scene?.fog?.density || 0;
  },
};
THREE.MeshStandardMaterial = mixin(THREE.MeshStandardNodeMaterial, true);
THREE.MeshBasicMaterial = mixin(THREE.MeshBasicNodeMaterial, false);
THREE.LineBasicMaterial = mixin(THREE.LineBasicNodeMaterial, false);
// Flashes and other small pictures that face the camera.
const enc = (c) => TSL.vec4(c.rgb.max(0).pow(0.45454), c.a);
THREE.SpriteMaterial = class extends THREE.SpriteNodeMaterial {
  constructor(p) {
    super();
    if (p) this.setValues(p);
  }
  setupOutput(b, o) {
    const c = super.setupOutput(b, o);
    return GPU.direct ? enc(c) : c;
  }
  customProgramCacheKey() {
    return super.customProgramCacheKey() + GPU.direct;
  }
};
// Shaders that do everything themselves: the sky, smoke, marks on the ground, and the passes over the finished picture.
THREE.ShaderMaterial = class extends THREE.NodeMaterial {
  constructor(p = {}) {
    super();
    this.uniforms = {};
    this.vertexShader = this.fragmentShader = '';
    this.lights = false;
    this.fog = false;
    this.toneMapped = true;
    for (const k in p) this[k] = p[k];
    this.slOn = TSL.float(1);
    this.fragmentNode = TSL.Fn((b) => this.slFrag(b))();
  }
  get customProgramCacheKey() {
    return this.smKey;
  }
  set customProgramCacheKey(f) {
    if (f !== this.smKey) this.slOwn = f;
  }
  smKey() {
    return (
      'sm' +
      (this.slOwn?.() || '') +
      (KEYS.get(this) || (KEYS.set(this, ++keyN), keyN)) +
      (GPU.direct && !this.pass ? 'd' : '')
    );
  }
  slDefs() {
    const D = { ...this.defines };
    if (GPU.direct && !this.pass) {
      D.DIRECT = '';
      if (this.toneMapped) D.TONE_MAPPING = '';
    }
    return D;
  }
  setupVertex(b) {
    const ast = SL.read(VPARS + this.vertexShader, colors(this.slDefs(), this, b.geometry), CH),
      T = TSL,
      o = b.object,
      pos = T.vec4(0).toVar(),
      ps = T.float(1).toVar(),
      r = new SL.Run(
        ast,
        envOf(b, ast, this.uniforms, 'vertex', { gl_Position: pos, gl_PointSize: ps, ...o.slBind?.(b) })
      );
    r.main();
    b.addStack();
    b.context.position = b.removeStack();
    if (o.slPoints) {
      const c = T.attribute('corner', 'vec2');
      T.varyingProperty('vec2', 'v_pc').assign(T.vec2(c.x.add(0.5), T.float(0.5).sub(c.y)));
      pos.xy.assign(pos.xy.add(c.mul(ps).mul(2).div(T.screenSize).mul(pos.w)));
    }
    return pos;
  }
  slFrag(b) {
    const ast = SL.read(FPARS + this.fragmentShader, this.slDefs(), CH),
      T = TSL,
      out = T.vec4(0).toVar(),
      r = new SL.Run(
        ast,
        envOf(b, ast, this.uniforms, 'fragment', {
          gl_FragColor: out,
          gl_PointCoord: T.varyingProperty('vec2', 'v_pc'),
        })
      );
    r.main();
    return out;
  }
};
// WebGPU has no points larger than a pixel, so a cloud of points is drawn as small squares. The arrays and their names stay as they were.
const corners = new THREE.Float32BufferAttribute([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5], 2);
const faces = new THREE.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1);
THREE.Points = class extends THREE.Mesh {
  constructor(source, material) {
    const geometry = new THREE.InstancedBufferGeometry();
    for (const [name, data] of Object.entries(source.attributes)) {
      const attribute = new THREE.InstancedBufferAttribute(data.array, data.itemSize, data.normalized);
      geometry.setAttribute(name, attribute);
    }
    geometry.setAttribute('corner', corners);
    geometry.setIndex(faces);
    geometry.instanceCount = source.attributes.position.count;
    super(geometry, material);
    this.slPoints = true;
  }

  // Snow uses the full static buffer. Smoke and field marks are packed
  // from the front, so a few sparks need only a few quads and writes.
  setActive(count) {
    const g = this.geometry;
    g.instanceCount = count;
    this.visible = count > 0;
    for (const name in g.attributes) {
      if (name !== 'corner') updatePrefix(g.attributes[name], count);
    }
  }
};
THREE.PointsMaterial = class extends THREE.ShaderMaterial {
  constructor({ size = 1, color = 0xffffff, opacity = 1, ...p }) {
    super({
      ...p,
      uniforms: {
        diffuse: { value: new THREE.Color(color) },
        opacity: { value: opacity },
        size: { value: size },
        scale: {
          get value() {
            return GPU.renderer.getDrawingBufferSize(gone).y * 0.5;
          },
        },
      },
    });
    this.opacity = opacity;
    this.toneMapped = true;
  }
  onBeforeCompile() {}
  slText() {
    if (this._t) return;
    const s = {
      uniforms: this.uniforms,
      vertexShader:
        'uniform float size,scale; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*scale/max(.05,-m.z); }',
      fragmentShader:
        'uniform vec3 diffuse; uniform float opacity; void main(){ vec4 diffuseColor=vec4(diffuse,opacity);\n#include <map_particle_fragment>\n gl_FragColor=diffuseColor;\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}',
    };
    this.onBeforeCompile(s);
    this._t = 1;
    this.vertexShader = s.vertexShader;
    this.fragmentShader = s.fragmentShader;
  }
  setupVertex(b) {
    this.slText();
    return super.setupVertex(b);
  }
  slFrag(b) {
    this.slText();
    return super.slFrag(b);
  }
};
// A pass over the whole picture.
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
THREE.FullScreenQuad = class {
  constructor(m) {
    m.pass = true;
    m.depthTest = m.depthWrite = false;
    this.mesh = new THREE.Mesh(tri, m);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.cam = new THREE.Camera();
  }
  get material() {
    return this.mesh.material;
  }
  set material(m) {
    m.pass = true;
    this.mesh.material = m;
  }
  render(r) {
    r.render(this.scene, this.cam);
  }
};

/* ---------- the renderer ---------- */
// Kept for this tab as well, because a page inside another one may lose its address on a reload.
const keptGL = () => {
  try {
    return sessionStorage.getItem('wc.gl') === '1';
  } catch {
    return false;
  }
};
const o = window.GPU0 || {},
  forceGL = !!o.gl || /\bgl\b/.test(location.hash) || keptGL(),
  canvas = document.getElementById('view');
// The fallback would ask for a see-through canvas, and the shaders use alpha for the edges of leaves: the page would shine through the grass.
{
  const g = canvas.getContext;
  canvas.getContext = function (k, a) {
    return g.call(this, k, k === 'webgl2' ? { ...a, alpha: false } : a);
  };
}
function startupError(message) {
  const home = document.querySelector('[data-tab="home"]');
  const notice = document.createElement('p');
  notice.className = 'brief';
  notice.setAttribute('role', 'alert');
  notice.textContent = message;
  home.replaceChildren(notice);
  document.getElementById('load').hidden = true;
}
async function make(forceWebGL) {
  const r = new THREE.WebGPURenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    forceWebGL,
    trackTimestamp: !!o.trackTimestamp,
  });
  // Our shaders and film pass finish the picture. Set the output before init to keep smooth edges.
  r.outputColorSpace = LIN;
  r.toneMapping = THREE.NoToneMapping;
  await r.init();
  return r;
}
async function startRenderer() {
  if (!forceGL) {
    try {
      return await make(false);
    } catch (error) {
      GPU.errors.push('start: ' + error.message);
    }
  }
  try {
    return await make(true);
  } catch (error) {
    startupError(
      'The game needs WebGPU or WebGL 2. Check that hardware acceleration is on, then reload the page.'
    );
    throw error;
  }
}
const renderer = await startRenderer();
GPU.renderer = renderer;
GPU.webgpu = !!renderer.backend.isWebGPUBackend;
GPU.backend = GPU.webgpu ? 'webgpu' : 'webgl2';
// what this graphics processor can do with the crowd: see crowd.js
GPU.compute = GPU.webgpu && !renderer.backend.compatibilityMode && !o.plain;
{
  const on = renderer.onError;
  renderer.onError = (e) => {
    trouble(e.type + ': ' + e.message, e.type !== 'GPUOutOfMemoryError');
    on?.call(renderer, e);
  };
  // the library only prints a failed pipeline, and then leaves out what it should have drawn
  THREE.setConsoleFunction((type, message, ...more) => {
    console[type](message, ...more);
    if (type === 'error' && /pipeline creation failed/.test(message)) trouble(message, true);
  });
  const ol = renderer._onDeviceLost;
  renderer.onDeviceLost = (e) => {
    if (GPU.lost) return;
    GPU.lost = e.message || e.reason || 'lost';
    ol.call(renderer, e);
    revive();
  };
}
// A browser can offer WebGPU and then fail to draw something with it. Unless a battle is well under way, start again with WebGL 2.
function trouble(message, faulty) {
  if (GPU.errors.length < 50) GPU.errors.push(message);
  if (!faulty || !GPU.webgpu || GPU.lost || forceGL) return;
  if (GPU.ready && mode !== 'menu' && !(mode === 'play' && time < 3)) return;
  try {
    sessionStorage.setItem('wc.gl', '1');
  } catch {}
  if (!keptGL()) return; // without a note the page might start again for ever
  GPU.lost = 'faulty';
  location.hash = 'gl';
  location.reload();
}
// A crashed driver, or a phone that has been asleep, can take the graphics processor away with everything on it. The battle stands still
// meanwhile (frame() in game.js). The same renderer is started again with a new device, and everything is sent there afresh from memory.
// If that does not work, the page is loaded again, the second time with WebGL 2.
async function revive() {
  const was = renderer.backend,
    wait = (ms) => new Promise((r) => setTimeout(r, ms)),
    seen = () =>
      document.hidden
        ? new Promise((r) =>
            addEventListener('visibilitychange', function f() {
              if (!document.hidden) {
                removeEventListener('visibilitychange', f);
                r();
              }
            })
          )
        : 0;
  GPU.losses = (GPU.losses || 0) + 1;
  if (!GPU.webgpu) {
    if (was.gl.isContextLost())
      await new Promise((r) => canvas.addEventListener('webglcontextrestored', r, { once: true }));
    canvas.removeEventListener('webglcontextlost', was._onContextLost);
  }
  for (let n = 0; n < 4; n++) {
    await seen();
    await wait(GPU.webgpu ? 300 * (n + 1) * GPU.losses : 0);
    try {
      renderer._initPromise = null;
      renderer._initialized = false;
      renderer._getFallback = null;
      renderer.backend = new was.constructor(was.parameters);
      await renderer.init();
      tidy();
      renderer._isDeviceLost = false;
      scene.environment && (scene.environment.needsPMREMUpdate = true);
      RAG.tex.needsUpdate = true;
      PERF.again();
      {
        const I = renderer.info;
        I.resources?.clear();
        for (const k in I.memory) I.memory[k] = 0;
      }
      GPU.lost = null;
      return;
    } catch (e) {
      GPU.errors.push('start again: ' + e.message);
    }
  }
  let k = 0;
  try {
    k = +sessionStorage.getItem('wc.lost') || 0;
    sessionStorage.setItem('wc.lost', k + 1);
  } catch {
    k = 9;
  }
  if (k < 2) {
    if (k) location.hash = 'gl';
    location.reload();
  }
}
// The library keeps its notes about everything it has ever drawn until the thing itself says it is finished with. Here a shape that is
// disposed of says so for everything drawn with it, or each battle would leave its land behind in memory.
// The haze is part of the shaders here (look.js), so the library is not told about scene.fog: to it a new fog means new shaders for everything.
function tidy() {
  renderer._nodes.getFogNode = () => null;
  const R = renderer._objects,
    c = R.createRenderObject;
  R.createRenderObject = function (...a) {
    const r = c.apply(this, a),
      g = r.geometry,
      d = r.onDispose,
      f = () => r.dispose();
    g.addEventListener('dispose', f);
    r.onDispose = () => {
      g.removeEventListener('dispose', f);
      d();
    };
    return r;
  };
}
tidy();
// Writes n rows of numbers into a picture already on the graphics processor.
function texRows(tex, data, row, n) {
  const b = renderer.backend,
    W = tex.image.width;
  renderer.initTexture(tex);
  const g = b.get(tex);
  if (GPU.webgpu)
    b.device.queue.writeTexture(
      { texture: g.texture, origin: { x: 0, y: row } },
      data.buffer,
      { offset: data.byteOffset, bytesPerRow: W * 16, rowsPerImage: n },
      { width: W, height: n }
    );
  else {
    const gl = b.gl;
    b.state.bindTexture(gl.TEXTURE_2D, g.textureGPU);
    b.state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    b.state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    b.state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, W, n, gl.RGBA, gl.FLOAT, data);
  }
} // through three's own record of these settings, or the next picture would be loaded upside down
GPU.texRows = texRows;
renderer.capabilities = { getMaxAnisotropy: () => renderer.getMaxAnisotropy(), isWebGL2: true };
GPU.expo = expo;
renderer.frameAutoUpdate = false; // draw() in game.js says when a picture begins, so that every picture gets its own shadows
// Everything drawn straight to the screen has to be finished by its own shader; changing between the two ways rebuilds the shaders.
GPU.setDirect = (v, scene) => {
  if (GPU.direct === v) return;
  GPU.direct = v;
  scene.traverse((q) => {
    if (q.material)
      (Array.isArray(q.material) ? q.material : [q.material]).forEach((m) => {
        m.needsUpdate = true;
      });
  });
};
// Milliseconds the graphics processor spent on the last picture (needs GPU0.trackTimestamp).
GPU.timing = async () => {
  const Q = THREE.TimestampQuery;
  await renderer.resolveTimestampsAsync(Q.RENDER);
  if (GPU.compute) await renderer.resolveTimestampsAsync(Q.COMPUTE);
  return +((renderer.info.render.timestamp || 0) + (renderer.info.compute?.timestamp || 0)).toFixed(2);
};
document.documentElement.dataset.gpu = GPU.backend;

/* ---------- the game ---------- */
// Fetch all files in parallel. The game uses one global scope and depends on this order.
function loadScript(target) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.async = false;
    script.src = target.getAttribute('src');
    script.onload = resolve;
    script.onerror = () => reject(Error('could not load ' + script.src));
    document.body.append(script);
  });
}
try {
  await Promise.all(Array.from(document.querySelectorAll('script[type="game"]'), loadScript));
  GPU.ready = true;
  dispatchEvent(new Event('gameready'));
} catch (error) {
  startupError('Some game files could not load. Check your connection and reload the page.');
  throw error;
}
