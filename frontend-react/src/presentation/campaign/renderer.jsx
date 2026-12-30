import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import parse from 'html-react-parser';
import {GDU_LOGO} from '../gduLogo';
import {CampaignLibrary} from './CampaignLibrary';
import fonts from './fonts.txt?raw';
import './campaign.css';

const roots = new WeakMap();
let revision = 0;
function paint(element, children) {
  if (!roots.has(element)) roots.set(element, createRoot(element));
  // Form editors also update their DOM directly between controller renders.
  const key = ++revision;
  flushSync(() => roots.get(element).render(<React.Fragment key={key}>{children}</React.Fragment>));
}

export function initialize() {
  paint(document.getElementById('root'), <>
    <style id="fonts">{fonts}</style>
    <div className="app">
      <aside className="side">
        <div className="brand"><img src={GDU_LOGO} alt="Đại học Gia Định"/>
          <div>Đại học Gia Định<small>Smart CRM Campaign</small></div>
        </div>
        <nav aria-label="Điều hướng chính"/>
        <div className="foot"><button data-a="reset">Đặt lại dữ liệu mẫu</button></div>
      </aside>
      <div><header className="top"/><main/></div>
    </div>
    <dialog/><div className="tip" popover="manual"/><div id="menu" role="menu"/>
    <div id="toast" popover="manual" role="status"/>
  </>);
}

export function mountNavigation(nav,icons,view,counts,ico) {
  const active = ({camp:'camps',castv:'camps',cwiz:'camps',plan:'plans',studio:'library',audv:'aud'})[view] || view;
  paint(document.querySelector('.side nav'), <>
    {nav.map(([id,label]) => id==='g' ? <div className="grp" key={label}>{label}</div> :
      <button key={id} data-a="go" data-v={id} aria-current={active===id?'page':undefined}>
        {parse(ico(icons[id]))}<span>{label}</span>{counts[id] > 0 && <b>{counts[id]}</b>}
      </button>)}
    <button onClick={()=>location.assign('?social')}>{parse(ico('megaphone'))}<span>Social &amp; Broadcast</span></button>
  </>);
}

// Render the ported view templates as React nodes, retaining data-a/data-i actions.
export function nodes(markup) {
  return parse(markup || '', {replace(node) {
    if (node.type==='script') return <></>;
    if (node.name==='input' && node.attribs.type==='file') delete node.attribs.value;
  }});
}
export function mountPage(view,model) {
  paint(document.querySelector('main'), view==='library' ? <CampaignLibrary {...model}/> : nodes(model));
}
export function mountToolbar(html) { paint(document.querySelector('header.top'),nodes(html)); }
export function mountDialog(dialog,html) { paint(dialog,nodes(html)); }
