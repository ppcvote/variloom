const dark = `
  color-scheme:dark;--paper:#141716;--surface:#202523;--ink:#f0f2ed;--quiet:#a6b3ab;
  --rule:#39433e;--accent:#a5e6c7;--on:#0d372a;--mat:#232a27`

export const styles = `
:root{
  color-scheme:light;--paper:#f8f8f4;--surface:#fff;--ink:#18251f;--quiet:#53645d;
  --rule:#d8ded8;--accent:#165941;--on:#fff;--mat:#eaece6
}
@media(prefers-color-scheme:dark){:root:not([data-theme]){${dark}}}
:root[data-theme="dark"]{${dark}}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0 auto;max-width:2200px;padding:0 3vw 48px;background:var(--paper);color:var(--ink);
  font:14px/1.5 system-ui,"Microsoft JhengHei",sans-serif;overflow-wrap:anywhere}
.mast,strong,nav,.actions,.controls,.lineage,.lineage span,#filters div{display:flex;align-items:center;gap:10px}
.mast{padding:20px 0 12px;color:var(--quiet);font:12px ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase}
strong{color:var(--ink);font:700 14px system-ui;letter-spacing:.16em;margin-right:8px}
svg{color:var(--accent)}
h1{margin:0;max-width:38em;font-size:clamp(21px,2.2vw,32px);line-height:1.35;font-weight:550;
  text-wrap:balance;line-break:strict;word-break:normal}
p{margin:6px 0 18px;color:var(--quiet)}
nav{gap:12px 18px;flex-wrap:wrap;border-block:1px solid var(--rule);padding:12px 0;font-size:13px}
button,select,#filters summary,#command{border:1px solid var(--rule);border-radius:8px;background:var(--surface);
  color:var(--ink);padding:8px 14px;font:inherit;cursor:pointer}
button:hover:not(:disabled),#filters summary:hover{border-color:var(--accent)}
:focus-visible{outline:3px solid #df8c24;outline-offset:2px}
button:disabled{opacity:.52;cursor:default}
#theme,.controls button,.star{font-size:22px;line-height:1;padding:0;width:40px;height:40px;border-radius:50%}
#theme,#close,.actions{margin-left:auto}
input{accent-color:var(--accent);vertical-align:middle}
#copy{background:var(--accent);color:var(--on);border-color:transparent}
#filters[open]{width:100%}
#filters summary{width:fit-content}
#filters div{flex-wrap:wrap;padding-top:12px}
select{margin-left:8px;max-width:min(13em,70vw)}
label,summary{cursor:pointer}
.notes{color:var(--accent);font-size:13px}
.notes div:not(:empty){margin-top:10px}
#command{width:100%;cursor:text;font-family:monospace}
main{display:grid;gap:24px 16px;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));align-items:start;margin-top:20px}
article{position:relative;min-width:0}
.zoom,img{display:block;width:100%}
.zoom{cursor:zoom-in;border:none;border-radius:10px;padding:0;overflow:hidden;background:var(--mat)}
img{aspect-ratio:1;object-fit:contain}
.star{position:absolute;right:12px;top:12px;background:#17211fc9;border:1px solid #ffffff59;color:white}
button[aria-pressed=true]{background:#ffda72;color:#27322c;border-color:transparent}
.caption{font-size:13px;color:var(--quiet);padding:9px 1px 0}
.lineage{flex-wrap:wrap;gap:5px 8px;min-height:26px;font:12px ui-monospace,monospace}
.lineage span{gap:4px}
.lineage b{font-weight:600;color:var(--ink)}
.lineage i{width:30px;height:30px;background-size:cover;background-position:center;border-radius:5px}
i{display:none}
article .caption{display:flex;align-items:baseline;justify-content:space-between;gap:4px 10px;flex-wrap:wrap}
article details[open]{width:100%}
summary:hover,summary:focus-visible,small,output{color:var(--accent)}
dl div{display:flex;gap:12px;justify-content:space-between;padding:7px 0;border-top:1px solid var(--rule)}
dd{margin:0;text-align:right;color:var(--ink)}
small{display:block;font-size:12px}
pre{white-space:pre-wrap;line-height:1.6;font-family:inherit}
ul{padding-left:16px;font:12px/1.6 monospace}
body:has(dialog[open]){overflow:hidden}
dialog{border:1px solid var(--rule);border-radius:14px;padding:0;width:94vw;max-width:1800px;height:90vh;
  height:90dvh;background:var(--paper);color:var(--ink)}
dialog[open]{display:grid;grid-template-columns:minmax(0,1fr) minmax(290px,24%);grid-template-rows:minmax(0,1fr)}
dialog::backdrop{background:#070d0cce}
#frame{overflow:auto;min-height:0;background:var(--mat)}
#large{display:block;width:100%;height:100%;padding:0;border:0;background:transparent;cursor:zoom-in}
#large[aria-pressed=true]{width:200%;height:auto;cursor:zoom-out}
#large:focus-visible{outline-offset:-3px}
#large img{height:100%;aspect-ratio:auto}
#large[aria-pressed=true] img{height:auto}
aside{display:flex;flex-direction:column;min-height:0;padding:18px}
#info{overflow:auto;padding-right:4px}
#info summary{margin-top:12px}
.controls{margin-bottom:10px}
@media(max-width:760px){
  .mast{padding-top:12px;gap:6px;font-size:11px}
  strong{font-size:12px;gap:5px}
  nav{gap:10px}
  .actions{margin:0;width:100%}
  .actions button{flex:auto;padding-inline:6px}
  main{gap:18px 10px;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr))}
  dialog[open]{grid-template-columns:100%;grid-template-rows:58% 42%}
  aside{padding:12px}
  .controls{margin-bottom:0}
}
`
