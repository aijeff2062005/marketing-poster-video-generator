import React from 'react';
import {nodes} from './renderer';

export function CampaignLibrary(m) {
  const {l,items,types,icons,ty,st,stOf}=m;
  const icon = k=>nodes(m.ico(k));
  const create = 'Tạo '+(l.type?types[l.type].toLowerCase():'nội dung');
  const filtered = l.type||l.status||l.camp||l.q||l.tag;
  return <>
    <div className="head"><div><h1>Kho nội dung</h1><p>Tạo, duyệt và sử dụng lại nội dung cho mọi chiến dịch.</p></div>
      <button className="btn p big" data-a="new">{icon('sparkles')}{create}</button></div>
    <div className="tys" role="group" aria-label="Loại nội dung">
      {Object.entries({'':'Tất cả',...types}).map(([k,label])=>{
        const count=k?ty.filter(c=>c.type===k).length:ty.length;
        return <button key={k} data-a="lt" data-k={k} aria-pressed={l.type===k} className={'t-'+(k||'all')+(count?'':' nil')}>
          <span className="ib">{icon(icons[k]||'library')}</span><span>{label}</span><b>{count}</b></button>;
      })}
    </div>
    <div className="lbar">
      <div className="seg" role="group" aria-label="Trạng thái">
        {Object.entries({'':'Tất cả',review:'Chờ duyệt',approved:'Đã duyệt',draft:'Bản nháp',exp:'Hết hạn'}).map(([k,label])=>
          <button key={k} data-a="ls" data-k={k} aria-pressed={l.status===k}>{label}<b>{k?st.filter(c=>stOf(c)===k).length:st.length}</b></button>)}
      </div>
      <span className="gap"/>
      <div className="seg ic2" role="group" aria-label="Kiểu hiển thị">
        {['grid','list'].map(k=><button key={k} data-a="lv" data-k={k} aria-pressed={l.view===k} aria-label={k==='grid'?'Dạng lưới':'Dạng danh sách'}>{icon(k==='grid'?'layout-grid':'list')}</button>)}
      </div>
      <i className="brk"/>
      <label className="srch lsr">{icon('search')}<input type="search" placeholder="Tìm theo tên hoặc tag" data-i="lib" data-k="q" defaultValue={l.q}/></label>
      <select className="in" aria-label="Chiến dịch" data-i="lib" data-k="camp" defaultValue={l.camp}>{nodes(m.campaigns)}</select>
      <select className="in" aria-label="Tag" data-i="lib" data-k="tag" defaultValue={l.tag}><option value="">Mọi tag</option>{m.tags.map(([t,n])=><option key={t} value={t}>{t} ({n})</option>)}</select>
      <select className="in" aria-label="Sắp xếp" data-i="lib" data-k="sort" defaultValue={l.sort}>
        <option value="new">Mới nhất</option><option value="old">Cũ nhất</option><option value="name">Tên A đến Z</option>
      </select>
    </div>
    {!items.length ? <div className="panel none"><span className="ib">{icon(icons[l.type]||'library')}</span>
      <h2>{filtered?'Không có nội dung khớp':'Kho đang trống'}</h2><div className="row">
      {filtered&&<button className="btn" data-a="lclr">Bỏ bộ lọc</button>}<button className="btn p" data-a="new">{create}</button></div></div>
    : l.view==='list' ? <div className="panel tw lpn"><table className="ltb"><thead><tr>
      {['STT','Nội dung','Loại','Trạng thái','Campaign','Người tạo','Ngày tạo','Cập nhật','Hết hạn',''].map(t=><th key={t}>{t}</th>)}
    </tr></thead><tbody>{items.map((c,i)=><tr key={c.id}>
      <td className="n">{i+1}</td><td><button className="link" data-a="open" data-id={c.id}>{c.title}</button>{nodes(m.tgS(c))}</td>
      <td>{types[c.type]}</td><td>{nodes(m.stTag(c))}</td><td>{nodes(m.campCnt(c))}</td><td>{nodes(m.who(c.by))}</td>
      <td>{m.fts(c.created)}</td><td>{m.fts(c.at)}</td><td>{nodes(m.expTx(c))}</td><td>{nodes(m.dots(c))}</td>
    </tr>)}</tbody></table></div>
    : <div className="lgrid">{items.map(c=><article key={c.id} className={'lc t-'+c.type}>
      <button className="cover" data-a="open" data-id={c.id} aria-label={'Mở '+c.title}>{nodes(m.cover(c))}</button>{nodes(m.dots(c))}
      <div className="lb"><div className="row sp"><span className="lt">{icon(icons[c.type])}{types[c.type]}</span>{nodes(m.stTag(c))}</div>
        <h3><button data-a="open" data-id={c.id}>{c.title}</button></h3>{nodes(m.tgS(c))}
        <dl className="lmeta"><dt>Ngày tạo</dt><dd>{m.fts(c.created)}</dd><dt>Cập nhật</dt><dd>{m.fts(c.at)}</dd><dt>Hết hạn</dt><dd>{nodes(m.expTx(c))}</dd></dl>
        <div className="lft"><span className="row">{nodes(m.campCnt(c))} Campaign</span>{nodes(m.who(c.by))}</div>
      </div></article>)}</div>}
  </>;
}
