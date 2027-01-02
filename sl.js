// Shader text to node graphs.
// The game's shaders are written as short GLSL pieces (world.js, look.js, and the files that add to them). Nothing here hands that text
// to a graphics driver: it is read once, turned into three's shading nodes (TSL), and three writes WGSL for WebGPU or GLSL for WebGL 2
// from the same graph. So there is one set of shaders, and it can be edited as before.
// What is understood: #ifdef/#else/#endif, uniform/attribute/varying/const/plain globals, functions (in, out, inout), float/int/bool/vec/mat,
// swizzles, ?:, if/else, for with a fixed count, break, continue, discard, early return, uniform arrays,
// and the light structures that lights_fragment_end works with. Not understood: other arrays and structs, while, overloaded functions.
window.makeSL = (THREE, TSL) => {
  /* ---------- reading ---------- */
  const TYPES = new Set(
      'void float int uint bool vec2 vec3 vec4 ivec2 ivec3 ivec4 bvec2 bvec3 bvec4 mat2 mat3 mat4 sampler2D sampler2DShadow'.split(
        ' '
      )
    ),
    QUAL = new Set(['highp', 'mediump', 'lowp', 'in', 'out', 'inout', 'const']);
  function prep(src, defs, chunks) {
    for (let n = 0; n < 9 && /#include/.test(src); n++)
      src = src.replace(
        /^[ \t]*#include +<([\w]+)>|#include +<([\w]+)>/gm,
        (m, a, b) => '\n' + (chunks[a || b] ?? '') + '\n'
      );
    src = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
    const on = [],
      out = [];
    for (const l of src.split('\n')) {
      const m = /^\s*#\s*(\w+)\s*(.*)$/.exec(l);
      if (!m) {
        if (on.every(Boolean)) out.push(l);
        continue;
      }
      const a = m[2].trim();
      if (m[1] === 'ifdef') on.push(a in defs);
      else if (m[1] === 'ifndef') on.push(!(a in defs));
      else if (m[1] === 'if')
        on.push(
          a.split('||').some((o) =>
            o.split('&&').every((t) => {
              const q = /^(!?)\s*defined\s*\(?\s*(\w+)\s*\)?$/.exec(t.trim());
              if (q) return q[2] in defs !== !!q[1];
              const c = /^(\w+)\s*(>=|<=|==|!=|>|<)\s*(\w+)$/.exec(t.trim());
              if (!c) return !!+t;
              const [x, y] = [c[1], c[3]].map((v) => +(defs[v] ?? v) || 0);
              return { '>': x > y, '<': x < y, '>=': x >= y, '<=': x <= y, '==': x === y, '!=': x !== y }[c[2]];
            })
          )
        );
      else if (m[1] === 'else') on.push(!on.pop());
      else if (m[1] === 'endif') on.pop();
      else if (m[1] === 'define' && on.every(Boolean)) {
        const d = /^(\w+)\s*(.*)$/.exec(a);
        defs[d[1]] = d[2];
      }
    }
    return out.join('\n');
  }
  function lex(s, defs) {
    const r =
        /\s+|(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)f?|([A-Za-z_]\w*)|(\+\+|--|[-+*\/]=|[<>=!]=|&&|\|\||[-+*\/%<>=!?:;,.(){}\[\]])/gy,
      o = [];
    let m,
      at = 0;
    r.lastIndex = 0;
    while (at < s.length) {
      m = r.exec(s);
      if (!m) throw Error('shader text: cannot read "' + s.slice(at, at + 40) + '"');
      at = r.lastIndex;
      if (m[1]) o.push({ n: m[1] });
      else if (m[2]) {
        const d = defs[m[2]];
        if (typeof d === 'string' && d !== '') o.push(...lex(d, {}));
        else o.push({ i: m[2] });
      } else if (m[3]) o.push({ p: m[3] });
    }
    return o;
  }
  function parse(src, defs) {
    const t = lex(src, defs);
    let k = 0;
    const P = () => t[k]?.p,
      I = () => t[k]?.i,
      is = (p) => P() === p,
      take = (p) => (is(p) ? (k++, true) : false),
      need = (p) => {
        if (!take(p))
          throw Error(
            `shader text: expected ${p} near "${t
              .slice(Math.max(0, k - 8), k + 6)
              .map((a) => a.n || a.i || a.p)
              .join(' ')}"`
          );
      },
      id = () => {
        const a = I();
        if (!a) need('a name');
        k++;
        return a;
      };
    const PR = {
      '||': 1,
      '&&': 2,
      '==': 3,
      '!=': 3,
      '<': 4,
      '>': 4,
      '<=': 4,
      '>=': 4,
      '+': 5,
      '-': 5,
      '*': 6,
      '/': 6,
      '%': 6,
    };
    const prim = () => {
      const a = t[k];
      let e;
      if (take('(')) {
        e = expr();
        need(')');
      } else if (a?.n) {
        k++;
        e = { k: 'num', v: +a.n, t: /[.eE]/.test(a.n) ? 'float' : 'int' };
      } else {
        const n = id();
        if (n === 'true' || n === 'false') e = { k: 'num', v: n === 'true', t: 'bool' };
        else if (take('(')) {
          const q = [];
          if (!take(')')) {
            do q.push(asg());
            while (take(','));
            need(')');
          }
          e = { k: 'call', n, q };
        } else e = { k: 'id', n };
      }
      for (;;) {
        if (take('.')) e = { k: 'mem', e, n: id() };
        else if (take('[')) {
          e = { k: 'idx', e, q: expr() };
          need(']');
        } else if (is('++') || is('--')) {
          const o = P()[0];
          k++;
          e = { k: 'asg', o, l: e, r: { k: 'num', v: 1, t: 'int' } };
        } else return e;
      }
    };
    const un = () => {
      if (take('-')) return { k: 'un', o: '-', e: un() };
      if (take('+')) return un();
      if (take('!')) return { k: 'un', o: '!', e: un() };
      if (is('++') || is('--')) {
        const o = P()[0];
        k++;
        return { k: 'asg', o, l: un(), r: { k: 'num', v: 1, t: 'int' } };
      }
      return prim();
    };
    const bin = (p) => {
      let a = un();
      for (;;) {
        const o = P(),
          q = PR[o];
        if (!q || q < p) return a;
        k++;
        a = { k: 'bin', o, a, b: bin(q + 1) };
      }
    };
    const cond = () => {
      const c = bin(1);
      if (!take('?')) return c;
      const a = asg();
      need(':');
      return { k: 'cond', c, a, b: asg() };
    };
    const asg = () => {
      const l = cond();
      if (take('=')) return { k: 'asg', o: '', l, r: asg() };
      for (const o of ['+=', '-=', '*=', '/=']) if (take(o)) return { k: 'asg', o: o[0], l, r: asg() };
      return l;
    };
    const expr = () => {
      let e = asg();
      while (take(',')) e = { k: 'seq', a: e, b: asg() };
      return e;
    };
    const decl = () => {
      const q = [];
      while (QUAL.has(I())) q.push(id());
      const ty = id(),
        v = [];
      do {
        const n = id();
        v.push({ n, x: take('=') ? asg() : null });
      } while (take(','));
      need(';');
      return { k: 'decl', ty, v, c: q.includes('const') };
    };
    const body = () => (is('{') ? block() : [stmt()].flat()),
      block = () => {
        need('{');
        const o = [];
        while (!take('}')) {
          const s = stmt();
          if (s) o.push(s);
        }
        return o;
      };
    const stmt = () => {
      if (take(';')) return null;
      if (is('{')) return { k: 'block', b: block() };
      const i = I();
      if (i && i !== 'return' && i !== 'else' && (QUAL.has(i) || t[k + 1]?.i)) return decl();
      if (i === 'if') {
        k++;
        need('(');
        const c = expr();
        need(')');
        const a = body();
        let b = null;
        if (I() === 'else') {
          k++;
          b = body();
        }
        return { k: 'if', c, a, b };
      }
      if (i === 'for') {
        k++;
        need('(');
        const d = decl(),
          c = expr();
        need(';');
        const s = expr();
        need(')');
        return { k: 'for', d, c, s, b: body() };
      }
      if (i === 'return') {
        k++;
        const e = is(';') ? null : expr();
        need(';');
        return { k: 'ret', e };
      }
      if (i === 'break' || i === 'continue' || i === 'discard') {
        k++;
        need(';');
        return { k: i };
      }
      const e = expr();
      need(';');
      return { k: 'x', e };
    };
    const out = { uniform: {}, attribute: {}, varying: {}, glob: [], fn: {} };
    while (k < t.length) {
      if (take(';')) continue;
      const i = I();
      if (i === 'precision') {
        while (!take(';')) k++;
        continue;
      }
      if (i === 'uniform' || i === 'attribute' || i === 'varying') {
        k++;
        while (QUAL.has(I())) k++;
        const ty = id();
        do {
          const n = id();
          out[i][n] = ty;
          if (take('[')) {
            out[i][n] += '[' + expr().v + ']';
            need(']');
          }
        } while (take(','));
        need(';');
        continue;
      }
      const s = k;
      let c = false;
      while (QUAL.has(I())) {
        if (I() === 'const') c = true;
        k++;
      }
      const ty = id(),
        n = id();
      if (take('(')) {
        const a = [];
        if (!take(')')) {
          if (I() === 'void' && t[k + 1]?.p === ')') k++;
          else
            do {
              let io = '';
              while (QUAL.has(I())) {
                const q = id();
                if (q === 'out' || q === 'inout') io = q;
              }
              const ty = id();
              a.push({ ty, n: id(), io });
            } while (take(','));
          need(')');
        }
        if (take(';')) continue;
        out.fn[n] = { n, ty, a, b: block() };
      } else {
        k = s;
        out.glob.push(decl());
      }
    }
    return out;
  }

  /* ---------- writing ---------- */
  const num = (v) => v && v.isC,
    N = (v) => (num(v) ? TSL[v.t](v.v) : v),
    C = (v, t) => ({ isC: true, v, t });
  const B1 =
      'abs sin cos tan asin acos exp exp2 log log2 sqrt floor ceil fract sign length normalize radians degrees any all transpose round trunc'.split(
        ' '
      ),
    B = {};
  for (const n of B1) B[n] = (a) => TSL[n](N(a));
  for (const n of ['min', 'max', 'pow', 'dot', 'cross', 'distance', 'reflect', 'step', 'mod'])
    B[n] = (a, b) => TSL[n](N(a), N(b));
  Object.assign(B, {
    atan: (a, b) => (b === undefined ? TSL.atan(N(a)) : TSL.atan(N(a), N(b))),
    inversesqrt: (a) => TSL.inverseSqrt(N(a)),
    inverse: (a) => TSL.inverse(N(a)),
    mix: (a, b, c) => TSL.mix(N(a), N(b), N(c)),
    clamp: (a, b, c) => TSL.clamp(N(a), N(b), N(c)),
    // the built-in one has no meaning when its edges run backwards, which these shaders use freely
    smoothstep: (a, b, x) => {
      const u = (
        num(a) && num(b)
          ? N(x)
              .sub(a.v)
              .mul(1 / (b.v - a.v))
          : N(x)
              .sub(N(a))
              .div(N(b).sub(N(a)))
      )
        .clamp(0, 1)
        .toVar();
      return u.mul(u).mul(u.mul(-2).add(3));
    },
    dFdx: (a) => TSL.dFdx(N(a)),
    dFdy: (a) => TSL.dFdy(N(a)),
    fwidth: (a) => TSL.fwidth(N(a)),
    texture2D: (s, u, b) => s.smp(b === undefined ? s.t.sample(s.at(u)) : s.t.sample(s.at(u)).bias(N(b))),
    textureLod: (s, u, l) => {
      if (!s.shadow) return s.smp(s.t.sample(s.at(u)).level(N(l)));
      // The three sun maps have just one mip. The comparison is also used by
      // the particle vertex shader, where implicit texture derivatives are illegal.
      const uvz = N(u).toVar();
      const sample = s.t.sample(uvz.xy.flipY()).compare(uvz.z);
      const generate = sample.generateSnippet;
      sample.generateSnippet = function (builder, name, uv, level, bias, depth, compare, ...args) {
        if (compare) {
          if (builder.renderer.backend.isWebGPUBackend) {
            return `textureSampleCompareLevel(${name}, ${name}_sampler, ${uv}, ${compare})`;
          }
          return `textureLod(${name}, vec3(${uv}, ${compare}), 0.0)`;
        }
        return generate.call(this, builder, name, uv, level, bias, depth, compare, ...args);
      };
      return sample;
    },
    textureGrad: (s, u, x, y) => s.smp(s.t.sample(s.at(u)).grad(N(x), N(y))),
    texelFetch: (s, u, l) => s.smp(s.t.load(N(u)).level(num(l) ? TSL.int(l.v) : N(l))),
  });
  B.texture = B.texture2D;
  B.texture2DLodEXT = B.texture2DLod = B.textureLod;
  B.texture2DGradEXT = B.textureGrad;
  const OP = {
    '+': 'add',
    '-': 'sub',
    '*': 'mul',
    '/': 'div',
    '%': 'mod',
    '<': 'lessThan',
    '>': 'greaterThan',
    '<=': 'lessThanEqual',
    '>=': 'greaterThanEqual',
    '==': 'equal',
    '!=': 'notEqual',
    '&&': 'and',
    '||': 'or',
  };
  const fold = (o, a, b) => {
    const x = a.v,
      y = b.v,
      t = a.t;
    switch (o) {
      case '+':
        return C(x + y, t);
      case '-':
        return C(x - y, t);
      case '*':
        return C(x * y, t);
      case '/':
        return C(t === 'int' ? Math.trunc(x / y) : x / y, t);
      case '<':
        return C(x < y, 'bool');
      case '>':
        return C(x > y, 'bool');
      case '<=':
        return C(x <= y, 'bool');
      case '>=':
        return C(x >= y, 'bool');
      case '==':
        return C(x === y, 'bool');
      case '!=':
        return C(x !== y, 'bool');
      case '&&':
        return C(x && y, 'bool');
      case '||':
        return C(x || y, 'bool');
      case '%':
        return C(x % y, t);
    }
  };
  const walk = (s, f) => {
    if (!s || typeof s !== 'object') return;
    if (Array.isArray(s)) {
      for (const a of s) walk(a, f);
      return;
    }
    f(s);
    for (const k in s) if (typeof s[k] === 'object') walk(s[k], f);
  };
  const root = (l) => {
    while (l.k === 'mem' || l.k === 'idx') l = l.e;
    return l.n;
  };
  const ends = (b) => {
    const l = b[b.length - 1];
    return (
      !!l &&
      (l.k === 'ret' ||
        l.k === 'discard' ||
        (l.k === 'if' && l.b && ends(l.a) && ends(l.b)) ||
        (l.k === 'block' && ends(l.b)))
    );
  };
  const FNS = new Map(); // small pure functions are shared by every shader that has the same text
  class Run {
    constructor(ast, src) {
      this.ast = ast;
      this.src = src;
      this.g = new Map();
      this.pure = {};
    }
    // A function that touches nothing but its own inputs becomes a real function in the output; the rest are written in place.
    isPure(n) {
      if (n in this.pure) return this.pure[n];
      const f = this.ast.fn[n];
      this.pure[n] = false;
      let ok = f.ty !== 'void' && !f.a.some((a) => a.io || a.ty === 'sampler2D');
      if (ok) {
        const own = new Set(f.a.map((a) => a.n));
        walk(f.b, (s) => {
          if (s.k === 'decl') for (const v of s.v) own.add(v.n);
        });
        walk(f.b, (s) => {
          if (s.k === 'id' && !own.has(s.n)) ok = false;
          if (s.k === 'discard') ok = false;
          if (s.k === 'call' && !TYPES.has(s.n)) {
            if (this.ast.fn[s.n]) {
              if (!this.isPure(s.n)) ok = false;
            } else if (/texture|texel|dFd|fwidth/.test(s.n)) ok = false;
          }
        });
      }
      return (this.pure[n] = ok);
    }
    fnKey(n) {
      const f = this.ast.fn[n],
        d = new Set();
      walk(f.b, (s) => {
        if (s.k === 'call' && this.ast.fn[s.n]) d.add(s.n);
      });
      return JSON.stringify(f) + [...d].map((q) => this.fnKey(q)).join();
    }
    shared(n) {
      const key = this.fnKey(n);
      let F = FNS.get(key);
      if (!F) {
        const f = this.ast.fn[n],
          sub = new Run(this.ast, this.src);
        F = TSL.Fn(([...a]) => {
          const sc = new Map();
          f.a.forEach((p, i) => sc.set(p.n, sub.written(f).has(p.n) ? a[i].toVar() : a[i]));
          return sub.callBody(f, sc);
        }).setLayout({
          name: n + '_' + FNS.size,
          type: f.ty,
          inputs: f.a.map((p) => ({ name: p.n, type: p.ty })),
        });
        FNS.set(key, F);
      }
      return F;
    }
    written(f) {
      if (!f.w) {
        f.w = new Set();
        walk(f.b, (s) => {
          if (s.k === 'asg') f.w.add(root(s.l));
          if (s.k === 'call' && this.ast.fn[s.n])
            this.ast.fn[s.n].a.forEach((p, i) => {
              if (p.io) f.w.add(root(s.q[i]));
            });
        });
      }
      return f.w;
    }
    callBody(f, sc) {
      if (f.ty === 'void') {
        this.block(f.b, [sc], null);
        return;
      }
      const l = f.b[f.b.length - 1];
      let rets = 0;
      walk(f.b, (s) => {
        if (s.k === 'ret') rets++;
      });
      if (rets === 1 && l.k === 'ret') {
        const s = [sc];
        for (const q of f.b.slice(0, -1)) this.stmt(q, s, null);
        return N(this.ex(l.e, s));
      }
      const r = TSL[f.ty](0).toVar();
      this.block(f.b, [sc], r);
      return r;
    }
    look(n, sc) {
      for (let i = sc.length - 1; i >= 0; i--) if (sc[i].has(n)) return sc[i].get(n);
      if (this.g.has(n)) return this.g.get(n);
      const v = this.src(n);
      if (v === undefined) throw Error('shader text: nothing is called ' + n);
      if (!v.again) this.g.set(n, v);
      return v;
    }
    block(b, sc, ret) {
      sc = [...sc, new Map()];
      for (let i = 0; i < b.length; i++) {
        let s = b[i];
        // leaving early: what follows belongs to the other side of the question
        if (s.k === 'if' && i < b.length - 1 && ends(s.a) && s.a.at(-1).k === 'ret') {
          s = { k: 'if', c: s.c, a: s.a, b: [...(s.b || []), ...b.slice(i + 1)] };
          this.stmt(s, sc, ret);
          return;
        }
        this.stmt(s, sc, ret);
        if (s.k === 'ret') return;
      }
    }
    stmt(s, sc, ret) {
      const top = sc[sc.length - 1];
      switch (s.k) {
        case 'decl':
          for (const v of s.v) {
            if (!TYPES.has(s.ty)) {
              if (s.ty !== 'IncidentLight') throw Error('shader text: unknown kind ' + s.ty);
              top.set(v.n, { struct: { color: TSL.vec3(0).toVar(), direction: TSL.vec3(0).toVar() } });
              continue;
            }
            const x = v.x ? this.ex(v.x, sc) : null;
            top.set(v.n, s.c && num(x) ? x : TSL[s.ty](x === null ? 0 : num(x) ? x.v : x).toVar());
          }
          return;
        case 'x':
          this.ex(s.e, sc);
          return;
        case 'block':
          this.block(s.b, sc, ret);
          return;
        case 'discard':
          TSL.Discard();
          return;
        case 'break':
          TSL.Break();
          return;
        case 'continue':
          TSL.Continue();
          return;
        case 'ret':
          if (s.e && ret) ret.assign(N(this.ex(s.e, sc)));
          return;
        case 'if': {
          const c = this.ex(s.c, sc);
          if (num(c)) {
            if (c.v) this.block(s.a, sc, ret);
            else if (s.b) this.block(s.b, sc, ret);
            return;
          }
          const q = TSL.If(c, () => {
            this.block(s.a, sc, ret);
          });
          if (s.b && s.b.length)
            q.Else(() => {
              this.block(s.b, sc, ret);
            });
          return;
        }
        case 'for': {
          const v = s.d.v[0],
            a = this.ex(v.x, sc),
            e = this.ex(s.c.b, sc);
          let br = false;
          walk(s.b, (q) => {
            if (q.k === 'break' || q.k === 'continue') br = true;
          });
          if (!num(a) || !num(e)) throw Error('shader text: a loop needs a fixed count');
          const end = s.c.o === '<=' ? e.v + 1 : e.v;
          if (!br && end - a.v <= 4) {
            for (let i = a.v; i < end; i++) this.block(s.b, [...sc, new Map([[v.n, C(i, 'int')]])], ret);
            return;
          }
          TSL.Loop({ start: TSL.int(a.v), end: TSL.int(end), type: 'int', condition: '<' }, ({ i }) => {
            this.block(s.b, [...sc, new Map([[v.n, i]])], ret);
          });
          return;
        }
      }
    }
    ex(e, sc) {
      switch (e.k) {
        case 'num':
          return C(e.v, e.t);
        case 'id':
          return this.look(e.n, sc);
        case 'mem': {
          const a = N(this.ex(e.e, sc));
          return a.struct ? a.struct[e.n] : a[e.n];
        }
        case 'idx': {
          const a = N(this.ex(e.e, sc)),
            i = this.ex(e.q, sc);
          if (a.isList) return a.list[i.v];
          return a.element(num(i) ? i.v : i);
        }
        case 'un': {
          const a = this.ex(e.e, sc);
          if (num(a)) return C(e.o === '-' ? -a.v : !a.v, a.t);
          return e.o === '-' ? a.negate() : a.not();
        }
        case 'bin': {
          const a = this.ex(e.a, sc),
            b = this.ex(e.b, sc);
          if (num(a) && num(b)) return fold(e.o, a, b);
          return N(a)[OP[e.o]](N(b));
        }
        case 'cond': {
          const c = this.ex(e.c, sc);
          if (num(c)) return this.ex(c.v ? e.a : e.b, sc);
          return TSL.select(c, N(this.ex(e.a, sc)), N(this.ex(e.b, sc)));
        }
        case 'seq':
          this.ex(e.a, sc);
          return this.ex(e.b, sc);
        case 'asg': {
          const r = this.ex(e.r, sc),
            l = this.ex(e.l, sc);
          if (l === undefined) return r;
          if (num(l)) throw Error('shader text: cannot change ' + root(e.l));
          l.assign(e.o ? l[OP[e.o]](N(r)) : N(r));
          return l;
        }
        case 'call':
          return this.call(e, sc);
      }
    }
    call(e, sc) {
      const n = e.n,
        f = this.ast.fn[n];
      if (f) {
        if (this.isPure(n)) return this.shared(n)(...e.q.map((a) => N(this.ex(a, sc))));
        const w = this.written(f),
          m = new Map();
        f.a.forEach((p, i) => {
          const a = this.ex(e.q[i], sc);
          m.set(
            p.n,
            p.io
              ? a
              : p.ty === 'sampler2D'
                ? a
                : w.has(p.n) || !num(a)
                  ? TSL[p.ty](num(a) ? a.v : a).toVar()
                  : a
          );
        });
        return this.callBody(f, m);
      }
      const a = e.q.map((q) => this.ex(q, sc));
      if (TYPES.has(n)) {
        if (n === 'float' && num(a[0])) return C(+a[0].v, 'float');
        if (n === 'mat4' && e.q.length === 1 && e.q[0].n === 'mat3') {
          const q = (i) => TSL.vec4(a[0].element(i), 0);
          return TSL.mat4(q(0), q(1), q(2), TSL.vec4(0, 0, 0, 1));
        }
        if ((/^mat/.test(n) && a.length > 4) || (n === 'mat2' && a.length === 4)) {
          const k = +n[3],
            c = [];
          for (let i = 0; i < k; i++)
            c.push(TSL['vec' + k](...a.slice(i * k, i * k + k).map((v) => (num(v) ? v.v : v))));
          return TSL[n](...c);
        } // numbers are given column by column
        return TSL[n](...a.map((v) => (num(v) ? v.v : v)));
      }
      const own = this.src(n);
      if (typeof own === 'function') return own(...a);
      if (!B[n]) throw Error('shader text: no function ' + n);
      return B[n](...a);
    }
    globals() {
      for (const d of this.ast.glob)
        for (const v of d.v) {
          const x = v.x ? this.ex(v.x, []) : null;
          this.g.set(v.n, d.c && num(x) ? x : TSL[d.ty](x === null ? 0 : num(x) ? x.v : x).toVar());
        }
    }
    // Runs main, or the part of it before or after the marker `__light__;`.
    main(part) {
      this.globals0 ??= (this.globals(), (this.ms = [new Map()]), 1);
      const b = this.ast.fn.main.b,
        i = b.findIndex((s) => s.k === 'x' && s.e.k === 'id' && s.e.n === '__light__');
      if (part === undefined || i < 0) return this.block(b, [], null);
      for (const s of part ? b.slice(i + 1) : b.slice(0, i)) this.stmt(s, this.ms, null);
    }
  }

  /* ---------- values the game changes while it runs ---------- */
  const UN = new WeakMap(),
    blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  blank.needsUpdate = true;
  const MK = {
    vec2: () => new THREE.Vector2(),
    vec3: () => new THREE.Vector3(),
    vec4: () => new THREE.Vector4(),
  };
  function uni(o, ty, shared = false) {
    let u = UN.get(o);
    if (u) return u;
    const many = /^(\w+)\[(\d+)\]$/.exec(ty);
    if (many) {
      const n = +many[2],
        k = many[1];
      if (k === 'sampler2D')
        u = {
          isList: true,
          list: Array.from({ length: n }, (_, i) =>
            uni(
              {
                get value() {
                  return o.value[i];
                },
              },
              k
            )
          ),
        };
      else {
        const w = k === 'float' ? 1 : +k[3],
          V = Array.from({ length: n }, () => (w > 1 ? MK[k]() : 0));
        u = TSL.uniformArray(V, k);
        if (shared) u.setGroup(TSL.renderGroup);
        const up = u.update;
        u.update = function (f) {
          const q = o.value;
          for (let i = 0; i < n; i++)
            if (w === 1) V[i] = q[i];
            else if (typeof q[0] === 'number') V[i].fromArray(q, i * w);
            else if (q[i]) V[i].copy(q[i]);
          return up.call(this, f);
        };
      }
      UN.set(o, u);
      return u;
    }
    if (ty === 'sampler2DShadow') {
      const t = TSL.uniformTexture(o.value).onRenderUpdate(() => o.value);
      u = { t, shadow: true };
    } else if (ty === 'sampler2D') {
      const t = TSL.uniformTexture(o.value || blank);
      t.onRenderUpdate(() => o.value || blank);
      const f = TSL.uniform(new THREE.Vector2(1, 0)).onRenderUpdate((_, n) => {
        const q = o.value,
          b = q && (q.isRenderTargetTexture || q.isDepthTexture);
        n.value.set(b ? -1 : 1, b ? 1 : 0);
      }); // pictures drawn here have their first row at the top; shader text counts from the bottom
      u = {
        t,
        at: (v) => {
          v = N(v);
          return TSL.vec2(v.x, v.y.mul(f.x).add(f.y));
        },
        smp: o.depth ? (s) => TSL.vec4(s, 0, 0, 1) : (s) => s,
      };
    } else if (MK[ty]) {
      const v = MK[ty]();
      u = TSL.uniform(v).onRenderUpdate(() => {
        const q = o.value;
        if (!q) return;
        if (q.isColor) v.set(q.r, q.g, q.b);
        else v.copy(q);
      });
    } else if (/^mat/.test(ty)) u = TSL.uniform(o.value).onRenderUpdate(() => o.value);
    else u = TSL.uniform(+o.value, ty).onRenderUpdate(() => +o.value);
    if (shared && u.isUniformNode) u.setGroup(TSL.renderGroup);
    UN.set(o, u);
    return u;
  }
  const ASTS = new Map();
  function read(src, defs, chunks) {
    // Both preprocessing and expression parsing must see numerical macros defined
    // in this shader (for example LG_LEAF). Do not leak them to the next stage.
    defs = { ...defs };
    const s = prep(src, defs, chunks),
      key = JSON.stringify(defs) + s;
    let a = ASTS.get(key);
    if (!a) ASTS.set(key, (a = parse(s, defs)));
    return a;
  }
  return { read, Run, uni, N, C, num, blank, prep };
};
