/** How the pictures of the README look around what the plugin draws: windows that are only there to show it in. */

/** Pixels of a character in the terminal. */
export const CHAR = { width: 8, height: 17 } as const
/** Pictures are taken at twice their size, so that they stay sharp on dense screens. */
export const DENSITY = 2

export const THEME: Readonly<Record<string, string>> = { error: '#ff7b7b' }
export const POINTER = { shape: 'M0 0V17L4 13.2L6.6 19.2L9.4 18L6.8 12.2H12.4Z', ring: 11 } as const

const GROUND = '#1e1e26'
const TEXT = '#f0f0f5'
const FAINT = '#8e8e99'
const ACCENT = '#d97757'
const UI = "'Segoe UI',system-ui,sans-serif"

export const PAGE = `
*{box-sizing:border-box}
body{margin:0;background:${GROUND};color:${TEXT};overflow:hidden}
.box{display:flex;min-width:0}
.text{white-space:pre-wrap;min-width:0}
.plain{position:relative;white-space:nowrap}
/* As VS Code draws a button: read in the extension 2.1.353. */
.framed{align-self:flex-start;min-height:22px;margin:2px 0;padding:1px 8px;border:1px solid #4a4a4a;border-radius:5px;background:#2a2a2a;font-weight:500}.primary{color:#fff;font-weight:600}
.heading{font-size:1.08em;font-weight:600;line-height:1.35;color:#fff}.heading.link{color:#4daafc}.link{color:#4daafc}
img{display:block;flex-shrink:0}
.faint{color:${FAINT}}.accent{color:${ACCENT}}.good{color:#7fc98b}
.pointer{position:absolute;left:8px;top:9px;width:1px;height:1px;overflow:visible;fill:#fff;stroke:#111;stroke-width:1.2;stroke-linejoin:round;z-index:9}
.pointer .press{fill:none;stroke:${ACCENT};stroke-width:2.5}

.title{height:30px;background:#2a2a34;color:${FAINT};font:12px/30px ${UI};text-align:center;position:relative}
.title i{position:absolute;top:10px;width:10px;height:10px;border-radius:5px}
.terminal{font:14.55px/${CHAR.height}px Consolas,'DejaVu Sans Mono',Menlo,monospace;position:relative;overflow:hidden;margin:0 ${CHAR.width}px}
.terminal .talk{position:absolute;left:0;right:0;bottom:0}
.terminal .row{height:${CHAR.height}px;white-space:pre}
.terminal .rule{height:9px;border-top:1px solid #7d7d8a;margin-top:8px}
.cells{display:inline-block;height:${CHAR.height}px;vertical-align:top;font-weight:bold}
.said{background:#33333f}.cursor{background:${TEXT};color:${GROUND}}

.panel{font:13px/18px ${UI};background:#181818;color:#ccc;overflow:hidden;display:flex;flex-direction:column}
.panel .tab{height:35px;line-height:35px;padding:0 16px;border-bottom:1px solid #2b2b2b;font-size:12px;flex-shrink:0}
.panel .talk{flex:1;min-height:0;padding:14px 18px;display:flex;flex-direction:column;gap:10px;justify-content:flex-end;overflow:hidden}
.asked{background:#2a2a2a;border:1px solid #3c3c3c;border-radius:6px;padding:6px 10px;align-self:flex-start}
.step{padding-left:16px;position:relative}
.step:before{content:'';position:absolute;left:0;top:6px;width:7px;height:7px;border-radius:4px;background:#7fc98b}
code{font:12px Consolas,monospace;color:#b9b9c4}
.band{margin:0 14px 8px;padding:8px 12px;border:1px solid #333;border-radius:6px;flex-shrink:0}
.band .head{display:flex;gap:8px;margin:-2px 0 8px;padding-bottom:6px;border-bottom:1px solid #333;font-weight:600}
.band .head{align-items:center}.band .head small{font-size:12px;font-weight:400;color:${FAINT}}
.band .head i{margin-left:auto;font-style:normal;font-weight:400;color:${FAINT}}
.ask{margin:0 14px 14px;border:1px solid #4a4a4a;border-radius:8px;padding:9px 12px;height:52px;background:#222;flex-shrink:0}

.app{font:13px/18px ${UI};background:#262624;color:#e8e6dc;display:flex;overflow:hidden}
.app .side{width:170px;background:#1f1e1d;padding:44px 12px 12px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:#a6a39a;flex-shrink:0}
.app .side b{color:#e8e6dc;font-weight:500;background:#33322f;border-radius:6px;padding:5px 8px}.app .side span{padding:5px 8px}
.app .main{flex:1;min-width:0;display:flex;flex-direction:column;padding:16px 28px 18px}
.app .talk{flex:1;min-height:0;display:flex;flex-direction:column;gap:11px;justify-content:flex-end;padding-bottom:14px}
.app .asked{align-self:flex-end;background:#141413;border-color:#141413;border-radius:12px;padding:8px 13px}
.app .widget{border:1px solid #44433f;border-radius:12px;background:#2c2b28;padding:9px 14px 10px;margin-bottom:9px}
.app .widget small{display:block;color:#a6a39a;font-size:11px;margin-bottom:5px}
.app .ask{margin:0;background:#30302e;border-color:#44433f;border-radius:14px}

.sheet{font:14px/20px ${UI};background:#181818;color:#ccc;padding:22px 26px;display:grid;gap:15px}
.sheet .line{display:flex;align-items:center;gap:22px}.sheet .line>span{color:${FAINT}}
.icon{width:512px;height:512px;background:#20222c;display:flex;flex-direction:column;justify-content:center;gap:40px;padding:0 76px}
.icon i{display:block;height:78px;border-radius:24px;overflow:hidden}.icon b{display:block;height:100%}
.social{width:640px;height:320px;display:flex;flex-direction:column;justify-content:center;gap:26px;padding:0 40px;background:#181818;font:17px/25px ${UI}}
.social h1{margin:0 0 6px;font-size:46px;line-height:52px;color:#fff}.social p{margin:0;color:${FAINT}}
.social .bars{font:13px/18px ${UI};color:#ccc}
`
