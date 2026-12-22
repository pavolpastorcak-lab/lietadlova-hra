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
#parent-page .slider { display: flex; align-items: center; gap: 18px; margin-top: 10px; }
#parent-page .slider label { width: 190px; font-weight: bold; }
#parent-page .slider output { width: 76px; text-align: right; font-weight: bold; font-variant-numeric: tabular-nums; }
#parent-page input[type=range] { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; height: 68px;
  margin: 0; background: transparent; touch-action: none; }
#parent-page input[type=range]::-webkit-slider-runnable-track { height: 14px; border-radius: 7px; background: #c5d5ee; }
#parent-page input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 52px; height: 52px; margin-top: -19px;
  border-radius: 50%; border: 4px solid #fff; background: #2b5fd6; box-shadow: 0 1px 5px rgba(0, 0, 0, 0.45); }
#parent-page input[type=range]:disabled { opacity: 0.45; }
#parent-page .msg { background: #e7f4e4; border-radius: 10px; padding: 12px 14px; margin-top: 14px; }
#parent-page .msg.bad { background: #fdeed8; }
#parent-page [hidden] { display: none; }
#parent-page h3 { font-size: 20px; margin: 16px 0 0; }
#parent-page .choice button { min-width: 150px; }
#parent-page button[aria-pressed=true] { background: #2b5fd6; color: #fff; border: 5px solid #102a66; }
#parent-page button:disabled { opacity: 0.45; }
#parent-page .bars { display: flex; gap: 10px; margin: 14px 0; }
#parent-page .bar { flex: 1; display: flex; flex-direction: column; align-items: center; font-size: 17px; white-space: nowrap; }
#parent-page .bar .col { display: flex; align-items: flex-end; width: 100%; height: 120px; border-bottom: 2px solid #55677a; }
#parent-page .bar i { display: block; width: 100%; background: #2b5fd6; border-radius: 6px 6px 0 0; }
`;
