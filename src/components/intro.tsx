import { wideArt } from "@/riot/assets";

/** Açılış sahnesi: arma yerine oturur, kapılar açılır. Sekme başına bir kez, yalnızca tam sayfa yüklenince oynar.
    Karar sayfa çizilmeden verilir; bu yüzden React'ten bağımsız küçük bir betik. JavaScript yoksa hiç görünmez. */
const SCRIPT = `(function(){try{if(sessionStorage.acilis)return;sessionStorage.acilis=1}catch(e){return}
var d=document.documentElement,t,ev=["pointerdown","keydown","wheel"];d.dataset.intro="on";
function end(){clearTimeout(t);ev.forEach(function(n){removeEventListener(n,skip)});delete d.dataset.intro}
function skip(){if(d.dataset.intro!=="on")return;d.dataset.intro="skip";clearTimeout(t);t=setTimeout(end,460)}
ev.forEach(function(n){addEventListener(n,skip,{passive:true})});t=setTimeout(end,3250)})()`;

const TICKS = Array.from({ length: 48 }, (_, i) => i * 7.5), SPARKS = Array.from({ length: 12 }, (_, i) => i);
export function Intro() {
  return <><script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    <div className="intro" aria-hidden>
      {["Yasuo", "Yone"].map((c, i) => <div key={c} className={i ? "gate right" : "gate"}><span style={{ backgroundImage: `url(${wideArt(c)})` }} /><i /></div>)}
      <b className="beam" />
      <div className="forge">
        <svg className="halo" viewBox="-200 -200 400 400"><circle r="186" /><circle r="172" />{TICKS.map((a) => <path key={a} d={a % 45 ? "M0-184v8" : "M0-186v22"} transform={`rotate(${a})`} />)}</svg>
        <svg className="halo inner" viewBox="-200 -200 400 400"><circle r="146" strokeDasharray="70 21.7" /><path d="M0-158l9 12-9 12-9-12zM0 158l9-12-9-12-9 12zM-158 0l12 9 12-9-12-9zM158 0l-12 9-12-9 12-9z" /></svg>
        {["nw", "ne", "se", "sw"].map((side) => <svg key={side} className={`plate ${side}`} viewBox="0 0 100 100"><path d="M96 4v34L72 50 60 72 40 96H4l26-20 6-34 34-10z" /><path className="edge" d="M96 4L70 32 36 42 30 76 4 96" /></svg>)}
        <i className="wave" /><i className="wave two" />
        {SPARKS.map((i) => <i key={i} className="spark" style={{ "--a": `${i * 30 + (i % 2 ? 9 : 0)}deg`, "--far": `${i % 3 ? 250 : 340}px` } as React.CSSProperties} />)}
        <div className="core"><span /></div></div>
      <p className="intro-name"><span>AkdenizOS</span><b>LoL</b></p>
      <small>Geçmek için dokun</small></div></>;
}
