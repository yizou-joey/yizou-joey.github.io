// Both offline studies use the same source pixels and the same material masks.
(() => {
  "use strict";
  Sticker.samples = [
    ["koala", "考拉", "IEEE VR 2027", "变色镜片", "蓝色镜片", "镜片模拟多层镀膜，转动光源可见蓝紫色偏移。",
      "IEEE VR 2027 Koala", "Iridescent Lenses", "See you in Melbourne!"],
    ["otter", "水獭", "IEEE VR 2026", "珠光浪花", "绿色浪花和镜片", "浪花和护目镜共用珠光油墨，绿色随光线泛出青蓝与珍珠白。",
      "IEEE VR 2026 Sudal", "Pearlescent Ink", "Sincere thanks to all my collaborators! Appreciated everyone who came by and chatted :)"],
    ["vr", "会议字标", "IEEE VR 2026", "蓝色烫箔", "中间一行 IEEE VR 字样", "整组文字用深蓝烫箔，观察反光经过小字时的可读性。",
      "IEEE VR 2026 Wordmark", "Blue Foil", "See you in Daegu!"],
    ["rooster", "公鸡", "ISMAR 2026", "陶瓷釉面", "红黄暖色块", "彩色笔画模拟圆润的上釉陶瓷，亮点随表面曲率移动。",
      "ISMAR 2026 Rooster", "Ceramic Glaze"],
    ["bridge", "香港天际线", "MMSys 2026", "拉丝银", "中间一组高楼", "灰色天际线换成银色横向拉丝，细桥索保留原有轮廓。",
      "MMSys 2026 Logo", "Brushed Silver"]
  ].map(([id, name, venue, special, region, note, caption, finish, message]) => ({
    id, name, venue, special, region, note, caption, finish, message
  }));

  function workerMain(createCore, createMaterials, createLighting) {
    const engine = createMaterials(createCore(), createLighting());
    self.onmessage = ({ data }) => {
      const sample = engine.prepare(...data);
      const buffers = Object.values(sample).filter(ArrayBuffer.isView).map(array => array.buffer);
      self.postMessage(sample, buffers);
    };
  }
  async function decode(id) {
    const image = new Image();
    image.src = `data:image/png;base64,${Sticker.examples[id]}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
    return { data, width, height };
  }

  // Sequential preparation bounds working memory; never fetch arbitrary file:// URLs.
  Sticker.loadSamples = async function loadSamples(items, materials, ready, failed, includeOriginal = true) {
    let worker, url;
    try {
      const code = `(${workerMain})(${Sticker.createCore}, ${Sticker.createMaterials}, ${Sticker.createLighting});`;
      url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
      worker = new Worker(url);
    } catch { /* Prepare locally when workers are blocked. */ }
    try {
      for (const item of items) {
        try {
          const clean = item.id === "rooster" ? await decode("roosterPrint") : undefined;
          const source = !includeOriginal && clean ? clean : await decode(item.id);
          const input = [item.id, source, clean, includeOriginal];
          let sample;
          if (worker) {
            try {
              sample = await new Promise((resolve, reject) => {
                worker.onmessage = event => resolve(event.data);
                worker.onerror = worker.onmessageerror = reject;
                worker.postMessage(input);
              });
            } catch {
              worker.terminate();
              worker = null;
            }
          }
          await ready(item, sample ?? materials.prepare(...input));
        } catch (error) {
          console.error(item.id, error);
          failed(item);
        }
      }
    } finally {
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    }
  };
})();
