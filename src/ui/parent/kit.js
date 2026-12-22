// Spoločné pre stránku rodičovského kútika: tvorba HTML prvkov a štýl.
// Štýl je tu (nie v CSS súbore), aby ho strážil precache test spolu s ostatným kódom.

// h('button', { class: 'x', onclick }, 'text', dieťa…): vlastnosti on* sa priradia, ostatné sú atribúty.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k.startsWith('on')) el[k] = v;
    else if (v !== false && v !== undefined) el.setAttribute(k, v);
  });
  el.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export const CSS = `
#parent-page { position: fixed; inset: 0; z-index: 1000; overflow: auto; touch-action: pan-y;
  background: #eef3f8; color: #1c2b3a; font: 20px/1.45 Arial, sans-serif; -webkit-tap-highlight-color: transparent; }
#parent-page .page { max-width: 860px; margin: 0 auto; padding: 16px 20px 32px; }
#parent-page header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
#parent-page h1 { font-size: 30px; margin: 0; }
#parent-page h2 { font-size: 24px; margin: 0 0 8px; }
#parent-page section { background: #fff; border-radius: 14px; padding: 20px; margin-top: 16px; }
#parent-page p { margin: 8px 0; }
#parent-page .row { display: flex; flex-wrap: wrap; gap: 16px; margin: 14px 0 0; }
#parent-page button { min-height: 68px; min-width: 210px; padding: 10px 22px; border-radius: 12px;
  border: 2px solid #2b5fd6; background: #fff; color: #1d4499; font: bold 21px Arial, sans-serif; touch-action: manipulation; }
#parent-page button.main { background: #2b5fd6; color: #fff; }
#parent-page button:active { filter: brightness(0.9); }
#parent-page table { width: 100%; border-collapse: collapse; margin-top: 8px; }
#parent-page th, #parent-page td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #d5dee8; vertical-align: top; }
#parent-page .note { color: #55677a; font-size: 18px; }
#parent-page .msg { background: #e7f4e4; border-radius: 10px; padding: 12px 14px; margin-top: 14px; }
#parent-page .msg.bad { background: #fdeed8; }
#parent-page [hidden] { display: none; }
`;
