// One full-screen triangle, clipped to the current artwork's canvas. The DOM
// owns perspective and the paper shadow so both renderers share the same pose.
(() => {
  "use strict";
  const vertex = `#version 300 es
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform highp sampler2D art, field;
    uniform vec2 light;
    uniform float grazing;
    uniform int finish;
    out vec4 color;

    float strip(float d, float width) {
      return 1. - smoothstep(0., width, abs(d));
    }
    void main() {
      ivec2 size = textureSize(art, 0);
      ivec2 p = ivec2(gl_FragCoord.xy);
      p.y = size.y - 1 - p.y;
      vec4 pixel = texelFetch(art, p, 0);
      if (pixel.a == 0.) { color = vec4(0.); return; }
      vec2 uv = vec2(p) / vec2(size);
      // R: relief, G: seeded fibre, B: ink coverage, A: spot varnish.
      vec4 f = texelFetch(field, p, 0);
      vec2 left = texelFetch(field, p - ivec2(1,0), 0).rg;
      vec2 up = texelFetch(field, p - ivec2(0,1), 0).rg;
      vec2 slope = vec2(left.r - texelFetch(field, p + ivec2(1,0), 0).r,
                        up.r - texelFetch(field, p + ivec2(0,1), 0).r);
      bool paper = finish == 0;
      bool ceramic = finish == 3;
      bool silver = finish == 5;
      float mask = paper ? 0. : (finish <= 2 ? f.a : f.b);
      float grain = .32 * (1. - mask);
      vec3 n = normalize(vec3(slope * (ceramic ? 6.5 : 3.8) + vec2(left.g, up.g) * grain * .16, 1.));
      vec3 l = normalize(vec3(light, 1.));
      float diffuse = dot(n,l) - l.z;
      vec3 rgb = pixel.rgb * 255. + diffuse * (paper ? 95. : 78.) + grain * (f.g * 27. - 11.);
      if (mask > 0.) {
        float d = uv.x + (uv.y - .5) * .47 + dot(n.xy, vec2(.34,.19))
                  - (.67 + dot(light, vec2(.42,.12)));
        float spread = .055 + .35 * .23;
        float reflection = strip(d,spread) + .62 * strip(d-.14, spread*.26) + .38 * strip(d+.33,spread*.65);
        const float shine = .79;
        if (finish >= 4) {
          float brush = silver ? texelFetch(field, ivec2(42,p.y), 0).g * 16. : 0.;
          float v = min(silver ? .5 + .42*f.r : .95, .42 + .43*diffuse + brush/255. +
            shine * (reflection*.65 + .12*sin(27.*d) - .19*strip(d+.1,.07)));
          vec3 foil = silver ? vec3(245.,252.,263.)*v : vec3(10.,8.,56.) + vec3(150.,175.,206.)*vec3(v*v,v*v,v);
          rgb = mix(rgb, foil, mask);
        } else {
          float spec = ceramic ? strip(length(n.xy - light*.5), .307) + reflection*.35 : reflection;
          if (!ceramic) {
            float phase = 13.*d + 4.*uv.y;
            rgb += mask * shine * (finish == 1 ? 1. : 1.25) *
              (vec3(76.,-12.,64.) + vec3(78.,54.,64.) * cos(phase + vec3(0.,2.1,-2.1)));
          }
          rgb = mix(rgb, vec3(255.), clamp(spec * shine * mask * (ceramic ? 1.2 : .85), 0., 1.));
        }
      }
      float sheen = grazing * (.08 + .14 * mask + .2 * (1. - n.z));
      color = vec4(clamp(mix(rgb/255., vec3(1.), sheen), 0., 1.) * pixel.a, pixel.a);
    }`;

  function createGL(canvas) {
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(message);
    }
    gl.useProgram(program);
    const art = gl.getUniformLocation(program, "art");
    const field = gl.getUniformLocation(program, "field");
    const light = gl.getUniformLocation(program, "light");
    const grazing = gl.getUniformLocation(program, "grazing");
    const finish = gl.getUniformLocation(program, "finish");
    const types = { koala: 1, otter: 2, rooster: 3, vr: 4, bridge: 5 };
    const textures = [];
    function upload(unit, format, type, data) {
      const texture = gl.createTexture();
      textures.push(texture);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, canvas.width, canvas.height, 0, gl.RGBA, type, data);
    }
    function clear() {
      for (const texture of textures) gl.deleteTexture(texture);
      textures.length = 0;
    }
    function uploadPrint(sample, unit) {
      upload(unit, gl.RGBA8, gl.UNSIGNED_BYTE, sample.printed);
      const data = new Float32Array(sample.printed.length);
      for (let i = 0; i < sample.surface.length; i++) {
        data[4 * i] = sample.surface[i];
        data[4 * i + 1] = sample.noise[i];
        data[4 * i + 2] = sample.ink[i];
        data[4 * i + 3] = sample.spot[i];
      }
      upload(unit + 1, gl.RGBA16F, gl.FLOAT, data);
    }
    return {
      clear,
      bind(sample) {
        clear();
        gl.viewport(0, 0, canvas.width, canvas.height);
        uploadPrint(sample, 0);
        if (sample.backPrint) uploadPrint(sample.backPrint, 2);
        if (gl.getError() !== gl.NO_ERROR) throw new Error("材质上传失败");
      },
      draw(sample, back, x, y, sheen) {
        const unit = back && sample.backPrint ? 2 : 0;
        gl.uniform1i(art, unit);
        gl.uniform1i(field, unit + 1);
        gl.uniform2f(light, x, y);
        gl.uniform1f(grazing, sheen);
        gl.uniform1i(finish, back ? types[sample.id] : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  Sticker.createRenderer = function createRenderer(host, materials, onLoss) {
    const gpu = document.createElement("canvas"), cpu = document.createElement("canvas");
    let gl, scene, current, last, bitmap;
    gpu.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      gl = null;
      if (current === gpu) onLoss();
    });
    gpu.addEventListener("webglcontextrestored", () => { gl = undefined; });

    function clear() {
      gl?.clear();
      scene = current = last = bitmap = null;
      host.replaceChildren();
    }
    function bind(sample, mode) {
      clear();
      scene = sample;
      if (mode === "auto") {
        try {
          if (gl === undefined) gl = createGL(gpu);
          if (gl) {
            gpu.width = scene.width;
            gpu.height = scene.height;
            gl.bind(scene);
            current = gpu;
          }
        } catch (error) {
          console.warn("WebGL 2 不可用，切换到 Canvas 2D", error);
          gl?.clear();
          gl = null;
        }
      }
      if (!current) {
        cpu.width = scene.width;
        cpu.height = scene.height;
        bitmap = new ImageData(scene.width, scene.height);
        current = cpu;
      }
      host.append(current);
      return mode === "static" ? "静态双面" : current === gpu ? "WebGL 2" : "Canvas 2D";
    }
    function draw(back, x, y, grazing = 0) {
      if (last && last.back === back && last.x === x && last.y === y && last.grazing === grazing) return;
      last = { back, x, y, grazing };
      const start = performance.now();
      if (current === gpu) gl.draw(scene, back, x, y, grazing);
      else {
        const settings = { ...materials.defaults, x: x * 100, y: y * 100, grazing };
        const print = back && scene.backPrint ? scene.backPrint : scene;
        materials.render(print, back ? "special" : "paper", settings, "print", bitmap.data);
        cpu.getContext("2d").putImageData(bitmap, 0, 0);
      }
      return performance.now() - start;
    }
    return { bind, draw, clear };
  };
})();
