// The passes over the finished picture: the scene in linear light, contact shade at half size, glow, then the film pass in world.js (GRADE).
const BLOOM = { strength: 0.2, radius: 0.6, threshold: 1.6 }; // the glow: may be changed at any time
const GLOW = (() => {
  const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    K = [3, 5, 7, 9, 11],
    F = [1, 0.8, 0.6, 0.4, 0.2],
    mat = (f, u) =>
      new THREE.FullScreenQuad(
        new THREE.ShaderMaterial({ toneMapped: false, uniforms: u, vertexShader: V, fragmentShader: f })
      );
  // pairs of neighbouring samples are read as one, between the two
  const blur = (k) => {
    const g = (i) => (0.39894 * Math.exp((-0.5 * i * i) / (k * k))) / k;
    let s = g(0),
      t = `vec3 c=texture2D(t0,u).rgb*${g(0).toFixed(6)};`;
    for (let i = 1; i < k; i += 2) {
      const a = g(i),
        b = i + 1 < k ? g(i + 1) : 0,
        w = a + b,
        o = (i * a + (i + 1) * b) / w;
      s += 2 * w;
      t += ` c+=(texture2D(t0,u+d*${o.toFixed(5)}).rgb+texture2D(t0,u-d*${o.toFixed(5)}).rgb)*${w.toFixed(6)};`;
    }
    return `uniform sampler2D t0; uniform vec2 d; varying vec2 u; void main(){ ${t} gl_FragColor=vec4(c*${(1 / s).toFixed(6)},1.); }`;
  };
  const bright = mat(
      'uniform sampler2D t0; uniform float th; varying vec2 u; void main(){ vec3 c=max(texture2D(t0,u).rgb,vec3(0.)); gl_FragColor=vec4(c*smoothstep(th,th+.01,dot(c,vec3(.299,.587,.114))),1.); }',
      {
        t0: { value: null },
        th: {
          get value() {
            return BLOOM.threshold;
          },
        },
      }
    ),
    B = K.map((k) =>
      [0, 1].map(() => mat(blur(k), { t0: { value: null }, d: { value: new THREE.Vector2() } }))
    );
  const T = () => ({ value: null }),
    sum = mat(
      `uniform sampler2D a0,a1,a2,a3,a4; uniform float k,r; varying vec2 u; void main(){ gl_FragColor=vec4(k*(${F.map((f, i) => `texture2D(a${i},u).rgb*mix(${f.toFixed(1)},${(1.2 - f).toFixed(1)},r)`).join('+')}),1.); }`,
      {
        a0: T(),
        a1: T(),
        a2: T(),
        a3: T(),
        a4: T(),
        k: {
          get value() {
            return BLOOM.strength;
          },
        },
        r: {
          get value() {
            return BLOOM.radius;
          },
        },
      }
    );
  return { bright, B, sum };
})();
class Film {
  constructor(width, height, samples) {
    this.rt = this.readBuffer = new THREE.RenderTarget(width, height, { type: THREE.HalfFloatType, samples });
    this.rt.depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
    this.rt.storeMultisampledColorBuffer = false;
    const target = () => new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.br = target();
    this.out = target();
    this.m = GLOW.B.map(() => [target(), target()]);
    this.ao = aoPass(width, height);
    this.quad = Film.q || (Film.q = new THREE.FullScreenQuad(new THREE.ShaderMaterial(GRADE)));
    this.setSize(width, height);
  }
  // Auto can change the drawing resolution in the middle of a fight. Keep the same
  // textures and shaders bound and resize all levels of the glow pyramid together.
  setSize(width, height) {
    if (this.w === width && this.h === height) return;
    this.w = width;
    this.h = height;
    this.rt.setSize(width, height);
    aoPass.size(width, height);
    GRADE.uniforms.px.value.set(1 / width, 1 / height);
    GRADE.uniforms.tA.value = aoRT.texture;
    this.br.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
    this.out.setSize(this.br.width, this.br.height);
    for (const pair of this.m) {
      width = Math.max(1, Math.round(width / 2));
      height = Math.max(1, Math.round(height / 2));
      for (const target of pair) target.setSize(width, height);
    }
  }
  glow(r) {
    const G = GLOW,
      go = (q, t) => {
        r.setRenderTarget(t);
        q.render(r);
      };
    G.bright.material.uniforms.t0.value = this.rt.texture;
    go(G.bright, this.br);
    let src = this.br;
    this.m.forEach((m, i) => {
      for (let d = 0; d < 2; d++) {
        const u = G.B[i][d].material.uniforms;
        u.t0.value = src.texture;
        u.d.value.set(d ? 0 : 1 / m[0].width, d ? 1 / m[0].height : 0);
        go(G.B[i][d], m[d]);
        src = m[d];
      }
      G.sum.material.uniforms['a' + i].value = src.texture;
    });
    go(G.sum, this.out);
  }
  render(posesReady) {
    const r = renderer;
    r.setRenderTarget(this.rt);
    const autoUpdate = scene.matrixWorldAutoUpdate;
    if (posesReady) scene.matrixWorldAutoUpdate = false;
    try {
      r.render(scene, camera);
    } finally {
      scene.matrixWorldAutoUpdate = autoUpdate;
    }
    this.ao.render(r, this.rt);
    // Meter the scene in linear light, before bloom and the print curve.
    const u = GRADE.uniforms;
    u.tE.value = LIGHT.meter(r, this.rt);
    u.con.value = FILMS.con;
    u.col.value = FILMS.sat;
    u.shc.value.copy(FILMS.cool);
    u.hic.value.copy(FILMS.warm);
    this.glow(r);
    u.tDiffuse.value = this.rt.texture;
    u.tG.value = this.out.texture;
    r.setRenderTarget(null);
    this.quad.render(r);
  }
  dispose() {
    this.rt.depthTexture.dispose();
    for (const t of [this.rt, this.br, this.out, ...this.m.flat()]) t.dispose();
  }
}
