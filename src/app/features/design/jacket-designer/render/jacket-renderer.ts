import { BACKDROP_FS, BLUR_FS, BUTTON_FS, CLOTH_FS, PACK_FS, QUAD_VS, SHADOW_FS } from './jacket-shaders';
import { Layer, Material, Rgb, Scene } from './jacket-scene';

/** World rectangle (drawing units) covered by the structure textures: the whole garment with room for shadows. */
const REGION = { x: 70, y: 4, w: 460, h: 636 };

export interface Camera { x: number; y: number; w: number; h: number }
export interface RenderOptions {
  /** Studio backdrop colour; omit for a transparent background. */
  backdrop?: string;
  /** Light pooled on the backdrop behind the garment (hex), for dark studios. */
  glow?: string;
}

interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Built { tex: WebGLTexture; layer: Layer }

/** Where the object is in a product photo, as fractions of the image, and the plain background around it. */
interface PhotoSubject { x: number; y: number; r: number; bg: [number, number, number]; keyed: boolean }

const WHOLE_PHOTO: PhotoSubject = { x: 0.5, y: 0.5, r: 0.5, bg: [1, 1, 1], keyed: false };

/**
 * Finds a button in the shop's photo of it, so the photo need not be cropped by hand. The background is
 * whatever is see-through, or else the colour of the photo's four corners when they agree (a plain backdrop).
 * Everything else is the button: its middle and its half-width are returned. If no plain background can be
 * told apart, the whole photo is used.
 */
function findSubject(img: HTMLImageElement): PhotoSubject {
  try {
    const n = 96;
    const c = document.createElement('canvas');
    c.width = c.height = n;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return WHOLE_PHOTO;
    ctx.drawImage(img, 0, 0, n, n);
    const px = ctx.getImageData(0, 0, n, n).data;
    const at = (x: number, y: number) => (y * n + x) * 4;
    const corners = [at(1, 1), at(n - 2, 1), at(1, n - 2), at(n - 2, n - 2)];
    const clear = corners.every((i) => px[i + 3] < 128);
    const bg: [number, number, number] = [0, 1, 2].map((k) => corners.reduce((sum, i) => sum + px[i + k], 0) / (4 * 255)) as [number, number, number];
    const far = (i: number) => Math.hypot(px[i] / 255 - bg[0], px[i + 1] / 255 - bg[1], px[i + 2] / 255 - bg[2]);
    // A plain backdrop: opaque corners that all have nearly the same colour.
    const keyed = !clear && corners.every((i) => px[i + 3] > 200 && far(i) < 0.06);
    if (!clear && !keyed) return WHOLE_PHOTO;
    let x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = at(x, y);
        if (px[i + 3] >= 128 && (clear || far(i) > 0.11)) {
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
      }
    }
    if (x1 - x0 < n * 0.15 || y1 - y0 < n * 0.15) return WHOLE_PHOTO;
    // Half the larger side, less a hair so the soft edge of the photo is not drawn.
    const r = (Math.max(x1 - x0, y1 - y0) + 1) / (2 * n) * 0.985;
    return { x: (x0 + x1 + 1) / (2 * n), y: (y0 + y1 + 1) / (2 * n), r, bg: clear ? [1, 1, 1] : bg, keyed };
  } catch {
    return WHOLE_PHOTO;
  }
}

/**
 * Draws the jacket as woven cloth under studio light.
 * Each piece of the pattern is rasterised once into soft edge and shadow maps; the picture itself is
 * then computed per pixel at the size it is shown, so it stays sharp at any zoom, down to single threads.
 */
