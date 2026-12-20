import { readFileSync } from "node:fs";
const { chromium } = require("playwright");
const F = (f: string) => readFileSync(`/home/user/test/client/public/fonts/${f}`).toString("base64");
const img = (f: string) => `data:image/png;base64,${readFileSync(`/tmp/concept/${f}`).toString("base64")}`;
const sh = "0 5px 0 #1a0f08,5px 0 0 #1a0f08,-5px 0 0 #1a0f08,0 -5px 0 #1a0f08,5px 5px 0 #1a0f08,-5px 5px 0 #1a0f08,5px -5px 0 #1a0f08,-5px -5px 0 #1a0f08";
const css = `@font-face{font-family:T;src:url(data:font/woff2;base64,${F("oakvale-title.woff2")})}
@font-face{font-family:X;src:url(data:font/woff2;base64,${F("oakvale-text.woff2")})}
html,body{margin:0;background:transparent;width:1080px;height:1920px;overflow:hidden;position:relative}
.dim{position:absolute;left:0;right:0;top:470px;height:1100px;background:radial-gradient(ellipse 62% 50% at 50% 50%,rgba(8,6,4,.78),rgba(8,6,4,.55) 60%,rgba(8,6,4,0) 100%)}
.spr{position:absolute;image-rendering:pixelated}
.cap{position:absolute;left:60px;right:60px;text-align:center;color:#e8e0cc;font-family:X;font-size:50px;line-height:1.3;text-shadow:${sh}}
.tag{position:absolute;left:0;right:0;text-align:center;color:#b8ac94;font-family:X;font-size:32px;text-shadow:${sh}}
.lab{position:absolute;text-align:center;color:#f1d9a0;font-family:T;font-size:46px;text-shadow:${sh}}`;
const cards: Record<string, string> = {
  colossus: `<div class=dim></div><img class=spr src="${img("colossus.png")}" style="left:${540 - 71 * 3.65}px;top:${1290 - 109 * 7.3}px;width:${71 * 7.3}px">
    <div class=cap style="top:1330px">a giant stitched from the dead<br>that breaks walls and gates</div><div class=tag style="top:1475px">concept art</div>`,
  mammoth: `<div class=dim></div><img class=spr src="${img("mammoth.png")}" style="left:${540 - 133 * 3.4}px;top:${1290 - 113 * 6.8}px;width:${133 * 6.8}px">
    <div class=cap style="top:1330px">a tusked beast with a war tower,<br>built to trample battle lines</div><div class=tag style="top:1475px">concept art</div>`,
  both: `<div class=dim></div>
    <img class=spr src="${img("colossus.png")}" style="left:${280 - 71 * 2.2}px;top:${1210 - 109 * 4.4}px;width:${71 * 4.4}px">
    <img class=spr src="${img("mammoth.png")}" style="left:${790 - 133 * 1.75}px;top:${1210 - 113 * 3.5}px;width:${133 * 3.5}px">
    <div class=lab style="left:40px;width:480px;top:1235px">🔥<br>bone colossus</div><div class=lab style="left:560px;width:480px;top:1235px">🧊<br>war mammoth</div>
    <div class=tag style="top:1475px">concept art</div>`,
};
(async () => {
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [k, html] of Object.entries(cards)) {
  await p.setContent(`<style>${css}</style>${html}`); await p.evaluate(() => (document as any).fonts.ready);
  await p.screenshot({ path: `/tmp/concept/card-${k}.png`, omitBackground: true });
}
await b.close(); console.log("cards ok");
})();