export class JacketRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly scale: number;
  private readonly sw: number;
  private readonly sh: number;
  private readonly dScale: number;
  private readonly paint: HTMLCanvasElement;
  private readonly paintCtx: CanvasRenderingContext2D;
  private readonly detailCanvas: HTMLCanvasElement;
  private readonly detailCtx: CanvasRenderingContext2D;
  private readonly progs: Record<'blur' | 'pack' | 'shadow' | 'backdrop' | 'cloth' | 'button', Prog>;
  private readonly tmp: { tex: WebGLTexture; fbo: WebGLFramebuffer }[] = [];
  private readonly packFbo: WebGLFramebuffer;
  private readonly volTex: WebGLTexture;
  private readonly detailTex: WebGLTexture;
  private readonly white: WebGLTexture;
  private silhouette: WebGLTexture | null = null;
  private built: Built[] = [];
  private pool: WebGLTexture[] = [];
  private scene: Scene | null = null;
  private volCount = 1;
  private readonly photos = new Map<string, { tex: WebGLTexture; ready: boolean; subject?: PhotoSubject }>();
  /** Called when a cloth photo finishes loading and the picture should be drawn again. */
  onInvalidate: (() => void) | null = null;

  static supported(): boolean {
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  constructor(canvas?: HTMLCanvasElement, quality: 'high' | 'medium' = 'high') {
    this.canvas = canvas ?? document.createElement('canvas');
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) {
      throw new Error('WebGL 2 is not available');
    }
    this.gl = gl;
    this.scale = quality === 'high' ? 2 : 1.5;
    this.dScale = quality === 'high' ? 3.5 : 2.6;
    this.sw = Math.round(REGION.w * this.scale);
    this.sh = Math.round(REGION.h * this.scale);
    this.paint = document.createElement('canvas');
    this.paint.width = this.sw; this.paint.height = this.sh;
    this.paintCtx = this.paint.getContext('2d', { willReadFrequently: true })!;
    this.detailCanvas = document.createElement('canvas');
    this.detailCanvas.width = Math.round(REGION.w * this.dScale); this.detailCanvas.height = Math.round(REGION.h * this.dScale);
    this.detailCtx = this.detailCanvas.getContext('2d')!;

    gl.getExtension('EXT_color_buffer_float');
    const vs = this.shader(gl.VERTEX_SHADER, QUAD_VS);
    const make = (fs: string): Prog => {
      const p = gl.createProgram()!;
      gl.attachShader(p, vs); gl.attachShader(p, this.shader(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(p) ?? 'link failed');
      }
      const u: Prog['u'] = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < n; i++) {
        const name = gl.getActiveUniform(p, i)!.name.replace(/\[0\]$/, '');
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    };
    this.progs = { blur: make(BLUR_FS), pack: make(PACK_FS), shadow: make(SHADOW_FS), backdrop: make(BACKDROP_FS), cloth: make(CLOTH_FS), button: make(BUTTON_FS) };

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    for (let i = 0; i < 5; i++) {
      const tex = this.texture(gl.R8, this.sw, this.sh, gl.RED, gl.UNSIGNED_BYTE);
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.tmp.push({ tex, fbo });
    }
    this.packFbo = gl.createFramebuffer()!;
    this.volTex = gl.createTexture()!;
    this.detailTex = gl.createTexture()!;
    this.white = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.white);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** Rebuilds the garment's edge, shadow and stitching maps. Call when the design, cloth or view changes. */
  setScene(scene: Scene): void {
    const gl = this.gl;
    this.scene = scene;
    this.pool.push(...this.built.map((b) => b.tex));
    this.built = [];
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    this.buildVolumes(scene);

    for (const layer of scene.layers) {
      this.rasterise((c) => layer.draw(c));
      const tex = this.pool.pop() ?? this.texture(gl.RGBA8, this.sw, this.sh, gl.RGBA, gl.UNSIGNED_BYTE);
      this.blurInto(tex, [0.7, 1.3 * (this.scale / 2), 9 * (this.scale / 2)]);
      this.built.push({ tex, layer });
    }
    // The whole garment at once, for its shadow on the backdrop.
    this.rasterise((c) => scene.layers.forEach((l) => l.draw(c)));
    this.silhouette ??= this.texture(gl.RGBA8, this.sw, this.sh, gl.RGBA, gl.UNSIGNED_BYTE);
    this.blurInto(this.silhouette, [0.7, 5 * (this.scale / 2), 26 * (this.scale / 2)]);

    // Stitching, seams and embroidery.
    const d = this.detailCtx;
    d.setTransform(1, 0, 0, 1, 0, 0);
    d.globalCompositeOperation = 'source-over';
    d.fillStyle = '#000';
    d.fillRect(0, 0, this.detailCanvas.width, this.detailCanvas.height);
    d.setTransform(this.dScale, 0, 0, this.dScale, -REGION.x * this.dScale, -REGION.y * this.dScale);
    d.globalCompositeOperation = 'lighter';
    scene.details(d);
    gl.bindTexture(gl.TEXTURE_2D, this.detailTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.detailCanvas);
    this.params(gl.LINEAR, gl.CLAMP_TO_EDGE);

    for (const l of scene.layers) {
      if (l.mat.photo) this.photo(l.mat.photo);
    }
    if (scene.button.photo) this.photo(scene.button.photo);
  }

  /** Draws the scene into the renderer's own canvas, showing the given part of the drawing. */
  render(width: number, height: number, cam: Camera, options: RenderOptions = {}): void {
    const gl = this.gl;
    const scene = this.scene;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!scene) return;

    // Fit the camera rectangle inside the canvas, centred, without distortion.
    const ar = width / height;
    let { x, y, w, h } = cam;
    if (w / h < ar) { const nw = h * ar; x -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y -= (nh - h) / 2; h = nh; }
    const common = (pr: Prog) => {
      gl.useProgram(pr.p);
      gl.uniform1f(pr.u['uFlip'], -1);
      gl.uniform4f(pr.u['uCam'], x, y, w, h);
      gl.uniform4f(pr.u['uRegion'], REGION.x, REGION.y, REGION.w, REGION.h);
    };
    gl.enable(gl.BLEND);

    for (const { tex, layer } of this.built) {
      if (layer.shadow) {
        const pr = this.progs.shadow;
        common(pr);
        gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        this.bind(0, tex, pr.u['uMask']);
        gl.uniform2f(pr.u['uOffset'], layer.shadow[0], layer.shadow[1]);
        gl.uniform2f(pr.u['uStrength'], layer.shadow[2], layer.shadow[3]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      common(this.progs.cloth);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this.clothUniforms(layer, tex, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    if (scene.buttons.length) {
      const pr = this.progs.button;
      common(pr);
      gl.uniform3fv(pr.u['uBase'], scene.button.base);
      gl.uniform3fv(pr.u['uRim'], scene.button.rim);
      gl.uniform3fv(pr.u['uThread'], scene.button.thread);
      gl.uniform1f(pr.u['uStyle'], scene.button.style);
      // Until the photo has arrived the button is drawn from its colours, then drawn again.
      const shot = scene.button.photo ? this.photos.get(scene.button.photo) : undefined;
      this.bind(0, shot?.ready ? shot.tex : this.white, pr.u['uPhoto']);
      gl.uniform1f(pr.u['uPhotoOn'], shot?.ready ? 1 : 0);
      const at = shot?.subject ?? WHOLE_PHOTO;
      gl.uniform3f(pr.u['uPhotoFit'], at.x, at.y, at.r);
      gl.uniform4f(pr.u['uPhotoBg'], at.bg[0], at.bg[1], at.bg[2], at.keyed ? 1 : 0);
      scene.buttons.forEach((b, i) => {
        gl.uniform3f(pr.u['uCentre'], b.x, b.y, b.r);
        gl.uniform2f(pr.u['uSquash'], b.squash, ((i * 0.37) % 1) + 0.05);
        gl.uniform1f(pr.u['uShadow'], 1);
        gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.uniform1f(pr.u['uShadow'], 0);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
    }

    // Backdrop last, behind everything already drawn.
    const bd = this.progs.backdrop;
    common(bd);
    gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE);
    this.bind(0, this.silhouette!, bd.u['uMask']);
    const bg = options.backdrop ? hexLinear(options.backdrop) : [0, 0, 0];
    gl.uniform3f(bd.u['uBg'], bg[0], bg[1], bg[2]);
    const glow = options.glow ? hexLinear(options.glow) : [0, 0, 0];
    gl.uniform3f(bd.u['uGlow'], glow[0], glow[1], glow[2]);
    gl.uniform1f(bd.u['uOpaque'], options.backdrop ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  /** A flat piece of the cloth under raking light, `cm` centimetres across: the loupe view. */
  renderSwatch(width: number, height: number, mat: Material, cm: number, offset: readonly [number, number] = [0, 0]): void {
    const gl = this.gl;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
    }
    if (mat.photo) this.photo(mat.photo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    const pr = this.progs.cloth;
    gl.useProgram(pr.p);
    gl.uniform1f(pr.u['uFlip'], -1);
    const w = cm * 6, h = (w * height) / width;
    gl.uniform4f(pr.u['uCam'], offset[0], offset[1], w, h);
    gl.uniform4f(pr.u['uRegion'], REGION.x, REGION.y, REGION.w, REGION.h);
    const flat: Layer = { draw: () => undefined, mat, vol: -1, shape: [0, 1, 0], grain: [0, 0, 0], edge: 0, detail: [0, 0, 0], thread: [0, 0, 0], tint: 1, drape: 0 };
    this.clothUniforms(flat, this.white, 1);
    gl.uniform3f(pr.u['uLightDir'], -0.72, -0.42, 0.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // ---- internals ----

  private clothUniforms(layer: Layer, mask: WebGLTexture, flat: number): void {
    const gl = this.gl;
    const u = this.progs.cloth.u;
    const m = layer.mat;
    this.bind(0, mask, u['uMask']);
    this.bind(1, this.volTex, u['uVol']);
    this.bind(2, this.detailTex, u['uDetail']);
    const photo = m.photo ? this.photos.get(m.photo) : undefined;
    this.bind(3, photo?.ready ? photo.tex : this.white, u['uPhoto']);
    gl.uniform2f(u['uMaskPx'], 1 / this.sw, 1 / this.sh);
    gl.uniform2f(u['uDetailPx'], 1 / this.detailCanvas.width, 1 / this.detailCanvas.height);
    gl.uniform1f(u['uVolU'], layer.vol < 0 ? -1 : (layer.vol + 0.5) / this.volCount);
    gl.uniform3fv(u['uVolShape'], layer.shape);
    gl.uniform3fv(u['uGrain'], layer.grain);
    const r = layer.roll;
    gl.uniform4f(u['uRoll'], r?.ax ?? 0, r?.ay ?? 0, r?.bx ?? 0, r?.by ?? 1);
    gl.uniform3f(u['uRollP'], r?.side ?? 1, r?.amp ?? 0, r?.radius ?? 1);
    const folds = layer.folds ?? [];
    const f4 = new Float32Array(24), f3 = new Float32Array(18);
    folds.slice(0, 6).forEach((f, i) => { f4.set([f.x, f.y, f.angle, f.length], i * 4); f3.set([f.width, f.amp, 0], i * 3); });
    gl.uniform4fv(u['uFold'], f4);
    gl.uniform3fv(u['uFoldP'], f3);
    gl.uniform1i(u['uFoldN'], Math.min(6, folds.length));
    gl.uniform1f(u['uEdge'], layer.edge);
    gl.uniform3fv(u['uDetailW'], layer.detail);
    gl.uniform3fv(u['uThread'], layer.thread);
    gl.uniform1f(u['uFlat'], flat);
    gl.uniform1f(u['uTint'], layer.tint);
    gl.uniform1f(u['uDrape'], flat ? 0 : layer.drape);
    gl.uniform3fv(u['uBase'], m.base);
    gl.uniform3fv(u['uAccent'], m.accent);
    gl.uniform1i(u['uPattern'], m.pattern);
    gl.uniform1f(u['uD'], m.threads);
    gl.uniform1f(u['uFuzz'], m.fuzz);
    gl.uniform1f(u['uSheen'], m.sheen);
    gl.uniform1f(u['uSpec'], m.spec);
    gl.uniform1f(u['uGloss'], m.gloss);
    gl.uniform1f(u['uPhotoOn'], photo?.ready ? 1 : 0);
    gl.uniform1f(u['uPhotoCm'], m.photoCm ?? 16);
    gl.uniform3f(u['uLightDir'], -0.42, -0.46, 0.78);
  }

  private rasterise(draw: (ctx: CanvasRenderingContext2D) => void): void {
    const gl = this.gl;
    const ctx = this.paintCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.sw, this.sh);
    ctx.setTransform(this.scale, 0, 0, this.scale, -REGION.x * this.scale, -REGION.y * this.scale);
    ctx.fillStyle = '#fff';
    draw(ctx);
    gl.bindTexture(gl.TEXTURE_2D, this.tmp[0].tex);
    // The canvas is white on transparent: its alpha becomes the mask.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, this.paint);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.params(gl.LINEAR, gl.CLAMP_TO_EDGE);
  }

  /** Blurs the mask in tmp[0] at three widths and packs them into `target`. */
  private blurInto(target: WebGLTexture, sigmas: readonly [number, number, number]): void {
    const gl = this.gl;
    const pr = this.progs.blur;
    gl.useProgram(pr.p);
    gl.uniform1f(pr.u['uFlip'], 1);
    gl.viewport(0, 0, this.sw, this.sh);
    const pass = (from: WebGLTexture, to: number, dx: number, dy: number, sigma: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.tmp[to].fbo);
      this.bind(0, from, pr.u['uTex']);
      gl.uniform2f(pr.u['uStep'], dx / this.sw, dy / this.sh);
      gl.uniform1f(pr.u['uSigma'], sigma);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const blur = (from: WebGLTexture, to: number, sigmaPx: number) => {
      const step = Math.max(1, sigmaPx / 4.5);
      pass(from, 4, step, 0, sigmaPx / step);
      pass(this.tmp[4].tex, to, 0, step, sigmaPx / step);
    };
    blur(this.tmp[0].tex, 1, sigmas[0]);
    blur(this.tmp[1].tex, 2, sigmas[1]);
    blur(this.tmp[2].tex, 3, sigmas[2]);
    const pk = this.progs.pack;
    gl.useProgram(pk.p);
    gl.uniform1f(pk.u['uFlip'], 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.packFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    this.bind(0, this.tmp[1].tex, pk.u['uA']);
    this.bind(1, this.tmp[2].tex, pk.u['uB']);
    this.bind(2, this.tmp[3].tex, pk.u['uC']);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** For each body volume, finds the left and right silhouette on every row: the cylinder the cloth wraps round. */
  private buildVolumes(scene: Scene): void {
    const gl = this.gl;
    const ctx = this.paintCtx;
    const n = Math.max(1, scene.volumes.length);
    this.volCount = n;
    const H = this.sh;
    const data = new Float32Array(n * H * 2);
    scene.volumes.forEach((draw, v) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.sw, this.sh);
      ctx.setTransform(this.scale, 0, 0, this.scale, -REGION.x * this.scale, -REGION.y * this.scale);
      ctx.fillStyle = '#fff';
      draw(ctx);
      const px = ctx.getImageData(0, 0, this.sw, this.sh).data;
      const left = new Float32Array(H).fill(NaN), right = new Float32Array(H).fill(NaN);
      for (let y = 0; y < H; y++) {
        const row = y * this.sw * 4 + 3;
        let a = -1, b = -1;
        for (let x = 0; x < this.sw; x++) { if (px[row + x * 4] > 8) { a = x; break; } }
        if (a < 0) continue;
        for (let x = this.sw - 1; x >= a; x--) { if (px[row + x * 4] > 8) { b = x; break; } }
        // sub-pixel edges from the antialiased coverage
        left[y] = (a + 1 - px[row + a * 4] / 255) / this.scale + REGION.x;
        right[y] = (b + px[row + b * 4] / 255) / this.scale + REGION.x;
      }
      let first = 0, last = H - 1;
      while (first < H && Number.isNaN(left[first])) first++;
      while (last > 0 && Number.isNaN(left[last])) last--;
      const smooth = (src: Float32Array, y: number) => {
        let s = 0, w = 0;
        for (let k = -22; k <= 22; k++) {
          const yy = Math.min(last, Math.max(first, y + k));
          const g = Math.exp(-(k * k) / 160);
          s += src[yy] * g; w += g;
        }
        return s / w;
      };
      for (let y = 0; y < H; y++) {
        const yy = Math.min(last, Math.max(first, y));
        const i = (y * n + v) * 2;
        data[i] = first > last ? 0 : smooth(left, yy);
        data[i + 1] = first > last ? 600 : smooth(right, yy);
      }
    });
    gl.bindTexture(gl.TEXTURE_2D, this.volTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, n, H, 0, gl.RG, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private photo(url: string): void {
    if (this.photos.has(url)) return;
    const gl = this.gl;
    const entry: { tex: WebGLTexture; ready: boolean; subject?: PhotoSubject } = { tex: gl.createTexture()!, ready: false };
    this.photos.set(url, entry);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, entry.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      const ext = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
      entry.subject = findSubject(img);
      entry.ready = true;
      this.onInvalidate?.();
    };
    img.src = url;
  }

  private shader(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) ?? 'compile failed');
    }
    return s;
  }

  private texture(internal: number, w: number, h: number, format: number, type: number): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    this.params(gl.LINEAR, gl.CLAMP_TO_EDGE);
    return t;
  }

  private params(filter: number, wrap: number): void {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  }

  private bind(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }
}

function hexLinear(hex: string): Rgb {
  const c = [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  return [c[0], c[1], c[2]];
}
