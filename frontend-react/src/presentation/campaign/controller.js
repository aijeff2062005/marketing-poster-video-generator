import {mountNavigation,mountPage,mountDialog,mountToolbar} from './renderer';
import qrcode from './qr';
import {AS,ICO} from './assets';
'use strict';
/* ===== Tiện ích ===== */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=n=>n==null?'–':Math.round(n).toLocaleString('en-US');
const p2=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`;
const D=s=>new Date(s),day=s=>s.slice(0,10);
const fd=s=>`${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)}`,ft=s=>s.slice(11,16),fdt=s=>`${fd(s)} ${ft(s)}`;
const addD=(s,n)=>{const d=D(s.length>10?s:s+'T00:00');d.setDate(d.getDate()+n);return iso(d)};
const WD=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(a,r)=>a[Math.floor(r()*a.length)];

/* ===== Đồng bộ logo chính thức từ Campaign (Leaflet / Brochure / Email) ===== */
if(location.protocol.startsWith('http')){AS.logo='/static/logos/logo-blue-horizontal.png';AS.crest='/static/logos/logo-blue-compact.png';AS.lr=2.927;}
/* ===== Danh mục ===== */
const CH={fb:['FB','Facebook'],ig:['IG','Instagram'],tt:['TT','TikTok'],yt:['YT','YouTube'],zalo:['ZA','Zalo OA'],li:['LI','LinkedIn'],email:['EM','Email']};
const CHX={gg:['GG','Google Ads'],sms:['SM','SMS']},cn=k=>(CH[k]||CHX[k])[1];
const TY={article:'Bài viết',poster:'Poster',video:'Video',email:'Email template',brochure:'Brochure',leaflet:'Leaflet'};
const FIT={article:['fb','zalo','li'],poster:['fb','ig','zalo','li'],video:['tt','yt','fb','ig'],email:[],brochure:[],leaflet:[]};
const GOLD={fb:'20:00',ig:'12:00',tt:'19:30',yt:'18:00',zalo:'09:00',li:'08:30',email:'09:30'};
const ST={draft:['Bản nháp',''],review:['Chờ duyệt','warn'],approved:['Đã duyệt','good'],exp:['Hết hạn','bad']};
const PG={cntt:'Công nghệ thông tin',qtkd:'Quản trị kinh doanh',mkt:'Marketing',mba:'Thạc sĩ Quản trị kinh doanh'};
const pgn=k=>PG[k]||'Chưa chọn';
const TP={tuyensinh:'Tuyển sinh',openday:'Open Day',hocbong:'Học bổng'};
const AU={hs12:'Học sinh lớp 12',phuhuynh:'Phụ huynh',cuunhan:'Cử nhân, người đi làm'};
const TO={gan:'Gần gũi',trang:'Trang trọng',nang:'Năng động'};
const STG=['Mới','Đã liên hệ','Quan tâm','Đã nộp hồ sơ'];
const OWN=['Nguyễn Thu Hà','Trần Quốc Nam','Lê Minh Châu'];
const UNI='Đại học Gia Định',URL_='giadinh.edu.vn';
const LIM={fb:63206,ig:2200,tt:2200,yt:5000,zalo:null,li:3000};

const seedFacts=()=>[
 ['nam','Năm tuyển sinh','2027','Đề án tuyển sinh'],
 ['cntt_ct','Chỉ tiêu Công nghệ thông tin','320 sinh viên','Đề án tuyển sinh'],['cntt_hp','Học phí Công nghệ thông tin','32,000,000 đồng/năm','Phòng Tài chính'],
 ['qtkd_ct','Chỉ tiêu Quản trị kinh doanh','280 sinh viên','Đề án tuyển sinh'],['qtkd_hp','Học phí Quản trị kinh doanh','28,000,000 đồng/năm','Phòng Tài chính'],
 ['mkt_ct','Chỉ tiêu Marketing','120 sinh viên','Đề án tuyển sinh'],['mkt_hp','Học phí Marketing','34,000,000 đồng/năm','Phòng Tài chính'],
 ['mba_ct','Chỉ tiêu Thạc sĩ QTKD','60 học viên','Viện Sau đại học'],['mba_hp','Học phí Thạc sĩ QTKD','48,000,000 đồng/năm','Viện Sau đại học'],
 ['od_ngay','Ngày Open Day','17/01/2027','Phòng Truyền thông'],['od_gio','Giờ mở cửa Open Day','08:00 đến 16:00','Phòng Truyền thông'],['od_noi','Địa điểm Open Day','Sân trường, cơ sở chính','Phòng Truyền thông'],
 ['hb_suat','Số suất học bổng Tài năng','50 suất','Hội đồng học bổng'],['hb_muc','Mức học bổng cao nhất','100% học phí năm nhất','Hội đồng học bổng'],['hb_han','Hạn nộp hồ sơ học bổng','28/02/2027','Hội đồng học bổng']
].map(([id,label,value,src])=>({id,label,value,src,ok:id==='nam'}));

/* ===== Bộ sinh nội dung (mô phỏng AI bằng khuôn mẫu + kho số liệu) ===== */
let S;
const F=id=>S.facts.find(f=>f.id===id)?.value||'';
const cap=s=>s[0].toUpperCase()+s.slice(1);
function copy(b,v=0){
 const p=PG[b.prog],you={hs12:'em',phuhuynh:'quý phụ huynh',cuunhan:'anh/chị'}[b.aud],kid=b.aud==='phuhuynh'?'con':you,Y=cap(you);
 const ct=F(b.prog+'_ct'),hp=F(b.prog+'_hp'),y=F('nam');
 let hooks,title,sub,lead,pts,cta;
 if(b.topic==='openday'){
  title='Một ngày làm sinh viên GDU';sub=`${F('od_gio')}, ngày ${F('od_ngay')}`;
  hooks=[`${Y} từng thử ngồi vào một lớp học đại học chưa?`,`Ngày ${F('od_ngay')}, cổng trường mở cho ${you}.`,p?`Muốn biết ngành ${p} học gì, cách nhanh nhất là đến học thử.`:'Muốn biết đại học học gì, cách nhanh nhất là đến học thử.'];
  lead=`Open Day ${y} là ngày ${you} có thể học thử${p?` ngành ${p}`:''}, vào phòng thực hành và hỏi thẳng giảng viên những điều còn băn khoăn.`;
  pts=[`Thời gian: ${F('od_gio')}, ngày ${F('od_ngay')}`,`Địa điểm: ${F('od_noi')}`,`Học thử cùng giảng viên${p?` ngành ${p}`:''}`,'Tư vấn riêng về phương thức xét tuyển và học phí'];cta='Giữ chỗ Open Day';
 }else if(b.topic==='hocbong'){
  title='Học bổng Tài năng GDU';sub=`${F('hb_suat')}, cao nhất ${F('hb_muc')}`;
  hooks=[`${F('hb_suat')} học bổng đang chờ hồ sơ của ${kid}.`,`Học phí không nên là lý do khiến ${kid} bỏ lỡ ngành mình thích.`,`Hồ sơ học bổng ${y} gồm những gì? Ngắn hơn ${you} nghĩ.`];
  lead=`Trường dành ${F('hb_suat')} học bổng Tài năng cho tân sinh viên ${y}${p?`, trong đó có ngành ${p}`:''}. Mức cao nhất là ${F('hb_muc')}.`;
  pts=[`Số lượng: ${F('hb_suat')}`,`Mức cao nhất: ${F('hb_muc')}`,`Hạn nộp hồ sơ: ${F('hb_han')}`,'Hồ sơ gồm học bạ, bài luận ngắn và thành tích nếu có'];cta='Xem điều kiện học bổng';
 }else if(!p){
  title='Chọn ngành tại GDU';sub=`Tuyển sinh năm ${y}`;
  hooks=['Chọn ngành nào khi vẫn còn phân vân?',`Trước khi nộp hồ sơ, ${you} nên hỏi trường những gì?`,`${UNI} tuyển sinh năm ${y}.`];
  lead=`Cán bộ tuyển sinh của ${UNI} tư vấn theo sở thích và kết quả học tập, giúp ${you} chọn ngành phù hợp trước khi nộp hồ sơ.`;
  pts=['Tư vấn chọn ngành với cán bộ tuyển sinh','Giải đáp học phí và học bổng của từng ngành','Xét tuyển bằng học bạ hoặc điểm thi tốt nghiệp THPT',`Thông tin chi tiết tại ${URL_}`];cta='Nhận tư vấn chọn ngành';
 }else{
  title=`Học ${p} tại GDU`;sub=`Tuyển ${ct} năm ${y}`;
  hooks=[`Một tuần học ${p} trông như thế nào?`,`Chọn ngành ${p}, ${you} nên hỏi gì trước khi nộp hồ sơ?`,`Ngành ${p} tuyển ${ct} trong năm ${y}.`];
  lead=`Chương trình ${p} tại ${UNI} đi từ nền tảng đến dự án thật: ${you} thấy rõ ${kid==='con'?'con':'mình'} sẽ học gì, làm gì và được ai hướng dẫn trong từng học kỳ.`;
  pts=[`Chỉ tiêu: ${ct}`,`Học phí: ${hp}`,b.prog==='mba'?'Lịch học tối và cuối tuần, phù hợp người đi làm':'Có dự án làm cùng doanh nghiệp trong chương trình',b.prog==='mba'?'Xét tuyển bằng hồ sơ và phỏng vấn':'Xét tuyển bằng học bạ hoặc điểm thi tốt nghiệp THPT'];cta='Nhận tư vấn ngành học';
 }
 const close={gan:`Còn điều gì chưa rõ, ${you} cứ nhắn cho trường nhé.`,trang:`Nhà trường trân trọng kính mời ${you} tìm hiểu và đăng ký tư vấn.`,nang:`Đăng ký ngay hôm nay và rủ thêm bạn bè cùng tham gia!`}[b.tone];
 return{p,you,kid,hooks,hook:hooks[v%3],title,sub,lead,pts,cta,close,msg:(b.msg||'').trim()};
}
function articleText(b,k,v){
 const c=copy(b,v),m=c.msg?c.msg+'\n\n':'',tags=`#GDU #DaiHocGiaDinh #${({tuyensinh:'ChonNganh',openday:'OpenDay',hocbong:'HocBong'})[b.topic]} #TuyenSinh${F('nam')}`;
 const list=c.pts.map(x=>'• '+x).join('\n');
 if(k==='tt'||k==='ig')return`${c.hook}\n\n${c.sub}. ${c.cta} tại link trên trang cá nhân.\n\n${tags}`;
 if(k==='yt')return`${c.hook}\n\n${c.lead}\n\n${list}\n\n${c.cta}: ${URL_}`;
 if(k==='li')return`${c.hook}\n\n${c.lead}\n\n${m}${list}\n\nThông tin chi tiết: ${URL_}`;
 if(k==='zalo')return`${c.title}\n\n${c.lead}\n\n${list}\n\nNhắn "TƯ VẤN" cho Zalo OA của trường để được hỗ trợ.`;
 return`${c.hook}\n\n${c.lead}\n\n${m}${list}\n\n${c.close}\n👉 ${c.cta}: ${URL_}\n\n${tags}`;
}
function generate(type,b,v=0){
 const c=copy(b,v);
 if(type==='article')return{v,t:Object.fromEntries(['fb','ig','tt','li','zalo','yt'].map(k=>[k,articleText(b,k,v)]))};
 if(type==='poster')return{tpl:['trang','vang','giang','navy'][(v+({tuyensinh:0,openday:1,hocbong:3}[b.topic]))%4],size:'4:5',title:c.title,sub:c.sub,info:c.msg||c.pts.slice(b.topic==='tuyensinh'?1:b.topic==='openday'?1:2,b.topic==='hocbong'?4:3).join('\n'),cta:c.cta};
 if(type==='video')return{ratio:'9:16',scenes:[
  {d:3,tx:c.hook,vo:c.hook,sh:'Cận mặt một sinh viên nhìn vào máy quay'},
  {d:5,tx:c.title,vo:c.lead.split(/[.:]/)[0]+'.',sh:'Toàn cảnh sân trường, sinh viên đi qua giảng đường'},
  {d:5,tx:c.pts[0],vo:c.pts[0]+'.',sh:b.prog==='mkt'?'Nhóm sinh viên trình bày ý tưởng chiến dịch':'Nhóm sinh viên làm việc trong phòng thực hành'},
  {d:5,tx:c.pts[1],vo:c.pts[1]+'.',sh:'Giảng viên trao đổi với từng nhóm nhỏ'},
  {d:4,tx:c.cta,vo:`${c.cta} tại ${URL_}.`,sh:'Logo trường trên nền trơn'}]};
 if(type==='email')return{sa:b.topic==='openday'?'{{ten}} ơi, trường giữ cho em một chỗ ở Open Day':c.hook,sb:`${c.title}: ${c.sub}`,pre:c.pts[2],head:c.title,body:`Chào {{ten}},\n\n${c.lead}${c.msg?'\n\n'+c.msg:''}`,pts:c.pts.join('\n'),cta:c.cta,end:c.close};
 if(type==='brochure')return{pn:[
  {h:'Cách nộp hồ sơ',t:'Chọn ngành và phương thức xét tuyển\nĐăng ký trực tuyến\nNộp hồ sơ và theo dõi kết quả'},
  {h:'Liên hệ tuyển sinh',t:`${UNI}\n${URL_}\nZalo OA: ${UNI}`},{h:c.title,t:c.sub},
  {h:c.you==='anh/chị'?'Chương trình':c.p?'Học gì ở '+c.p+'?':'Vì sao chọn GDU?',t:c.lead},{h:'Thông tin chính',t:c.pts.join('\n\n')},
  {h:'Học bổng Tài năng',t:`${F('hb_suat')}, cao nhất ${F('hb_muc')}.\n\nHạn nộp hồ sơ: ${F('hb_han')}`}]};
 return{pn:[{h:c.title,t:c.sub},{h:c.hook,t:c.lead+'\n\n'+c.pts.join('\n')+`\n\n${c.cta}: ${URL_}`}]};
}
const textOf=c=>{const d=c.data;switch(c.type){case'article':return Object.values(d.t).join('\n');case'poster':return[d.title,d.sub,d.info,d.cta].join('\n');case'video':return d.scenes.map(s=>s.tx+'\n'+s.vo).join('\n');case'email':return hz(d)?[d.sa,d.sb,d.pre,hP(d.html).tx].join('\n'):[d.sa,d.sb,d.pre,d.head,d.body,d.pts,d.cta,d.end].join('\n');default:return d.pn.map(p=>p.h+'\n'+p.t).join('\n')}};
/* Kiểm tra trước khi duyệt: số liệu phải có trong kho, không dùng từ cấm */
const NUM=/(?<![\p{L}\d])\d+(?:[.,/:]\d+)*\s?%?/gu;
/* Phần bắt buộc còn trống */
function miss(c){const d=c.data,e=x=>!String(x||'').trim();switch(c.type){case'article':return FIT.article.filter(k=>e(d.t[k])).map(k=>'nội dung cho '+CH[k][1]);case'poster':return d.img||!e(d.title)?[]:['tiêu đề hoặc ảnh'];case'video':return d.scenes.some(s=>e(s.tx))?['chữ trên màn hình ở một số cảnh']:[];case'email':return(hz(d)?[['sa','tiêu đề A'],['html','mã HTML của email']]:[['sa','tiêu đề A'],['head','đề mục'],['body','nội dung'],['cta','nút bấm']]).filter(x=>e(d[x[0]])).map(x=>x[1]);case'brochure':return d.pn.some(p=>e(p.h))?['đề mục ở một số mặt']:[];case'leaflet':return d.pn.some(p=>e(p.h))?['đề mục ở một số mặt']:[];default:return[]}}
const isUnc=t=>audit({type:'raw',raw:t}).unc.length>0;
function audit(c){
 const t=c.raw??textOf(c),norm=x=>x.replace(/\s/g,'');
 const ok=new Set(S.facts.flatMap(f=>(f.value.match(NUM)||[]).map(norm)));
 const nums=[...new Set((t.match(NUM)||[]).map(norm))].filter(x=>x.length>1);
 const bad=nums.filter(x=>!ok.has(x)),low=t.toLowerCase();
 const okc=new Set(S.facts.filter(f=>f.ok).flatMap(f=>(f.value.match(NUM)||[]).map(norm))),unc=nums.filter(x=>ok.has(x)&&!okc.has(x));const words=S.ban.filter(w=>low.includes(w.toLowerCase()));
 const brand=c.type==='poster'||c.type==='email'&&!hz(c.data)||/gia định|giadinh|gdu/i.test(t);
 const ms=c.raw!=null?[]:miss(c);return{nums,bad,unc,words,brand,ms,pass:!ms.length&&!words.length&&brand};
}

/* ===== Dữ liệu mẫu ===== */
function seed(){
 S={v:3,now:'2026-12-19T15:30',role:'lead',facts:seedFacts(),ban:['tốt nhất','số 1','hàng đầu','duy nhất','cam kết việc làm'],conn:{fb:1,ig:1,tt:1,yt:1,zalo:1,li:0,email:1,gg:1,sms:1},seq:500,log:[]};
 S.camps=[
  {id:'c1',name:'Tuyển sinh đại học 2027',topic:'tuyensinh',aud:'hs12',from:'2026-12-01',to:'2027-08-31',target:400,on:true,owner:OWN[0],ch:['fb','ig','tt','yt','zalo']},
  {id:'c2',name:'Open Day 17/01/2027',topic:'openday',aud:'hs12',from:'2026-12-08',to:'2027-01-17',target:120,on:true,owner:OWN[1],ch:['fb','ig','tt','zalo','email']},
  {id:'c4',name:'Thạc sĩ đợt 1 năm 2027',topic:'tuyensinh',aud:'cuunhan',from:'2026-12-03',to:'2027-02-15',target:60,on:true,owner:OWN[2],ch:['fb','li','email']},
  {id:'c3',name:'Học bổng Tài năng 2027',topic:'hocbong',aud:'phuhuynh',from:'2027-01-05',to:'2027-02-28',target:80,on:false,owner:OWN[0],ch:['fb','zalo','email']}];
 const C=(id,type,title,camp,status,prog,topic,aud,tone,by,at,v=0,size)=>{const b={prog,topic,aud,tone,msg:''};const c={id,type,title,camp,status,brief:b,by,at,ver:1,data:generate(type,b,v)};if(size)c.data.size=size;return c};
 S.contents=[
  C('n1','article','Một tuần học Công nghệ thông tin','c1','approved','cntt','tuyensinh','hs12','gan','Phạm Ngọc Lan','2026-12-02T10:00'),
  C('n2','poster','Poster tuyển sinh Marketing','c1','approved','mkt','tuyensinh','hs12','nang','Đỗ Anh Khoa','2026-12-03T14:00',2),
  C('n3','video','Video hỏi đáp Quản trị kinh doanh','c1','approved','qtkd','tuyensinh','hs12','nang','Đỗ Anh Khoa','2026-12-05T09:00',1),
  C('n4','article','Giới thiệu Open Day','c2','approved','cntt','openday','hs12','gan','Phạm Ngọc Lan','2026-12-08T09:00'),
  C('n5','poster','Poster Open Day','c2','approved','cntt','openday','hs12','nang','Đỗ Anh Khoa','2026-12-08T15:00'),
  C('n6','email','Email mời Open Day','c2','approved','cntt','openday','hs12','gan','Phạm Ngọc Lan','2026-12-09T10:00'),
  C('n7','article','Học thạc sĩ khi đang đi làm','c4','approved','mba','tuyensinh','cuunhan','trang','Phạm Ngọc Lan','2026-12-03T10:00',1),
  C('n8','video','Video nhắc lịch Open Day','c2','review','mkt','openday','hs12','nang','Đỗ Anh Khoa','2026-12-18T16:00',1),
  C('n9','poster','Poster Học bổng Tài năng','c3','review','cntt','hocbong','phuhuynh','trang','Đỗ Anh Khoa','2026-12-18T11:00'),
  C('n10','brochure','Brochure ngành Công nghệ thông tin','c1','review','cntt','tuyensinh','phuhuynh','trang','Phạm Ngọc Lan','2026-12-17T11:00'),
  C('n11','leaflet','Leaflet phát tại trường THPT','c2','draft','qtkd','openday','hs12','gan','Phạm Ngọc Lan','2026-12-19T09:00'),
  C('n12','article','Hướng dẫn hồ sơ học bổng','c3','draft','qtkd','hocbong','phuhuynh','trang','Phạm Ngọc Lan','2026-12-19T10:00',2)];
 const d=S.contents.find(c=>c.id==='n12');d.data.t.fb=d.data.t.fb.replace(F('hb_suat'),'70 suất');
 const r=rng(27),P=(content,ch,at,k)=>{const p={id:'p'+(++S.seq),content,ch,at,camp:S.contents.find(c=>c.id===content).camp,status:'scheduled'};if(k){p.status='published';p.m=metrics(ch,k,r)}return p};
 S.posts=[P('n1','fb','2026-12-03T20:00',1.5),P('n1','zalo','2026-12-04T09:00',1),P('n2','ig','2026-12-05T12:00',1.1),P('n2','fb','2026-12-06T20:00',1.2),P('n7','fb','2026-12-07T20:00',.6),P('n3','tt','2026-12-08T19:30',2.2),P('n3','yt','2026-12-09T18:00',.9),P('n4','fb','2026-12-11T20:00',1.7),P('n5','ig','2026-12-12T12:00',1.3),P('n4','zalo','2026-12-14T09:00',1.1),P('n5','fb','2026-12-16T20:00',1.4),P('n3','ig','2026-12-17T12:00',1.2),P('n1','fb','2026-12-18T20:00',1),
  P('n7','li','2026-12-17T08:30'),P('n5','zalo','2026-12-19T18:00'),P('n3','fb','2026-12-19T20:00'),P('n2','zalo','2026-12-20T09:00'),P('n8','tt','2026-12-20T19:30'),P('n4','fb','2026-12-22T20:00'),P('n5','ig','2026-12-23T12:00'),P('n7','li','2026-12-24T08:30'),P('n8','ig','2026-12-30T12:00')];
 const f=S.posts.find(p=>p.ch==='li');f.status='failed';f.err='Kết nối LinkedIn đã hết hạn. Kết nối lại rồi đăng lại bài.';
 const ho=['Nguyễn','Trần','Lê','Phạm','Hoàng','Vũ','Đặng','Bùi','Đỗ','Hồ'],dem=['Minh','Thị','Gia','Quốc','Ngọc','Thanh','Hoài','Đức'],ten=['An','Bình','Chi','Dũng','Giang','Hân','Khánh','Linh','Mai','Nhi','Phúc','Quân','Thảo','Trâm','Vy','Yến'],tinh=['TP. Hồ Chí Minh','TP. Hồ Chí Minh','Đồng Nai','Tây Ninh','Đồng Tháp','Cần Thơ','Lâm Đồng'];
 S.leads=[];const pub=S.posts.filter(p=>p.status==='published');
 for(let i=0;i<64;i++){const po=pick(pub,r),span=D(S.now)-D(po.at),at=iso(new Date(+D(po.at)+span*Math.pow(r(),1.4))),src=po.ch==='email'?'Email':pick(['Form','Form','Form','Inbox','Bình luận'],r);
  const con=src==='Bình luận'?r()>.6:r()>.08,age=(D(S.now)-D(at))/864e5;
  S.leads.push({id:'L'+(101+i),name:[pick(ho,r),pick(dem,r),pick(ten,r)].join(' '),phone:con||src!=='Bình luận'?'0900 000 '+(100+i):'',camp:po.camp,post:po.id,src,prog:po.camp==='c4'?'mba':pick(['cntt','cntt','qtkd','mkt'],r),prov:pick(tinh,r),at,stage:age<2?0:Math.min(3,Math.floor(r()*Math.min(4,age/2.5+1))),consent:con,mkt:con&&r()>.3,owner:age<1?'':pick(OWN,r),crm:age>1.5&&con,sig:[src==='Form'?['Gửi form tư vấn',40]:src==='Email'?['Bấm link trong email',25]:src==='Inbox'?['Nhắn tin hỏi ngành',30]:['Bình luận hỏi thông tin',20],...(r()>.5?[['Hỏi học phí hoặc học bổng',20]]:[]),...(r()>.6?[['Xem trang ngành từ 2 lần',15]]:[]),...(po.camp==='c2'&&r()>.4?[['Đăng ký Open Day',25]]:[])]})}
 S.leads.sort((a,b)=>b.at.localeCompare(a.at));
 S.leads.slice(0,2).forEach(l=>{l.owner='';l.crm=false});
 const a=S.leads[3],b=S.leads[22];b.name=a.name;b.phone=a.phone||(a.phone='0900 000 199');a.consent=b.consent=true;
 const q=ch=>S.posts.find(p=>p.ch===ch&&p.status==='published').id,fb=S.posts.filter(p=>p.ch==='fb'&&p.status==='published');
 S.cms=[['Bảo Ngọc',fb[4].id,'Ngành CNTT học phí một năm bao nhiêu vậy ạ?','2026-12-19T14:52'],['Mẹ Tú Anh',fb[3].id,'Phụ huynh có được đi cùng con hôm Open Day không trường ơi','2026-12-19T13:20'],['Hữu Phước',q('tt'),'Em muốn đăng ký tư vấn ngành quản trị kinh doanh','2026-12-19T11:05'],['Kiều My',q('ig'),'Poster đẹp quá','2026-12-19T09:41'],['Tấn Lộc',fb[4].id,'Nhắn tin từ tuần trước mà không ai trả lời, thất vọng thật sự','2026-12-19T08:15'],['Hà Vi',fb[0].id,'Học bổng nộp hồ sơ đến khi nào ạ?','2026-12-18T21:30'],['Quang Huy',q('yt'),'Xét học bạ được không ạ, em tổ hợp A01','2026-12-18T20:02']]
  .map(([who,post,text,at],i)=>({id:'m'+i,who,post,text,at,st:'new'}));
}
function metrics(ch,k,r){
 const V={fb:5200,ig:3400,tt:11800,yt:2100,zalo:1900,li:900,email:1500}[ch]*k*(.75+r()*.5),e={fb:[.034,.006,.008],ig:[.061,.004,.007],tt:[.058,.007,.005],yt:[.031,.004,.004],zalo:[.02,.005,.003],li:[.03,.005,.004]}[ch];
 const R=x=>Math.round(V*x*(.8+r()*.4));
 return{v:Math.round(V),l:e?R(e[0]):null,s:e?R(e[1]):null,c:e?R(e[2]):null,k:R(ch==='email'?.11:.017)};
}
function daily(p,key){ /* phân bổ lũy kế theo ngày, giảm dần từ ngày đăng */
 if(p.status!=='published'||p.m[key]==null)return[];
 const n=Math.round((D(day(S.now)+'T00:00')-D(day(p.at)+'T00:00'))/864e5)+1,w=Array.from({length:n},(_,i)=>Math.pow(.6,i)),t=w.reduce((a,b)=>a+b,0),o=w.map(x=>Math.round(p.m[key]*x/t));
 o[0]+=p.m[key]-o.reduce((a,b)=>a+b,0);return o.map((x,i)=>[day(addD(p.at,i)),x]);
}
function intent(t){t=t.toLowerCase();
 if(/thất vọng|không ai trả lời|bực|tệ/.test(t))return['Khiếu nại','bad','Trường xin lỗi vì đã trả lời chậm. Bạn để lại tên và nội dung cần hỗ trợ trong tin nhắn, cán bộ tuyển sinh sẽ liên hệ lại trong hôm nay.'];
 if(/học phí/.test(t))return['Hỏi học phí','good',`Chào bạn, học phí Công nghệ thông tin là ${F('cntt_hp')}. Bạn xem bảng học phí đầy đủ và đăng ký tư vấn tại ${URL_} nhé.`];
 if(/học bổng/.test(t))return['Hỏi học bổng','good',`Chào bạn, hạn nộp hồ sơ học bổng Tài năng là ${F('hb_han')}. Điều kiện và mẫu hồ sơ có tại ${URL_}.`];
 if(/open day|đi cùng/.test(t))return['Hỏi sự kiện','good',`Chào bạn, Open Day diễn ra ${F('od_gio')}, ngày ${F('od_ngay')} tại ${F('od_noi').toLowerCase()}. Phụ huynh được mời đi cùng, bạn giữ chỗ tại ${URL_} nhé.`];
 if(/đăng ký|tư vấn|xét|tổ hợp|nộp/.test(t))return['Muốn tư vấn','good',`Chào bạn, bạn điền form tại ${URL_} để cán bộ tuyển sinh tư vấn đúng ngành và phương thức xét tuyển nhé.`];
 return['Tương tác chung','','Cảm ơn bạn đã ủng hộ trường!'];
}
const score=l=>Math.min(100,l.sig.reduce((a,x)=>a+x[1],0)+(l.phone?10:0));
/* ===== Poster SVG ===== */
const SZ={'1:1':[1080,1080],'4:5':[1080,1350],'9:16':[1080,1920],'A3':[1191,1684]};
const TPL={navy:'Xanh GDU',trang:'Nền trắng',vang:'Vàng đồng',giang:'Giảng đường'};
const ico=n=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
const ctx=document.createElement('canvas').getContext('2d');
function wrap(t,sz,wt,max){ctx.font=`${wt} ${sz}px 'Roboto',sans-serif`;const out=[];
 for(const para of String(t).split('\n')){let l='';for(const w of para.split(/\s+/)){const n=l?l+' '+w:w;if(l&&ctx.measureText(n).width>max){out.push(l);l=w}else l=n}if(l)out.push(l)}return out}
function poster(d){
 if(d.img){const[w,h]=SZ[d.size];return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Poster từ ảnh tải lên"><rect width="${w}" height="${h}" fill="#fff"/><image href="${d.img}" width="${w}" height="${h}"/></svg>`}
 const[w,h]=SZ[d.size],m=w*.085,r=w*.085,W=w-m-r;
 const K={navy:['#fff','#FFD56A','#fff','#F5BE3B','#0F2C66'],trang:['#173F8F','#7A5C12','#1B2433','#173F8F','#fff'],vang:['#0F2C66','#0F2C66','#0F2C66','#0F2C66','#fff'],giang:['#173F8F','#1F5BD8','#1B2433','#173F8F','#fff']}[d.tpl];
 const arcs=(cs,R)=>cs.map((c,i)=>`<circle cx="${w}" cy="${h}" r="${R*(1-i*.19)}" fill="${c}"/>`).join(''),R=Math.min(w*.62,h*.36),rect=(x,y,a,b,c)=>`<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${c}"/>`;
 let bg={navy:()=>rect(0,0,w,h,'#173F8F')+`<g fill="none" stroke="#F5BE3B" stroke-width="${w*.003}">${[.3,.36,.42,.48,.54,.6,.66].map(k=>`<circle cx="${w}" cy="${h}" r="${w*k}" opacity="${1.1-k}"/>`).join('')}</g><circle cx="${w}" cy="${h}" r="${w*.24}" fill="#F5BE3B"/>`,
  trang:()=>rect(0,0,w,h,'#fff')+rect(0,0,w*.022,h,'#F5BE3B')+`<path d="M${w} ${h*.02}V${h*.2}L${w*.72} ${h*.02-w*.02}V0H${w}Z" fill="#DDE9FF"/>`+`<path d="M${w*.62} ${h}L${w} ${h-w*.3}V${h}Z" fill="#173F8F"/><path d="M${w*.56} ${h}L${w} ${h-w*.35}V${h-w*.315}L${w*.605} ${h}Z" fill="#F5BE3B"/>`,
  vang:()=>rect(0,0,w,h,'#FFCF57')+rect(0,0,w,h*.232,'#fff')+`<path d="M${w*.6} ${h}L${w} ${h-w*.34}V${h}Z" fill="#FFE08F"/>`,
  giang:()=>rect(0,0,w,h,'#EDF4FF')+arcs(['#CFE0FF','#A5C5FF','#6F9FF8','#3B76E8','#173F8F'],R)}[d.tpl]();
 let sz=w*.118,L;do{L=wrap(d.title,sz,800,W);sz*=.95}while(L.length*sz*1.2>h*.3&&sz>30);sz/=.95;
 let y=h*.285+sz*.7,o=bg;const T=(t,x,y,s,wt,c)=>`<text x="${x}" y="${y}" font-size="${s}" font-weight="${wt}" fill="${c}">${esc(t)}</text>`;
 const lh=Math.min(w*.26,h*.17);o+=`<image href="${AS.logo}" x="${m}" y="${h*.035}" width="${lh*AS.lr}" height="${lh}"/>`;
 for(const l of L){o+=T(l,m,y,sz,800,K[0]);y+=sz*1.2}
 const s2=w*.046;y+=s2*.25;for(const l of wrap(d.sub,s2,600,W)){o+=T(l,m,y,s2,600,K[1]);y+=s2*1.4}
 const s3=w*.033;y+=s3*.6;const iw=d.tpl==='giang'?W*.82:W;const bt=h-w*.2;
 for(const l of wrap(d.info,s3,400,iw)){if(y>bt-s3)break;o+=T(l,m,y,s3,400,K[2]);y+=s3*1.6}
 const s4=w*.036;ctx.font=`600 ${s4}px 'Roboto',sans-serif`;const bw=Math.min(W,ctx.measureText(d.cta).width+s4*2);
 o+=(d.cta.trim()?`<rect x="${m}" y="${bt}" width="${bw}" height="${s4*2.2}" rx="${w*.008}" fill="${K[3]}"/>`:'')+T(d.cta,m+s4,bt+s4*1.45,s4,600,K[4])+T(URL_,m,bt+s4*3.4,w*.026,400,K[2]);
 if(isUnc([d.title,d.sub,d.info].join('\n')))o+=rect(0,h-w*.038,w,w*.038,'#FBF1D8')+T('Bản mẫu, số liệu chưa xác nhận',m,h-w*.012,w*.021,600,'#5F4708');
 return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="'Roboto',sans-serif" role="img" aria-label="Poster: ${esc(d.title)}">${o}</svg>`;
}
/* ===== Email ===== */
function emailHTML(d,name,unc){const g=s=>esc(s).replace(/\{\{ten\}\}/g,name||'{{ten}}');
 return`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${g(d.sa)}</title></head><body style="margin:0;background:#F1F3F7;font-family:Roboto,Arial,sans-serif;color:#1D1B2E"><div style="display:none">${g(d.pre)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" style="max-width:580px;background:#fff" cellpadding="0" cellspacing="0">${unc?'<tr><td style="background:#FBF1D8;padding:8px 28px;font-size:13px">Bản mẫu, số liệu chưa xác nhận</td></tr>':''}<tr><td style="border-bottom:3px solid #F5BE3B;padding:18px 28px"><img src="${AS.logo}" alt="${UNI}" width="96" style="display:block"></td></tr><tr><td style="padding:30px 28px 8px;font-size:27px;line-height:1.3;font-weight:bold;color:#173F8F">${g(d.head)}</td></tr><tr><td style="padding:8px 28px;font-size:16px;line-height:1.6">${g(d.body).replace(/\n/g,'<br>')}</td></tr><tr><td style="padding:8px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${d.pts.split('\n').filter(Boolean).map(x=>`<tr><td style="border-top:1px solid #D8DCE6;padding:11px 0;font-size:15px">${g(x)}</td></tr>`).join('')}</table></td></tr><tr><td style="padding:18px 28px"><a href="https://${URL_}" style="background:#173F8F;color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;display:inline-block;border-radius:4px">${g(d.cta)}</a></td></tr><tr><td style="padding:8px 28px 26px;font-size:16px;line-height:1.6">${g(d.end)}</td></tr><tr><td style="background:#F1F3F7;padding:16px 28px;font-size:13px;line-height:1.6;color:#5A5E70">Bạn nhận email này vì đã đồng ý nhận thông tin từ ${UNI}.<br><a href="{{link_huy}}" style="color:#1F5BD8">Hủy đăng ký</a></td></tr></table></td></tr></table></body></html>`}
/* ===== Brochure ===== */
const pnl=(p,c)=>`<div class="pn ${c||''}">${c==='c'?`<img class="lg" src="${AS.logo}" alt="${UNI}">`:''}<h4>${esc(p.h)}</h4>${esc(p.t)}</div>`;
const broHTML=c=>{const n=c.data.pn;return c.type==='brochure'?`<div><p class="sm mute">Mặt ngoài</p><div class="sheet tri">${pnl(n[0])}${pnl(n[1],'a')}${pnl(n[2],'c')}</div></div><div><p class="sm mute">Mặt trong</p><div class="sheet tri">${pnl(n[3])}${pnl(n[4])}${pnl(n[5])}</div></div>`:`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><div style="flex:1"><p class="sm mute">Mặt trước</p><div class="sheet a5">${pnl(n[0],'c')}</div></div><div style="flex:1"><p class="sm mute">Mặt sau</p><div class="sheet a5">${pnl(n[1])}</div></div></div>`};
const BGV=['#173F8F','#1F5BD8','#0F2C66','#0E7C86','#FFFFFF'];
const vshape=i=>`<svg class="shape" viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${i===4?'':[`<circle cx="70" cy="35" r="48" fill="#fff" opacity=".12"/><circle cx="70" cy="35" r="26" fill="#FFD56A" opacity=".9"/>`,`<path d="M0 75L30 50L60 75V100H0Z M60 85H90V100H60Z" fill="#fff" opacity=".16"/>`,`<path d="M10 20H80V66H10Z" fill="#fff" opacity=".15"/><path d="M18 30H60M18 40H70M18 50H48" stroke="#FFD56A" stroke-width="3"/>`,`<circle cx="28" cy="45" r="14" fill="#FFD56A" opacity=".85"/><circle cx="62" cy="45" r="14" fill="#fff" opacity=".3"/>`,`<circle cx="45" cy="50" r="24" fill="none" stroke="#FFD56A" stroke-width="4"/>`][i%5]}</svg>`;
function thumb(c){const d=c.data;
 if(c.type==='poster')return poster(d);
 if(c.type==='video')return`<span class="vv" style="background:${BGV[0]}">${ico('play')}${esc(d.scenes[0].tx)}</span>`;
 const t=c.type==='article'?d.t.fb:c.type==='email'?d.sa+'\n\n'+d.body:d.pn.map(p=>p.h+'\n'+p.t).join('\n\n');
 return`<span class="tx">${esc(t.slice(0,260))}</span>`}
/* ===== Biểu đồ cột ===== */
function colChart(data,label){
 const W=760,H=220,l=56,b=26,mx=Math.max(1,...data.map(x=>x[1])),mag=Math.pow(10,Math.floor(Math.log10(mx))),top=[1,1.5,2,3,5,10].map(k=>k*mag).find(k=>k>=mx),n=data.length,s=(W-l)/n,bw=Math.min(24,s-2),Y=v=>10+(H-b-10)*(1-v/top);
 const every=n>14?6:n>7?3:1;
 return`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label} theo ngày">${[0,.5,1].map(k=>`<path d="M${l} ${Y(top*k)}H${W}" stroke="#E1E4EC"/><text x="${l-8}" y="${Y(top*k)+4}" text-anchor="end" font-size="12" fill="#5A5E70">${nf(top*k)}</text>`).join('')}${data.map(([d,v],i)=>{const x=l+i*s+(s-bw)/2,y=Y(v),h=Y(0)-y,r=Math.min(4,h);return`<g data-tip="${fd(d)}: ${nf(v)} ${label.toLowerCase()}"><rect x="${l+i*s}" y="0" width="${s}" height="${H-b}" fill="transparent"/>${h>0?`<path d="M${x} ${y+h}V${y+r}q0 ${-r} ${r} ${-r}h${bw-2*r}q${r} 0 ${r} ${r}V${y+h}Z" fill="#1F5BD8"/>`:''}</g>${i%every===0?`<text x="${l+i*s+s/2}" y="${H-6}" text-anchor="middle" font-size="12" fill="#5A5E70">${fd(d)}</text>`:''}`}).join('')}</svg>`;
}
function spark(a){const m=Math.max(1,...a),n=a.length-1,q=a.map((v,i)=>[i/n*100,30-v/m*26]);return`<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 32L${q.map(p=>p.join(' ')).join('L')}L100 32Z" fill="#DDE9FF"/><path d="M${q.map(p=>p.join(' ')).join('L')}" fill="none" stroke="#1F5BD8" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`}
/* ===== Trạng thái giao diện ===== */
const U={view:'home',st:{step:1,edit:false,type:'article',brief:{prog:'',topic:'openday',aud:'hs12',tone:'gan',msg:''},camp:'c2',cur:null,v:0,busy:-1,ch:'fb',mail:'d',merge:true,sc:0,play:false},lib:{type:'',status:'',q:'',camp:'',tag:'',sort:'new',view:'grid'},week:'2026-12-14',met:{key:'v',days:14,camp:''},ld:{q:'',camp:'',stage:'',src:''},dlg:null};
const KEY='gdu-campaign-demo-3';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const con=id=>S.contents.find(c=>c.id===id),NOC={id:'',name:'Chưa gắn chiến dịch'},camp=id=>S.camps.find(c=>c.id===id)||NOC,post=id=>S.posts.find(p=>p.id===id),lead=id=>S.leads.find(l=>l.id===id);
const chb=k=>`<span class="ch c-${k}" role="img" title="${cn(k)}" aria-label="${cn(k)}">${k==='email'?ico('mail'):k==='gg'?ico('search'):k==='sms'?ico('message-square'):''}</span>`;
const tag=(t,c='')=>`<span class="tag ${c}">${t}</span>`;
const opts=(o,v,first)=>(first!=null?`<option value="">${first}</option>`:'')+Object.entries(o).map(([k,t])=>`<option value="${k}"${k==v?' selected':''}>${esc(t)}</option>`).join('');
const campOpts=(v,first,ks)=>(first!=null?`<option value="">${first}</option>`:'')+S.plans.map(p=>{const l=S.camps.filter(c=>c.plan===p.id&&(!ks||ks.includes(c.kind)));return l.length?`<optgroup label="${esc(p.name)}">${l.map(c=>`<option value="${c.id}"${c.id===v?' selected':''}>${esc(c.name)}</option>`).join('')}</optgroup>`:''}).join('');
const leadsOf=id=>S.leads.filter(l=>l.camp===id);
const dupOf=l=>l.phone&&S.leads.find(x=>x!==l&&x.phone===l.phone);
const ptsC=p=>[p.content,...(p.att||[])].map(con),exC=p=>ptsC(p).filter(c=>c.exp).sort((a,b)=>a.exp.localeCompare(b.exp))[0]||con(p.content),attT=p=>p.att?.length?` <span class="atn" data-tip="${esc(p.att.map(i=>`• ${TY[con(i).type]}: ${con(i).title}`).join('\n'))}">+${p.att.length} kèm</span>`:'';
const pst=p=>p.status==='scheduled'&&(ptsC(p).some(c=>c.status!=='approved')||expAt(exC(p),p.at))?'held':p.status;
const PT={scheduled:['Đã lên lịch','v'],held:['Đang bị giữ','bad'],published:['Đã đăng','good'],failed:['Đăng lỗi','bad']};
let tT;function toast(m){const t=$('#toast');t.textContent=m;try{t.hidePopover()}catch(e){}t.showPopover();clearTimeout(tT);tT=setTimeout(()=>t.hidePopover(),4200)}
function dl(name,data,type='text/plain;charset=utf-8'){const a=document.createElement('a');a.href=typeof data==='string'&&data.startsWith('data:')?data:URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;document.body.append(a);a.click();a.remove();toast('Đã tải '+name)}
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[^\w]+/g,'-').toLowerCase();
const utm=p=>`https://${URL_}/?utm_source=${{fb:'facebook',ig:'instagram',tt:'tiktok',yt:'youtube',zalo:'zalo',li:'linkedin',email:'email'}[p.ch]}&utm_medium=${p.ch==='email'?'email':'social'}&utm_campaign=${slug(camp(p.camp).name)}&utm_content=${p.id}`;

const NI={home:'layout-dashboard',studio:'sparkles',library:'library',brand:'badge-check',camps:'megaphone',cal:'calendar-days',eng:'chart-column',leads:'users',plans:'layers',aud:'list-filter',pts:'qr-code',integ:'plug'},TI={article:'file-text',poster:'image',video:'clapperboard',email:'mail',brochure:'book-open',leaflet:'newspaper'};
const NAV=[['home','Tổng quan'],['g','Nội dung'],['library','Kho nội dung'],['g','Kế hoạch'],['plans','Master Plan'],['camps','Chiến dịch'],['cal','Lịch đăng'],['g','Thu hút lead'],['aud','Tệp đối tượng'],['leads','Lead thu được'],['g','Kết quả'],['eng','Tương tác'],['g','Hệ thống'],['integ','Kết nối và tích hợp']];
function shell(){
 const n={library:S.contents.filter(c=>c.status==='review').length,cal:S.posts.filter(p=>['failed','held'].includes(pst(p))).length,eng:S.cms.filter(c=>c.st==='new').length,leads:S.leads.filter(l=>!l.crm).length,camps:S.casts.filter(k=>k.st==='review'||k.st==='fail').length+S.ads.filter(a=>a.st==='review'||a.st==='auto').length};
 mountNavigation(NAV,NI,U.view,n,ico);
 mountToolbar(`<div class="clock">Giờ mô phỏng: <b>${WD[D(S.now).getDay()]}, ${fd(S.now)}, ${ft(S.now)}</b></div><div class="r"><label class="sm">Vai trò <select class="in" data-i="role">${opts({lead:'Trưởng phòng, được duyệt',staff:'Chuyên viên nội dung'},S.role)}</select></label><button class="btn gold" data-a="tick">${ico('fast-forward')}Tua đến bài kế tiếp</button></div>`);
}
function render(){
 const ae=document.activeElement,key=ae&&ae.dataset&&(ae.dataset.a||ae.dataset.i)?JSON.stringify(ae.dataset):null,inD=ae&&ae.closest?.('dialog'),ss=ae&&ae.selectionStart;
 shell();mountPage(U.view, U.view==='library' ? libraryModel() : V[U.view]());if(U.dlg)drawDlg();after();save();
 if(key){const e=$$('[data-a],[data-i]',inD?$('dialog'):document).find(x=>JSON.stringify(x.dataset)===key);if(e){e.focus({preventScroll:true});try{if(ss!=null&&e.type==='text'||e.type==='search')e.setSelectionRange(ss,ss)}catch(_){}}}
}
function after(){if(U.view!=='studio')return;outDraw();if(!U.st.edit&&U.st.step===4)chk()}
const head=(t,p,r='')=>`<div class="head"><div><h1>${t}</h1>${p?`<p>${p}</p>`:''}</div><div class="row">${r}</div></div>`;
const V={};

/* ===== Tổng quan ===== */
function sum(key,days,cid,ch){const from=day(addD(day(S.now),-days+1));let t=0;for(const p of S.posts){if(cid&&p.camp!==cid||ch&&p.ch!==ch||ch===undefined&&p.ch==='email')continue;for(const[d,x]of daily(p,key))if(d>=from)t+=x}return t}
V.home=()=>{
 const from=addD(S.now,-7),nl=S.leads.filter(l=>l.at>from).length,rev=S.contents.filter(c=>c.status==='review'),bad=S.posts.filter(p=>['failed','held'].includes(pst(p))),cm=S.cms.filter(c=>c.st==='new'),un=S.leads.filter(l=>!l.crm),ov=S.ads.filter(a=>a.st==='auto'||a.max&&cpl(a)>a.max),kr=S.casts.filter(k=>k.st==='review'||k.st==='fail'),td=S.posts.filter(p=>day(p.at)===day(S.now)).sort((a,b)=>a.at.localeCompare(b.at));
 const todo=[[rev.length,'nội dung chờ duyệt',rev[0]?.title,'library','Duyệt nội dung','badge-check'],[bad.length,'bài bị giữ lại hoặc đăng lỗi',bad[0]&&(bad[0].err||`${con(bad[0].content).title}: ${expAt(con(bad[0].content),bad[0].at)?'nội dung hết hạn trước ngày đăng':'nội dung chưa được duyệt'}`),'cal','Xem lịch đăng','calendar-days'],[cm.length,'bình luận chưa xử lý',cm[0]&&`${cm[0].who}: ${cm[0].text}`,'eng','Trả lời','reply'],[ov.length,'quảng cáo vượt trần chi phí',ov[0]&&`${ov[0].name}: ${nf(cpl(ov[0]))} đ mỗi lead`,'ads','Xem quảng cáo','wallet'],[kr.length,'thông báo cần xử lý',kr[0]?.name,'cast','Mở thông báo','send'],[un.length,'lead chưa chuyển được sang CRM','Thiếu số điện thoại, thiếu đồng ý hoặc bị trùng','leads','Xem lead','users']].filter(x=>x[0]);
 const ser=f=>[...Array(14)].map((_,i)=>f(day(addD(day(S.now),i-13)))),dv=k=>{const m={};for(const p of S.posts)if(p.ch!=='email')for(const[d,x]of daily(p,k))m[d]=(m[d]||0)+x;return ser(d=>m[d]||0)},vv=dv('v'),ii=['l','s','c'].map(dv).reduce((a,b)=>a.map((x,i)=>x+b[i])),kk=dv('k'),ll=ser(d=>S.leads.filter(l=>day(l.at)===d).length);
 const kpi=(t,i,a)=>{const x=a.slice(7).reduce((p,q)=>p+q,0),y=a.slice(0,7).reduce((p,q)=>p+q,0),g=y?Math.round((x-y)/y*100):0;return`<div class="kpi"><div class="row sp"><span>${t}</span><span class="ib">${ico(i)}</span></div><b>${nf(x)}</b><div class="sm ${g<0?'dn':'up'}">${g<0?'Giảm':'Tăng'} ${Math.abs(g)}% <span class="mute">so với 7 ngày trước</span></div>${spark(a)}</div>`};
 return head('Tổng quan chiến dịch','Kết quả 7 ngày gần nhất trên các mạng xã hội. Đường nhỏ thể hiện 14 ngày.','<button class="btn p" data-a="wiz">Tạo chiến dịch</button>')+`<div class="kpis">${kpi('Lượt xem','eye',vv)}${kpi('Tương tác','heart',ii)}${kpi('Bấm vào form','mouse-pointer-click',kk)}${kpi('Lead mới','user-plus',ll)}</div>
 <section class="quick"><h2>Tạo nhanh</h2><div>${Object.entries(TY).map(([k,n])=>`<button class="t-${k}" data-a="quick" data-k="${k}"><span class="ib">${ico(TI[k])}</span>${n}</button>`).join('')}</div></section>
 <div class="g2"><section class="panel"><h2>Việc cần xử lý</h2>${todo.length?`<ul class="todo">${todo.map(t=>`<li><span class="num">${t[0]}</span><div><h3>${t[1]}</h3><p class="sm mute">${esc(t[2]||'')}</p></div><button class="btn tdi" data-a="go" data-v="${t[3]}" data-tip="${t[4]}" aria-label="${t[4]}">${ico(t[5])}</button></li>`).join('')}</ul>`:'<p class="mute">Không còn việc tồn đọng.</p>'}</section>
 <section class="panel"><h2>Lịch đăng hôm nay</h2>${td.length?td.map(pcard).join(''):'<p class="mute">Hôm nay không có bài nào. Mở Lịch đăng để xếp thêm.</p>'}</section></div>
 <section class="panel mt lpn"><h2 style="padding:8px 8px 0">Hiệu quả theo Master Plan</h2><div class="tw"><table class="ltb"><thead><tr><th>Master Plan</th><th>Trạng thái</th><th>Thời gian</th><th class="ct">Chiến dịch</th><th>Lead</th><th>Đã chi</th><th class="ct">Phụ trách</th></tr></thead><tbody>${S.plans.filter(p=>p.st==='on').map(p=>`<tr>${plRow(p)}</tr>`).join('')}</tbody></table></div></section>`};
const prog=c=>{if(c.kind==='cast'){const z=q=>S.casts.reduce((t,x)=>t+(x.camp===c.id&&x.m?x.m[q]||0:0),0),b=(n,t,l)=>`<div class="sm">${nf(n)}/${nf(+t)} ${l}</div><div class="bar"><i style="width:${Math.min(100,n/t*100)}%"></i></div>`;return b(z('open'),c.target,'lượt xem')+`<div style="height:7px"></div>`+b(z('rep'),c.target2,'phản hồi')}const k=c.kind==='cast',n=k?S.casts.reduce((t,x)=>t+(x.camp===c.id&&x.m?x.m.click:0),0):leadsOf(c.id).length;return`<div class="sm">${nf(n)}/${nf(+c.target)} ${k?'lượt bấm':'lead'}</div><div class="bar"><i style="width:${Math.min(100,n/c.target*100)}%"></i></div>`};
const pcard=p=>{const s=pst(p);return`<button class="pc ${s}" data-a="post" data-id="${p.id}"${p.status==='scheduled'?' draggable="true"':''}><span class="row">${chb(p.ch)}${ft(p.at)}${s==='failed'?' Lỗi':s==='held'?(expAt(exC(p),p.at)?' Hết hạn':' Chờ duyệt'):s==='published'?' Đã đăng':''}</span>${esc(con(p.content).title)}${p.att?.length?` <span class="atn">+${p.att.length}</span>`:''}</button>`};

/* ===== Xưởng nội dung ===== */
V.studio=()=>U.st.edit?`<button class="back" data-a="go" data-v="library">${ico('arrow-left')}Kho nội dung</button>${head('Chỉnh sửa nội dung','')}<section class="panel out" id="out"></section>`:V.create();
const GS=['Đọc yêu cầu và chân dung người đọc','Lấy số liệu từ kho của trường','Soạn nội dung theo giọng văn đã chọn','Đối chiếu số liệu và từ bị cấm'];
let vt;
function outDraw(){
 const s=U.st,o=$('#out');if(!o)return;const c=s.cur;
 if(s.busy>=0){o.innerHTML=`<div class="empty"><ul class="steps">${GS.map((g,i)=>`<li class="${i<s.busy?'ok':i===s.busy?'on':''}">${i<s.busy?'✓ ':''}${g}</li>`).join('')}</ul></div>`;return}
 if(!c||c.type!==s.type){o.innerHTML=`<div class="empty"><p>Chọn yêu cầu ở bên trái rồi bấm “Tạo ${TY[s.type].toLowerCase()}”. Kết quả hiện ở đây để bạn sửa trực tiếp.</p></div>`;return}
 const d=c.data,fi=(k,l,rows)=>`<label class="f">${l}${rows?`<textarea rows="${rows}" data-i="d" data-k="${k}">${esc(d[k])}</textarea>`:`<input type="text" data-i="d" data-k="${k}" value="${esc(d[k])}">`}</label>`,chip=(l,o,v,a)=>`<div class="sub">${l}</div><div class="chips">${Object.entries(o).map(([k,t])=>`<button data-a="${a}" data-k="${k}" aria-pressed="${k===v}">${t}</button>`).join('')}</div>`;
 let L='';
 if(c.type==='article')L=chip('Phiên bản theo kênh',Object.fromEntries(['fb','ig','tt','zalo','li','yt'].map(k=>[k,chb(k)+CH[k][1]])),s.ch,'ach')+`<label class="f">Nội dung<textarea rows="15" data-i="art" placeholder="Viết hoặc dán nội dung cho ${CH[s.ch][1]}">${esc(d.t[s.ch])}</textarea></label><div class="row"><button class="btn s" data-a="spread">Chép sang kênh còn trống</button>${man(c)?'':'<button class="btn s" data-a="alt">Đổi câu mở đầu</button><button class="btn s" data-a="short">Rút ngắn</button>'}<button class="btn s" data-a="copy">Sao chép</button></div>`;
 if(c.type==='poster')L=d.img?chip('Khổ',{'1:1':'Vuông 1:1','4:5':'Bài đăng 4:5','9:16':'Story 9:16',A3:'In A3'},d.size,'psz')+`<button class="btn" data-a="noimg">Bỏ ảnh, dùng mẫu của trường</button>`:(`<label class="f upl">Dùng ảnh thiết kế sẵn<input type="file" accept="image/png,image/jpeg,image/webp" data-i="pimg"></label><p class="sm mute" style="margin:-6px 0 14px">Hoặc điền nội dung vào mẫu của trường bên dưới.</p>`)+chip('Mẫu',TPL,d.tpl,'ptpl')+chip('Khổ',{'1:1':'Vuông 1:1','4:5':'Bài đăng 4:5','9:16':'Story 9:16',A3:'In A3'},d.size,'psz')+fi('title','Tiêu đề',2)+fi('sub','Dòng phụ')+fi('info','Thông tin',3)+fi('cta','Lời kêu gọi');
 if(c.type==='video')L=chip('Tỉ lệ',{'9:16':'Dọc 9:16','16:9':'Ngang 16:9'},d.ratio,'vr')+`<div class="sub">Phân cảnh, tổng <span id="dur"></span> giây</div><div id="scs">${d.scenes.map((x,i)=>`<div class="scene" data-n="${i}"><button class="link" data-a="sc" data-n="${i}" aria-label="Xem cảnh ${i+1}">${i+1}</button><div><input class="in" type="text" aria-label="Chữ trên màn hình" placeholder="Chữ trên màn hình" data-i="sc" data-n="${i}" data-k="tx" value="${esc(x.tx)}"><input class="in" type="text" aria-label="Lời đọc" placeholder="Lời đọc" data-i="sc" data-n="${i}" data-k="vo" value="${esc(x.vo)}"><input class="in" type="text" aria-label="Mô tả hình quay" placeholder="Mô tả hình quay" data-i="sc" data-n="${i}" data-k="sh" value="${esc(x.sh)}"><button class="link sm" data-a="scdel" data-n="${i}">Xóa cảnh</button></div><label class="sm">Giây<input class="in" type="number" min="1" max="30" data-i="sc" data-n="${i}" data-k="d" value="${x.d}"></label></div>`).join('')}</div><button class="btn s mts" data-a="scadd">Thêm cảnh</button>`;
 if(c.type==='email')L=chip('Nguồn template',{'':'Mẫu của trường',html:'HTML có sẵn'},d.src||'','emsrc')+(hz(d)?hEd(d):fi('sa','Tiêu đề A')+fi('sb','Tiêu đề B')+fi('pre','Dòng xem trước')+fi('head','Đề mục')+fi('body','Nội dung',7)+fi('pts','Thông tin chính',4)+fi('cta','Nút bấm')+fi('end','Lời kết',2));
 if(d.pn)L=d.pn.map((p,i)=>`<label class="f">${c.type==='brochure'?['Mặt gấp trong','Mặt sau','Bìa','Trong, cột trái','Trong, cột giữa','Trong, cột phải'][i]:['Mặt trước','Mặt sau'][i]}<input type="text" aria-label="Đề mục" data-i="pn" data-n="${i}" data-k="h" value="${esc(p.h)}"><textarea rows="3" aria-label="Nội dung" data-i="pn" data-n="${i}" data-k="t">${esc(p.t)}</textarea></label>`).join('');
 const ex={article:[['txt','Tải .txt']],poster:[['png','Tải PNG'],['svg','Tải SVG']],video:[['srt','Tải phụ đề .srt'],['txt','Tải kịch bản']],email:[['html','Tải .html']],brochure:[['html','Tải bản in .html'],...(d.designId?[['pdf','Tải PDF']]:[])],leaflet:[['html','Tải bản in .html'],...(d.designId?[['pdf','Tải PDF']]:[])]}[c.type];
 if(!s.edit){o.innerHTML=`<div class="row sp" style="margin-bottom:18px"><p class="mute">${aiHint(c)}</p><div class="row">${aiBtn(c)}<button class="btn pvb" data-a="prev">${ico('eye')}Preview</button></div></div><div class="edit ${c.type}"><div>${L}</div><div id="pv"></div></div>`;return pv()}
 o.innerHTML=`<div class="row sp" style="margin-bottom:18px"><label style="flex:1;min-width:200px"><span class="sm mute">Tên trong kho</span><input class="in" style="width:100%;font-weight:600" type="text" data-i="title" value="${esc(c.title)}"></label><span id="cst">${tag(...ST[c.status])}</span><span class="sm mute" id="cvr">Bản ${c.ver}</span>${aiBtn(c)}<button class="btn pvb" data-a="prev">${ico('eye')}Preview</button></div>${expBox(c)}${tagBox(c)}${useBox(c)}<div class="edit ${c.type}"><div>${L}</div><div id="pv"></div></div>${c.type==='poster'||c.type==='video'?`<label class="ck mt"><input type="checkbox" data-i="ai" ${d.ai?'checked':''}><span>Có hình ảnh, video hoặc giọng đọc do AI tạo mô phỏng người thật hay sự kiện thật. Ấn phẩm sẽ được gắn nhãn.</span></label>`:''}<div class="check" id="chk"></div><div class="row mt">${ex.map(e=>`<button class="btn" data-a="exp" data-k="${e[0]}">${e[1]}</button>`).join('')}<span style="flex:1"></span><button class="btn" data-a="sv">Lưu bản nháp</button><button class="btn p" id="sbm" data-a="submit">Gửi duyệt</button></div>`;
 if(c.status==='approved')$('#sbm').disabled=true;
 pv();
}
function pv(){
 const s=U.st,c=s.cur,d=c.data,e=$('#pv');if(!e)return;
 if(c.type==='article')e.innerHTML=`<div class="sumbox"><h3>Độ dài theo kênh</h3>${['fb','ig','tt','zalo','li','yt'].map(k=>{const n=d.t[k].length,m=LIM[k];return`<div class="lnr${m&&n>m?' over':''}">${chb(k)}<span>${CH[k][1]}</span><b>${nf(n)}</b><small>${m?'/ '+nf(m):'ký tự'}</small></div>`}).join('')}</div>`;
 if(c.type==='poster')e.innerHTML=`<div class="stage">${poster(d)}</div><p class="sm mute mts">Khổ ${SZ[d.size].join(' x ')} điểm ảnh. Tải SVG để in khổ lớn không vỡ nét.</p>`;
 if(c.type==='video'){const i=Math.min(s.sc,d.scenes.length-1),x=d.scenes[i],T=d.scenes.reduce((a,q)=>a+ +q.d,0),b=d.scenes.slice(0,i).reduce((a,q)=>a+ +q.d,0);$('#dur').textContent=T;$$('.scene').forEach((q,j)=>q.classList.toggle('on',j===i));
  e.innerHTML=`<div class="stage"><div class="vid ${d.ratio==='16:9'?'w':''}" style="background:${BGV[i%5]}${i%5===4?';color:#173F8F':''}">${vshape(i%5)}${d.ai?'<span class="ail">Nội dung do AI tạo</span>':''}${i%5===4?`<img class="end" src="${AS.logo}" alt="${UNI}">`:`<img class="cr" src="${AS.crest}" alt="">`}<div class="tx">${esc(x.tx)}</div><div class="vo">${esc(x.vo)}</div><div class="pg" style="width:${(s.play?b+ +x.d:b)/T*100}%;transition:width ${s.play?x.d:0}s linear"></div></div></div><div class="row mts"><button class="btn" data-a="play">${s.play?'Tạm dừng':'Xem thử'}</button><span class="sm mute">Cảnh ${i+1} trên ${d.scenes.length}. Đây là bản dựng nháp, chưa có hình quay và giọng đọc.</span></div>`;
  if(s.play){const pg=$('.pg',e);pg.style.width=b/T*100+'%';pg.style.transition='none';pg.offsetWidth;pg.style.transition=`width ${x.d}s linear`;pg.style.width=(b+ +x.d)/T*100+'%'}}
 const aiHas=!!(d.previewUrl||d.aiHtml),aiOn=aiHas&&d.aiView!==false;
 const aiZ=Math.min(1.5,Math.max(0.4,Number(d.aiZoom)||1));
 const aiZoomBar=aiOn&&d.pn&&d.previewUrl?`<div class="seg" role="group" aria-label="Thu phóng"><button type="button" data-a="aizoom" data-k="-" title="Thu nhỏ" aria-label="Thu nhỏ">−</button><button type="button" data-a="aizoom" data-k="1" title="Mặc định 100%" aria-label="Đặt lại 100%">${Math.round(aiZ*100)}%</button><button type="button" data-a="aizoom" data-k="+" title="Phóng to" aria-label="Phóng to">+</button></div>`:'';
 const aiBar=aiHas?`<div class="row sp" style="margin-bottom:8px;flex-wrap:wrap;gap:6px"><div class="seg" role="group" aria-label="Chế độ xem"><button type="button" data-a="aiview" data-k="1" aria-pressed="${aiOn}">Thiết kế AI</button><button type="button" data-a="aiview" data-k="0" aria-pressed="${!aiOn}">Khung mẫu cơ bản</button></div><div class="row" style="gap:6px">${aiZoomBar}${d.previewUrl?`<a class="btn s" href="${esc(aiFullUrl(d.previewUrl))}" target="_blank" rel="noopener">${ico('external-link')}Mở tab mới</a>`:''}</div></div>`:'';
 if(emH(c)&&!d.html.trim())e.innerHTML=`<div class="empty"><span class="ib">${ico('code-xml')}</span><p>Tải file hoặc dán nội dung để xem trước email.</p></div>`;
 else if(c.type==='email'){e.innerHTML=`${aiBar}<div class="stage" style="padding:12px"><iframe class="mail d" title="Bản thiết kế email" sandbox></iframe></div>`;const fr=$('iframe',e);if(aiOn&&d.previewUrl)fr.src=aiFullUrl(d.previewUrl);else if(aiOn&&d.aiHtml)fr.srcdoc=d.aiHtml;else fr.srcdoc=emailHTML(d,'Minh Anh',audit(c).unc.length)}
 if(d.pn){if(aiOn&&d.previewUrl)e.innerHTML=`${aiBar}<div class="stage" style="padding:12px;overflow:auto;max-height:620px"><div style="width:${Math.round(1160*aiZ)}px;height:${Math.round(860*aiZ)}px;position:relative;flex:none"><iframe src="${esc(aiFullUrl(d.previewUrl))}" title="Bản thiết kế ${esc(TY[c.type])}" style="width:1160px;height:860px;border:0;background:#fff;border-radius:6px;display:block;transform:scale(${aiZ});transform-origin:top left" sandbox></iframe></div></div><p class="sm mute mts">${c.type==='brochure'?'Khổ A4 ngang, gấp ba.':'Khổ A5, in hai mặt.'} Thiết kế được tạo bởi AI Service.</p>`;else e.innerHTML=`${aiBar}<div class="stage"><div class="side2">${broHTML(c)}</div></div><p class="sm mute mts">${c.type==='brochure'?'Khổ A4 ngang, gấp ba.':'Khổ A5, in hai mặt.'}</p>`}
 chk();
}
function chk(){const a=audit(U.st.cur),e=$('#chk');if(!e)return;if(U.st.cur.data.img){e.innerHTML=`<div class="row"><h3>Kiểm tra trước khi duyệt</h3>${tag('Cần xem bằng mắt','warn')}</div><p class="note mts">Hệ thống không đọc được chữ và số trong ảnh tải lên. Người duyệt cần tự đối chiếu số liệu, từ ngữ và logo trường.</p>`;return}
 e.innerHTML=`<div class="row"><h3>Kiểm tra trước khi duyệt</h3>${a.pass?tag('Đạt','good'):tag('Cần sửa','bad')}</div><ul class="mts">${a.ms.length?`<li class="no">Còn thiếu: ${a.ms.join(', ')}</li>`:''}${U.st.cur.data.img?'<li class="wa">Chữ và số trong ảnh tải lên không được kiểm tra tự động. Người duyệt cần xem trực tiếp.</li>':''}<li class="${a.nums.length?'wa':''}">${a.nums.length?`Người duyệt cần đối chiếu ${a.nums.length} số liệu: <b>${a.nums.map(esc).join(', ')}</b>`:'Nội dung không dùng số liệu'}</li><li class="${a.words.length?'no':''}">${a.words.length?`Có từ bị cấm: <b>${a.words.map(esc).join(', ')}</b>`:'Không có từ trong danh sách cấm'}</li><li class="${a.brand?'':'no'}">${a.brand?'Có nhận diện trường':'Chưa nhắc tên trường'}</li>${emH(U.st.cur)?hNt(U.st.cur.data):''}</ul>`}
function touch(){const c=U.st.cur;c.at=stamp();if(c.status!=='draft'){c.status='draft';c.ver++;toast(`Nội dung đã đổi nên quay về bản nháp, phiên bản ${c.ver}. Cần gửi duyệt lại.`);shell();const a=$('#cst');if(a){a.innerHTML=tag(...ST.draft);$('#cvr').textContent='Bản '+c.ver;$('#sbm').disabled=false;const u=$('.usebox');if(u)u.outerHTML=useBox(c)}}save()}
/* ===== Kết nối AI Campaign Service (đủ 6 loại nội dung) ===== */
const AI_REMOTE_TYPES=new Set(['article','email','brochure','leaflet']);
const AI_DESIGN_TYPES=new Set(['email','brochure','leaflet']);
const AI_API_BASE=location.origin;
const AI_SERVICE_KEY=()=>{try{return localStorage.getItem('gdu-ai-service-key')||''}catch(_){return''}};
const aiFullUrl=u=>!u?'':/^https?:\/\//i.test(u)?u:AI_API_BASE+(u.startsWith('/')?u:'/'+u);
async function aiFetch(path,opts={}){
 const headers={...(opts.headers||{})};
 if(opts.body&&!headers['Content-Type'])headers['Content-Type']='application/json';
 const key=AI_SERVICE_KEY();if(key)headers['X-Service-Key']=key;
 const res=await fetch(AI_API_BASE+path,{...opts,headers});
 if(!res.ok){let msg=`HTTP ${res.status}`;try{const j=await res.json();if(j.detail)msg=typeof j.detail==='string'?j.detail:JSON.stringify(j.detail)}catch(_){}throw new Error(msg)}
 return res;
}
const AI_SLOTS={brochure:['inside_flap','back','cover','inside_left','inside_center','inside_right'],leaflet:['front','back'],email:[]};
const panelToPn=(p,extra)=>{const pts=(p?.key_points||[]).filter(Boolean).map(x=>'• '+x);const body=[p?.body||'',pts.join('\n'),extra||''].filter(Boolean).join('\n\n');return{h:p?.heading||'',t:body}};
function applyGenerated(v,data,b){
 const s=U.st,old=v!=null&&s.cur;s.busy=-1;s.v=v??0;s.sc=0;
 if(old){if(old.title===autoT(old.type,old.brief))old.title=autoT(old.type,b);if((old.exp||'')===expFor(old.brief))old.exp=expFor(b);old.data=data;old.mode='ai';old.brief=b;old.camp=s.camp;touch()}
 else{if(s.cur&&!s.cur.id&&s.cur.type!==s.type)keep();s.cur={id:null,mode:'ai',type:s.type,title:autoT(s.type,b),camp:s.camp,status:'draft',brief:b,by:'Bạn',at:stamp(),created:stamp(),ver:1,tags:[],data,exp:expFor(b)}}
 s.key=bKey();render();
}
async function genRemote(v){
 const s=U.st,type=s.type,b={...s.brief};
 s.busy=0;s.play=false;clearTimeout(vt);render();
 try{
  ensureCustomFacts(b);
  const facts={};
  for(const f of (b.customFacts||[])){const k=(f.label||'').trim(),val=(f.value||'').trim();if(k&&val)facts[k]=val}
  const msg=(b.msg||'').trim();
  if(msg)facts['Nội dung trọng tâm & hoạt động']=msg;
  const payload={purpose:TP[b.topic],audience:AU[b.aud],tone:TO[b.tone],industry:PG[b.prog]||null,emphasis:msg||null,facts,prohibited_terms:S.ban,template_slots:AI_SLOTS[type]||[],language:'vi'};
  if(type==='article'){
   payload.channels=['fb','ig','tt','li','zalo','yt'];
   payload.topic_type=b.aud==='cuunhan'?'postgraduate':({openday:'open_day',hocbong:'scholarship',tuyensinh:'admissions'}[b.topic]||'general');
  }
  else if(type==='poster')payload.size='1080x1350';
  else if(type==='video'){payload.duration_seconds=30;payload.aspect_ratio='9:16'}
  s.busy=1;outDraw();
  const cRes=await aiFetch(`/v1/${type}-content/generate`,{method:'POST',body:JSON.stringify(payload)});
  const cj=await cRes.json();
  let data;
  if(type==='article'){
   const byCh=Object.fromEntries((cj.versions||[]).map(x=>[x.channel,x]));
   const fallback=(cj.versions||[])[0]||{};
   const fmt=ver=>{if(!ver)return'';const tags=(ver.hashtags||[]).map(h=>h.startsWith('#')?h:'#'+h).join(' ');return[ver.title,ver.caption,ver.cta,tags].filter(Boolean).join('\n\n')};
   const t=Object.fromEntries(['fb','ig','tt','li','zalo','yt'].map(k=>[k,fmt(byCh[k]||fallback)]));
   data={v:v??0,t,contentId:cj.content_id};
  }else if(type==='poster'){
   data={tpl:['trang','vang','giang','navy'][(v??0)%4],size:'4:5',title:cj.headline||'',sub:cj.subheadline||'',info:(cj.bullet_points||[]).join('\n'),cta:cj.cta_label||'',contentId:cj.content_id};
  }else if(type==='video'){
   data={ratio:cj.aspect_ratio||'9:16',scenes:(cj.scenes||[]).map(sc=>({d:sc.duration_seconds||5,tx:sc.on_screen_text||sc.voiceover||'',vo:sc.voiceover||'',sh:sc.visual||''})),contentId:cj.content_id};
  }else if(type==='email'){
   data={sa:cj.subject_options?.[0]||'',sb:cj.subject_options?.[1]||'',pre:cj.preheader||'',head:cj.heading||'',body:cj.body||'',pts:(cj.key_points||[]).join('\n'),cta:cj.cta_label||'',end:cj.closing||'',src:'',html:''};
  }else if(type==='brochure'){
   const bySlot=Object.fromEntries((cj.sections||[]).map(x=>[x.slot,x]));
   const slots=AI_SLOTS.brochure;
   data={pn:slots.map((sl,i)=>panelToPn(bySlot[sl]||cj.sections?.[i]||{heading:'',body:'',key_points:[]}))};
  }else{
   data={pn:[panelToPn(cj.front),panelToPn(cj.back,cj.cta_label||'')]};
  }
  data.contentId=cj.content_id;
  if(AI_DESIGN_TYPES.has(type)){
   s.busy=2;outDraw();
   const dRes=await aiFetch(`/v1/${type}-design/generate`,{method:'POST',body:JSON.stringify({content_id:cj.content_id,design_notes:(b.designNotes||'').trim()||null})});
   const dj=await dRes.json();
   data.designId=dj.design_id;
   data.previewUrl=dj.preview_url;
   data.aiView=true;
   data.containsAiMedia=!!dj.contains_ai_media;
   if(type==='email'){
    try{const hRes=await aiFetch(`/v1/designs/${dj.design_id}/html`);data.aiHtml=await hRes.text()}catch(_){}
   }
  }
  s.busy=3;outDraw();
  applyGenerated(v,data,b);
  toast(AI_DESIGN_TYPES.has(type)?'Đã tạo nội dung và thiết kế bằng AI':'Đã tạo nội dung bằng AI');
 }catch(err){
  s.busy=-1;render();
  toast('Không gọi được AI Service: '+(err?.message||err));
 }
}
function gen(v){const s=U.st;if(AI_REMOTE_TYPES.has(s.type))return genRemote(v);s.busy=0;s.play=false;clearTimeout(vt);render();const st=()=>{if(s.busy<GS.length-1){s.busy++;outDraw();setTimeout(st,330)}else{const b={...s.brief};const data=generate(s.type,b,v??0);applyGenerated(v,data,b)}};setTimeout(st,330)}
function keep(){const c=U.st.cur;if(!c.id){c.id='n'+(++S.seq);S.contents.unshift(c)}return c}
function vplay(){const s=U.st;clearTimeout(vt);if(!s.play)return;const n=s.cur.data.scenes;vt=setTimeout(()=>{if(U.view!=='studio'||s.cur?.type!=='video')return;if(s.sc<n.length-1)s.sc++;else{s.sc=0;s.play=false}pv();vplay()},Math.max(1,+n[s.sc].d)*1000)}

/* ===== Kho nội dung ===== */
const libBase=(skip)=>S.contents.filter(c=>{const l=U.lib;return(skip==='type'||!l.type||c.type===l.type)&&(skip==='status'||!l.status||stOf(c)===l.status)&&(!l.camp||inCamp(c,l.camp))&&(!l.tag||hasTag(c,l.tag))&&(c.title+'\n'+c.tags.join('\n')).toLowerCase().includes(l.q.trim().toLowerCase())});
const libList=()=>libBase().sort((a,b)=>U.lib.sort==='name'?a.title.localeCompare(b.title,'vi'):U.lib.sort==='old'?a.at.localeCompare(b.at):b.at.localeCompare(a.at));
const libAct=c=>{const a=audit(c);return expD(c)?'':c.status==='review'&&S.role==='lead'?(a.pass?`<button class="btn s p" data-a="approve" data-id="${c.id}">Duyệt</button>`:'')+`<button class="btn s" data-a="reject" data-id="${c.id}">Trả lại</button>`:c.status==='approved'&&FIT[c.type].length?`<button class="btn s p" data-a="sched" data-id="${c.id}">Xếp lịch đăng</button>`:c.status==='approved'&&c.type==='email'?`<button class="btn s p" data-a="castnew" data-content="${c.id}">Gửi tới tệp</button>`:''};
const libTags=c=>{const a=audit(c);return tag(...(expD(c)?['Hết hạn','bad']:ST[c.status]))+(expSoon(c)?tag('Hết hạn '+fd(c.exp),'warn'):'')+(a.pass?a.unc.length?tag('Dùng số mẫu','warn'):'':tag('Số liệu cần sửa','bad'))};
function cover(c){const d=c.data;
 if(c.type==='poster')return poster(d);
 if(c.type==='video')return`<span class="cv v">${vshape(0)}<img src="${AS.crest}" alt=""><b>${esc(d.scenes[0].tx)}</b><i>${ico('play')}${d.scenes.reduce((a,x)=>a+ +x.d,0)} giây</i></span>`;
 if(c.type==='article')return`<span class="cv a"><span class="hdr"><img src="${AS.crest}" alt=""><b>${UNI}</b></span><span class="bx">${esc(d.t.fb)}</span></span>`;
 if(emH(c)){const h=hP(d.html);return`<span class="cv e"><span class="hdr"><i class="hbd">HTML</i></span><b>${esc(h.hd)}</b><span class="bx">${esc(h.tx.replace(/\{\{ten\}\}/g,'bạn'))}</span></span>`}if(c.type==='email')return`<span class="cv e"><span class="hdr"><img src="${AS.logo}" alt=""></span><b>${esc(d.head)}</b><span class="bx">${esc(d.body.replace(/\{\{ten\}\}/g,'bạn'))}</span></span>`;
 const p=c.type==='brochure'?d.pn[2]:d.pn[0];return`<span class="cv b ${c.type}">${c.type==='brochure'?'<s></s><s></s>':''}<span><img src="${AS.logo}" alt=""><b>${esc(p.h)}</b><small>${esc(p.t)}</small></span></span>`}
function libraryModel(){
 const l=U.lib;
 if(l.tag&&!S.contents.some(c=>hasTag(c,l.tag)))l.tag='';
 return {l,items:libList(),types:TY,icons:TI,ty:libBase('type'),st:libBase('status'),stOf,ico,
 campaigns:campOpts(l.camp,'Mọi chiến dịch'),tags:allTags(),cover,dots,stTag,tgS,fts,expTx,campCnt,who};
}




/* ===== Chiến dịch ===== */
/* ===== Lịch đăng ===== */
const SL=[['Sáng','trước 11:00',0,11,'09:00'],['Trưa','11:00 đến 14:00',11,14,'12:00'],['Chiều','14:00 đến 18:00',14,18,'16:00'],['Tối','sau 18:00',18,24,'20:00']];
const calW=()=>{const ds=[...Array(7)].map((_,i)=>day(addD(monOf(U.cd),i)));return`<div class="tw"><div class="tt"><div class="hd"></div>${ds.map(d=>`<div class="hd ${d===day(S.now)?'now':''}">${WD[D(d+'T00:00').getDay()]}<small>${fd(d)}</small></div>`).join('')}${SL.map((s,j)=>`<div class="ses">${s[0]}<small>${s[1]}</small></div>${ds.map(d=>{const en=`${d}T${j===3?'23:59':p2(s[3])+':00'}`,ps=S.posts.filter(p=>day(p.at)===d&&+p.at.slice(11,13)>=s[2]&&+p.at.slice(11,13)<s[3]).sort((a,b)=>a.at.localeCompare(b.at));return`<div class="cell ${en<S.now?'past':''}" data-drop="${d}T${s[4]}" data-end="${en}">${ps.map(pcard).join('')}${S.casts.filter(k=>day(k.at)===d&&+k.at.slice(11,13)>=s[2]&&+k.at.slice(11,13)<s[3]).map(k=>`<button class="pc cast ${k.st==='sent'?'published':k.st==='scheduled'?'':'held'}" data-a="cast" data-id="${k.id}"><span class="row">${chb(k.ch)}${ft(k.at)}${k.st==='sent'?' Đã gửi':k.st==='review'?' Chờ duyệt':''}</span>${esc(k.name)}</button>`).join('')}</div>`}).join('')}`).join('')}</div></div>`};
const calLog=()=>{return`<section class="panel mt"><h2>Nhật ký đăng tự động</h2>${S.log.length?`<ul class="log">${S.log.slice(0,8).map(l=>`<li><b>${fdt(l.at)}</b> ${esc(l.t)}</li>`).join('')}</ul>`:'<p class="mute">Bấm “Tua đến bài kế tiếp” ở góc trên để xem hệ thống tự đăng bài, lấy chỉ số và nhận lead.</p>'}</section>`};

/* ===== Tương tác ===== */
const MK={v:'Lượt xem',l:'Like',s:'Share',c:'Bình luận'};
V.eng=()=>{const m=U.met,from=addD(day(S.now),-m.days+1),ds=[...Array(m.days)].map((_,i)=>[day(addD(from,i)),0]),ix=Object.fromEntries(ds.map((x,i)=>[x[0],i]));
 const ps=S.posts.filter(p=>p.status==='published'&&p.ch!=='email'&&(!m.camp||p.camp===m.camp)),by={};
 for(const p of ps)for(const[d,x]of daily(p,m.key))if(d in ix){ds[ix[d]][1]+=x;by[p.ch]=(by[p.ch]||0)+x}
 const bl=Object.entries(by).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...bl.map(x=>x[1])),L=S.leads.filter(l=>day(l.at)>=day(from)&&(!m.camp||l.camp===m.camp)).length;
 return head('Tương tác','Gộp chỉ số từ các mạng xã hội. Bấm vào từng chỉ số để xem theo ngày và theo kênh.',`<select class="in" aria-label="Chiến dịch" data-i="met" data-k="camp">${campOpts(m.camp,'Mọi chiến dịch',['social'])}</select><select class="in" aria-label="Khoảng thời gian" data-i="met" data-k="days">${opts({7:'7 ngày qua',14:'14 ngày qua',30:'30 ngày qua'},m.days)}</select>`)+`
 <div class="met">${Object.entries(MK).map(([k,t])=>`<button data-a="mk" data-k="${k}" aria-pressed="${m.key===k}">${t}<b>${nf(sum(k,m.days,m.camp))}</b></button>`).join('')}<div>Lead<b>${L}</b></div></div>
 <div class="g2 mt"><section class="panel"><h2>${MK[m.key]} theo ngày</h2><div class="cols">${colChart(ds,MK[m.key])}</div></section><section class="panel"><h2>${MK[m.key]} theo kênh</h2>${bl.map(([k,x])=>`<div class="hb" data-tip="${CH[k][1]}: ${nf(x)}"><span class="row" style="gap:8px;flex-wrap:nowrap">${chb(k)}${CH[k][1]}</span><i style="width:${x/mx*100}%"></i><span class="n">${nf(x)}</span></div>`).join('')||'<p class="mute">Chưa có dữ liệu trong khoảng này.</p>'}</section></div>
 <div class="g2 mt"><section class="panel"><h2>Từng bài đăng, cộng dồn từ ngày đăng</h2><div class="tw"><table><thead><tr><th class="n">STT</th><th>Kênh</th><th>Bài</th><th class="n">Xem</th><th class="n">Like</th><th class="n">Share</th><th class="n">Bình luận</th><th class="n">Bấm form</th><th class="n">Lead</th></tr></thead><tbody>${S.posts.filter(p=>p.m&&(!m.camp||p.camp===m.camp)).sort((a,b)=>b.at.localeCompare(a.at)).map((p,i)=>`<tr><td class="n">${i+1}</td><td>${chb(p.ch)}</td><td><button class="link" data-a="post" data-id="${p.id}">${esc(con(p.content).title)}</button>${attT(p)}<div class="sm mute">${fmL(p)}, ${fdt(p.at)}</div></td>${['v','l','s','c','k'].map(k=>`<td class="n">${nf(p.m[k])}</td>`).join('')}<td class="n"><b>${S.leads.filter(l=>l.post===p.id).length}</b></td></tr>`).join('')}</tbody></table></div></section>
 <section class="panel"><h2>Bình luận cần xử lý</h2><p class="note">Mạng xã hội không trả về danh tính người xem hay người like. Lead chỉ đến từ bình luận, tin nhắn, form và link có gắn mã nguồn.</p>${S.cms.filter(c=>c.st==='new').map(c=>{const p=post(c.post),[t,k,r]=intent(c.text);return`<div class="cm"><div class="row sp"><span class="row">${chb(p.ch)}<b>${esc(c.who)}</b></span>${tag(t,k)}</div><blockquote>${esc(c.text)}</blockquote><div class="rp"><span class="mute">Gợi ý trả lời:</span> ${esc(r)}</div><div class="row"><button class="btn s p" data-a="reply" data-id="${c.id}">Gửi trả lời</button>${k==='good'?`<button class="btn s" data-a="c2l" data-id="${c.id}">Trả lời và tạo lead</button>`:''}<button class="btn s" data-a="skip" data-id="${c.id}">Bỏ qua</button></div></div>`}).join('')||'<p class="mute mts">Đã xử lý hết bình luận.</p>'}</section></div>`};

/* ===== Lead ===== */
const ldList=sk=>{const f=U.ld,q=f.q.toLowerCase();return S.leads.filter(l=>(!f.camp||l.camp===f.camp)&&(f.stage===''||+!!l.crm===+f.stage)&&(!f.src||l.src===f.src)&&(!f.from||srcKey(l)===f.from)&&(sk||!f.sen||lsK(l)===f.sen)&&(l.name.toLowerCase().includes(q)||socQ(l).includes(q)||l.phone.includes(q)||(l.email||'').includes(q)))};

/* ===== Tích hợp ===== */
const CAP={fb:['Đăng và hẹn giờ','Xem, like, share, bình luận','Form quảng cáo, inbox, bình luận'],ig:['Ảnh, reel, story','Xem, like, share, bình luận','Inbox, bình luận'],tt:['Video và ảnh, cần qua kiểm duyệt ứng dụng','Xem, like, share, bình luận','Form quảng cáo, link trang cá nhân'],yt:['Tải video và hẹn giờ','Xem, like, bình luận','Link trong mô tả'],zalo:['Bài viết, tin broadcast','Cần xác nhận phạm vi với Zalo','Người quan tâm OA, tin nhắn'],li:['Bài viết, ảnh, video','Xem, like, share, bình luận','Form quảng cáo'],email:['Gửi tới tệp đối tượng','Mở, bấm link, từ chối nhận','Bấm link'],gg:['Quảng cáo tìm kiếm và YouTube','Hiển thị, bấm, chi phí','Form trên landing page'],sms:['Gửi tới tệp đối tượng, cần tên định danh','Tới nơi, bấm link','Bấm link']};

/* ===== Hộp thoại ===== */
const G={};
function drawDlg(){const d=$('dialog');const[k,id]=U.dlg;d.className=k==='prev'?'md pvw':['wiz','sched','aud','cnew','adnew','ai','del','pled','cedit','audadd','accnew','ctest','csend','dup','imp','ptnew','pick','tags'].includes(k)?'md':'dr';mountDialog(d,G[k](id));if(!d.open){d.showModal();d.scrollTop=0}}
const dh=(t,s='')=>`<div class="dh"><div><h2>${t}</h2>${s}</div><button class="btn s" data-a="close">Đóng</button></div>`;
G.post=id=>{const p=post(id),c=p.snap?{...con(p.content),data:p.snap}:con(p.content),s=pst(p),txt=c.type==='article'?(c.data.t[p.ch]||c.data.t.fb):c.type==='poster'?c.data.title+'\n'+c.data.sub:c.type==='email'?c.data.sa:c.data.scenes[0].tx;
 return dh(esc(c.title),`<div class="row mts">${chb(p.ch)}${CH[p.ch][1]} ${tag(...PT[s])}</div>`)+`<div class="db">${p.err?`<p class="note bad" style="margin-bottom:16px">${esc(p.err)}</p>`:s==='held'?`<p class="note bad" style="margin-bottom:16px">${expAt(exC(p),p.at)?`Nội dung hết hạn ngày ${fd(exC(p).exp)}, trước giờ đăng. Chọn giờ sớm hơn hoặc gia hạn nội dung.`:'Nội dung chưa được duyệt. Nếu đến giờ vẫn chưa duyệt, bài sẽ không được đăng.'}</p>`:''}${c.type==='poster'?`<div class="stage" style="margin-bottom:16px">${poster(c.data)}</div>`:`<div class="rp" style="background:var(--wash);border-radius:6px;padding:12px;white-space:pre-wrap;font-size:14px;margin-bottom:16px;overflow-wrap:anywhere">${esc(txt)}</div>`}<dl><dt>Chiến dịch</dt><dd>${esc(camp(p.camp).name)}</dd><dt>Loại bài</dt><dd>${fmL(p)}</dd>${p.att?.length?`<dt>Nội dung đi kèm</dt><dd>${p.att.map(i=>`<div>${TY[con(i).type]}: <button class="link" data-a="open" data-id="${i}">${esc(con(i).title)}</button></div>`).join('')}</dd>`:''}<dt>Tài khoản</dt><dd>${esc(p.acc||acOf(p.ch)?.name||'Chưa kết nối')}</dd><dt>Giờ đăng</dt><dd>${p.status==='published'?fdt(p.at):`<input class="in" type="datetime-local" aria-label="Giờ đăng" data-i="pat" data-id="${id}" min="${S.now}" value="${p.at}">`}</dd><dt>Hiển thị</dt><dd><button class="btn s" data-a="prev" data-id="${c.id}" data-ch="${p.ch}" data-post="${p.id}">${ico('eye')}Preview trên ${CH[p.ch][1]}</button></dd><dt>Link theo dõi</dt><dd class="sm">${linkDd(p)}</dd></dl>${p.m?resIc(p):''}<dl>${0?`<dt>Kết quả</dt><dd>${nf(p.m.v)} ${p.ch==='email'?'lượt mở':'lượt xem'}${p.m.l==null?'':`, ${nf(p.m.l)} like, ${nf(p.m.s)} share, ${nf(p.m.c)} bình luận`}, ${nf(p.m.k)} lượt bấm form, ${S.leads.filter(l=>l.post===id).length} lead</dd>`:''}</dl></div>${p.status==='published'?'':`<div class="df"><button class="btn" data-a="unpost" data-id="${id}">Gỡ khỏi lịch</button>${s==='held'?`<button class="btn p" data-a="go" data-v="library">Đến kho nội dung</button>`:`<button class="btn p" data-a="now" data-id="${id}">${p.status==='failed'?'Đăng lại ngay':'Đăng ngay'}</button>`}</div>`}`};

/* ===== Mô phỏng thời gian ===== */
const R=Math.random;
function publish(p,at){const c=con(p.content),n=`${CH[p.ch][1]}: ${c.title}`;delete p.err;
 const log=t=>S.log.unshift({at,t});
 if(ptsC(p).some(x=>x.status!=='approved')){p.status='failed';p.err='Nội dung chưa được duyệt khi đến giờ đăng. Duyệt nội dung rồi đăng lại.';log(`${n}. Giữ lại vì chưa duyệt.`);return p.err}
 if(expAt(exC(p),at)){p.status='failed';p.err=`Nội dung đã hết hạn ngày ${fd(exC(p).exp)}. Gia hạn nội dung rồi đăng lại.`;log(`${n}. Giữ lại vì nội dung hết hạn.`);return p.err}
 if(!S.conn[p.ch]){p.status='failed';p.err=`Kết nối ${CH[p.ch][1]} đã hết hạn. Kết nối lại rồi đăng lại bài.`;log(`${n}. Lỗi kết nối.`);return p.err}
 p.status='published';p.at=at;p.acc=acOf(p.ch)?.name;p.snap=snap(c);if(p.att)p.asn=p.att.map(i=>snap(con(i)));p.m=metrics(p.ch,.25,R);
 const nm=pick(['Khánh Vy','Đức Anh','Thảo Nguyên','Minh Quân','Hoài An'],R),k=1+Math.round(R());
 for(let i=0;i<k;i++)addLead({name:pick(['Trần','Lê','Phạm','Võ'],R)+' '+(i?pick(['Gia Bảo','Ngọc Diệp','Tuấn Kiệt'],R):nm),phone:'0900 000 '+(S.seq%800+200),camp:p.camp,post:p.id,src:p.ch==='email'?'Email':'Form',prog:p.camp==='c4'?'mba':c.brief.prog,consent:true,mkt:true,sig:[[p.ch==='email'?'Bấm link trong email':'Gửi form tư vấn',p.ch==='email'?25:40]]});
 if(p.ch!=='email'&&p.ch!=='li')S.cms.unshift({id:'m'+(++S.seq),who:nm,post:p.id,text:pick(['Cho em hỏi học phí với ạ','Em muốn đăng ký tư vấn','Open Day có cần vé không ạ?'],R),at,st:'new'});
 log(`${n}. Đã đăng, nhận ${k} lead mới.`);return''}
function addLead(o){S.leads.unshift({id:'L'+(++S.seq),prov:'',soc:[],fb:[],at:S.now,stage:0,crm:false,...o});const l=S.leads[0];if(l.email===undefined)l.email=mkMail(l);l.s2=1;if(!o.soc&&o.src!=='Nhập file')sdL(l);l.crm=!!(l.consent&&l.phone&&!dupOf(l))}
const close=()=>{if(U.ret&&U.dlg?.[0]==='prev'){U.dlg=U.ret;U.ret=null;drawDlg();$('dialog').scrollTop=U.rty||0;castSum();return}U.ret=null;U.dlg=null;const d=$('dialog');if(d.open)d.close()};
const go=v=>{if(v!==U.view||v==='plan'||v==='camp'){U.tab='main';U.tq='';U.ts='';U.tf='';U.tsn='';U.more=0}close();if(v==='ads'||v==='cast'||v==='pts'){U.cf={kind:v==='pts'?'lead':v,plan:'',st:'',q:''};v='camps'}const un=U.view==='studio'&&v!=='studio'&&U.st.cur&&!U.st.cur.id&&hasTx(U.st.cur);if(un){const c=keep();setTimeout(()=>toast(`Đã lưu “${c.title}” vào kho dưới dạng bản nháp`))}if(v!=='camp')U.ptid='';U.view=v;U.st.play=false;clearTimeout(vt);render();scrollTo(0,0)};

/* ===== Hành động ===== */
const A={
 go:d=>go(d.v),close:()=>close(),
 reset(){try{localStorage.removeItem(KEY)}catch(e){}seed();U.st.cur=null;U.cd='2026-12-19';go('home');toast('Đã đưa dữ liệu về ban đầu')},
 type(d){U.st.type=d.k;U.st.play=false;render()},gen(){gen()},regen(){gen(U.st.v+1)},
 ach(d){U.st.ch=d.k;outDraw()},alt(){const s=U.st,c=s.cur,o=copy(c.brief,c.data.v).hook;c.data.v=(c.data.v+1)%3;const n=copy(c.brief,c.data.v).hook;for(const k in c.data.t)c.data.t[k]=c.data.t[k].startsWith(o)?n+c.data.t[k].slice(o.length):c.data.t[k];if(!c.data.t[s.ch].startsWith(n))toast('Phiên bản này không dùng câu mở đầu mẫu nên được giữ nguyên.');touch();outDraw()},
 short(){const s=U.st,c=s.cur,p=c.data.t[s.ch].split('\n\n');if(p.length<4)return toast('Bài đã ngắn, không cắt thêm để giữ đủ thông tin.');p.splice(1,1);c.data.t[s.ch]=p.join('\n\n');touch();outDraw()},
 copy(){const t=U.st.cur.data.t[U.st.ch];(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Đã sao chép'),()=>{$('[data-i=art]').select();toast('Trình duyệt chặn sao chép tự động. Nội dung đã được chọn, nhấn Ctrl+C.')})},
 ptpl(d){U.st.cur.data.tpl=d.k;touch();outDraw()},psz(d){U.st.cur.data.size=d.k;touch();outDraw()},vr(d){U.st.cur.data.ratio=d.k;touch();outDraw()},
 sc(d){U.st.sc=+d.n;U.st.play=false;clearTimeout(vt);pv()},play(){U.st.play=!U.st.play;pv();vplay()},
 mail(d){U.st.mail=d.k;pv()},merge(){U.st.merge=!U.st.merge;pv()},
 sv(){const c=keep();save();shell();toast(`Đã lưu “${c.title}” vào kho`);outDraw()},
 submit(){const a=audit(U.st.cur);if(!a.pass){$('#chk').scrollIntoView({block:'center'});return toast('Chưa gửi được. Sửa các mục được đánh dấu trong phần kiểm tra.')}const c=keep();c.status='review';Object.assign(U.lib,{type:'',status:'',q:'',camp:'',tag:'',sort:'new'});c.at=stamp();go('library');toast(`Đã gửi duyệt “${c.title}”`)},
 async exp(d){const c=U.st.cur,n=(audit(c).unc.length?'ban-mau-':'')+slug(c.title),x=c.data;
  if(d.k==='txt')return dl(n+'.txt',c.type==='video'?x.scenes.map((s,i)=>`Cảnh ${i+1} (${s.d} giây)\nHình: ${s.sh}\nChữ: ${s.tx}\nLời đọc: ${s.vo}`).join('\n\n'):x.t[U.st.ch]);
  if(d.k==='srt'){let t=0;const f=s=>`00:${p2(Math.floor(s/60))}:${p2(s%60)},000`;return dl(n+'.srt',x.scenes.map((s,i)=>{const a=t;t+= +s.d;return`${i+1}\n${f(a)} --> ${f(t)}\n${s.vo}\n`}).join('\n'))}
  if(d.k==='pdf'){if(!x.designId)return toast('Chưa có bản thiết kế AI để xuất PDF. Hãy tạo thiết kế AI hoặc tải HTML để in.');try{toast('Đang xuất PDF...');const r=await aiFetch(`/v1/designs/${x.designId}/pdf`);return dl(n+'.pdf',await r.blob(),'application/pdf')}catch(err){return toast('Không xuất được PDF: '+(err?.message||err))}}
  if(d.k==='html'){if(x.designId&&x.aiView!==false){try{const r=await aiFetch(`/v1/designs/${x.designId}/html`);return dl(n+'.html',await r.text(),'text/html;charset=utf-8')}catch(err){if(x.aiHtml)return dl(n+'.html',x.aiHtml,'text/html;charset=utf-8');toast('Không tải được HTML từ AI Service, dùng khung mẫu cơ bản.')}}return dl(n+'.html',c.type==='email'?emailHTML(x,'',audit(c).unc.length):`<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><title>${esc(c.title)}</title><style>${$('#fonts').textContent}${$('#css').textContent}body{background:#fff}.side2{gap:0}.sheet{box-shadow:none}p.sm{display:none}@page{size:${c.type==='brochure'?'A4 landscape':'A5'};margin:0}.sheet.tri{width:297mm}.sheet.a5{width:148mm;max-width:none}.side2>div.row{display:block}.sheet{break-after:page}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}</style>${audit(c).unc.length?'<div style="position:fixed;bottom:2mm;left:4mm;font-size:8pt;background:#FBF1D8;padding:1mm 2mm;color:#5F4708">Bản mẫu, số liệu chưa xác nhận</div>':''}<div class="side2">${broHTML(c)}</div></html>`,'text/html;charset=utf-8')}
  const svg=poster(x).replace('>',`><style>${$('#fonts').textContent}</style>`);if(d.k==='svg')return dl(n+'.svg',svg,'image/svg+xml');
  const[w,h]=SZ[x.size],im=new Image();im.onload=()=>setTimeout(()=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(im,0,0);dl(n+'.png',cv.toDataURL('image/png'))},150);im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)},
 aiview(d){if(!U.st.cur)return;U.st.cur.data.aiView=d.k==='1';save();pv()},
 aizoom(d){if(!U.st.cur)return;const x=U.st.cur.data,cur=Number(x.aiZoom)||1;x.aiZoom=d.k==='1'?1:Math.round(Math.min(1.5,Math.max(0.4,cur+(d.k==='+'?0.15:-0.15)))*100)/100;save();pv()},

 lt(d){U.lib.type=d.k;render()},ls(d){U.lib.status=d.k;render()},lv(d){U.lib.view=d.k;render()},lclr(){Object.assign(U.lib,{type:'',status:'',q:'',camp:'',tag:''});render()},
 open(d){const c=con(d.id),s=U.st;Object.assign(s,{edit:true,cur:c,type:c.type,brief:{...c.brief},camp:c.camp,sc:0,play:false,v:c.data.v||0});go('studio')},
 approve(d){const c=con(d.id);c.status='approved';c.at=stamp();render();toast(`Đã duyệt “${c.title}”`)},reject(d){const c=con(d.id);c.status='draft';c.at=stamp();render();toast(`Đã trả “${c.title}” về bản nháp`)},
 unban(d){S.ban.splice(+d.n,1);render()},
 wch(d){const w=U.wz;w.ch=w.ch.includes(d.k)?w.ch.filter(x=>x!==d.k):[...w.ch,d.k];plan();drawDlg()},wdel(d){U.wz.posts.splice(+d.n,1);drawDlg()},

 fok(d){const f=S.facts.find(f=>f.id===d.id);f.ok=true;render();toast(`Đã xác nhận ${f.label}: ${f.value}`)},
 camp(d){U.camp=d.id;go('camp')},toggle(d){const c=camp(d.id);c.on=!c.on;render();toast(c.on?'Đã kích hoạt chiến dịch':'Đã tạm dừng, các bài trong lịch sẽ không được đăng')},

 post(d){U.dlg=['post',d.id];drawDlg()},unpost(d){S.posts=S.posts.filter(p=>p.id!==d.id);close();render();toast('Đã gỡ bài khỏi lịch')},
 now(d){const p=post(d.id),e=publish(p,S.now);render();toast(e||`Đã đăng lên ${CH[p.ch][1]}`)},
 mk(d){U.met.key=d.k;render()},reply(d){S.cms.find(c=>c.id===d.id).st='done';render();toast('Đã gửi trả lời')},skip(d){S.cms.find(c=>c.id===d.id).st='skip';render()},
 c2l(d){const c=S.cms.find(c=>c.id===d.id),p=post(c.post);c.st='done';addLead({name:c.who,phone:'',camp:p.camp,post:p.id,src:'Bình luận',prog:con(p.content).brief.prog,consent:false,mkt:false,soc:[{ch:p.ch,n:socH(p.ch,c.who),by:'Đã bình luận',post:p.id}],fb:[mkFb(c.text,p.ch,c.at,'Bình luận')],sig:[['Bình luận: '+intent(c.text)[0].toLowerCase(),20]]});render();toast('Đã trả lời kèm link form. Lead chờ bổ sung số điện thoại và đồng ý.')},
 lead(d){U.dlg=['lead',d.id];drawDlg()},push(d){const l=lead(d.id);l.crm=true;render();toast(`Đã chuyển ${l.name} sang CRM`)},
 mergeL(d){const a=lead(d.id),b=dupOf(a);a.sig=[...a.sig,...b.sig.filter(x=>!a.sig.some(y=>y[0]===x[0]))];a.stage=Math.max(a.stage,b.stage);a.mkt=a.mkt||b.mkt;b.soc.forEach(x=>a.soc.some(y=>y.ch===x.ch&&y.n===x.n)||a.soc.push(x));a.fb=[...a.fb,...b.fb].sort((x,y)=>y.at.localeCompare(x.at));S.leads=S.leads.filter(l=>l!==b);a.crm=!!(a.consent&&a.phone&&!dupOf(a));render();toast('Đã gộp hai lead, giữ lại toàn bộ lịch sử tương tác')},
 csv(){csvOut(ldList())}, 
};
/* Ô nhập: typ = input (gõ) hoặc change (chọn xong) */
const I={
 role:(v)=>{S.role=v;render()},'b-camp':v=>{const c=camp(v),s=U.st;s.camp=v;s.brief.aud=c.aud;if(c.aud==='cuunhan')s.brief.prog='mba';render()},
 b:(v,d,e)=>{U.st.brief[d.k]=v},title:v=>{U.st.cur.title=v||TY[U.st.type];save()},
 art:v=>{U.st.cur.data.t[U.st.ch]=v;touch();pv()},d:(v,d)=>{U.st.cur.data[d.k]=v;touch();pv()},
 sc:(v,d)=>{const s=U.st;s.cur.data.scenes[+d.n][d.k]=d.k==='d'?Math.min(30,Math.max(1,+v||1)):v;s.sc=+d.n;s.play=false;clearTimeout(vt);touch();pv()},
 pn:(v,d)=>{U.st.cur.data.pn[+d.n][d.k]=v;touch();pv()},
 ai:(v,d,e)=>{U.st.cur.data.ai=e.checked;touch();pv()},
 lib:(v,d)=>{U.lib[d.k]=v;render()},ld:(v,d)=>{U.ld[d.k]=v;render()},met:(v,d)=>{U.met[d.k]=d.k==='days'?+v:v;render()},
 fact:(v,d)=>{const f=S.facts.find(f=>f.id===d.id);f.value=v;f.ok=false;save()},

 wz:(v,d)=>{U.wz[d.k]=v},wi:(v,d,e)=>{const w=U.wz;w.items=e.checked?[...w.items,d.id]:w.items.filter(x=>x!==d.id)},wt:(v,d)=>{if(v)U.wz.posts[+d.n].at=v}
};
const onChange={fact:()=>setTimeout(render,200),pat:(v,d)=>{const p=post(d.id),c=con(p.content);if(!v||v<=S.now){toast('Chọn giờ sau thời điểm hiện tại.');return drawDlg()}if(expAt(exC(p),v)){toast(`Nội dung hết hạn ngày ${fd(exC(p).exp)}. Chọn ngày sớm hơn.`);return drawDlg()}p.at=v;if(p.status==='failed'){p.status='scheduled';delete p.err}render();toast('Đã đổi giờ đăng')}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)A[b.dataset.a](b.dataset,b);else if(e.target.tagName==='DIALOG')close()});
document.addEventListener('input',e=>{const k=e.target.dataset?.i;if(k&&I[k])I[k](e.target.value,e.target.dataset,e.target)});
document.addEventListener('change',e=>{const k=e.target.dataset?.i;if(k&&onChange[k])onChange[k](e.target.value,e.target.dataset,e.target)});
$('dialog').addEventListener('cancel',e=>{if(U.ret&&U.dlg?.[0]==='prev'){e.preventDefault();close()}});
$('dialog').addEventListener('close',()=>{if(!$('dialog').open)U.dlg=null});
document.addEventListener('submit',e=>{const f=e.target,k=f.dataset.f;if(!k)return;e.preventDefault();const d=new FormData(f);
 if(k==='ban'){const w=d.get('w').trim();if(w&&!S.ban.includes(w)){S.ban.push(w);render()}}
 if(k==='lead'){const po=S.posts.filter(p=>p.camp===U.camp&&p.m)[0];addLead({name:d.get('name').trim(),phone:d.get('phone').trim(),email:(d.get('email')||'').trim(),camp:U.camp,post:U.ptid?'':po?.id||'',pt:U.ptid||'',src:S.pts.find(x=>x.id===U.ptid)?.type==='qr'?'Sự kiện':'Form',prog:d.get('prog'),consent:true,mkt:!!d.get('mkt'),...fmX(d),sig:[['Gửi form tư vấn',40]]});{const q=S.pts.find(x=>x.id===U.ptid);if(q)q.views++;U.ptid=''}render();toast(S.leads[0].crm?'Đã nhận đăng ký và chuyển sang Smart CRM.':'Đã nhận đăng ký. Số điện thoại bị trùng nên chưa chuyển sang CRM.')}});
/* Kéo thả trong lịch */
let drag;document.addEventListener('dragstart',e=>{const c=e.target.closest?.('.pc');if(c){drag=c.dataset.id;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',e=>{const c=e.target.closest?.('[data-drop]');$$('.over').forEach(x=>x!==c&&x.classList.remove('over'));if(c&&drag){e.preventDefault();c.classList.add('over')}});
document.addEventListener('dragend',()=>{drag=null;$$('.over').forEach(x=>x.classList.remove('over'))});
document.addEventListener('drop',e=>{const c=e.target.closest?.('[data-drop]');if(!c||!drag)return;e.preventDefault();const p=post(drag),t=c.dataset.drop.length===10?c.dataset.drop+p.at.slice(10):c.dataset.drop;drag=null;if(t===p.at)return $$('.over').forEach(x=>x.classList.remove('over'));if(t<=S.now){$$('.over').forEach(x=>x.classList.remove('over'));return toast('Thời điểm này đã qua. Chọn một thời điểm sau hiện tại.')}if(expAt(exC(p),t)){$$('.over').forEach(x=>x.classList.remove('over'));return toast(`Nội dung hết hạn ngày ${fd(exC(p).exp)}. Chọn ngày sớm hơn.`)}p.at=t;render();toast(`Đã chuyển sang ${fdt(t)}`)});
/* Chú giải biểu đồ */
document.addEventListener('pointermove',e=>{const g=e.target.closest?.('[data-tip]'),t=$('.tip');if(!g){tipOff();return}tipOn(g);if(g.closest('.ltb,.lgrid,.gt,.todo')||g.matches('.inf'))return tipAt(g);t.style.left=Math.min(innerWidth-t.offsetWidth-8,e.clientX+14)+'px';t.style.top=e.clientY-40+'px'});
const tipOff=()=>{const t=$('.tip');t.cur=null;if(t.matches(':popover-open'))t.hidePopover()};
const tipOn=g=>{const t=$('.tip');if(t.cur===g&&t.matches(':popover-open'))return;t.textContent=g.dataset.tip;if(t.matches(':popover-open'))t.hidePopover();t.showPopover();t.cur=g};
const tipAt=g=>{const t=$('.tip'),r=g.getBoundingClientRect();t.style.left=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+r.width/2-t.offsetWidth/2))+'px';t.style.top=(r.top-t.offsetHeight-8<8?r.bottom+8:r.top-t.offsetHeight-8)+'px'};
document.addEventListener('focusin',e=>{const g=e.target.closest?.('.ltb [data-tip],.lgrid [data-tip],.todo [data-tip]'),t=$('.tip');if(!g||!e.target.matches(':focus-visible,.cc,.who')){tipOff();return}tipOn(g);tipAt(g)});
document.addEventListener('scroll',()=>tipOff(),true);document.addEventListener('click',e=>{if(!e.target.closest('.cc,.who,.inf'))tipOff()});
/* ===== Dùng lại nội dung: hết hạn, nơi đang dùng, nhân bản ===== */
const expD=c=>!!c.exp&&day(S.now)>c.exp;
const expAt=(c,at)=>!!c.exp&&day(at)>c.exp;
const expSoon=c=>!!c.exp&&!expD(c)&&c.exp<=day(addD(S.now,7));
const stOf=c=>expD(c)?'exp':c.status;
const okUse=c=>c.status==='approved'&&!expD(c);
const factDay=id=>{const m=F(id).match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?`${m[3]}-${m[2]}-${m[1]}`:''};
const expFor=b=>b.topic==='openday'?factDay('od_ngay'):b.topic==='hocbong'?factDay('hb_han'):'';
const usesOf=c=>{const m={},a=(id,k,w)=>{const x=m[id]=m[id]||{post:0,ad:0,cast:0,wait:0};x[k]++;if(w)x.wait++};
 S.posts.forEach(p=>(p.content===c.id||p.att?.includes(c.id))&&a(p.camp,'post',p.status==='scheduled'));S.ads.forEach(x=>(x.content===c.id||x.att?.includes(c.id))&&a(x.camp,'ad',x.st==='on'));S.casts.forEach(k=>kPts(k).includes(c.id)&&a(k.camp,'cast',k.st==='scheduled'));return m};
const inCamp=(c,id)=>c.camp===id||!!usesOf(c)[id];
const useTxt=u=>[u.post?u.post+' bài đăng':'',u.ad?u.ad+' quảng cáo':'',u.cast?u.cast+' thông báo':''].filter(Boolean).join(', ');
const usedIn=c=>{const m=usesOf(c),k=Object.keys(m);return k.length?`<span title="${esc(k.map(i=>camp(i).name+': '+useTxt(m[i])).join('\n'))}">Dùng ở ${k.length} chiến dịch: ${esc(k.map(i=>camp(i).name).join(', '))}</span>`:'Chưa sử dụng. Tạo cho '+esc(camp(c.camp).name)};
function useBox(c){if(!c.id)return'';const m=usesOf(c),k=Object.keys(m),w=k.reduce((a,i)=>a+m[i].wait,0);
 return`<section class="usebox"><div class="row sp"><h3>Đang dùng ở ${k.length} chiến dịch</h3><button class="btn s" data-a="dup" data-id="${c.id}">${ico('copy')}Nhân bản</button></div>${k.length?`<ul>${k.map(i=>`<li><button class="link" data-a="camp" data-id="${i}">${esc(camp(i).name)}</button><span class="sm mute">${useTxt(m[i])}${m[i].wait?`, ${m[i].wait} đang chờ hoặc đang chạy`:''}</span></li>`).join('')}</ul>`:'<p class="sm mute mts">Nội dung này dùng được cho mọi chiến dịch sau khi duyệt.</p>'}${w&&c.status==='approved'?`<p class="note mts">Nội dung dùng chung. Nếu sửa, nội dung phải duyệt lại: ${w} bài đăng, quảng cáo hoặc thông báo ở ${k.filter(i=>m[i].wait).length} chiến dịch sẽ bị tạm giữ trong lúc chờ. Muốn sửa riêng cho một đợt, hãy nhân bản.</p>`:''}</section>`}
const expBox=c=>`<div class="expbox"><label class="sm"><b>Hết hạn sử dụng</b><input class="in" type="date" data-i="exp" value="${c.exp||''}"${S.role==='staff'&&c.status==='approved'?' disabled':''}></label>${c.exp?`<button class="btn s" data-a="noexp"${S.role==='staff'&&c.status==='approved'?' disabled':''}>Bỏ hạn</button>`:''}<span class="sm ${expD(c)?'dn':'mute'}">${expD(c)?'Đã hết hạn, không đăng hoặc gửi được nữa.':c.exp?'Sau ngày này hệ thống tự chặn đăng, gửi và chạy quảng cáo.':'Không giới hạn. Nên đặt hạn cho nội dung có mốc thời gian.'}</span></div>`;
const setExp=v=>{const c=U.st.cur;c.exp=v;c.at=stamp();save();shell();U.st.edit?outDraw():render();const n=c.id?S.posts.filter(p=>p.content===c.id&&p.status==='scheduled'&&expAt(c,p.at)).length:0;toast(v?`Hết hạn vào ${fd(v)}.${n?` ${n} bài trong lịch nằm sau ngày này và sẽ bị giữ lại.`:''}`:'Đã bỏ hạn sử dụng')};
onChange.exp=v=>setExp(v);A.noexp=()=>setExp('');
G.dup=id=>{const c=con(id);return dh('Nhân bản nội dung',`<p class="sm mute">Từ: ${esc(c.title)}</p>`)+`<form data-f="dup" data-id="${id}"><div class="db"><label class="f">Tên bản sao<input type="text" name="name" required value="${esc(c.title)} (bản sao)"></label><label class="f">Dùng cho chiến dịch<select name="camp">${campOpts(c.camp)}</select></label><label class="f">Hết hạn sử dụng<input type="date" name="exp" value="${expD(c)?'':c.exp||''}"></label><p class="sm mute">Bản sao là nội dung độc lập, ở trạng thái bản nháp. Sửa bản sao không ảnh hưởng bản gốc và cần được duyệt riêng.</p></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Nhân bản và mở để sửa</button></div></form>`};
A.dup=d=>{U.dlg=['dup',d.id];drawDlg()};
/* Xếp lịch: chọn được chiến dịch */
A.sched=d=>{const c=con(d.id);U.sc={camp:(needCamp('social',d.camp||c.camp)||{}).id};if(!U.sc.camp)return;U.dlg=['sched',d.id];drawDlg()};
onChange.scc=v=>{U.sc.camp=v;drawDlg()};
G.sched=id=>{const c=con(id),cp=camp(U.sc.camp),st=cp.from>day(S.now)?cp.from:day(addD(S.now,1)),mx=[cp.to,c.exp].filter(Boolean).sort()[0];
 return dh('Xếp lịch đăng',`<p class="sm mute">${esc(c.title)}</p>`)+`<form data-f="sched" data-id="${id}"><div class="db"><label class="f">Đăng cho chiến dịch<select data-i="scc" name="camp">${campOpts(cp.id,null,['social'])}</select></label><p class="sm mute">Chiến dịch chạy từ ${fd(cp.from)} đến ${fd(cp.to)}.${c.exp?` Nội dung hết hạn ${fd(c.exp)}.`:''} Kết quả và lead của bài được tính cho chiến dịch này.</p>${isOn(cp)?'':'<p class="note mts">Chiến dịch chưa kích hoạt. Bài chỉ được đăng sau khi kích hoạt.</p>'}${mx<st?'<p class="note bad mts">Không còn ngày nào phù hợp: nội dung hoặc chiến dịch kết thúc trước ngày có thể đăng.</p>':''}${FIT[c.type].map((k,i)=>`<div class="pick"><input type="checkbox" id="k${k}" name="ch" value="${k}" ${i<2?'checked':''}>${chb(k)}<label for="k${k}" style="flex:1"><b>${CH[k][1]}</b>${S.conn[k]?'':' '+tag('Mất kết nối','bad')}</label><select class="in" name="f_${k}" aria-label="Loại bài ${CH[k][1]}" style="width:auto">${opts(Object.fromEntries(fmOk({ids:[c.id]},k).map(f=>[f,FM[k][f][0]])))}</select><input class="in" type="datetime-local" aria-label="Giờ đăng ${CH[k][1]}" name="t_${k}" value="${day(addD(st,i))}T${GOLD[k]}"></div>`).join('')}<p class="sm mute mts">Giờ gợi ý là giá trị mẫu cho từng kênh.</p></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Lên lịch</button></div></form>`};
document.addEventListener('submit',e=>{const f=e.target,k=f.dataset.f;if(k!=='sched'&&k!=='dup')return;const d=new FormData(f),c=con(f.dataset.id);
 if(k==='dup'){const n={...JSON.parse(JSON.stringify(c)),id:'n'+(++S.seq),title:d.get('name').trim(),camp:d.get('camp'),exp:d.get('exp')||'',status:'draft',ver:1,by:'Bạn',at:stamp(),created:stamp(),src:c.id};S.contents.unshift(n);close();A.open({id:n.id});toast(`Đã tạo bản sao cho “${camp(n.camp).name}”`)}
 if(k==='sched'){const ks=d.getAll('ch'),cp=camp(d.get('camp')),t=ks.map(x=>d.get('t_'+x));if(!ks.length)return toast('Chọn ít nhất một kênh.');if(t.some(x=>!(x>S.now)))return toast('Giờ đăng phải sau thời điểm hiện tại.');if(t.some(x=>day(x)<cp.from||day(x)>cp.to))return toast(`Giờ đăng phải nằm trong thời gian chiến dịch, ${fd(cp.from)} đến ${fd(cp.to)}.`);if(t.some(x=>expAt(c,x)))return toast(`Nội dung hết hạn ngày ${fd(c.exp)}. Chọn ngày sớm hơn hoặc gia hạn nội dung.`);
  ks.forEach((x,i)=>{S.posts.push({id:'p'+(++S.seq),content:c.id,camp:cp.id,ch:x,fm:d.get('f_'+x)||'',at:t[i],status:'scheduled'});if(!cp.ch.includes(x))cp.ch.push(x)});const g=t.slice().sort()[0];U.cd=day(g);go('cal');toast(`Đã lên lịch ${ks.length} bài cho “${cp.name}”`)}});
const snap=c=>JSON.parse(JSON.stringify(c.data));
/* Bổ sung trường mới cho dữ liệu mẫu hoặc dữ liệu đã lưu từ bản trước */
function norm(){S.contents.forEach((c,i)=>{if(c.exp===undefined)c.exp=expFor(c.brief);if(c.at.length<19)c.at=c.at.slice(0,16)+':'+p2((i*17+11)%60);if(!c.created){const d=D(c.at);if(i%2)d.setDate(d.getDate()-1);d.setHours(i%2?14:8,(i*13+5)%60);if(iso(d)>=c.at.slice(0,16))d.setMinutes(d.getMinutes()-90);c.created=iso(d)+':'+p2((i*23+7)%60)}});for(const p of S.posts)if(p.status==='published'&&!p.snap)p.snap=snap(con(p.content))}

/* Dạng danh sách */
const stamp=()=>S.now+':'+p2(new Date().getSeconds());
const fts=s=>`${fd(s)} ${s.slice(11,19)}`;
const PPL={'Phạm Ngọc Lan':['ngoclan@gdu.example','#D6336C'],'Đỗ Anh Khoa':['anhkhoa@gdu.example','#0F766E'],'Bạn':['taikhoan@gdu.example','#1F5BD8']};
const who=n=>{const p=PPL[n]||['','#5A5E70'],w=n.split(' '),t=n==='Bạn'?'Bạn (tài khoản đang dùng)':n;return`<button type="button" class="who" style="background:${p[1]}" data-tip="${esc(t+'\n'+p[0])}" aria-label="${esc(t+', '+p[0])}">${esc(w.length>1?w[w.length-2][0]+w[w.length-1][0]:n[0])}</button>`};
const campCnt=c=>{const k=Object.keys(usesOf(c)).map(i=>camp(i).name),t=k.length?k.map(x=>'• '+x).join('\n'):'Chưa dùng ở campaign nào';return`<button type="button" class="cc${k.length?'':' z'}" data-tip="${esc(t)}" aria-label="${k.length} campaign. ${esc(k.join(', '))}">${k.length}</button>`};
A.nopass=()=>toast('Chưa duyệt được vì nội dung có lỗi kiểm tra. Mở nội dung để xem phần cần sửa.');
const stTag=c=>`<span class="sts">${tag(...ST[stOf(c)])}</span>`;
const expTx=c=>!c.exp?'<span class="mute">Không có</span>':expD(c)?`<b class="dn" data-tip="Đã hết hạn">${fd(c.exp)}</b>`:expSoon(c)?`<b class="soon" data-tip="Sắp hết hạn trong 7 ngày">${fd(c.exp)}</b>`:fd(c.exp);
const dots=c=>`<button type="button" class="dots" data-a="menu" data-id="${c.id}" data-tip="Thao tác" aria-haspopup="menu" aria-label="Thao tác với ${esc(c.title)}">${ico('ellipsis-vertical')}</button>`;
function acts(c){const id=`data-id="${c.id}"`,o=[],m=(a,i,t,k='',x=id)=>o.push(`<button role="menuitem" class="${k}" data-a="${a}" ${x}>${ico(i)}<span>${t}</span></button>`);
 if(!expD(c)&&c.status==='review'&&S.role==='lead'){audit(c).pass?m('approve','check','Duyệt','g'):m('nopass','check','Duyệt<small>Nội dung có lỗi kiểm tra</small>','off');m('reject','undo-2','Trả lại','r')}
 if(okUse(c)&&FIT[c.type].length)m('sched','calendar-plus','Xếp lịch đăng','b');
 if(okUse(c)&&c.type==='email')m('castnew','send','Gửi tới tệp','b',`data-content="${c.id}"`);
 if(o.length)o.push('<hr>');m('open','pencil',c.status==='draft'?'Chỉnh sửa':'Mở');m('prev','eye','Preview');m('tags','tag','Gắn tag');m('dup','copy','Nhân bản');if(c.status==='draft')o.push(delMi('content',c.id));return o.join('')}
const MN={};
let mBtn=null;const mEl=()=>$('#menu');
const mClose=f=>{if(!mBtn)return;mEl().style.display='none';mBtn.setAttribute('aria-expanded','false');if(f)mBtn.focus();mBtn=null};
const mPos=()=>{const m=mEl(),r=mBtn.getBoundingClientRect(),h=m.offsetHeight,w=m.offsetWidth;if(r.bottom<60||r.top>innerHeight)return mClose();m.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px';m.style.top=(r.bottom+6+h>innerHeight-8?Math.max(8,r.top-h-6):r.bottom+6)+'px'};
A.menu=(d,b)=>{if(mBtn===b)return mClose();mClose();mBtn=b;b.setAttribute('aria-expanded','true');tipOff();const m=mEl();m.innerHTML=MN[d.k]?MN[d.k](d.id):acts(con(d.id));m.style.display='block';mPos();m.querySelector('button').focus({preventScroll:true})};
document.addEventListener('click',e=>{if(mBtn&&!e.target.closest('.dots'))mClose()});
document.addEventListener('scroll',()=>mBtn&&mPos(),true);addEventListener('resize',()=>mClose());
document.addEventListener('keydown',e=>{if(!mBtn)return;const l=$$('#menu button'),i=l.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();mClose(1)}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();l[(i+(e.key==='ArrowDown'?1:-1)+l.length)%l.length].focus()}else if(e.key==='Tab')mClose()});
/* ===== Preview theo nền tảng ===== */
const HD='truongdaihocgiadinh';
const PLN={feed:'Bảng tin',story:'Story',reels:'Reels',fyp:'Dành cho bạn',shorts:'Shorts',watch:'Trang xem video',chat:'Tin nhắn OA',read:'Bài viết OA',gd:'Máy tính',gm:'Điện thoại',print:'Bản in'};
/* Nội dung chỉ có chữ cần ghép ảnh hoặc video ở nền tảng bắt buộc có hình */
const mate=(c,t)=>{const x=S.contents.filter(k=>k.type===t);return x.find(k=>k.camp===c.camp)||x.find(k=>k.brief.topic===c.brief.topic)};
function places(c){const v=c.type==='video'&&c.data.ratio,o={};
 if(c.type==='article'){o.fb=['feed'];o.zalo=['chat','read'];o.li=['feed'];if(mate(c,'poster'))o.ig=['feed'];const m=mate(c,'video');if(m){o.tt=['fyp'];o.yt=[m.data.ratio==='9:16'?'shorts':'watch']}}
 if(c.type==='poster')Object.assign(o,{fb:['feed','story'],ig:['feed','story'],zalo:['chat','read'],li:['feed']});
 if(v)Object.assign(o,v==='9:16'?{tt:['fyp'],ig:['reels','story'],fb:['reels','feed','story'],yt:['shorts']}:{yt:['watch'],fb:['feed'],tt:['fyp']});
 if(U.pv?.ch==='gg'&&U.pv.only)o.gg=['search','display','shorts','watch'];if(c.type==='email')o.email=['gd','gm'];if(c.data.pn)o.print=['print'];return o}
const pvA=t=>U.pv?.at?.find(x=>x.type===t);
const capOf=(c,k)=>c.type!=='article'&&pvA('article')?(pvA('article').data.t[k]||pvA('article').data.t.fb):c.type==='article'?c.data.t[k]:articleText(c.brief,k,c.data.v||0);
const mediaOf=(c,k)=>c.type!=='article'?c:U.pv?.at?(k==='tt'||k==='yt'?pvA('video'):pvA('poster')||pvA('video'))||null:k==='ig'?mate(c,'poster'):k==='tt'||k==='yt'?mate(c,'video'):null;
const st9=dark=>`<div class="sb9${dark?' w':''}"><b>${ft(S.now)}</b><span>${ico('signal')}${ico('wifi')}${ico('battery-full')}</span></div>`;
const avt=(n=38)=>`<span class="av" style="width:${n}px;height:${n}px"><img src="${AS.crest}" alt="" style="width:${Math.round(n*.72)}px"></span>`;
const more=(t,n,w='Xem thêm')=>`<div class="mtx${U.pv.more?' open':''}" style="--n:${n}">${esc(U.pv.more?t:t.replace(/\n{2,}/g,'\n')).replace(/(#[\p{L}\d]+)/gu,'<em>$1</em>').replace(/(giadinh\.edu\.vn)/g,'<em>$1</em>')}</div>${t.length>n*42||t.split('\n').length>n?`<button class="mr" data-a="pmore">${U.pv.more?'Thu gọn':w}</button>`:''}`;
function vbox(m,fit){const d=m.data,n=d.scenes.length,i=U.pv.sc%n,x=d.scenes[i],T=d.scenes.reduce((a,q)=>a+ +q.d,0),b=d.scenes.slice(0,i).reduce((a,q)=>a+ +q.d,0),e=i%5===4;
 return`<div class="pvid ${d.ratio==='16:9'?'w':''} ${fit||''}" style="background:${BGV[i%5]}${e?';color:#173F8F':''}">${vshape(i%5)}${e?`<img class="end" src="${AS.logo}" alt="${UNI}">`:''}${d.ai?'<span class="ail">Nội dung do AI tạo</span>':''}<div class="tx">${esc(x.tx)}</div><button class="pp" data-a="pplay" aria-label="${U.pv.play?'Tạm dừng':'Phát thử'}">${U.pv.play?'':ico('play')}</button><span class="pg" style="width:${(U.pv.play?b+ +x.d:b)/T*100}%"></span></div>`}
/* Ảnh hiển thị đúng cách nền tảng cắt khung */
const img=(m,mode)=>{const[w,h]=SZ[m.data.size],r=w/h;if(mode==='story')return`<div class="pst${r>.6?' fit':''}">${poster(m.data)}</div>`;return`<div class="pim" style="aspect-ratio:${r<.8?'4/5':w+'/'+h}">${poster(m.data)}</div>`};
const med=(m,mode)=>!m?'':m.type==='video'?vbox(m,mode):img(m,mode);
const SKL='<div class="skl"><i></i><span><s></s><s></s></span><u></u></div>';
const phone=(h,c='')=>`<div class="ph ${c}">${h}</div>`;
const FR={
 fb(c,pl,t,m){
  if(pl==='story'||pl==='reels')return phone(`${st9(1)}${med(m,'story')}<div class="ov ovt">${pl==='story'?`<div class="bars"><i></i><i></i><i></i></div><div class="row">${avt(34)}<b>${UNI}</b><span>Vừa xong</span></div>`:`<div class="row sp"><b style="font-size:20px">Reels</b>${ico('search')}</div>`}</div>${pl==='story'?`<div class="ov bot row"><span class="pill">Gửi tin nhắn...</span>${ico('thumbs-up')}${ico('heart')}</div>`:`<div class="rail">${[['thumbs-up','Thích'],['message-circle','Bình luận'],['forward','Chia sẻ'],['ellipsis','']].map(x=>`<span>${ico(x[0])}<small>${x[1]}</small></span>`).join('')}</div><div class="ov bot"><div class="row">${avt(34)}<b>${UNI}</b><span class="ol">Theo dõi</span></div>${more(t,1,'Xem thêm')}</div>`}`,'dk');
  return phone(`${st9()}<div class="fbh"><b>facebook</b><span>${ico('plus')}${ico('search')}${ico('message-circle')}</span></div><div class="fbn">${['house','clapperboard','users','bell','menu'].map((i,k)=>`<span${k?'':' class="on"'}>${ico(i)}</span>`).join('')}</div><div class="gapb"></div><div class="row pd">${avt(40)}<div style="flex:1"><b>${UNI}</b><div class="meta">Vừa xong ${ico('globe')}</div></div>${ico('ellipsis')}</div><div class="pd tx0">${more(t,m?3:8)}</div>${med(m)}<div class="acts">${[['thumbs-up','Thích'],['message-circle','Bình luận'],['forward','Chia sẻ']].map(x=>`<span>${ico(x[0])}${x[1]}</span>`).join('')}</div><div class="gapb"></div>${SKL}`,'fb')},
 ig(c,pl,t,m){
  if(pl!=='feed')return phone(`${st9(1)}${med(m,'story')}<div class="ov ovt">${pl==='story'?`<div class="bars"><i></i><i></i></div><div class="row">${avt(32)}<b>${HD}</b><span>1 phút</span></div>`:`<div class="row sp"><b style="font-size:20px">Reels</b>${ico('camera')}</div>`}</div>${pl==='story'?`<div class="ov bot row"><span class="pill">Gửi tin nhắn</span>${ico('heart')}${ico('send')}</div>`:`<div class="rail">${['heart','message-circle','send','ellipsis'].map(i=>`<span>${ico(i)}</span>`).join('')}</div><div class="ov bot"><div class="row">${avt(32)}<b>${HD}</b><span class="ol">Theo dõi</span></div>${more(t,1,'thêm')}<div class="row sm">${ico('music')}Âm thanh gốc</div></div>`}`,'dk');
  return phone(`${st9()}<div class="igh"><b>Instagram</b><span>${ico('heart')}${ico('send')}</span></div><div class="row pd">${avt(34)}<b style="flex:1">${HD}</b>${ico('ellipsis')}</div>${med(m)}<div class="iga"><span>${ico('heart')}${ico('message-circle')}${ico('send')}</span>${ico('bookmark')}</div><div class="pd tx0 igc"><b>${HD}</b>${more(t,2,'thêm')}<div class="meta">Vừa xong</div></div><div class="nvb">${['house','search','square-plus','clapperboard','circle-user'].map(ico).join('')}</div>`,'ig')},
 tt(c,pl,t,m){return phone(`${st9(1)}${med(m,'story')}<div class="ov ovt ttt"><span>Đang theo dõi</span><b>Dành cho bạn</b>${ico('search')}</div><div class="rail tkr"><span class="pf">${avt(44)}<i>${ico('plus')}</i></span>${[['heart','Thích'],['message-circle','Bình luận'],['bookmark','Lưu'],['forward','Chia sẻ']].map(x=>`<span>${ico(x[0])}<small>${x[1]}</small></span>`).join('')}<span class="disc">${avt(34)}</span></div><div class="ov bot tb"><b>@${HD}</b>${more(t,2,'thêm')}<div class="row sm">${ico('music')}Âm thanh gốc, ${UNI}</div></div><div class="nvb dkn">${[['house','Trang chủ'],['users','Bạn bè'],['plus',''],['message-square','Hộp thư'],['circle-user','Hồ sơ']].map((x,i)=>`<span${i===2?' class="add"':''}>${ico(x[0])}${x[1]?`<small>${x[1]}</small>`:''}</span>`).join('')}</div>`,'dk ttk')},
 yt(c,pl,t,m){const ti=(c.type==='article'?t.split('\n')[0]:c.title).slice(0,100);
  if(pl==='shorts')return phone(`${st9(1)}${med(m,'story')}<div class="ov ovt row sp"><b style="font-size:19px">Shorts</b><span class="row">${ico('search')}${ico('ellipsis')}</span></div><div class="rail">${[['thumbs-up','Thích'],['thumbs-down','Không thích'],['message-square','Bình luận'],['forward','Chia sẻ'],['repeat-2','Phối lại']].map(x=>`<span>${ico(x[0])}<small>${x[1]}</small></span>`).join('')}</div><div class="ov bot tb"><div class="row">${avt(32)}<b>@${HD}</b><span class="sub1">Đăng ký</span></div><p>${esc(ti)}</p></div><div class="nvb dkn">${[['house','Trang chủ'],['clapperboard','Shorts'],['circle-plus',''],['list-video','Kênh đăng ký'],['circle-user','Bạn']].map(x=>`<span>${ico(x[0])}${x[1]?`<small>${x[1]}</small>`:''}</span>`).join('')}</div>`,'dk');
  return`<div class="web yt"><div class="wb"><span class="row">${ico('menu')}${chb('yt')}<b>YouTube</b></span><span class="sbx">Tìm kiếm ${ico('search')}</span>${ico('bell')}</div><div class="ytg"><div>${med(m)}<h3>${esc(ti)}</h3><div class="row">${avt(40)}<b>${UNI}</b><span class="sub1">Đăng ký</span><span style="flex:1"></span>${[['thumbs-up','Thích'],['forward','Chia sẻ'],['bookmark','Lưu']].map(x=>`<span class="cp">${ico(x[0])}${x[1]}</span>`).join('')}</div><div class="dsc"><b>Vừa đăng</b>${more(t,3,'...thêm')}</div></div><div class="rel">${[1,2,3,4].map(()=>'<div><i></i><span><s></s><s></s></span></div>').join('')}</div></div></div>`},
 li(c,pl,t,m){return phone(`${st9()}<div class="lih">${avt(30)}<span>${ico('search')}Tìm kiếm</span>${ico('message-square')}</div><div class="gapb"></div><div class="row pd" style="align-items:flex-start"><span class="av sq"><img src="${AS.crest}" alt="" style="width:34px"></span><div style="flex:1"><b>${UNI}</b><div class="meta">Giáo dục đại học</div><div class="meta">Vừa xong ${ico('globe')}</div></div><b class="fl">+ Theo dõi</b></div><div class="pd tx0">${more(t,m?3:8,'...xem thêm')}</div>${med(m)}<div class="acts li">${[['thumbs-up','Thích'],['message-square','Bình luận'],['repeat-2','Đăng lại'],['send','Gửi']].map(x=>`<span>${ico(x[0])}${x[1]}</span>`).join('')}</div><div class="gapb"></div>${SKL}<div class="nvb">${[['house','Trang chủ'],['users','Mạng lưới'],['square-plus','Đăng'],['bell','Thông báo'],['briefcase','Việc làm']].map(x=>`<span>${ico(x[0])}<small>${x[1]}</small></span>`).join('')}</div>`,'lin')},
 zalo(c,pl,t,m){const L=t.split('\n\n'),ti=c.type==='article'?L[0]:c.type==='poster'?c.data.title:c.title,ds=(c.type==='article'?L.slice(1).join('\n\n'):t.split('\n\n').slice(1).join('\n\n')),cov=m?`<div class="zc">${med(m)}</div>`:`<div class="zc nl"><img src="${AS.logo}" alt="${UNI}"></div>`;
  if(pl==='chat')return phone(`${st9(1)}<div class="zah">${ico('chevron-left')}<div style="flex:1"><b>${UNI}</b><small>Tài khoản OA</small></div>${ico('menu')}</div><div class="zab"><span class="zt">${ft(S.now)} hôm nay</span><div class="row" style="align-items:flex-end;flex-wrap:nowrap">${avt(30)}<div class="zcard">${cov}<div class="pd"><b>${esc(ti)}</b><p>${esc(ds.slice(0,96))}...</p></div><div class="zbt">Xem chi tiết ${ico('chevron-right')}</div></div></div></div><div class="zin">${ico('smile')}<span>Tin nhắn</span>${ico('ellipsis')}${ico('mic')}${ico('image')}</div>`,'zl');
  return phone(`${st9()}<div class="zrh">${ico('chevron-left')}<b>Bài viết</b>${ico('ellipsis')}</div><div class="zrd"><h3>${esc(ti)}</h3><div class="row">${avt(30)}<div><b class="sm">${UNI}</b><div class="meta">${fdt(S.now)}</div></div><span class="qt">Quan tâm</span></div>${cov}<div class="zx">${esc(ds)}</div></div>`,'zl2')},
 email(c,pl){const d=c.data,sj=d.sa.replace(/\{\{ten\}\}/g,'Minh Anh'),fr=`<iframe title="Nội dung email" sandbox data-mail></iframe>`;
  if(pl==='gm')return phone(`${st9()}<div class="gmh">${ico('arrow-left')}<span>${ico('archive')}${ico('trash-2')}${ico('mail')}${ico('ellipsis')}</span></div><div class="pd"><h3 class="gs">${esc(sj)} <small>Hộp thư đến</small></h3><div class="row">${avt(38)}<div style="flex:1"><b>${UNI}</b> <span class="meta">${ft(S.now)}</span><div class="meta">tới tôi</div></div>${ico('reply')}</div></div>${fr}${atcV('gm')}`,'gm');
  return`<div class="web gml"><div class="wb"><span class="row">${ico('menu')}${ico('mail')}<b>Gmail</b></span><span class="sbx">${ico('search')} Tìm trong thư</span>${ico('circle-user')}</div><div class="gg"><div class="gn"><span class="cmp">${ico('pencil')}Soạn thư</span><span class="on">Hộp thư đến</span><span>Có gắn dấu sao</span><span>Đã gửi</span><span>Thư nháp</span></div><div class="gw"><div class="gl"><b>${UNI}</b><span><b>${esc(sj)}</b> ${esc(d.pre)}</span><b>${ft(S.now)}</b>${atcV('row')}</div><h3 class="gs">${esc(sj)} <small>Hộp thư đến</small></h3><div class="row">${avt(38)}<div style="flex:1"><b>${UNI}</b><div class="meta">tới tôi</div></div><span class="meta">${ft(S.now)}</span>${ico('star')}${ico('reply')}</div>${fr}${atcV('gd')}</div></div></div>`},
 gg(c,pl,t,m){const L=t.split('\n').filter(x=>x.trim()),h=(c.type==='article'?L[0]:c.title).slice(0,60);if(pl==='shorts'||pl==='watch')return FR.yt(c,pl,t,m);if(pl==='display')return`<div class="web ggd"><div class="wb"><b>Trang tin tức mẫu</b><span class="sm mute">Quảng cáo hiển thị trên trang đối tác</span></div><div class="ggb"><div class="rel">${[1,2,3,4,5].map(()=>'<div><span><s></s><s></s><s></s></span></div>').join('')}</div><div class="gga"><small>Quảng cáo</small>${med(m)}</div></div></div>`;return`<div class="web ggs"><div class="wb"><b>Google</b><span class="sbx">${esc(TP[c.brief?.topic]||'Tuyển sinh')} đại học ${ico('search')}</span></div><div class="ggr"><b class="sm">Được tài trợ</b><div class="row">${avt(28)}<div><span class="sm">${UNI}</span><div class="meta">https://${URL_}</div></div></div><h3>${esc(h)} | ${UNI}</h3><p>${esc(L.slice(1).join(' ').slice(0,170))}...</p></div>${'<div class="ggr gk"><s></s><s></s><s></s></div>'.repeat(3)}</div>`},
 print(c){const d=c.data;if(d.previewUrl&&d.aiView!==false)return`<iframe src="${esc(aiFullUrl(d.previewUrl))}" title="Bản thiết kế ${esc(TY[c.type])}" style="width:100%;height:74vh;border:0;background:#fff;border-radius:8px;box-shadow:0 6px 26px rgba(20,41,74,.2)" sandbox></iframe>`;return`<div class="prt ${c.type}">${broHTML(c)}</div>`}};
function pnote(c,ch,pl,m){const o=[];
 if(c.type==='article'&&m&&!U.pv.at)o.push(`${CH[ch][1]} không đăng được bài chỉ có chữ. Khung này đang ghép với “${esc(m.title)}” cùng chiến dịch hoặc cùng chủ đề.`);
 if(m&&m.type==='poster'){const z=m.data.size;if(pl==='feed'&&(z==='9:16'||z==='A3'))o.push(`Khổ ${z} bị cắt trên dưới ở bảng tin. Nên dùng khổ 4:5 hoặc 1:1.`);if(pl==='story'&&z!=='9:16')o.push(`Khổ ${z} không lấp đầy màn hình Story. Nên dùng khổ 9:16.`)}
 if(m&&m.type==='video'&&m.data.ratio==='16:9'&&ch==='tt')o.push('Video ngang chỉ chiếm phần giữa màn hình TikTok. Nên dùng tỉ lệ 9:16.');
 const n=ch in LIM&&LIM[ch]?capOf(c,ch)?.length:0;if(n&&n>LIM[ch])o.push(`Chữ dài ${nf(n)} ký tự, vượt giới hạn ${nf(LIM[ch])}.`);
 if((c.type==='poster'||c.type==='video')&&!pvA('article'))if(ch!=='print')o.push('Phần chữ đi kèm là gợi ý từ yêu cầu của nội dung này.');return o}
G.prev=()=>{const p=U.pv,c=p.c,o=places(c),ks=['fb','ig','tt','yt','zalo','li','email','print','gg'].filter(k=>o[k]);if(!o[p.ch]){p.ch=ks[0]}if(!o[p.ch].includes(p.pl))p.pl=o[p.ch][0];const m=mediaOf(c,p.ch),nt=pnote(c,p.ch,p.pl,m);
 return dh(p.only?`Preview ${p.only.l}`:'Preview',p.only?`<div class="row mts">${chb(p.ch)}<b class="sm">${cn(p.ch)}</b><span class="sm mute">${esc(c.title)}</span></div>`:`<p class="sm mute">${esc(c.title)}</p>`)+`<div class="pvl"><div class="pvs">${p.only?`<dl class="one"><dt>${p.only.at?'Kênh':'Nền tảng'}</dt><dd>${cn(p.ch)}</dd><dt>${p.only.at?'Loại bài':'Loại quảng cáo'}</dt><dd><b>${p.only.l}</b></dd>${p.only.at?`<dt>Giờ đăng</dt><dd>${fdt(p.only.at)}</dd>`:`<dt>Ngân sách mỗi ngày</dt><dd>${tr(p.only.bd)}</dd>`}<dt>Nội dung</dt><dd>${[c,...(p.at||[])].map(x=>`${TY[x.type]}: ${esc(x.title)}`).join('<br>')}</dd></dl>`:''}${!p.only&&ks.length>1?`<h3>Chọn nền tảng</h3><div class="pks">${ks.map(k=>`<button data-a="pch" data-k="${k}" aria-pressed="${p.ch===k}">${chb(k)}${CH[k][1]}</button>`).join('')}</div>`:''}${!p.only&&o[p.ch].length>1?`<h3>Vị trí hiển thị</h3><div class="chips">${o[p.ch].map(k=>`<button data-a="ppl" data-k="${k}" aria-pressed="${p.pl===k}">${PLN[k]}</button>`).join('')}</div>`:''}${atcV('side')}${nt.length?`<ul class="note">${nt.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}${p.ch==='print'?'':`<p class="sm mute">Khung mô phỏng cách nền tảng hiển thị. Tên tài khoản là minh họa, giao diện thật có thể thay đổi theo phiên bản ứng dụng.</p>`}</div><div class="pvm">${FR[p.ch](c,p.pl,['email','print'].includes(p.ch)?'':capOf(c,p.ch==='gg'?'fb':p.ch),m)}</div></div>`};
/* Thu phóng khung điện thoại cho vừa vùng xem */
const pFit=()=>{const m=$('.pvm');if(!m)return;const d=$('dialog'),one=innerWidth<=820,H=d.clientHeight-(one?0:$('.dh',d).offsetHeight),p=$('.ph',m);m.style.height=one?'':H+'px';if(p)p.style.zoom=Math.min(1.2,(H-(one?90:36))/712,(m.clientWidth-24)/346)};
addEventListener('resize',()=>U.dlg?.[0]==='prev'&&pFit());
let pT;const pdraw=()=>{const y=$('dialog').scrollTop;drawDlg();$('dialog').scrollTop=y;pFit();const f=$('[data-mail]');if(f){const d=U.pv.c.data;if(d.aiView!==false&&d.previewUrl)f.src=aiFullUrl(d.previewUrl);else if(d.aiView!==false&&d.aiHtml)f.srcdoc=d.aiHtml;else f.srcdoc=emailHTML(d,'Minh Anh',audit(U.pv.c).unc.length)}};
const pstop=()=>{clearTimeout(pT);U.pv.play=false;U.pv.sc=0;U.pv.more=false};
const ploop=()=>{clearTimeout(pT);const p=U.pv;if(!p.play)return;const n=mediaOf(p.c,p.ch).data.scenes;pT=setTimeout(()=>{if(U.dlg?.[0]!=='prev')return;if(p.sc<n.length-1)p.sc++;else{p.sc=0;p.play=false}pdraw();ploop()},+n[p.sc].d*1000)};
Object.assign(A,{
 prev(d){clearTimeout(vt);U.st.play=false;const po=d.post&&post(d.post),c=po&&po.snap?{...con(d.id),data:po.snap}:d.obj?d.obj:d.id?con(d.id):U.st.cur;U.pv={fl:atcL(d.cast&&S.casts.find(k=>k.id===d.cast)),at:po?.att?.length?po.att.map((i,n)=>po.asn?{...con(i),data:po.asn[n]}:con(i)):null,c,ch:d.ch||(c.type==='article'?U.st.ch:c.type==='video'?'tt':'fb'),pl:po?fmP(po):'',sc:0,play:false,more:false};if(po&&FM[po.ch])U.pv.only={l:fmL(po),at:po.at};U.dlg=['prev'];pdraw()},
 pch(d){pstop();U.pv.ch=d.k;U.pv.pl='';pdraw()},ppl(d){pstop();U.pv.pl=d.k;pdraw()},pmore(){U.pv.more=!U.pv.more;pdraw()},pplay(){U.pv.play=!U.pv.play;pdraw();ploop()}
});
/* ===== Tạo nội dung theo từng bước ===== */
const CS=['Chọn loại','Thông tin chung','Soạn nội dung','Kiểm tra và gửi duyệt'];
const TD={article:'Bài đăng với phiên bản riêng cho từng mạng xã hội',poster:'Ảnh theo mẫu của trường, nhiều khổ cho bài đăng, Story và in',video:'Kịch bản phân cảnh, lời đọc và phụ đề cho video ngắn',email:'Dùng mẫu của trường, hoặc tải lên, dán template HTML có sẵn',brochure:'Tờ gấp ba khổ A4 để phát tại sự kiện',leaflet:'Tờ rơi A5 hai mặt, thông tin ngắn gọn'};
const TE={gan:'Thân mật, xưng hô gần gũi',trang:'Lịch sự, phù hợp thông báo chính thức',nang:'Trẻ trung, thúc đẩy hành động'};
const selB=b=>[['topic','Mục đích',TP],['prog','Ngành (không bắt buộc)',PG],['aud','Người đọc',AU]].map(([k,l,o])=>`<label class="f">${l}<select data-i="b" data-k="${k}">${opts(o,b[k],k==='prog'?'Không chọn':null)}</select></label>`).join('');
const autoT=(t,b)=>`${TY[t]} ${TP[b.topic]}${b.prog?', '+PG[b.prog]:''}`;
const bKey=()=>JSON.stringify([U.st.type,U.st.brief,U.st.camp]);
const man=c=>!!c&&c.mode==='manual';
const blank=t=>t==='article'?{v:0,t:{fb:'',ig:'',tt:'',li:'',zalo:'',yt:''}}:t==='poster'?{tpl:'navy',size:'4:5',title:'',sub:'',info:'',cta:''}:t==='video'?{ratio:'9:16',scenes:[{d:3,tx:'',vo:'',sh:''}]}:t==='email'?{sa:'',sb:'',pre:'',head:'',body:'',pts:'',cta:'',end:'',src:'',html:''}:{pn:Array.from({length:t==='brochure'?6:2},()=>({h:'',t:''}))};
const stale=()=>{const s=U.st;return!s.cur||s.cur.type!==s.type};
const factsFor=b=>{const base=S.facts.filter(f=>b.topic==='openday'?f.id.startsWith('od_'):b.topic==='hocbong'?f.id.startsWith('hb_'):b.prog?f.id.startsWith(b.prog+'_'):f.id==='nam');
 const extra=b.topic==='openday'?[{id:'od_phi',label:'Phí tham dự',value:'Miễn phí',ok:true},{id:'od_ht',label:'Hình thức tham gia',value:'Đăng ký giữ chỗ trước',ok:true}]
  :b.topic==='hocbong'?[{id:'hb_dk',label:'Điều kiện xét tuyển',value:'Học bạ THPT hoặc điểm thi tốt nghiệp đạt mức quy định',ok:true},{id:'hb_hs',label:'Hồ sơ cần chuẩn bị',value:'Học bạ, bài luận ngắn và giấy tờ thành tích nếu có',ok:true}]
  :b.prog?[{id:'ts_tg',label:'Thời gian đào tạo',value:'3 năm (8 học kỳ)',ok:true},{id:'ts_pt',label:'Phương thức xét tuyển',value:'Xét học bạ THPT, điểm thi tốt nghiệp THPT, điểm ĐGNL',ok:true},{id:'ts_han',label:'Hạn nộp hồ sơ',value:'31/07/2027',ok:true}]:[];
 const common=[{id:'cm_hl',label:'Hotline tư vấn',value:'0961 12 10 18',ok:true},{id:'cm_web',label:'Website đăng ký',value:'tuyensinh.giadinh.edu.vn',ok:true},{id:'cm_dc',label:'Địa chỉ cơ sở',value:'371 Nguyễn Kiệm, P.3, Q. Gò Vấp, TP.HCM',ok:true}];
 return[...base,...extra,...common]};
const ensureCustomFacts=b=>{const k=`${b.topic}|${b.prog||''}`;if(!Array.isArray(b.customFacts)||b._fKey!==k){b._fKey=k;b.customFacts=factsFor(b).map(x=>({label:x.label,value:x.value,ok:!!x.ok}))}return b.customFacts};
const stepBar=n=>{const s=U.st;return`<ol class="stp">${CS.map((t,i)=>{const k=i+1,ok=k<n,can=k<n||(k>n&&s.cur&&!stale()&&s.busy<0);return`<li class="${k===n?'on':ok?'ok':''}"><button data-a="cstep" data-n="${k}" ${k===n?'aria-current="step"':can&&s.busy<0?'':'disabled'}><i>${ok?ico('check'):k}</i><span>${t}</span></button></li>`}).join('')}</ol>`};
const opt=(k,o,v,h)=>`<div class="ops">${Object.entries(o).map(([i,t])=>`<button data-a="bk" data-k="${k}" data-v="${i}" aria-pressed="${i===v}"><b>${t}</b>${h&&h[i]?`<small>${h[i]}</small>`:''}</button>`).join('')}</div>`;
const navB=(b,n)=>`<div class="cnav">${b}<span></span>${n}</div>`;
const SV={
 1:s=>`<h2 class="cq">Bạn muốn tạo loại nội dung nào?</h2><div class="tcs">${Object.entries(TY).map(([k,t])=>`<button class="t-${k}" data-a="ctype" data-k="${k}" aria-pressed="${!!s.cur&&s.type===k}"><span class="ib">${ico(TI[k])}</span><b>${t}</b><small>${TD[k]}</small></button>`).join('')}</div>`,
 2:s=>{const b=s.brief;return`<section class="panel fg"><label class="f">Dùng cho chiến dịch<select data-i="b-camp">${campOpts(s.camp)}</select></label>${selB(b)}</section>${navB('<button class="btn big" data-a="cstep" data-n="1">Quay lại</button>','<button class="btn p big" data-a="cman">Tiếp tục</button>')}`},
 3:s=>`<section class="panel out" id="out"></section>${s.busy>=0?'':navB('<button class="btn big" data-a="cstep" data-n="2">Quay lại</button>',`<button class="btn p big" data-a="cstep" data-n="4">Tiếp tục</button>`)}`,
 4:s=>{const c=s.cur,a=audit(c),ex={article:[['txt','Tải .txt']],poster:[['png','Tải PNG'],['svg','Tải SVG']],video:[['srt','Tải phụ đề .srt'],['txt','Tải kịch bản']],email:[['html','Tải .html']]}[c.type]||[['html','Tải bản in .html'],...(c.data.designId?[['pdf','Tải PDF']]:[])];
  return`<div class="c2"><section class="panel"><label class="f">Tên trong kho<input type="text" data-i="title" value="${esc(c.title)}"></label><dl class="cdl"><dt>Loại</dt><dd>${TY[c.type]}</dd><dt>Cách tạo</dt><dd>${emH(c)?'Template HTML có sẵn':man(c)?'Tự soạn':'Có dùng AI'}</dd><dt>Chiến dịch</dt><dd>${esc(camp(c.camp).name)}</dd><dt>Người đọc</dt><dd>${AU[c.brief.aud]}</dd></dl>${expBox(c)}${tagBox(c)}${c.type==='poster'||c.type==='video'?`<label class="ck"><input type="checkbox" data-i="ai" ${c.data.ai?'checked':''}><span>Có hình ảnh, video hoặc giọng đọc do AI tạo mô phỏng người thật hay sự kiện thật. Ấn phẩm sẽ được gắn nhãn.</span></label>`:''}<div class="check" id="chk"></div>${a.pass?'':'<button class="btn mts" data-a="cstep" data-n="3">Sửa nội dung</button>'}</section>
  <aside class="panel cpv t-${c.type}"><div class="cover">${cover(c)}</div><button class="btn p" data-a="prev">${ico('eye')}Preview</button><div class="row" style="justify-content:center">${ex.map(e=>`<button class="btn s" data-a="exp" data-k="${e[0]}">${e[1]}</button>`).join('')}</div></aside></div>
  <section class="panel mt"><h3>Tạo thêm loại khác với cùng thông tin</h3><p class="sm mute">Nội dung hiện tại được lưu thành bản nháp, bạn không phải nhập lại thông tin chung.</p><div class="chips" style="margin:10px 0 0">${Object.entries(TY).filter(([k])=>k!==c.type).map(([k,t])=>`<button class="t-${k} alsob" data-a="also" data-k="${k}">${ico(TI[k])}${t}</button>`).join('')}</div></section>
  ${navB('<button class="btn big" data-a="cstep" data-n="3">Quay lại</button>','<button class="btn big" data-a="svx">Lưu bản nháp</button><button class="btn p big" data-a="submit">Gửi duyệt</button>')}`}
};
V.create=()=>{const s=U.st;if(s.step>2&&!s.cur&&s.busy<0)s.step=2;const t=s.step>1?` <span class="cty t-${s.type}">${ico(TI[s.type])}${TY[s.type]}</span>`:'';
 return`<button class="back" data-a="go" data-v="library">${ico('arrow-left')}Kho nội dung</button><div class="head" style="margin-bottom:14px"><div class="row"><h1>Tạo nội dung</h1>${t}</div></div>${stepBar(s.step)}${SV[s.step](s)}`};
const cGo=n=>{const s=U.st;s.step=n;s.play=false;clearTimeout(vt);render();scrollTo(0,0)};
Object.assign(A,{
 cstep(d){const n=+d.n,s=U.st;if(n>2&&s.step<=2){if(stale())return A.cman();syncM()}cGo(n)},
 ctype(d){U.st.type=d.k;cGo(2)},bk(d){U.st.brief[d.k]=d.v;render()},
 aiask(){U.st.play=false;clearTimeout(vt);U.dlg=['ai'];drawDlg()},
 airun(){const s=U.st,c=s.cur;if(!(s.brief.msg||'').trim()){toast('Vui lòng nhập Nội dung trước khi tạo bằng AI.');document.querySelector('textarea[data-i="b"][data-k="msg"]')?.focus();return}s.undo=hasTx(c)?{data:JSON.parse(JSON.stringify(c.data)),mode:c.mode,id:c}:null;close();gen(c.mode==='ai'?s.v+1:0)},
 cfadd(){const f=ensureCustomFacts(U.st.brief);f.push({label:'',value:'',ok:true});drawDlg();const el=$$('[data-i="cf-l"]', $('dialog'));el[el.length-1]?.focus()},
 cfdel(d){const f=ensureCustomFacts(U.st.brief);f.splice(+d.n,1);drawDlg()},
 aiundo(){const s=U.st,u=s.undo;if(!u||u.id!==s.cur)return;s.cur.data=u.data;s.cur.mode=u.mode;s.undo=null;touch();render();toast('Đã khôi phục nội dung trước khi dùng AI')},
 cman(){const s=U.st,o=s.cur;if(!stale())syncM();else{if(o&&!o.id&&hasTx(o)){keep();toast(`Đã lưu “${o.title}” thành bản nháp`)}newBlank()}cGo(3)},
 spread(){const t=U.st.cur.data.t,x=t[U.st.ch];if(!x.trim())return toast('Nhập nội dung cho kênh này trước.');const k=Object.keys(t).filter(i=>i!==U.st.ch&&!t[i].trim());if(!k.length)return toast('Các kênh khác đã có nội dung nên được giữ nguyên.');k.forEach(i=>t[i]=x);touch();outDraw();toast('Đã chép sang: '+k.map(i=>CH[i][1]).join(', '))},
 scadd(){const s=U.st,n=s.cur.data.scenes;n.push({d:4,tx:'',vo:'',sh:''});s.sc=n.length-1;touch();outDraw();$(`[data-i=sc][data-n="${s.sc}"][data-k=tx]`)?.focus()},
 scdel(d){const s=U.st,n=s.cur.data.scenes;if(n.length<2)return toast('Video cần ít nhất một cảnh.');n.splice(+d.n,1);s.sc=0;s.play=false;clearTimeout(vt);touch();outDraw()},
 noimg(){delete U.st.cur.data.img;touch();outDraw()},
 also(d){const c=keep();U.st.type=d.k;newBlank();cGo(3);toast(`Đã lưu “${c.title}” thành bản nháp`)},
 svx(){const c=keep();c.at=stamp();go('library');toast(`Đã lưu “${c.title}” thành bản nháp`)},
 new(){const s=U.st;s.cur=null;s.edit=false;s.step=U.lib.type?2:1;if(U.lib.type)s.type=U.lib.type;if(U.lib.camp)I['b-camp'](U.lib.camp);go('studio')},
 quick(d){const s=U.st;s.type=d.k;s.cur=null;s.edit=false;s.step=2;go('studio')}
});
const ai0=I.ai;I.ai=(v,d,e)=>{ai0(v,d,e);if(!U.st.edit&&U.st.step===4)render()};

/* Đổi thiết lập khi tự soạn: giữ nguyên phần đã viết */
function syncM(){const s=U.st,c=s.cur,b={...s.brief};if(c.title===autoT(c.type,c.brief))c.title=autoT(c.type,b);if((c.exp||'')===expFor(c.brief))c.exp=expFor(b);c.brief=b;c.camp=s.camp}
/* Ảnh có sẵn cho poster tự soạn */
I.pimg=(v,d,e)=>{const f=e.files&&e.files[0];if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type))return toast('Chọn ảnh PNG, JPG hoặc WebP.');const u=URL.createObjectURL(f),im=new Image();im.onerror=()=>{URL.revokeObjectURL(u);toast('Không đọc được ảnh này. Thử file khác.')};im.onload=()=>{const k=Math.min(1,1350/Math.max(im.width,im.height)),cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height);x.drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);const c=U.st.cur;c.data.img=cv.toDataURL('image/jpeg',.85);const q=im.width/im.height;c.data.size=Object.keys(SZ).sort((a,b)=>Math.abs(SZ[a][0]/SZ[a][1]-q)-Math.abs(SZ[b][0]/SZ[b][1]-q))[0];touch();outDraw();toast('Đã thêm ảnh')};im.src=u};

const hasTx=c=>!!c&&(c.data.img||textOf(c).trim()!=='');
function newBlank(){const s=U.st,b={...s.brief};s.cur={id:null,type:s.type,mode:'manual',title:autoT(s.type,b),camp:s.camp,status:'draft',brief:b,by:'Bạn',at:stamp(),created:stamp(),ver:1,data:blank(s.type),exp:expFor(b)};s.sc=0;s.ch='fb';s.undo=null}
/* Nút AI trong màn hình soạn */
const aiBtn=c=>emH(c)?'':`${U.st.undo&&U.st.undo.id===c?'<button class="btn" data-a="aiundo">'+ico('undo-2')+'Hoàn tác</button>':''}<button class="btn aib" data-a="aiask">${ico('sparkles')}AI tạo</button>`;
const aiHint=c=>emH(c)?'Tải file .html hoặc dán nội dung. Khung xem cập nhật theo.':!hasTx(c)?'Bắt đầu viết bên dưới, hoặc bấm AI tạo để có bản đầu tiên.':!man(c)&&!U.st.edit&&U.st.key!==bKey()?'Thông tin chung đã đổi nhưng nội dung chưa đổi theo. Sửa tay hoặc bấm AI tạo để soạn lại.':'Sửa trực tiếp bên dưới. Khung xem cập nhật theo.';
G.ai=()=>{const s=U.st,b=s.brief,c=s.cur,f=ensureCustomFacts(b),un=f.filter(x=>!x.ok).length,rm=AI_REMOTE_TYPES.has(c.type),ds=AI_DESIGN_TYPES.has(c.type);return dh(`AI tạo ${TY[c.type].toLowerCase()}`,`<p class="sm mute">${TP[b.topic]}${b.prog?', ngành '+PG[b.prog]:''}, dành cho ${AU[b.aud].toLowerCase()}</p>`)+`<div class="db">${s.edit?`<div class="fg g3">${selB(b)}</div>`:''}<h3 class="oh">Giọng văn</h3>${opt('tone',TO,b.tone,TE)}<label class="f">Nội dung <span style="color:#dc2626">*</span><textarea rows="3" data-i="b" data-k="msg" required placeholder="Nhập nội dung trọng tâm, hoạt động, quyền lợi, điểm nổi bật... (bắt buộc)">${esc(b.msg)}</textarea></label>${ds?`<label class="f">Ghi chú thiết kế <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="2" data-i="b" data-k="designNotes" placeholder="Ví dụ: ưu tiên tông xanh GDU, bố cục hiện đại, thoáng mắt">${esc(b.designNotes||'')}</textarea></label>`:''}<h3>Số liệu AI sẽ dùng</h3><p class="sm mute">Bạn có thể sửa trực tiếp, xóa hoặc thêm số liệu mới. Dòng để trống sẽ được bỏ qua.</p><div class="fced"><div class="fcr fch"><span>Title</span><span>Nội dung</span><span aria-hidden="true"></span></div>${f.map((x,i)=>`<div class="fcr"><input type="text" data-i="cf-l" data-n="${i}" value="${esc(x.label)}" placeholder="Title" aria-label="Title ${i+1}"><input type="text" data-i="cf-v" data-n="${i}" value="${esc(x.value)}" placeholder="Nội dung" aria-label="Nội dung ${i+1}"><button type="button" class="btn" data-a="cfdel" data-n="${i}" aria-label="Xóa số liệu ${i+1}">×</button></div>`).join('')}</div><button type="button" class="btn mts" data-a="cfadd">+ Thêm số liệu</button>${un?`<p class="note mts">${un} số liệu gợi ý là số mẫu chưa xác nhận, vui lòng kiểm tra lại trước khi tạo.</p>`:''}${hasTx(c)?'<p class="note mts">Nội dung đang có sẽ được thay bằng bản AI tạo. Bạn có thể bấm Hoàn tác để lấy lại.</p>':''}<p class="sm mute mts">${rm?`Kết nối AI Service tại <code>${esc(AI_API_BASE)}</code> (${ds?'sinh nội dung và thiết kế HTML':'sinh nội dung'}).`:'Bản mẫu soạn bằng khuôn có sẵn. Khi triển khai, bước này gọi mô hình AI qua máy chủ.'}</p></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="airun">${ico('sparkles')}Tạo nội dung</button></div>`};
I['cf-l']=(v,d)=>{const f=ensureCustomFacts(U.st.brief);if(f[+d.n])f[+d.n].label=v};
I['cf-v']=(v,d)=>{const f=ensureCustomFacts(U.st.brief);if(f[+d.n])f[+d.n].value=v};
onChange['cf-l']=(v,d)=>{const f=ensureCustomFacts(U.st.brief);if(f[+d.n])f[+d.n].label=v};
onChange['cf-v']=(v,d)=>{const f=ensureCustomFacts(U.st.brief);if(f[+d.n])f[+d.n].value=v};
onChange.b=(v,d,e)=>{if(e.tagName==='SELECT'&&U.dlg?.[0]==='ai')drawDlg()};
/* ===== Đối tượng, thông báo, quảng cáo, điểm thu lead ===== */
const mtr=(a,b)=>{const m=x=>{const v=x/1e6;return v&&v<.1?'<0.1':v.toLocaleString('en-US',{maximumFractionDigits:1})};return`${m(a)}/${m(b)} triệu đồng`};
const tr=n=>n==null?'–':nf(n)+' đ';
const pc=x=>(x*100).toFixed(1)+'%';
const GRP={hs12:'Học sinh lớp 12',ph:'Phụ huynh',cn:'Cử nhân, người đi làm',sv:'Sinh viên đang học',csv:'Cựu sinh viên'};
const PROV=['TP. Hồ Chí Minh','Đồng Nai','Tây Ninh','Đồng Tháp','Cần Thơ','Lâm Đồng','Đắk Lắk'];
const CST=['Mới','Đã liên hệ','Quan tâm','Đã nộp hồ sơ','Đã nhập học'];
/* 1.200 liên hệ mẫu, thay cho dữ liệu đồng bộ từ Smart CRM */
const CRM=(()=>{const r=rng(99),o=[];for(let i=0;i<1200;i++){const g=pick(['hs12','hs12','hs12','hs12','ph','ph','cn','sv','csv'],r),con=r()>.06;o.push({id:i,g,prog:g==='cn'?'mba':pick(['cntt','qtkd','mkt'],r),prov:pick([PROV[0],PROV[0],PROV[0],...PROV],r),st:g==='sv'||g==='csv'?4:Math.floor(r()*4),act:Math.floor(Math.pow(r(),1.6)*180),con,mkt:con&&r()>.22,email:r()>.18,zalo:r()>.35,phone:r()>.05,dnc:r()<.04,rec:r()<.07?3:Math.floor(r()*2)})}return o})();
const match=(c,r)=>(!r.g.length||r.g.includes(c.g))&&(!r.prog.length||r.prog.includes(c.prog))&&(!r.prov.length||r.prov.includes(c.prov))&&(!r.st.length||r.st.includes(c.st))&&(!r.act||c.act<=r.act);
const audOf=id=>S.auds.find(a=>a.id===id);
const inAud=a=>a.src==='import'?(a.list||[]).map((o,i)=>toC(o,i,a.id,a.mk)):CRM.filter(c=>(match(c,a.rule)&&!(a.rm||[]).includes(c.id))||(a.add||[]).includes(c.id));
function reach(a,ch,kind){const t=inAud(a),no={con:0,ch:0,dnc:0,cap:0},ok=[];
 for(const c of t){if(kind==='qc'?!c.mkt:!c.con)no.con++;else if(!(ch==='email'?c.email:ch==='zalo'?c.zalo:c.phone))no.ch++;else if(kind==='qc'&&ch==='sms'&&c.dnc)no.dnc++;else if(kind==='qc'&&c.rec+(S.sent[c.id]||0)>=S.rules.cap)no.cap++;else ok.push(c)}
 return{total:t.length,ok,no}}
const ruleText=r=>[r.g.map(x=>GRP[x]).join(', '),r.prog.map(x=>PG[x]).join(', '),r.prov.join(', '),r.st.map(x=>CST[x]).join(', '),r.act?`hoạt động trong ${r.act} ngày`:''].filter(Boolean).join('. ')||'Toàn bộ liên hệ';
const adL=a=>S.leads.filter(l=>l.ad===a.id).length;
const cpl=a=>adL(a)?a.spend/adL(a):null;
const spentOf=id=>S.ads.filter(a=>a.camp===id).reduce((t,a)=>t+a.spend,0);
const budBar=c=>{const s=spentOf(c.id);return c.budget?`<div class="sm">${mtr(s,c.budget)}</div><div class="bar"><i style="width:${Math.min(100,s/c.budget*100)}%"></i></div>`:'<span class="sm mute">Chưa đặt</span>'};
const AST={on:['Đang chạy','good'],pause:['Tạm dừng',''],auto:['Tự dừng, vượt trần','bad'],review:['Chờ duyệt','warn'],end:['Đã kết thúc','']};
const KST={scheduled:['Đã lên lịch','v'],sent:['Đã gửi','good'],review:['Chờ duyệt','warn'],fail:['Bị giữ lại','bad']};
const KIND={qc:'Quảng cáo, mời gọi',tb:'Thông báo dịch vụ'};
const ADT={aud:'Tệp đối tượng',sim:'Người tương tự tệp',area:'Theo khu vực'};
const PTT={landing:'Landing page',qr:'QR sự kiện',web:'Form nhúng website'};

function seed2(){
 const r=rng(51),R0=(o={})=>({g:[],prog:[],prov:[],st:[],act:0,...o});
 S.sent={};S.rules={from:7,to:22,cap:3};
 S.auds=[{id:'a1',name:'Học sinh 12 quan tâm CNTT và Marketing',rule:R0({g:['hs12'],prog:['cntt','mkt'],st:[0,1,2]})},{id:'a2',name:'Phụ huynh tại TP. Hồ Chí Minh và Đồng Nai',rule:R0({g:['ph'],prov:[PROV[0],PROV[1]]})},{id:'a3',name:'Đã nộp hồ sơ, còn hoạt động',rule:R0({g:['hs12'],st:[3],act:90})},{id:'a4',name:'Người đi làm quan tâm thạc sĩ',rule:R0({g:['cn']})},{id:'a5',name:'Cựu sinh viên',rule:R0({g:['csv']})}];
 const B={c1:60e6,c2:25e6,c4:15e6,c3:30e6};S.camps.forEach(c=>c.budget=B[c.id]);
 const ad=(id,name,camp,ch,content,t,aud,area,day_,from,to,spend,imp,clk,n,max,st='on')=>({id,name,camp,ch,content,t,aud,area,budget:day_,from,to,spend,imp,clk,max,auto:true,st,n});
 S.ads=[ad('d1','Form tư vấn ngành CNTT','c1','fb','n2','sim','a1','',500e3,'2026-12-05','2027-01-31',6.9e6,152400,2310,21,400e3),ad('d2','Video hỏi đáp QTKD','c1','tt','n3','area','','TP. Hồ Chí Minh, Đồng Nai',400e3,'2026-12-08','2027-01-15',4.5e6,208700,2890,13,400e3),ad('d3','Từ khóa xét tuyển đại học','c1','gg','n1','area','','Đông Nam Bộ',300e3,'2026-12-10','2027-02-28',2.8e6,19300,960,11,350e3),ad('d4','Mời tham dự Open Day','c2','ig','n5','sim','a1','',350e3,'2026-12-12','2027-01-16',2.6e6,74100,890,5,450e3),ad('d5','Thạc sĩ cho người đi làm','c4','fb','n7','aud','a4','',250e3,'2026-12-08','2027-01-31',2.9e6,41200,410,6,600e3)];
 const ho=['Nguyễn','Trần','Lê','Phạm','Võ','Huỳnh','Đặng','Bùi'],dem=['Gia','Minh','Khánh','Thanh','Bảo','Ngọc'],ten=['Huy','Trân','Phát','Như','Khoa','My','Tín','Uyên','Long','Thư'];let k=0;
 const mk=(o)=>{const from=o.from,span=D(S.now)-D(from);delete o.from;const con=r()>.05;S.leads.push({id:'L'+(301+k),name:[pick(ho,r),pick(dem,r),pick(ten,r)].join(' '),phone:'0900 001 '+(100+k++),prov:pick(PROV,r),at:iso(new Date(+D(from)+span*r())),stage:Math.floor(r()*r()*4),consent:con,mkt:con&&r()>.3,crm:con,sig:[],...o})};
 for(const a of S.ads)for(let i=0;i<a.n;i++)mk({from:a.from+'T09:00',camp:a.camp,post:'',ad:a.id,src:'Quảng cáo',prog:a.camp==='c4'?'mba':con(a.content).brief.prog});
 S.pts=[{id:'t1',name:'Landing page Tuyển sinh 2027',type:'landing',camp:'c1',views:1840},{id:'t2',name:'QR ngày hội hướng nghiệp tại trường THPT',type:'qr',camp:'c2',views:126},{id:'t3',name:'Form tư vấn trên trang ngành CNTT',type:'web',camp:'c1',views:960}];
 [['t1',9],['t2',14],['t3',6]].forEach(([id,n])=>{const p=S.pts.find(x=>x.id===id);for(let i=0;i<n;i++)mk({from:'2026-12-09T08:00',camp:p.camp,post:'',pt:id,src:p.type==='qr'?'Sự kiện':'Form',prog:pick(['cntt','qtkd','mkt'],r)})});
 S.posts.push({id:'p'+(++S.seq),content:'n1',camp:'c2',ch:'fb',at:'2026-12-26T20:00',status:'scheduled'});
 S.leads.sort((a,b)=>b.at.localeCompare(a.at));S.leads.forEach(l=>l.crm=!!(l.consent&&l.phone&&!dupOf(l)));
 S.casts=[{id:'k1',name:'Mời Open Day, đợt 1',kind:'qc',aud:'a1',ch:'email',content:'n6',ab:true,camp:'c2',at:'2026-12-15T09:30',st:'scheduled'},{id:'k2',name:'Giới thiệu chương trình thạc sĩ',kind:'qc',aud:'a4',ch:'zalo',text:`Chào {{ten}}, ${UNI} đang nhận hồ sơ Thạc sĩ Quản trị kinh doanh. Lịch học tối và cuối tuần. Xem chi tiết: ${URL_}`,camp:'c4',at:'2026-12-10T09:00',st:'scheduled'},{id:'k3',name:'Nhắc bổ sung hồ sơ',kind:'tb',aud:'a3',ch:'sms',text:`${UNI}: hồ sơ của {{ten}} còn thiếu giấy tờ. Vui lòng kiểm tra tại ${URL_}`,camp:'c1',at:'2026-12-21T09:00',st:'scheduled'},{id:'k4',name:'Mời phụ huynh dự Open Day',kind:'qc',aud:'a2',ch:'zalo',text:`Kính mời quý phụ huynh tham dự Open Day của ${UNI} ngày ${F('od_ngay')}. Giữ chỗ: ${URL_}`,camp:'c2',at:'2027-01-05T09:00',st:'review'}];
 sendCast(S.casts[1],rng(5));sendCast(S.casts[0],rng(7));S.sent={};
}


/* ----- Tệp đối tượng ----- */
G.aud=()=>{const a=U.ad,r=a.rule,c=(k,o)=>`<div class="sub" id="msl_${k}">${{g:'Nhóm',prog:'Ngành quan tâm',prov:'Tỉnh thành',st:'Trạng thái trong CRM'}[k]}</div>${msel(k,o,r[k])}`,x=['email','zalo','sms'].map(h=>[h,reach(a,h,'qc').ok.length]),n=inAud(a).length;
 return dh(a.id?'Sửa tệp':'Tạo tệp đối tượng')+`<div class="db"><label class="f">Tên tệp<input type="text" data-i="audn" value="${esc(a.name)}" placeholder="Ví dụ: Học sinh 12 tại Đồng Nai"></label><label class="f">Mô tả <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="2" maxlength="500" data-i="audd" placeholder="Ví dụ: Dùng để mời Open Day tháng 1, ưu tiên khu vực Đông Nam Bộ">${esc(a.desc||'')}</textarea></label><div class="edit"><div>${c('g',Object.entries(GRP))}${c('prog',Object.entries(PG))}${c('prov',PROV.map(p=>[p,p]))}${c('st',CST.map((t,i)=>[i,t]))}<label class="f">Có tương tác trong<select data-i="audact">${opts({0:'Bất kỳ lúc nào',7:'7 ngày qua',30:'30 ngày qua',90:'90 ngày qua'},r.act)}</select></label></div><div class="sumbox"><span>Trong tệp</span><b>${nf(n)}</b><span class="sm">liên hệ, trên tổng ${nf(CRM.length)}</span><h3 class="mt">Có thể nhận tin quảng cáo</h3>${x.map(([h,v])=>`<div class="hb" style="grid-template-columns:92px 1fr 44px"><span class="row" style="gap:8px;flex-wrap:nowrap">${chb(h)}${cn(h).replace(' OA','')}</span><i style="width:${n?v/n*100:0}%"></i><span class="n">${nf(v)}</span></div>`).join('')}<p class="sm mts">Bỏ trống một mục nghĩa là không lọc theo mục đó.</p></div></div></div><div class="df">${a.id?`<button class="btn" data-a="auddel" data-id="${a.id}">Xóa tệp</button>`:'<span></span>'}<button class="btn p" data-a="audsave">Lưu tệp</button></div>`};
Object.assign(A,{
 audnew(){U.ad={name:'',rule:{g:[],prog:[],prov:[],st:[],act:0}};U.dlg=['aud'];drawDlg()},
 audedit(d){const a=audOf(d.id);U.ad=JSON.parse(JSON.stringify(a));U.dlg=['aud'];drawDlg()},
 audr(d){const l=U.ad.rule[d.k],v=d.k==='st'?+d.v:d.v,i=l.indexOf(v);i<0?l.push(v):l.splice(i,1);const y=$('dialog').scrollTop;drawDlg();$('dialog').scrollTop=y},
 audsave(){const a=U.ad;if(!a.name.trim())return toast('Nhập tên tệp trước khi lưu.');if(!inAud(a).length)return toast('Tệp đang trống. Bỏ bớt điều kiện lọc.');a.desc=(a.desc||'').trim();if(a.id)Object.assign(audOf(a.id),a);else S.auds.unshift({...a,id:'a'+(++S.seq)});close();render();toast(`Đã lưu tệp “${a.name}”, ${nf(inAud(a).length)} liên hệ`)},
 auddel(d){if(S.casts.some(k=>k.aud===d.id)||S.ads.some(k=>k.aud===d.id))return toast('Tệp đang được dùng trong thông báo hoặc quảng cáo nên chưa xóa được.');S.auds=S.auds.filter(a=>a.id!==d.id);close();render();toast('Đã xóa tệp')}
});
I.audn=v=>{U.ad.name=v};I.audd=v=>{U.ad.desc=v};I.audact=v=>{U.ad.rule.act=+v;drawDlg()};

/* ----- Gửi thông báo ----- */
const castB=c0=>`<div class="panel tw"><table><thead><tr><th class="n">STT</th><th>Thông báo</th><th>Tệp</th><th>Thời gian</th><th>Trạng thái</th><th class="n">Đã gửi</th><th class="n">Đã đọc</th><th class="n">Đã phản hồi</th><th class="n">Gửi lỗi</th><th class="n">Bấm link</th><th></th></tr></thead><tbody>${S.casts.filter(k=>k.camp===c0.id).sort((a,b)=>b.at.localeCompare(a.at)).map((k,i)=>{const m=k.m;return`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap;align-items:flex-start">${chb(k.ch)}<span><button class="link" data-a="cast" data-id="${k.id}">${esc(k.name)}</button><br><span class="sm mute">${kdL(k)}${atcN(k)?`, kèm ${atcN(k)} file`:''}</span></span></span></td><td class="sm">${esc(audOf(k.aud).name)}</td><td style="white-space:nowrap">${fdt(k.at)}</td><td>${tag(...KST[k.st])}</td><td class="n">${m?nf(m.sent):'–'}</td><td class="n">${m&&m.open!=null?nf(m.open):'–'}</td><td class="n">${m?nf(m.rep):'–'}</td><td class="n">${m?m.fail?`<b class="erx">${nf(m.fail)}</b>`:0:'–'}</td><td class="n">${m?nf(m.click):'–'}</td><td><div class="lpx">${k.st==='review'?`<button class="btn s p" data-a="castok" data-id="${k.id}"${S.role==='lead'?'':' disabled'}>Duyệt</button>`:''}${k.rc?'':`<button class="dots" data-a="castedit" data-id="${k.id}" data-tip="Chỉnh sửa" aria-label="Chỉnh sửa ${esc(k.name)}">${ico('pencil')}</button>`}</div></td></tr>`}).join('')||'<tr><td colspan="11" class="mute">Chưa có thông báo. Bấm “Soạn thông báo” để bắt đầu.</td></tr>'}</tbody></table></div>
 <section class="panel mt"><h2>Quy tắc gửi</h2><div class="row" style="gap:20px;align-items:flex-end"><label class="sm">Giờ bắt đầu<input class="in" type="number" min="0" max="23" data-i="rule" data-k="from" value="${S.rules.from}"></label><label class="sm">Giờ kết thúc<input class="in" type="number" min="1" max="24" data-i="rule" data-k="to" value="${S.rules.to}"></label><label class="sm">Tối đa tin quảng cáo mỗi người trong 7 ngày<input class="in" type="number" min="1" max="20" data-i="rule" data-k="cap" value="${S.rules.cap}"></label></div><p class="sm mute mts">Khung giờ áp dụng cho tin quảng cáo qua SMS và Zalo. Mặc định 7 giờ đến 22 giờ theo quy định về giờ gửi tin nhắn quảng cáo tại Nghị định 91/2020/NĐ-CP. Chỉnh tại đây nếu quy định thay đổi.</p></section>`;
const full=k=>k.ch==='sms'&&k.kind==='qc'?`[QC] ${k.text.trim().replace(/[.!?]?$/,".")} Tu choi: soan TC gui [dau so]`:k.text;
function castErr(k){const x=reach(audOf(k.aud),k.ch,k.kind),h=+k.at.slice(11,13)+ +k.at.slice(14,16)/60,e=[];
 if(!k.name.trim())e.push('Nhập tên thông báo.');if(k.tp)e.push(...tpErr(k));else if(k.ch==='email'?!k.content:!k.text.trim())e.push(k.ch==='email'?'Chọn một email đã duyệt.':'Nhập nội dung tin.');
 if(!x.ok.length)e.push('Không có ai trong tệp nhận được tin qua kênh này.');if(!(k.at>S.now))e.push('Giờ gửi phải sau thời điểm hiện tại.');
 if(k.kind==='qc'&&k.ch!=='email'&&(h<S.rules.from||h>=S.rules.to))e.push(`Tin quảng cáo chỉ gửi từ ${S.rules.from} giờ đến ${S.rules.to} giờ.`);
 if(k.ch==='email'&&k.content&&expAt(con(k.content),k.at))e.push(`Email hết hạn ngày ${fd(con(k.content).exp)}, trước giờ gửi.`);
 if(!S.conn[k.ch])e.push(`${cn(k.ch)} đang mất kết nối.`);
 if(k.ch!=='email'){const a=audit({type:'raw',raw:k.text});if(a.words.length)e.push('Có từ bị cấm: '+a.words.join(', ')+'.')}
 e.push(...atcErr(k));return{e,x}}
function castSum(){const el=$('#sum');if(el)el.innerHTML=castSH()}
function castSH(){const k=U.kc,{e,x}=castErr(k),n=x.no,un=k.ch==='email'?(k.content?audit(con(k.content)).unc:[]):audit({type:'raw',raw:k.text}).unc,f=k.text&&(k.ch!=='email'||k.tp)?full(k):'',L=f.length,uni=/[^\x00-\x7f]/.test(f),seg=L<=(uni?70:160)?1:Math.ceil(L/(uni?67:153));
 return`<span>Sẽ nhận tin</span><b>${nf(x.ok.length)}</b><span class="sm">trên ${nf(x.total)} người trong tệp</span><ul class="sm mts ex">${[[n.con,k.kind==='qc'?'chưa đồng ý nhận tin quảng cáo':'chưa đồng ý xử lý dữ liệu'],[n.ch,`không có ${k.ch==='email'?'email':k.ch==='zalo'?'kết nối Zalo OA':'số điện thoại'}`],[n.dnc,'nằm trong danh sách không quảng cáo'],[n.cap,`đã nhận đủ ${S.rules.cap} tin trong tuần`]].filter(z=>z[0]).map(z=>`<li>Loại ${z[0]} người ${z[1]}</li>`).join('')}</ul>${f?`<h3 class="mt">Xem trước</h3><div class="bub">${esc(f).replace(/\{\{ten\}\}/g,'Minh Anh')}${atcN(k)?`<div class="bat">${atcL(k).map(x=>`<span>${ico(x.ic)}${esc(x.n)}</span>`).join('')}</div>`:''}</div>${k.ch==='sms'?`<p class="sm">${L} ký tự, tính ${seg} tin mỗi người</p>`:''}`:''}${un.length?`<p class="note mts">Có số mẫu chưa xác nhận: ${esc(un.join(', '))}</p>`:''}${e.length?`<ul class="note bad mts">${e.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="note ok mts">Đủ điều kiện gửi.</p>'}`}
G.cnew=()=>{const k=U.kc,em=S.contents.filter(c=>c.type==='email'&&okUse(c));return dh(k.id?'Chỉnh sửa thông báo':'Soạn thông báo')+`<div class="db"><div class="edit"><div><label class="f">Tên thông báo<input type="text" data-i="kc" data-k="name" value="${esc(k.name)}" placeholder="Ví dụ: Nhắc lịch Open Day"></label>${tpBox(k)}<label class="f">Tệp nhận<select data-i="kc" data-k="aud">${opts(Object.fromEntries(S.auds.map(a=>[a.id,a.name])),k.aud)}</select></label><label class="f">Chiến dịch<select data-i="kc" data-k="camp">${campOpts(k.camp,null,['cast'])}</select></label><div class="sub">Kênh</div><div class="chips">${['email','zalo','sms'].map(h=>`<button data-a="kch" data-k="${h}" aria-pressed="${k.ch===h}">${chb(h)}${cn(h)}</button>`).join('')}</div>${castMsg(k,em)}<label class="f">Thời gian gửi<input type="datetime-local" data-i="kc" data-k="at" min="${S.now}" value="${k.at}"></label></div><div class="sumbox" id="sum"></div></div><p class="sm mute">Thông báo dịch vụ là tin nhắc lịch, bổ sung hồ sơ hoặc báo kết quả, không chứa nội dung mời gọi. Nhờ pháp chế xác nhận cách phân loại trước khi dùng.</p></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="castsave">${k.id?S.role==='lead'?'Lưu thay đổi':'Lưu và gửi duyệt':S.role==='lead'?'Lên lịch gửi':'Gửi duyệt'}</button></div>`};
Object.assign(A,{
 castnew(d){const c=d.content&&con(d.content),cc=needCamp('cast',d.camp||c&&c.camp);if(!cc)return;U.kc={name:'',kind:'qc',aud:d.aud||audOf(cc.tep)?.id||S.auds[0]?.id,camp:cc.id,ch:'email',atc:false,files:[],content:d.content||'',text:'',ab:false,at:day(addD(S.now,1))+'T09:00'};U.dlg=['cnew'];drawDlg();castSum()},
 kch(d){U.kc.ch=d.k;kRe()},
 castsave(){const k=U.kc,{e}=castErr(k);if(e.length)return toast(e[0]);if(k.id)return castUpd(k);S.casts.push({...k,id:'k'+(++S.seq),ab:k.ch==='email'&&k.ab,st:S.role==='lead'?'scheduled':'review'});U.camp=k.camp;go('camp');toast(S.role==='lead'?`Đã lên lịch “${k.name}”`:`Đã gửi duyệt “${k.name}”`)},
 castok(d){const k=S.casts.find(x=>x.id===d.id),{e}=castErr(k);if(e.length)return toast(e[0]);k.st='scheduled';render();toast(`Đã duyệt “${k.name}”`)},

});
I.kc=(v,d)=>{U.kc[d.k]=v;castSum()};I.kab=(v,d,e)=>{U.kc.ab=e.checked};
onChange.rule=(v,d)=>{const n=Math.round(+v),t={...S.rules,[d.k]:n};if(!(n>=0)||t.from>=t.to||t.to>24||t.cap<1){toast('Giờ bắt đầu phải nhỏ hơn giờ kết thúc và giới hạn tin từ 1 trở lên.');return render()}S.rules=t;render();toast('Đã lưu quy tắc gửi')};

/* ----- Quảng cáo ----- */
const adsB=c0=>{const act=S.ads.filter(a=>a.camp===c0.id),sp=act.reduce((t,a)=>t+a.spend,0),ld=act.reduce((t,a)=>t+adL(a),0),cl=act.reduce((t,a)=>t+a.clk,0),by={};act.forEach(a=>{const b=by[a.ch]=by[a.ch]||[0,0];b[0]+=a.spend;b[1]+=adL(a)});const bl=Object.entries(by).filter(x=>x[1][1]).map(([k,x])=>[k,x[0]/x[1]]).sort((a,b)=>a[1]-b[1]),mx=Math.max(1,...bl.map(x=>x[1]));
 return`<div class="met four"><div>Đã chi<b>${tr(sp)}</b></div><div>Lượt bấm<b>${nf(cl)}</b></div><div>Lead từ quảng cáo<b>${ld}</b></div><div>Chi phí mỗi lead<b>${tr(ld?Math.round(sp/ld):null)}</b></div></div>
 <section class="panel mt"><div class="tw"><table><thead><tr><th class="n">STT</th><th>Quảng cáo</th><th>Trạng thái</th><th class="n">Ngân sách ngày</th><th class="n">Đã chi</th><th class="n">Hiển thị</th><th class="n">Tỉ lệ bấm</th><th class="n">Lead</th><th class="n">Chi phí mỗi lead</th><th></th></tr></thead><tbody>${act.map((a,i)=>{const c=cpl(a),o=a.max&&c>a.max;return`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap;align-items:flex-start">${chb(a.ch)}<span><button class="link" data-a="page" data-ad="${a.id}">${esc(a.name)}</button>${attT(a)}<br><span class="sm mute">${FA[a.ch]?.[afOf(a)]?.[0]||'Quảng cáo'}, ${a.t==='area'?esc(a.area):ADT[a.t]+' '+esc(audOf(a.aud).name)}</span></span></span></td><td>${a.st==='on'&&aPts(a).some(c=>!okUse(c))?tag('Giữ, nội dung chưa duyệt','bad'):tag(...AST[a.st])}</td><td class="n">${nf(a.budget)} đ</td><td class="n">${tr(a.spend)}</td><td class="n">${nf(a.imp)}</td><td class="n">${a.imp?pc(a.clk/a.imp):'–'}</td><td class="n">${adL(a)}</td><td class="n">${c?nf(c)+' đ':'–'}<div class="sm ${o?'dn':'mute'}">${a.max?'trần '+nf(a.max):''}</div></td><td>${a.st==='review'?`<button class="btn s p" data-a="adtog" data-id="${a.id}"${S.role==='lead'?'':' disabled'}>Duyệt</button>`:a.st==='end'?'':`<button class="btn s" data-a="adtog" data-id="${a.id}">${a.st==='on'?'Tạm dừng':'Chạy lại'}</button>`}</td></tr>`}).join('')||'<tr><td colspan="10" class="mute">Chưa có quảng cáo. Bấm “Tạo quảng cáo” để bắt đầu.</td></tr>'}</tbody></table></div></section>
 <div class="g2 mt"><section class="panel"><h2>Chi phí mỗi lead theo kênh</h2>${bl.map(([k,x])=>`<div class="hb" style="grid-template-columns:124px 1fr 90px" data-tip="${cn(k)}: ${nf(x)} đ mỗi lead"><span class="row" style="gap:8px;flex-wrap:nowrap">${chb(k)}${cn(k)}</span><i style="width:${x/mx*100}%"></i><span class="n">${nf(x)} đ</span></div>`).join('')}<p class="sm mute mts">Thấp hơn là tốt hơn. Nên đọc cùng phản hồi chất lượng lead từ CRM.</p></section><section class="panel"><h2>Ngân sách và kết quả</h2>${[c0].map(c=>`<div style="margin-bottom:14px"><b class="sm">${esc(c.name)}</b>${budBar(c)}<div class="mts">${prog(c)}</div></div>`).join('')}</section></div>`};
G.adnew=()=>{const a=U.an;return dh('Tạo quảng cáo')+`<div class="db"><div class="edit"><div><label class="f">Tên quảng cáo<input type="text" data-i="an" data-k="name" value="${esc(a.name)}" placeholder="Ví dụ: Form tư vấn ngành Marketing"></label><label class="f">Chiến dịch<select data-i="an" data-k="camp">${campOpts(a.camp,null,['ads'])}</select></label><div class="sub">Nền tảng</div><div class="chips">${['fb','ig','tt','gg','zalo'].map(h=>`<button data-a="ach2" data-k="${h}" aria-pressed="${a.ch===h}">${chb(h)}${cn(h)}</button>`).join('')}</div><label class="f">Nội dung đã duyệt<select data-i="an" data-k="content">${opts(Object.fromEntries(S.contents.filter(c=>okUse(c)&&['article','poster','video'].includes(c.type)).map(c=>[c.id,c.title])),a.content,'Chọn nội dung')}</select></label><label class="f">Nhắm đến<select data-i="ant">${opts(ADT,a.t)}</select></label>${a.t==='area'?`<label class="f">Khu vực<input type="text" data-i="an" data-k="area" value="${esc(a.area)}" placeholder="Ví dụ: TP. Hồ Chí Minh, Đồng Nai"></label>`:`<label class="f">Tệp<select data-i="an" data-k="aud">${opts(Object.fromEntries(S.auds.map(x=>[x.id,x.name])),a.aud)}</select></label>`}</div><div><label class="f">Ngân sách mỗi ngày (đồng)<input type="number" min="50000" step="50000" data-i="an" data-k="budget" value="${a.budget}"></label><label class="f">Từ ngày<input type="date" data-i="an" data-k="from" value="${a.from}"></label><label class="f">Đến ngày<input type="date" data-i="an" data-k="to" value="${a.to}"></label><label class="f">Trần chi phí mỗi lead (đồng)<input type="number" min="0" step="10000" data-i="an" data-k="max" value="${a.max}"></label><label class="ck"><input type="checkbox" data-i="anauto" ${a.auto?'checked':''}><span>Tự dừng khi vượt trần</span></label><div class="sumbox" id="asum"></div></div></div></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="adsave">${S.role==='lead'?'Chạy quảng cáo':'Gửi duyệt'}</button></div>`};
function adErr(a){const n=Math.round((D(a.to+'T00:00')-D(a.from+'T00:00'))/864e5)+1,tot=n>0?n*a.budget:0,c=camp(a.camp),left=(c.budget||0)-spentOf(c.id),e=[];
 if(!a.name.trim())e.push('Nhập tên quảng cáo.');if(!a.content)e.push('Chọn nội dung đã duyệt.');else if(con(a.content).exp&&a.to>con(a.content).exp)e.push(`Nội dung hết hạn ngày ${fd(con(a.content).exp)}. Chọn ngày kết thúc sớm hơn.`);if(!(a.budget>=50000))e.push('Ngân sách ngày tối thiểu 50.000 đồng trong bản mẫu.');if(!(n>0)||a.from<day(S.now))e.push('Ngày chạy chưa hợp lệ.');if(a.t==='area'&&!a.area.trim())e.push('Nhập khu vực.');if(!S.conn[a.ch])e.push(cn(a.ch)+' đang mất kết nối.');if(tot>left)e.push(`Tổng chi dự kiến vượt ngân sách còn lại của chiến dịch (${tr(Math.max(0,left))}).`);return{e,tot,left}}
function adSum(){const a=U.an,{e,tot,left}=adErr(a),el=$('#asum');if(!el)return;const au=a.t!=='area'&&audOf(a.aud),un=a.content?audit(con(a.content)).unc:[],hs=au?au.rule.g.includes('hs12'):camp(a.camp).aud==='hs12';
 el.innerHTML=`<span>Tổng chi dự kiến</span><b>${tr(tot)}</b><span class="sm">Chiến dịch còn ${tr(Math.max(0,left))}</span>${au?`<p class="sm mts">Chỉ tải lên ${nf(inAud(au).filter(c=>c.mkt).length)} người đã đồng ý nhận quảng cáo.</p>`:''}${hs?'<p class="sm mts">Tệp có thể gồm người dưới 18 tuổi. Kiểm tra giới hạn nhắm chọn của nền tảng trước khi chạy.</p>':''}${un.length?`<p class="note mts">Nội dung còn số mẫu chưa xác nhận: ${esc(un.join(', '))}</p>`:''}${e.length?`<ul class="note bad mts">${e.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:'<p class="note ok mts">Sẵn sàng chạy.</p>'}`}
Object.assign(A,{
 adnew(d){const cc=needCamp('ads',d.camp);if(!cc)return;U.an={name:'',camp:cc.id,ch:'fb',content:'',t:'sim',aud:S.auds[0].id,area:'',budget:300000,from:day(addD(S.now,1)),to:day(addD(S.now,14)),max:300000,auto:true};U.dlg=['adnew'];drawDlg();adSum()},
 ach2(d){U.an.ch=d.k;drawDlg();adSum()},
 adsave(){const a=U.an,{e}=adErr(a);if(e.length)return toast(e[0]);S.ads.unshift({...a,id:'d'+(++S.seq),spend:0,imp:0,clk:0,st:S.role==='lead'?'on':'review'});U.camp=a.camp;go('camp');toast(S.role==='lead'?`Đã tạo quảng cáo “${a.name}”`:'Đã gửi duyệt quảng cáo')},
 adtog(d){const a=S.ads.find(x=>x.id===d.id);if(a.st==='on')a.st='pause';else{const c=aPts(a).find(x=>!okUse(x))||con(a.content);if(!okUse(c)){return toast(expD(c)?'Nội dung của quảng cáo đã hết hạn. Gia hạn nội dung trước.':'Nội dung của quảng cáo chưa được duyệt lại.')}if(a.st==='auto'){a.auto=false}a.st='on'}render();toast(a.st==='on'?(a.auto?'Quảng cáo đang chạy':'Đã chạy lại và tắt chế độ tự dừng cho quảng cáo này'):'Đã tạm dừng quảng cáo')}
});
const anS=(v,d)=>{U.an[d.k]=['budget','max'].includes(d.k)?+v:v;adSum()};I.an=anS;I.ant=v=>{U.an.t=v;drawDlg();adSum()};I.anauto=(v,d,e)=>{U.an.auto=e.checked};
function runAds(t0,t1){for(const a of S.ads){if(a.st!=='on'||!isOn(camp(a.camp)))continue;if(aPts(a).some(c=>c.status!=='approved'))continue;const s=Math.max(+D(t0),+D(a.from+'T00:00')),e=Math.min(+D(t1),+D(a.to+'T23:59')),d=(e-s)/864e5;if(d>0){const left=(camp(a.camp).budget||Infinity)-spentOf(a.camp),sp=Math.min(left,Math.round(a.budget*d));const c=sp/(a.ch==='gg'?2900:2600+R()*1200);a.spend+=sp;a.clk+=Math.round(c);a.imp+=Math.round(c/(a.ch==='gg'?.05:.0145));const n=Math.floor(sp/330000+R());for(let i=0;i<n;i++)addLead({name:pick(['Trần','Lê','Phạm','Huỳnh'],R)+' '+pick(['Gia Hân','Minh Khôi','Bảo Trâm','Quốc Việt','Thanh Trúc'],R),phone:'0900 002 '+String(S.seq%1000).padStart(3,'0'),prov:pick(PROV,R),camp:a.camp,post:'',ad:a.id,src:'Quảng cáo',prog:a.camp==='c4'?'mba':con(a.content).brief.prog,consent:true,mkt:R()>.3,sig:[]});if(sp>=left){a.st='pause';S.log.unshift({at:t1,t:`${a.name}. Dừng vì hết ngân sách chiến dịch.`})}}
  if(a.auto&&a.max&&cpl(a)>a.max&&a.spend>=a.max*3){a.st='auto';S.log.unshift({at:t1,t:`${a.name}. Tự dừng, chi phí mỗi lead ${nf(cpl(a))} đ vượt trần.`})}if(a.st==='on'&&aPts(a).some(c=>expAt(c,t1))){a.st='pause';S.log.unshift({at:t1,t:`${a.name}. Tạm dừng vì nội dung hết hạn.`})}if(t1>a.to+'T23:59'&&a.st==='on')a.st='end'}}
A.tick=()=>{const q=[...S.posts.filter(p=>p.status==='scheduled'&&isOn(camp(p.camp))).map(p=>[p.at,'p',p]),...S.casts.filter(k=>k.st==='scheduled'&&isOn(camp(k.camp))).map(k=>[k.at,'k',k])].sort((a,b)=>a[0].localeCompare(b[0]))[0];
 if(!q)return toast('Không còn bài hoặc thông báo nào trong lịch. Xếp thêm hoặc kích hoạt chiến dịch.');const t0=S.now;if(q[0]>S.now)S.now=q[0];runAds(t0,S.now);
 for(const p of S.posts)if(p.m&&D(S.now)-D(p.at)<3*864e5)for(const k in p.m)if(p.m[k]!=null)p.m[k]=Math.round(p.m[k]*1.12);
 let m;if(q[1]==='p'){const n=q[2],e=publish(n,S.now);m=e||`Đã đăng “${con(n.content).title}” lên ${cn(n.ch)}.`}else{const k=q[2];if(!S.conn[k.ch]){k.st='fail';k.err=`${cn(k.ch)} đang mất kết nối nên tin bị giữ lại.`;m=k.err}else if(kPts(k).some(i=>expAt(con(i),S.now))){k.st='fail';m=k.err='Nội dung đã hết hạn sử dụng nên tin bị giữ lại.'}else if(kPts(k).some(i=>con(i).status!=='approved')){k.st='fail';m=k.err='Nội dung đã bị sửa và chưa duyệt lại nên tin bị giữ lại.'}else{sendCast(k);m=`Đã gửi “${k.name}” tới ${nf(k.m.sent)} người.`}S.log.unshift({at:S.now,t:`${cn(k.ch)}: ${k.name}. ${k.m?`Đã gửi ${nf(k.m.sent)} người.`:'Bị giữ lại.'}`})}
 U.cd=day(S.now);render();toast(m)};

/* ----- Điểm thu lead ----- */
const ptUrl=p=>`https://${URL_}/${p.type==='web'?'form':'dang-ky'}/?utm_source=${p.type==='qr'?'offline':'website'}&utm_medium=${p.type}&utm_campaign=${slug(camp(p.camp).name)}&utm_content=${p.id}${p.sch?'&truong='+slug((schAll()[p.sch]||[p.sch])[0]):''}`;
function qrSvg(t){const q=qrcode(0,'M');q.addData(t);q.make();const n=q.getModuleCount();let p='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))p+=`M${x+4} ${y+4}h1v1h-1z`;return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n+8} ${n+8}" width="600" height="600" shape-rendering="crispEdges" role="img" aria-label="Mã QR"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#173F8F"/></svg>`}
const ptsB=c0=>`<div class="lib pts">${S.pts.filter(p=>p.camp===c0.id).map(p=>{const n=S.leads.filter(l=>l.pt===p.id).length;return`<article class="item"><button class="th qr" data-a="pt" data-id="${p.id}" aria-label="Mở ${esc(p.name)}">${qrSvg(ptUrl(p))}</button><div class="bd"><h3>${esc(p.name)}</h3><p class="sm mute">${PTT[p.type]}${p.sch?`, ${esc(schN(p.sch))}`:''}</p><dl class="sm" style="grid-template-columns:1fr auto"><dt>Lượt mở</dt><dd>${nf(p.views)}</dd><dt>Lead</dt><dd><b>${n}</b></dd><dt>Tỉ lệ điền form</dt><dd>${p.views?pc(n/p.views):'–'}</dd></dl><div class="row"><button class="btn s" data-a="pt" data-id="${p.id}">Xem link và QR</button></div></div></article>`}).join('')||'<p class="mute">Chưa có QR. Bấm “Tạo QR” để có link và QR.</p>'}</div>`;
G.pt=id=>{const p=S.pts.find(x=>x.id===id);return dh(esc(p.name),`<p class="sm mute">${PTT[p.type]}${p.sch?`, ${esc(schN(p.sch))}`:''}</p>`)+`<div class="db"><div class="stage qrb">${qrSvg(ptUrl(p))}</div><label class="f mt">Link theo dõi<textarea rows="4" readonly>${esc(ptUrl(p))}</textarea></label>${p.type==='web'?`<label class="f">Mã nhúng website<textarea rows="3" readonly>${esc(`<iframe src="${ptUrl(p)}" width="100%" height="520" title="Đăng ký tư vấn"></iframe>`)}</textarea></label>`:''}<p class="sm mute">Đường dẫn là mẫu, cần tạo trang đăng ký thật trên website của trường trước khi in QR.</p></div><div class="df"><button class="btn" data-a="qrdl" data-id="${id}">Tải QR dạng SVG</button><button class="btn p" data-a="pttest" data-id="${id}">Điền thử form</button></div>`};
G.ptnew=id=>dh('Tạo QR')+`<form data-f="pt"><div class="db"><label class="f">Tên<input type="text" name="name" required placeholder="Ví dụ: QR bàn tư vấn tại Đồng Nai"></label><label class="f">Loại<select name="type" data-i="ptty">${opts(PTT,'qr')}</select></label><label class="f">Chiến dịch<select name="camp">${campOpts(id,null,['lead'])}</select></label><div id="ptsch">${schBox(U.sch)}</div></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p" id="ptb">Tạo QR</button></div></form>`;
const IMPX='Họ tên,Số điện thoại,Ngành\nTrần Gia Hân,0900 003 101,Marketing\nLê Minh Khôi,0900 003 102,Công nghệ thông tin';
G.imp=id=>dh('Nhập danh sách CSV','<p class="sm mute">Dùng cho phiếu thu tại hội chợ hoặc buổi tư vấn ở trường THPT.</p>')+`<form data-f="imp"><div class="db"><label class="f">Chọn file CSV<input type="file" accept=".csv,text/csv" data-i="impf"></label><label class="f">Hoặc dán dữ liệu: họ tên, số điện thoại, ngành<textarea rows="7" name="t" required>${IMPX}</textarea></label><label class="f">Chiến dịch<select name="camp">${campOpts(id,null,['lead'])}</select></label><label class="ck"><input type="checkbox" name="con" required><span>Những người trong danh sách đã đồng ý để trường xử lý thông tin nhằm tư vấn tuyển sinh, và trường còn lưu phiếu đồng ý.</span></label></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Nhập danh sách</button></div></form>`;
Object.assign(A,{pt(d){U.dlg=['pt',d.id];drawDlg()},ptnew(d){const c=needCamp('lead',d.camp);if(c){U.sch=[];U.dlg=['ptnew',c.id];drawDlg();schNt()}},imp(d){const c=needCamp('lead',d.camp);if(c){U.dlg=['imp',c.id];drawDlg()}},qrdl(d){const p=S.pts.find(x=>x.id===d.id);dl(slug(p.name)+'.svg',qrSvg(ptUrl(p)),'image/svg+xml')},pttest(d){const p=S.pts.find(x=>x.id===d.id);U.ptid=p.id;U.camp=p.camp;go('camp');$('form[data-f=lead] [name=name]').focus();toast('Điền form bên dưới, lead sẽ được tính cho QR này.')}});
I.impf=(v,d,e)=>{const f=e.files&&e.files[0];if(f)f.text().then(t=>{$('[data-f=imp] [name=t]').value=t.replace(/^\ufeff/,'')})};
document.addEventListener('submit',e=>{const k=e.target.dataset.f;if(k!=='pt'&&k!=='imp')return;const d=new FormData(e.target);
 if(k==='pt'){const l=d.get('type')==='web'?[]:[...U.sch],mk=(x,all)=>{const p={id:'t'+(++S.seq),name:d.get('name').trim()+(all?`, ${schAll()[x][0]}`:''),type:d.get('type'),camp:d.get('camp'),views:0,...(x?{sch:x}:{})};S.pts.unshift(p);return p};if(l.length>1){[...l].reverse().forEach(x=>mk(x,1));U.camp=d.get('camp');close();go('camp');return toast(`Đã tạo ${l.length} QR, mỗi trường một QR`)}const p=mk(l[0]);U.camp=p.camp;U.view='camp';U.dlg=['pt',p.id];render();toast('Đã tạo QR')}
 if(k==='imp'){let ok=0,dup=0,bad=0;const K=Object.entries(PG);d.get('t').split(/\r?\n/).filter(x=>x.trim()).forEach((ln,i)=>{const c=ln.split(/[,;\t]/).map(x=>x.trim().replace(/^"|"$/g,'')),ph=(c[1]||'').replace(/\D/g,'');if(i===0&&!ph)return;if(!c[0]||!/^0\d{9}$/.test(ph)){bad++;return}const f=ph.replace(/(\d{4})(\d{3})(\d{3})/,'$1 $2 $3');if(S.leads.some(l=>l.phone.replace(/\D/g,'')===ph)){dup++;return}const g=K.find(([,t])=>t.toLowerCase()===(c[2]||'').toLowerCase());addLead({name:c[0],phone:f,email:c.find(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))||'',camp:d.get('camp'),post:'',src:'Nhập file',prog:g?g[0]:'',consent:true,mkt:false,sig:[]});ok++});close();go('leads');toast(`Đã nhập ${ok} lead.${dup?` Bỏ qua ${dup} số đã có.`:''}${bad?` ${bad} dòng sai số điện thoại.`:''}`)}});

/* ----- Lead: chỉ thu và chuyển sang CRM ----- */
const why=l=>!l.phone?'Thiếu số điện thoại':!l.consent?'Chưa có đồng ý':dupOf(l)?'Trùng số điện thoại':'';
const lsrc=l=>{const a=l.ad&&S.ads.find(x=>x.id===l.ad),t=l.pt&&S.pts.find(x=>x.id===l.pt),p=post(l.post);return a?[chb(a.ch),a.name]:t?[`<span class="ch c-email">${ico('qr-code')}</span>`,t.name]:p?[chb(p.ch),con(p.content).title]:[`<span class="ch c-email">${ico('users')}</span>`,l.src==='Nhập file'?'Danh sách nhập từ file':'Form của chiến dịch']};
V.leads=()=>{const f=U.ld,x=ldList(),all=ldList(1),w=x.filter(l=>!l.crm).length;return head('Lead thu được','Campaign chỉ thu lead, giữ nguồn và chuyển sang Smart CRM. Phân công và chăm sóc thực hiện trong CRM.','<button class="btn" data-a="csv">Tải CSV</button>')+`<div class="row" style="margin-bottom:16px"><input class="in" type="search" aria-label="Tìm lead" placeholder="Tên, điện thoại, email, social" data-i="ld" data-k="q" value="${esc(f.q)}"><select class="in" aria-label="Chiến dịch" data-i="ld" data-k="camp">${campOpts(f.camp,'Mọi chiến dịch')}</select><select class="in" aria-label="Nguồn" data-i="ld" data-k="src">${opts(Object.fromEntries(['Quảng cáo','Form','Inbox','Bình luận','Sự kiện','Nhập file'].map(k=>[k,k])),f.src,'Mọi nguồn')}</select>${fromSel('data-i="ld" data-k="from"',S.leads.filter(l=>(!f.camp||l.camp===f.camp)&&(!f.src||l.src===f.src)),f.from)}<select class="in" aria-label="Trạng thái chuyển" data-i="ld" data-k="stage">${opts({1:'Đã chuyển sang CRM',0:'Chưa chuyển được'},f.stage===''?null:f.stage,'Mọi trạng thái')}</select><span class="sm mute">${x.length} lead, ${w} chưa chuyển được</span></div>${snSeg(all,f.sen)}${ldTbl(x,JSON.stringify(f),'Không có lead khớp bộ lọc.')}`};
G.lead=id=>{const l=lead(id),s=lsrc(l),u=dupOf(l),y=why(l);return dh(esc(l.name),`<p class="sm mute">${l.id}, ${esc(l.phone)||'chưa có số điện thoại'}${l.email?', '+esc(l.email):''}${l.prov?', '+l.prov:''}</p>`)+`<div class="db">${u?`<div class="note" style="margin-bottom:16px">Trùng số điện thoại với ${esc(u.name)} (${u.id}). <button class="btn s" data-a="mergeL" data-id="${id}">Gộp hai lead</button></div>`:y&&!l.crm?`<p class="note bad" style="margin-bottom:16px">${y}. Lead chưa chuyển sang CRM. Gửi form tư vấn để người này tự bổ sung và xác nhận.</p>`:''}<dl><dt>Chiến dịch</dt><dd>${esc(camp(l.camp).name)}</dd><dt>Nguồn</dt><dd>${l.src}</dd><dt>Đến từ</dt><dd>${srcBtn(l)}</dd><dt>Ngành quan tâm</dt><dd>${pgn(l.prog)}</dd><dt>Thời gian</dt><dd>${fdt(l.at)}</dd><dt>Xử lý để tư vấn</dt><dd>${l.consent?'Đã đồng ý':'Chưa có'}</dd><dt>Nhận tin quảng cáo</dt><dd>${l.mkt?'Đã đồng ý':'Không'}</dd><dt>Smart CRM</dt><dd>${l.crm?'Đã chuyển. Trạng thái: '+STG[l.stage]:'Chưa chuyển'}</dd></dl>${socB(l)}${fbB(l)}</div>`};
A.more=()=>{U.more=(U.more||40)+40;render()};

/* ===== Master Plan và loại chiến dịch ===== */
const KD={social:['megaphone','Organic Social','Đăng bài tự nhiên, không trả phí, trên các kênh mạng xã hội của trường'],ads:['wallet','Paid Media','Quảng cáo trả phí trên Facebook, TikTok, Google, Zalo, đo theo chi phí mỗi lead'],cast:['send','Direct Marketing','Gửi email, Zalo, SMS trực tiếp tới một tệp đối tượng'],lead:['qr-code','Web & Event','Landing page, form trên website và QR tại sự kiện, hội chợ, trường THPT']};
const PLS={draft:['Bản nháp',''],on:['Đang thực hiện','good'],pause:['Tạm dừng','warn'],done:['Đã kết thúc','']};
Object.assign(PPL,{[OWN[0]]:['thuha@gdu.example','#7C3AED'],[OWN[1]]:['quocnam@gdu.example','#BE5504'],[OWN[2]]:['minhchau@gdu.example','#15803D']});
Object.assign(U,{cf:{kind:'',plan:'',st:'',q:''},pl:''});
const mpl=id=>S.plans.find(p=>p.id===id),campsOf=id=>S.camps.filter(c=>c.plan===id);
const isOn=c=>c.on&&mpl(c.plan).st==='on';
const pSt=p=>p.st!=='draft'&&p.to<day(S.now)?PLS.done:p.st==='on'&&p.from>day(S.now)?['Sắp bắt đầu','v']:PLS[p.st];
const isDr=c=>!c.on&&!c.ran;
const cSt=c=>{const t=day(S.now);return isDr(c)?['Bản nháp','']:c.to<t?['Đã kết thúc','']:!c.on?['Tạm dừng','warn']:!isOn(c)?['Chờ Master Plan','warn']:c.from>t?['Sắp chạy','v']:['Đang chạy','good']};
const kt=c=>`<span class="lty row k-${c.kind}" data-tip="${KD[c.kind][2]}">${ico(KD[c.kind][0])}${KD[c.kind][1]}</span>`;
const alloc=id=>campsOf(id).reduce((t,c)=>t+(c.budget||0),0),pSpent=id=>campsOf(id).reduce((t,c)=>t+spentOf(c.id),0),pLeads=id=>campsOf(id).reduce((t,c)=>t+leadsOf(c.id).length,0);
const meter=(v,t,txt)=>`<div class="sm">${txt}</div><div class="bar"><i style="width:${t?Math.min(100,v/t*100):0}%"></i></div>`;
const pill=s=>`<span class="sts">${tag(...s)}</span>`;
const dotsK=(k,id,t)=>`<button type="button" class="dots" data-a="menu" data-k="${k}" data-id="${id}" data-tip="Thao tác" aria-haspopup="menu" aria-label="Thao tác với ${esc(t)}">${ico('ellipsis-vertical')}</button>`;
const mi=(a,id,i,t,k='',x='')=>`<button role="menuitem" class="${k}" data-a="${a}" data-id="${id}" ${x}>${ico(i)}<span>${t}</span></button>`;
MN.plan=id=>{const p=mpl(id);return(p.st==='on'?mi('plst',id,'pause','Tạm dừng','r','data-s="pause"'):mi('plst',id,'play','Bắt đầu thực hiện','g','data-s="on"'))+'<hr>'+mi('plan',id,'eye','Mở')+mi('pledit',id,'pencil','Chỉnh sửa')+mi('wiz',id,'plus','Thêm chiến dịch','',`data-plan="${id}"`)+(p.st==='draft'?delMi('plan',id):'')};
MN.camp=id=>{const c=camp(id);return(c.to<day(S.now)?'':(c.on?mi('toggle',id,'pause','Tạm dừng','r'):mi('toggle',id,'play','Kích hoạt','g'))+'<hr>')+mi('camp',id,'eye','Mở')+mi('cedit',id,'pencil','Chỉnh sửa')+(isDr(c)?delMi('camp',id):'')};
const defCamp=(kind,pref)=>{const p=camp(pref);return p?.kind===kind?p:(p&&S.camps.find(c=>c.kind===kind&&c.plan===p.plan))||S.camps.find(c=>c.kind===kind)};
const needCamp=(kind,pref)=>{const c=defCamp(kind,pref);if(!c)toast(`Chưa có chiến dịch loại ${KD[kind][1]}. Tạo chiến dịch trước.`);return c};

/* Chuyển dữ liệu cũ: mỗi chiến dịch trộn nhiều loại thành một Master Plan gồm các chiến dịch một loại */
const NMP={c1:['Kế hoạch tuyển sinh đại học 2027','Giới thiệu ngành trên mạng xã hội','Quảng cáo thu lead tuyển sinh','Nhắc bổ sung hồ sơ','Trang đăng ký và form tư vấn'],c2:['Kế hoạch Open Day 17/01/2027','Truyền thông Open Day','Quảng cáo mời Open Day','Thư mời Open Day','QR đăng ký tại trường THPT'],c4:['Kế hoạch tuyển sinh thạc sĩ 2027','Truyền thông chương trình thạc sĩ','Quảng cáo chương trình thạc sĩ','Giới thiệu thạc sĩ qua Zalo','Form tư vấn thạc sĩ'],c3:['Kế hoạch Học bổng Tài năng 2027','Truyền thông học bổng','Quảng cáo học bổng','Thông báo học bổng','Form học bổng']};
function split(){if(S.plans)return;S.plans=[];const out=[];for(const c of S.camps){const n=NMP[c.id]||[c.name,c.name,'Paid Media: '+c.name,'Direct Marketing: '+c.name,'Web & Event: '+c.name],pid='m'+c.id;
  S.plans.push({id:pid,name:n[0],goal:`${TP[c.topic]} cho ${AU[c.aud].toLowerCase()}`,from:c.from,to:c.to,target:c.target,budget:c.budget||0,owner:c.owner,st:c.on?'on':'draft'});
  const has={ads:S.ads.some(a=>a.camp===c.id),cast:S.casts.some(a=>a.camp===c.id),lead:S.pts.some(a=>a.camp===c.id)},w={social:.4,ads:has.ads?.4:0,lead:has.lead?.2:0},sum=w.social+w.ads+w.lead,tg=k=>Math.round(c.target*w[k]/sum);
  const ids={ads:c.id+'_a',cast:c.id+'_n',lead:c.id+'_p'},base={...c,plan:pid};
  out.push({...base,kind:'social',name:n[1],target:tg('social'),budget:0,ch:c.ch.filter(k=>k!=='email')});
  if(has.ads)out.push({...base,id:ids.ads,kind:'ads',name:n[2],target:tg('ads'),ch:[...new Set(S.ads.filter(a=>a.camp===c.id).map(a=>a.ch))]});
  if(has.cast)out.push({...base,id:ids.cast,kind:'cast',name:n[3],target:60,budget:0,ch:[...new Set(S.casts.filter(a=>a.camp===c.id).map(a=>a.ch))]});
  if(has.lead)out.push({...base,id:ids.lead,kind:'lead',name:n[4],target:tg('lead'),budget:0,ch:[]});
  S.leads.forEach(l=>{if(l.camp===c.id){if(l.ad)l.camp=ids.ads;else if((l.pt||l.src==='Nhập file')&&has.lead)l.camp=ids.lead}});
  [[S.ads,'ads'],[S.casts,'cast'],[S.pts,'lead']].forEach(([a,k])=>a.forEach(x=>{if(x.camp===c.id)x.camp=ids[k]}));
  if(has.cast)S.contents.forEach(x=>{if(x.camp===c.id&&x.type==='email')x.camp=ids.cast})}
 const DT={c1_a:['2026-12-05','2027-02-28'],c1_n:['2026-12-15','2027-04-30'],c2_a:['2026-12-12','2027-01-16'],c2_n:['2026-12-12','2027-01-10'],c4_a:['2026-12-08','2027-01-31'],c4_n:['2026-12-08','2027-01-15']};out.forEach(c=>{const d=DT[c.id];if(d&&d[0]>=c.from&&d[1]<=c.to)[c.from,c.to]=d});
 S.camps=out}
const norm0=norm;norm=function(){norm0();split()};

/* ----- Danh sách Master Plan ----- */
const plRow=p=>{const l=pLeads(p.id),s=pSpent(p.id),cs=campsOf(p.id),t=cs.length?cs.map(c=>`• ${c.name} (${KD[c.kind][1]})`).join('\n'):'Chưa có chiến dịch';return`<td><button class="link" data-a="plan" data-id="${p.id}">${esc(p.name)}</button><div class="sm mute">${esc(p.goal)}</div></td><td>${pill(pSt(p))}</td><td class="tm">${fd(p.from)}<br>${fd(p.to)}</td><td class="ct"><button type="button" class="cc${cs.length?'':' z'}" data-tip="${esc(t)}" aria-label="${cs.length} chiến dịch">${cs.length}</button></td><td style="min-width:130px">${meter(l,p.target,`${nf(l)}/${nf(p.target)} lead`)}</td><td style="min-width:150px">${meter(s,p.budget,mtr(s,p.budget))}</td><td class="ct">${who(p.owner)}</td>`};
V.plans=()=>head('Master Plan','Kế hoạch tổng của từng đợt. Mọi chiến dịch đều nằm trong một Master Plan, dùng chung mục tiêu và ngân sách.',`<button class="btn p big" data-a="plnew">${ico('plus')}Tạo Master Plan</button>`)+`${plSeg()}<div class="panel tw lpn"><table class="ltb"><thead><tr><th class="n">STT</th><th>Master Plan</th><th>Trạng thái</th><th>Thời gian</th><th class="ct">Chiến dịch</th><th>Lead</th><th>Đã chi</th><th class="ct">Phụ trách</th><th><span class="vh">Thao tác</span></th></tr></thead><tbody>${S.plans.filter(p=>!U.ps||pSt(p)[0]===U.ps).map((p,i)=>`<tr><td class="n">${i+1}</td>${plRow(p)}<td>${dotsK('plan',p.id,p.name)}</td></tr>`).join('')||`<tr><td colspan="9" class="mute">${S.plans.length?'Không có Master Plan ở trạng thái này.':'Chưa có Master Plan. Tạo kế hoạch đầu tiên để bắt đầu.'}</td></tr>`}</tbody></table></div>`;
/* ----- Bảng chiến dịch dùng chung ----- */
const campTb=(l,pl)=>`<div class="tw"><table class="ltb"><thead><tr><th class="n">STT</th><th>Chiến dịch</th><th>Loại</th>${pl?'<th>Master Plan</th>':''}<th>Trạng thái</th><th>Thời gian</th><th>Kết quả</th><th>Ngân sách</th><th class="ct">Phụ trách</th><th><span class="vh">Thao tác</span></th></tr></thead><tbody>${l.map((c,i)=>`<tr><td class="n">${i+1}</td><td><button class="link" data-a="camp" data-id="${c.id}">${esc(c.name)}</button>${c.desc?`<div class="sm mute ds1">${esc(c.desc)}</div>`:''}</td><td>${kt(c)}</td>${pl?`<td><button class="link sm" data-a="plan" data-id="${c.plan}">${esc(mpl(c.plan).name)}</button></td>`:''}<td>${pill(cSt(c))}</td><td class="tm">${fd(c.from)}<br>${fd(c.to)}</td><td style="min-width:120px">${prog(c)}</td><td style="min-width:120px">${c.kind==='ads'?budBar(c):'<span class="sm mute">Không dùng</span>'}</td><td class="ct">${who(c.owner)}</td><td>${dotsK('camp',c.id,c.name)}</td></tr>`).join('')||`<tr><td colspan="10" class="mute">Không có chiến dịch nào.</td></tr>`}</tbody></table></div>`;
V.camps=()=>{const f=U.cf,b=k=>S.camps.filter(c=>(k==='kind'||!f.kind||c.kind===f.kind)&&(!f.plan||c.plan===f.plan)&&(!f.st||cSt(c)[0]===f.st)&&c.name.toLowerCase().includes(f.q.trim().toLowerCase())),a=b('kind'),x=b(),tb=(k,t,i,n)=>`<button data-a="ck" data-k="${k}" aria-pressed="${f.kind===k}" class="${k?'k-'+k:'t-all'}${n?'':' nil'}"><span class="ib">${ico(i)}</span><span>${t}${k?inf(k):''}</span><b>${n}</b></button>`,ss=['Đang chạy','Sắp chạy','Bản nháp','Tạm dừng','Chờ Master Plan','Đã kết thúc'];
 return head('Chiến dịch','Mỗi chiến dịch thuộc một loại và nằm trong một Master Plan.',`<button class="btn p big" data-a="wiz" data-plan="${f.plan}" data-kind="${f.kind}">${ico('plus')}Tạo chiến dịch</button>`)+`<div class="tys k5" role="group" aria-label="Loại chiến dịch">${tb('','Tất cả','megaphone',a.length)}${Object.entries(KD).map(([k,v])=>tb(k,v[1],v[0],a.filter(c=>c.kind===k).length)).join('')}</div><div class="lbar"><label class="srch">${ico('search')}<input type="search" placeholder="Tìm theo tên" aria-label="Tìm theo tên" data-i="cf" data-k="q" value="${esc(f.q)}"></label><select class="in wd" aria-label="Master Plan" data-i="cf" data-k="plan">${opts(Object.fromEntries(S.plans.map(p=>[p.id,p.name])),f.plan,'Mọi Master Plan')}</select><select class="in" aria-label="Trạng thái" data-i="cf" data-k="st">${opts(Object.fromEntries(ss.map(s=>[s,s])),f.st,'Mọi trạng thái')}</select></div><div class="panel lpn">${campTb(x,1)}</div>`};
I.cf=(v,d)=>{U.cf[d.k]=v;render()};
/* ----- Chi tiết Master Plan ----- */
function gantt(p,cs){const a=+D(p.from+'T00:00'),z=+D(p.to+'T23:59'),X=s=>Math.max(0,Math.min(100,(+D(s)-a)/(z-a)*100)),m=[];let d=D(p.from.slice(0,7)+'-01T00:00');while(+d<z){m.push(iso(d));d=new Date(d.getFullYear(),d.getMonth()+1,1)}
 const t=S.now,on=day(t)>=p.from&&day(t)<=p.to,ev=Math.ceil(m.length/10);return`<div class="gt"><div class="gh"><span></span><div>${m.map((x,i)=>`<i style="left:${X(x)}%">${i%ev===0?`${x.slice(5,7)}/${x.slice(0,4)}`:''}</i>`).join('')}</div></div>${cs.map(c=>{const l=X(c.from+'T00:00'),r=X(c.to+'T23:59');return`<div class="gr k-${c.kind}"><button class="link" data-a="camp" data-id="${c.id}">${esc(c.name)}</button><div>${m.map(x=>`<s style="left:${X(x)}%"></s>`).join('')}<button class="gb${isOn(c)?'':' off'}" style="left:${l}%;width:${Math.max(1.5,r-l)}%" data-a="camp" data-id="${c.id}" data-tip="${esc(`${c.name}\n${KD[c.kind][1]}\n${fd(c.from)} đến ${fd(c.to)}`)}" aria-label="${esc(c.name)}, ${fd(c.from)} đến ${fd(c.to)}">${ico(KD[c.kind][0])}</button>${on?`<u style="left:${X(t)}%"></u>`:''}</div></div>`}).join('')}${on?'<p class="sm mute mts">Vạch đỏ là hôm nay.</p>':''}</div>`}
V.plan=()=>{const p=mpl(U.pl),cs=campsOf(p.id),l=pLeads(p.id),s=pSpent(p.id),al=alloc(p.id),al2=l&&s?S.leads.filter(x=>x.ad&&cs.some(c=>c.id===x.camp)).length:0,n=Math.round((D(p.to+'T00:00')-D(p.from+'T00:00'))/864e5)+1,e=Math.max(0,Math.min(n,Math.ceil((D(S.now)-D(p.from+'T00:00'))/864e5))),k=(t,i,v,x)=>`<div class="kpi"><div class="row sp"><span>${t}</span><span class="ib">${ico(i)}</span></div><b>${v}</b><div class="kx">${x}</div></div>`;
 return`<button class="back" data-a="go" data-v="plans">${ico('arrow-left')}Master Plan</button>`+head(esc(p.name)+` ${pill(pSt(p))}`,`${esc(p.goal)}. Từ ${fd(p.from)} đến ${fd(p.to)}. Phụ trách: ${esc(p.owner)}.`,`<button class="btn" data-a="pledit" data-id="${p.id}">${ico('pencil')}Chỉnh sửa</button>${p.st==='on'?`<button class="btn" data-a="plst" data-id="${p.id}" data-s="pause">Tạm dừng</button>`:`<button class="btn" data-a="plst" data-id="${p.id}" data-s="on">Bắt đầu thực hiện</button>`}<button class="btn p" data-a="wiz" data-plan="${p.id}">${ico('plus')}Thêm chiến dịch</button>`)+`${p.st==='on'?'':'<p class="note" style="margin-bottom:18px">Master Plan chưa thực hiện. Các chiến dịch bên trong sẽ không đăng bài, gửi tin hay chạy quảng cáo cho đến khi bắt đầu.</p>'}
 <!--tab--><div class="kpis pk">${k('Lead','user-plus',nf(l),meter(l,p.target,`Mục tiêu ${nf(p.target)}`))}${k('Đã chi quảng cáo','wallet',tr(s),meter(s,p.budget,`Ngân sách ${tr(p.budget)}`))}${k('Chi phí mỗi lead','mouse-pointer-click',al2?tr(Math.round(s/al2)):'–',`<div class="sm mute">Tính trên ${al2} lead từ quảng cáo</div>`)}${k('Thời gian','calendar-days',`${Math.round(e/n*100)}%`,meter(e,n,`Ngày ${e}/${n}`))}</div>
 <section class="panel"><h2>Lịch tổng</h2>${cs.length?gantt(p,cs):'<p class="mute">Chưa có chiến dịch. Bấm “Thêm chiến dịch” để lập kế hoạch.</p>'}</section>
 <section class="panel mt"><h2>Chiến dịch trong kế hoạch</h2>${campTb(cs)}</section>
 <div class="g2 mt"><section class="panel"><h2>Theo loại chiến dịch</h2><div class="tw"><table><thead><tr><th>Loại</th><th class="n">Số chiến dịch</th><th class="n">Lead</th><th class="n">Mục tiêu lead</th></tr></thead><tbody>${Object.keys(KD).map(q=>{const y=cs.filter(c=>c.kind===q);return`<tr><td><span class="row" style="gap:6px">${kt({kind:q})}${inf(q)}</span></td><td class="n">${y.length}</td><td class="n">${q==='cast'?'–':y.reduce((t,c)=>t+leadsOf(c.id).length,0)}</td><td class="n">${q==='cast'?'–':y.reduce((t,c)=>t+ +c.target,0)}</td></tr>`}).join('')}</tbody></table></div></section><section class="panel"><h2>Phân bổ ngân sách</h2>${meter(al,p.budget,`Đã phân bổ ${mtr(al,p.budget)}`)}<dl class="mt"><dt>Còn lại</dt><dd class="${al>p.budget?'dn':''}">${al>p.budget?'Vượt '+tr(al-p.budget):tr(p.budget-al)}</dd>${cs.filter(c=>c.budget).map(c=>`<dt>${esc(c.name)}</dt><dd>${tr(c.budget)}</dd>`).join('')}</dl></section></div>`};
/* ----- Tạo, sửa Master Plan ----- */
G.pled=id=>{const p=id?mpl(id):{name:'',goal:'',from:day(addD(S.now,1)),to:day(addD(S.now,90)),target:100,budget:20000000,owner:OWN[0]};return dh(id?'Chỉnh sửa Master Plan':'Tạo Master Plan')+`<form data-f="pled" data-id="${id||''}"><div class="db"><label class="f">Tên Master Plan<input type="text" name="name" required value="${esc(p.name)}" placeholder="Ví dụ: Kế hoạch tuyển sinh đợt 2 năm 2027"></label><label class="f">Mục tiêu chung<input type="text" name="goal" value="${esc(p.goal)}" placeholder="Ví dụ: Thu hút học sinh lớp 12 khu vực Đông Nam Bộ"></label><div class="fg"><label class="f">Bắt đầu<input type="date" name="from" required value="${p.from}"></label><label class="f">Kết thúc<input type="date" name="to" required value="${p.to}"></label><label class="f">Mục tiêu số lead<input type="number" name="target" min="1" required value="${p.target}"></label><label class="f">Tổng ngân sách quảng cáo (đồng)<input type="number" name="budget" min="0" step="500000" required value="${p.budget}"></label><label class="f">Phụ trách<select name="owner" data-pp>${staffO(p.owner)}</select></label></div>${id?'':`<h3 class="oh">Tạo sẵn chiến dịch</h3><p class="sm mute" style="margin-bottom:10px">Chọn loại cần có, hệ thống tạo khung để bạn điền tiếp.</p><div class="kck">${Object.entries(KD).map(([k,v])=>`<label class="k-${k}"><input type="checkbox" name="k" value="${k}"><span class="ib">${ico(v[0])}</span><span>${v[1]} ${inf(k)}</span></label>`).join('')}</div>`}</div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">${id?'Lưu thay đổi':'Tạo Master Plan'}</button></div></form>`};
G.cedit=id=>{const c=camp(id);return dh('Chỉnh sửa chiến dịch',`<p class="sm mute">${KD[c.kind][1]}</p>`)+`<form data-f="cedit" data-id="${id}"><div class="db"><label class="f">Tên chiến dịch<input type="text" name="name" required value="${esc(c.name)}"></label><label class="f">Mô tả <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="3" maxlength="500" name="desc">${esc(c.desc||'')}</textarea></label><label class="f">Master Plan<select name="plan">${opts(Object.fromEntries(S.plans.map(p=>[p.id,`${p.name} (${fd(p.from)} đến ${fd(p.to)})`])),c.plan)}</select></label><div class="fg"><label class="f">Bắt đầu<input type="date" name="from" required value="${c.from}"></label><label class="f">Kết thúc<input type="date" name="to" required value="${c.to}"></label><label class="f">${TGL[c.kind]}<input type="number" name="target" min="1" required value="${c.target}"></label>${c.kind==='cast'?`<label class="f">${TG2}<input type="number" name="target2" min="1" required value="${c.target2}"></label>`:''}${c.kind==='ads'?`<label class="f">Ngân sách (đồng)<input type="number" name="budget" min="0" step="500000" required value="${c.budget||0}"></label>`:''}<label class="f">Phụ trách<select name="owner" data-pp>${staffO(c.owner)}</select></label></div></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Lưu thay đổi</button></div></form>`};
const TG2='Mục tiêu số lượt đã phản hồi';
const TGL={social:'Mục tiêu số lead',ads:'Mục tiêu số lead',cast:'Mục tiêu số lượt đã xem',lead:'Mục tiêu số lead'};
/* Chiến dịch phải nằm trong thời gian và ngân sách của Master Plan */
function cErr(c,id){const p=mpl(c.plan),o=alloc(c.plan)-(id&&camp(id).plan===c.plan?camp(id).budget||0:0);
 if(!p)return'Chọn Master Plan.';if(!c.name.trim())return'Nhập tên chiến dịch để tiếp tục.';if(!c.from||!c.to||c.to<c.from)return'Ngày kết thúc phải sau ngày bắt đầu.';if(c.from<p.from||c.to>p.to)return`Thời gian phải nằm trong Master Plan, ${fd(p.from)} đến ${fd(p.to)}.`;if(!(c.target>0)||c.kind==='cast'&&!(c.target2>0))return'Mục tiêu phải lớn hơn 0.';if(c.kind==='cast'&&+c.target2>+c.target)return'Mục tiêu phản hồi không được lớn hơn mục tiêu đã xem.';if(c.kind==='ads'&&!(c.budget>0))return'Nhập ngân sách cho chiến dịch quảng cáo.';if(c.kind==='ads'&&o+ +c.budget>p.budget)return`Ngân sách vượt phần còn lại của Master Plan (${tr(Math.max(0,p.budget-o))}).`;return''}
document.addEventListener('submit',e=>{const f=e.target,k=f.dataset.f;if(k!=='pled'&&k!=='cedit')return;const d=new FormData(f),g=x=>String(d.get(x)||'').trim(),id=f.dataset.id;
 if(k==='pled'){const n={name:g('name'),goal:g('goal')||'Chưa ghi mục tiêu',from:g('from'),to:g('to'),target:+g('target'),budget:+g('budget'),owner:g('owner')};if(!n.name)return toast('Nhập tên Master Plan.');if(n.to<n.from)return toast('Ngày kết thúc phải sau ngày bắt đầu.');
  if(id){const o=campsOf(id).find(c=>c.from<n.from||c.to>n.to);if(o)return toast(`“${o.name}” chạy ngoài khoảng thời gian mới. Đổi thời gian chiến dịch trước.`);if(alloc(id)>n.budget)return toast(`Ngân sách thấp hơn phần đã phân bổ cho chiến dịch (${tr(alloc(id))}).`);Object.assign(mpl(id),n);close();render();return toast('Đã lưu Master Plan')}
  const pid='m'+(++S.seq),ks=d.getAll('k');S.plans.unshift({id:pid,...n,st:'draft'});ks.forEach(q=>S.camps.unshift({id:'c'+(++S.seq),kind:q,plan:pid,name:`${KD[q][1]}: ${n.name}`,desc:'',aud:'hs12',from:n.from,to:n.to,target:Math.max(1,Math.round(n.target/ks.length)),budget:q==='ads'?n.budget:0,...(q==='cast'?{target2:Math.max(1,Math.round(n.target/ks.length/10))}:{}),on:false,owner:n.owner,ch:[]}));U.pl=pid;go('plan');toast(`Đã tạo Master Plan${ks.length?` và ${ks.length} chiến dịch`:''}`)}
 if(k==='cedit'){const c=camp(id),n={kind:c.kind,name:g('name'),plan:g('plan'),from:g('from'),to:g('to'),target:+g('target'),...(c.kind==='cast'?{target2:+g('target2')}:{}),desc:g('desc'),owner:g('owner'),budget:c.kind==='ads'?+g('budget'):0},x=cErr(n,id);if(x)return toast(x);if(c.kind==='ads'&&n.budget<spentOf(id))return toast(`Đã chi ${tr(spentOf(id))}, ngân sách không được thấp hơn.`);Object.assign(c,n);close();render();toast('Đã lưu chiến dịch')}});
Object.assign(A,{
 plan(d){U.pl=d.id;go('plan')},plnew(){U.dlg=['pled',''];drawDlg()},pledit(d){U.dlg=['pled',d.id];drawDlg()},
 plst(d){const p=mpl(d.id);p.st=d.s;render();toast(d.s==='on'?`“${p.name}” đã bắt đầu. Các chiến dịch được kích hoạt sẽ chạy theo lịch.`:'Đã tạm dừng. Mọi chiến dịch bên trong dừng theo.')},
 ck(d){U.cf.kind=d.k;render()},cedit(d){U.dlg=['cedit',d.id];drawDlg()},
 toggle(d){const c=camp(d.id);c.on=!c.on;if(c.on)c.ran=true;render();toast(!c.on?'Đã tạm dừng chiến dịch':isOn(c)?'Đã kích hoạt chiến dịch':'Đã kích hoạt. Chiến dịch sẽ chạy khi Master Plan bắt đầu thực hiện.')}
});
/* ----- Chi tiết chiến dịch theo loại ----- */
const leadForm=c=>`<section class="panel"><h2>Điền thử form</h2><p class="sm mute" style="margin-bottom:14px">${U.ptid?`Tính cho QR: ${esc(S.pts.find(p=>p.id===U.ptid).name)}`:'Form hoạt động trong bản mẫu: gửi thử, lead hiện ngay trong mục Lead thu được.'}</p><form data-f="lead"><label class="f">Họ và tên<input type="text" name="name" required></label><label class="f">Số điện thoại<input type="tel" name="phone" required pattern="[0-9 ]{9,13}" title="9 đến 11 chữ số"></label><label class="f">Email (không bắt buộc)<input type="email" name="email"></label><label class="f">Ngành quan tâm (không bắt buộc)<select name="prog">${opts(PG,'','Chưa chọn')}</select></label><label class="f">Câu hỏi hoặc góp ý (không bắt buộc)<textarea name="msg" rows="2" maxlength="500"></textarea></label><label class="ck"><input type="checkbox" name="con" required><span>Tôi đồng ý để ${UNI} xử lý thông tin này nhằm tư vấn tuyển sinh.</span></label><label class="ck"><input type="checkbox" name="mkt"><span>Tôi muốn nhận thêm tin tuyển sinh, có thể hủy bất cứ lúc nào.</span></label><button class="btn p">Gửi đăng ký</button></form></section>`;
const resBox=c=>{const L=leadsOf(c.id);return`<section class="panel"><h2>Kết quả</h2>${prog(c)}${c.kind==='cast'?'':`<h3 class="mt">Phản hồi từ CRM</h3><dl class="mts">${STG.map((s,i)=>`<dt>${s}</dt><dd>${L.filter(l=>l.crm&&l.stage===i).length} lead</dd>`).join('')}</dl>`}</section>`};
const socialB=c=>{const ps=S.posts.filter(p=>p.camp===c.id).sort((a,b)=>a.at.localeCompare(b.at)),cs=S.contents.filter(x=>inCamp(x,c.id));return`<div class="g2"><div><section class="panel"><h2>Bài đăng</h2><div class="tw"><table><thead><tr><th class="n">STT</th><th>Thời gian</th><th>Kênh</th><th>Loại bài</th><th>Nội dung</th><th>Trạng thái</th><th class="n">Lead</th></tr></thead><tbody>${ps.map((p,i)=>`<tr><td class="n">${i+1}</td><td style="white-space:nowrap">${fdt(p.at)}</td><td>${chb(p.ch)}</td><td style="white-space:nowrap">${fmL(p)}</td><td><button class="link" data-a="post" data-id="${p.id}">${esc(con(p.content).title)}</button>${attT(p)}</td><td>${tag(...PT[pst(p)])}</td><td class="n">${S.leads.filter(l=>l.post===p.id).length||'–'}</td></tr>`).join('')||'<tr><td colspan="7" class="mute">Chưa có bài nào. Vào Kho nội dung, chọn nội dung đã duyệt rồi xếp lịch.</td></tr>'}</tbody></table></div></section><section class="panel mt"><h2>Nội dung của chiến dịch</h2>${cs.map(x=>`<div class="row sp" style="padding:8px 0;border-bottom:1px solid #E8EAF0"><button class="link" data-a="open" data-id="${x.id}">${esc(x.title)}</button><span class="row"><span class="sm mute">${TY[x.type]}</span>${tag(...ST[stOf(x)])}</span></div>`).join('')||'<p class="mute">Chưa có nội dung.</p>'}</section></div><div>${resBox(c)}</div></div>`};
const CTA={social:['pick','','Chọn nội dung để đăng'],ads:['adnew','','Tạo quảng cáo'],cast:['castnew','','Soạn thông báo'],lead:['ptnew','','Tạo QR']};
V.camp=()=>{const c=camp(U.camp),p=mpl(c.plan),t=CTA[c.kind];return`<button class="back" data-a="plan" data-id="${p.id}">${ico('arrow-left')}${esc(p.name)}</button>`+head(esc(c.name)+` ${pill(cSt(c))}`,`${KD[c.kind][1]} ${inf(c.kind)} ${c.kind==='cast'&&c.tep?'':AU[c.aud]+', '}từ ${fd(c.from)} đến ${fd(c.to)}. Phụ trách: ${esc(c.owner)}.`,`<button class="btn" data-a="cedit" data-id="${c.id}">${ico('pencil')}Chỉnh sửa</button><button class="btn" data-a="toggle" data-id="${c.id}">${c.on?'Tạm dừng':'Kích hoạt'}</button>${c.kind==='lead'?`<button class="btn" data-a="imp" data-camp="${c.id}">Nhập danh sách CSV</button>`:''}<button class="btn p" data-a="${t[0]}" data-v="${t[1]}" data-camp="${c.id}">${t[2]}</button>`)+`${isOn(c)?'':`<p class="note" style="margin-bottom:18px">${c.on?'Chiến dịch đang chờ Master Plan bắt đầu thực hiện.':`${isDr(c)?'Chiến dịch đang là bản nháp.':'Chiến dịch đang tạm dừng.'} Kích hoạt để chạy theo lịch.`}</p>`}${c.desc?`<p class="cds">${esc(c.desc)}</p>`:''}<!--tab-->${c.kind==='social'?socialB(c):c.kind==='ads'?adsB(c):c.kind==='cast'?castB(c):`<div class="g2"><div>${schT(c)}${ptsB(c)}</div><div>${resBox(c)}<div class="mt">${leadForm(c)}</div></div></div>`}`};

const wzRev=w=>`<dl><dt>Loại</dt><dd>${KD[w.kind][1]}</dd><dt>Master Plan</dt><dd>${esc(mpl(w.plan).name)}</dd><dt>Tên</dt><dd>${esc(w.name)}</dd><dt>Mô tả</dt><dd style="white-space:pre-line">${esc(w.desc.trim())||'<span class="mute">Chưa có</span>'}</dd><dt>Thời gian</dt><dd>${fd(w.from)} đến ${fd(w.to)}</dd>${w.kind==='cast'?'':`<dt>Đối tượng</dt><dd>${AU[w.aud]}</dd>`}<dt>Phụ trách</dt><dd>${esc(w.owner)}</dd><dt>${TGL[w.kind]}</dt><dd>${nf(+w.target)}</dd>${w.kind==='cast'?`<dt>${TG2}</dt><dd>${nf(+w.target2)}</dd>`:''}${w.kind==='ads'?`<dt>Ngân sách</dt><dd>${tr(+w.budget)}</dd>`:''}</dl>`;
const fitP=w=>{const p=mpl(w.plan);if(!p)return;const t=day(addD(S.now,1));w.from=p.from>t?p.from:t>p.to?p.to:t;const z=day(addD(w.from,30));w.to=z<p.to?z:p.to;w.owner=p.owner};

/* ===== Ô ngày dd/mm/yyyy và ô tiền có dấu phẩy ===== */
const toDt=(v,t)=>v?fd(v)+(t?' '+ft(v):''):'';
function frDt(s,t){const m=s.trim().match(t?/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/:/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(!m)return null;const[,d,o,y,h='0',i='0']=m,x=new Date(+y,o-1,+d,+h,+i);return x.getFullYear()===+y&&x.getMonth()===o-1&&x.getDate()===+d&&x.getHours()===+h&&x.getMinutes()===+i?`${y}-${p2(o)}-${p2(d)}${t?`T${p2(h)}:${p2(i)}`:''}`:null}
const fire=(n,e)=>n.dispatchEvent(new Event(e,{bubbles:true}));
const isMoney=n=>n.type==='number'&&(n.name==='budget'||n.dataset.k==='budget'||n.dataset.k==='max');
function enh(n){if(n.dataset.ok)return;const dt=n.type==='date'||n.type==='datetime-local',t=n.type==='datetime-local';if(!dt&&!isMoney(n))return;n.dataset.ok='1';
 const w=document.createElement('span'),x=document.createElement('input');w.className='dw'+(dt?'':' mw')+(n.classList.contains('in')?' sml':'')+(t?' tm2':'');x.type='text';x.className='dx';x.autocomplete='off';x.disabled=n.disabled;x.inputMode='numeric';
 const al=n.getAttribute('aria-label');if(al)x.setAttribute('aria-label',al);n.before(w);w.append(x);n.tabIndex=-1;n.setAttribute('aria-hidden','true');
 if(dt){x.placeholder=t?'dd/mm/yyyy hh:mm':'dd/mm/yyyy';x.maxLength=t?16:10;const b=document.createElement('button');b.type='button';b.className='dbn';b.disabled=n.disabled;b.setAttribute('aria-label','Mở lịch chọn ngày');b.innerHTML=ico('calendar-days');w.append(b,n);const sy=()=>{x.value=toDt(n.value,t);x.classList.remove('err')};sy();
  x.addEventListener('input',e=>{e.stopPropagation();if(e.inputType?.startsWith('insert')){const d=x.value.replace(/\D/g,'').slice(0,t?12:8);let o=d.slice(0,2);if(d.length>=2)o+='/'+d.slice(2,4);if(d.length>=4)o+='/'+d.slice(4,8);if(t&&d.length>=8)o+=' '+d.slice(8,10);if(t&&d.length>=10)o+=':'+d.slice(10,12);if(x.selectionStart===x.value.length)x.value=o}});
  x.addEventListener('change',e=>{e.stopPropagation();if(!x.value.trim()&&!n.required){n.value='';fire(n,'input');return fire(n,'change')}const v=frDt(x.value,t);if(!v){x.classList.add('err');return toast(`Nhập ngày theo dạng ${x.placeholder}, ví dụ ${t?'17/01/2027 08:00':'17/01/2027'}.`)}x.classList.remove('err');x.value=toDt(v,t);n.value=v;fire(n,'input');fire(n,'change')});
  b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();try{n.showPicker()}catch(_){x.focus()}});n.addEventListener('input',sy);
 }else{const sy=()=>{x.value=n.value===''?'':nf(+n.value)};w.append(n);sy();
  x.addEventListener('input',e=>{e.stopPropagation();const r=x.value.length-x.selectionEnd,d=x.value.replace(/\D/g,'').slice(0,12);x.value=d?nf(+d):'';const q=Math.max(0,x.value.length-r);x.setSelectionRange(q,q);n.value=d;fire(n,'input')});
  x.addEventListener('change',e=>{e.stopPropagation();fire(n,'change')});n.addEventListener('input',()=>{if(document.activeElement!==x)sy()})}}
const enhAll=r=>{if(r.nodeType===1){if(r.matches('input'))enh(r);r.querySelectorAll('input[type=date],input[type=datetime-local],input[type=number]').forEach(enh)}};
new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(enhAll))).observe(document.body,{childList:true,subtree:true});
/* Không cho gửi form khi ô ngày đang sai định dạng */
document.addEventListener('submit',e=>{const b=e.target.querySelector('.dx.err');if(b){e.preventDefault();e.stopImmediatePropagation();b.focus();toast('Có ô ngày chưa đúng định dạng.')}},true);

/* ===== Giải thích loại chiến dịch ===== */
const KX={social:'Organic Social\nĐăng bài tự nhiên lên Facebook, Instagram, TikTok, YouTube, Zalo OA, LinkedIn của trường, không trả phí.\n\nDùng khi: xây dựng hình ảnh, giữ tương tác thường xuyên.\nĐo bằng: lượt xem, tương tác, lead từ link trong bài.',ads:'Paid Media\nQuảng cáo trả phí trên Facebook, Instagram, TikTok, Google, Zalo.\n\nDùng khi: cần tiếp cận nhanh người chưa biết đến trường.\nĐo bằng: chi phí đã chi, lead, chi phí mỗi lead.',cast:'Direct Marketing\nGửi email, Zalo, SMS trực tiếp tới một tệp đối tượng đã có trong CRM và đã đồng ý nhận tin.\n\nDùng khi: mời sự kiện, nhắc hồ sơ, giới thiệu chương trình.\nĐo bằng: lượt gửi, đã xem, đã phản hồi.',lead:'Web & Event\nThu thông tin người quan tâm qua landing page, form trên website và mã QR tại sự kiện, hội chợ, trường THPT.\n\nDùng khi: có điểm tiếp xúc trực tiếp hoặc lượt truy cập website.\nĐo bằng: lượt mở, tỉ lệ điền form, lead.'};
const inf=k=>`<span class="inf" role="img" data-tip="${esc(KX[k])}" aria-label="${esc(KX[k])}">${ico('info')}</span>`;
document.addEventListener('click',e=>{const i=e.target.closest?.('.inf');if(i){e.preventDefault();e.stopImmediatePropagation();tipOn(i);tipAt(i)}},true);

/* ===== Danh sách lead trong Master Plan và Chiến dịch ===== */
const tabs=(a,n)=>`<div class="types" role="tablist">${[['main',a],['leads',`Danh sách lead <b class="tn">${n}</b>`]].map(([k,t])=>`<button role="tab" aria-selected="${U.tab===k}" data-a="tab" data-k="${k}">${t}</button>`).join('')}</div>`;
const tabList=()=>{const all=U.view==='plan'?S.leads.filter(l=>camp(l.camp).plan===U.pl):leadsOf(U.camp),q=U.tq.trim().toLowerCase();return all.filter(l=>(!U.ts||l.src===U.ts)&&(!U.tf||srcKey(l)===U.tf)&&(!U.tsn||lsK(l)===U.tsn)&&(socQ(l).includes(q)||l.name.toLowerCase().includes(q)||l.phone.includes(q)||(l.email||'').includes(q))).sort((a,b)=>b.at.localeCompare(a.at))};
const leadTab=()=>{const x=tabList(),pl=U.view==='plan',c=!pl&&camp(U.camp);return`<div class="lbar"><label class="srch">${ico('search')}<input type="search" placeholder="Tên, điện thoại, email" aria-label="Tìm lead" data-i="tq" value="${esc(U.tq)}"></label>${leadFl(pl)}<select class="in" aria-label="Cảm xúc" data-i="tsn">${opts(SNO,U.tsn,'Mọi cảm xúc')}</select><span class="sm mute">${nf(x.length)} lead, ${nf(x.filter(l=>!l.crm).length)} chưa chuyển được sang CRM</span><span class="gap"></span><button class="btn" data-a="csvt"${x.length?'':' disabled'}>Tải CSV</button></div>${ldTbl(x,[U.view,U.pl,U.camp,U.tq,U.ts,U.tf,U.tsn].join('|'),U.tq||U.ts||U.tf||U.tsn?'Không có lead khớp bộ lọc.':'Chưa có lead nào.',pl)}`};
Object.assign(U,{tab:'main',tq:'',ts:'',tf:'',tsn:''});
I.tq=v=>{U.tq=v;render()};
A.tab=d=>{U.tab=d.k;U.more=0;render()};
A.csvt=()=>csvOut(tabList());
const wrapTab=(fn,lbl,cnt)=>()=>{const h=fn(),m='<!--tab-->',i=h.indexOf(m);if(U.view==='camp'&&camp(U.camp).kind==='cast')return h;return h.slice(0,i)+tabs(lbl,cnt())+(U.tab==='leads'?leadTab():h.slice(i+m.length))};
V.plan=wrapTab(V.plan,'Tổng quan',()=>pLeads(U.pl));V.camp=wrapTab(V.camp,'Chi tiết',()=>leadsOf(U.camp).length);

/* ===== Xóa khi còn là bản nháp ===== */
const delWhy={
 content:id=>{const u=Object.values(usesOf(con(id)));return u.length?'Đang được dùng trong chiến dịch':''},
 camp:id=>leadsOf(id).length?'Đã có lead':S.posts.some(p=>p.camp===id&&p.status==='published')?'Đã có bài đăng':spentOf(id)?'Đã chi quảng cáo':S.casts.some(k=>k.camp===id&&k.m)?'Đã gửi thông báo':'',
 plan:id=>{const c=campsOf(id);return c.some(x=>!isDr(x))?'Có chiến dịch đã từng chạy':c.some(x=>delWhy.camp(x.id))?'Có chiến dịch đã phát sinh dữ liệu':''}};
const delMi=(k,id)=>{const w=delWhy[k](id);return'<hr>'+(w?`<button role="menuitem" class="off" data-a="delno" data-w="${w}">${ico('trash-2')}<span>Xóa<small>${w}</small></span></button>`:mi('del',id,'trash-2','Xóa','r',`data-t="${k}"`))};
A.delno=d=>toast(`Chưa xóa được: ${d.w.toLowerCase()}.`);
A.del=d=>{U.dlg=['del',d.id,d.t];drawDlg()};
G.del=id=>{const k=U.dlg[2],x=k==='content'?con(id).title:k==='camp'?camp(id).name:mpl(id).name,n=k==='plan'?campsOf(id).length:0,w=k==='camp'?S.posts.filter(p=>p.camp===id).length+S.ads.filter(a=>a.camp===id).length+S.casts.filter(a=>a.camp===id).length+S.pts.filter(a=>a.camp===id).length:0;
 return dh(`Xóa ${{content:'nội dung',camp:'chiến dịch',plan:'Master Plan'}[k]}`)+`<div class="db"><p>Xóa <b>${esc(x)}</b>? Không thể khôi phục sau khi xóa.</p>${n?`<p class="note bad mts">${n} chiến dịch bản nháp bên trong cũng bị xóa.</p>`:''}${w?`<p class="note bad mts">${w} mục đã lập bên trong cũng bị xóa.</p>`:''}</div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn dng" data-a="delok" data-id="${id}" data-t="${k}">Xóa</button></div>`};
function rmCamp(id){for(const k of['posts','ads','casts','pts'])S[k]=S[k].filter(x=>x.camp!==id);S.contents.forEach(c=>{if(c.camp===id)c.camp=''});S.camps=S.camps.filter(c=>c.id!==id)}
A.delok=d=>{const k=d.t,id=d.id;if(delWhy[k](id))return toast('Mục này vừa phát sinh dữ liệu nên không xóa được.');let n;if(k==='content'){n=con(id).title;S.contents=S.contents.filter(c=>c.id!==id);if(U.st.cur?.id===id)U.st.cur=null}else if(k==='camp'){n=camp(id).name;rmCamp(id)}else{n=mpl(id).name;campsOf(id).forEach(c=>rmCamp(c.id));S.plans=S.plans.filter(p=>p.id!==id);if(U.cf.plan===id)U.cf.plan=''}
 go(k==='content'?'library':k==='plan'?'plans':U.view==='plan'?'plan':'camps');toast(`Đã xóa “${n}”`)};
const norm1=norm;norm=function(){norm1();S.camps.forEach(c=>{if(c.ran===undefined)c.ran=!!c.on})};

function csvOut(list){const q=s=>`"${String(s).replace(/^[=+\-@]/,"'$&").replace(/"/g,'""')}"`;dl('lead.csv','\ufeff'+[['Mã','Họ tên','Điện thoại','Email','Tài khoản social','Số phản hồi','Phản hồi gần nhất','Cảm xúc','Ngành','Chiến dịch','Nguồn','Đến từ','Đã chuyển CRM','Đồng ý xử lý','Đồng ý nhận tin','Ngày tạo'],...list.map(l=>[l.id,l.name,l.phone,l.email||'',l.soc.map(x=>`${SOC[x.ch]}: ${x.n}`).join('; '),l.fb.length,l.fb[0]?.t||'',l.fb[0]?SN[l.fb[0].s][0]:'',pgn(l.prog),camp(l.camp).name,l.src,lsrc(l)[1],l.crm?'Có':'Chưa',l.consent?'Có':'Chưa',l.mkt?'Có':'Không',fdt(l.at)])].map(r=>r.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
/* ===== Ô tìm người phụ trách ===== */
Object.assign(PPL,{'Võ Hoàng Long':['hoanglong@gdu.example','#2563EB'],'Huỳnh Mỹ Duyên':['myduyen@gdu.example','#D6336C'],'Bùi Thanh Tùng':['thanhtung@gdu.example','#0F766E'],'Đặng Khánh Linh':['khanhlinh@gdu.example','#BE5504'],'Phan Nhật Minh':['nhatminh@gdu.example','#15803D'],'Ngô Bảo Trân':['baotran@gdu.example','#7C3AED']});
const STAFF=Object.keys(PPL).filter(n=>n!=='Bạn').sort((a,b)=>a.split(' ').pop().localeCompare(b.split(' ').pop(),'vi'));
const staffO=v=>opts(Object.fromEntries((STAFF.includes(v)||!v?STAFF:[v,...STAFF]).map(n=>[n,n])),v);
const flat=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
let ppN=0;
function ppl(n){if(n.dataset.ok)return;n.dataset.ok='1';const id='pp'+(++ppN),w=document.createElement('span');w.className='ppw';n.before(w);w.innerHTML=`<span class="pav"></span><input type="text" class="ppx" role="combobox" aria-expanded="false" aria-controls="${id}" aria-autocomplete="list" autocomplete="off" placeholder="Tìm theo tên hoặc email"><span class="pem"></span><div class="ppl" id="${id}" role="listbox" popover="manual"></div>`;w.append(n);n.tabIndex=-1;n.setAttribute('aria-hidden','true');
 const x=$('.ppx',w),l=$('.ppl',w),av=v=>`<i class="who" style="background:${PPL[v]?.[1]||'#5A5E70'}">${esc(v.split(' ').slice(-2).map(q=>q[0]).join(''))}</i>`;let at=0,cur=[];
 const show=()=>{const v=n.value;x.value=v;$('.pav',w).innerHTML=v?av(v):'';$('.pem',w).textContent=PPL[v]?.[0]||''};
 const hide=()=>{if(l.matches(':popover-open'))l.hidePopover();x.setAttribute('aria-expanded','false');w.classList.remove('op')};
 const draw=q=>{const k=flat(q.trim());cur=STAFF.filter(s=>!k||flat(s).includes(k)||PPL[s][0].includes(k));at=Math.max(0,q?0:cur.indexOf(n.value));l.innerHTML=cur.map((s,i)=>`<div role="option" id="${id}_${i}" data-n="${esc(s)}" aria-selected="${s===n.value}" class="${i===at?'at':''}">${av(s)}<span><b>${esc(s)}</b><small>${esc(PPL[s][0])}</small></span></div>`).join('')||'<p class="mute sm">Không tìm thấy người phù hợp.</p>';mark()};
 const mark=()=>{[...l.querySelectorAll('[role=option]')].forEach((o,i)=>{o.classList.toggle('at',i===at);if(i===at)o.scrollIntoView({block:'nearest'})});x.setAttribute('aria-activedescendant',cur.length?`${id}_${at}`:'')};
 const pos=()=>{const r=w.getBoundingClientRect();l.style.width=r.width+'px';l.style.left=r.left+'px';const h=l.offsetHeight;l.style.top=(r.bottom+6+h>innerHeight-8&&r.top-h-6>8?r.top-h-6:r.bottom+6)+'px'};
 const open=q=>{w.classList.add('op');if(!l.matches(':popover-open'))l.showPopover();x.setAttribute('aria-expanded','true');draw(q);pos()};
 const pickP=s=>{n.value=s;hide();show();fire(n,'input');fire(n,'change')};show();
 x.addEventListener('focus',()=>{x.select();open('')});x.addEventListener('click',()=>{if(!l.matches(':popover-open')){x.select();open('')}});
 x.addEventListener('input',e=>{e.stopPropagation();open(x.value)});x.addEventListener('change',e=>e.stopPropagation());
 x.addEventListener('blur',()=>{hide();show()});
 x.addEventListener('keydown',e=>{const op=l.matches(':popover-open');if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!op)return open('');if(cur.length){at=(at+(e.key==='ArrowDown'?1:-1)+cur.length)%cur.length;mark()}}else if(e.key==='Enter'){if(op){e.preventDefault();if(cur[at])pickP(cur[at])}}else if(e.key==='Escape'&&op){e.preventDefault();e.stopPropagation();hide();show()}});
 l.addEventListener('mousedown',e=>{e.preventDefault();const o=e.target.closest('[role=option]');if(o)pickP(o.dataset.n)});
 l.addEventListener('click',e=>{e.preventDefault();e.stopPropagation()});addEventListener('scroll',e=>{if(w.isConnected&&w.classList.contains('op')&&e.target!==l)pos()},true)}
new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(r=>{if(r.nodeType===1){if(r.matches('select[data-pp]'))ppl(r);r.querySelectorAll('select[data-pp]').forEach(ppl)}}))).observe(document.body,{childList:true,subtree:true});

/* ===== Tệp đối tượng: lọc từ CRM hoặc nhập danh sách ngoài ===== */
const R00=()=>({g:[],prog:[],prov:[],st:[],act:0}),isImp=a=>a.src==='import';
const audCamps=a=>[...new Set([...S.casts,...S.ads].filter(k=>k.aud===a.id).map(k=>k.camp))].map(camp);
const audNote=a=>isImp(a)?`Nhập từ danh sách ngoài, ${fd(a.at)}`:ruleText(a.rule);
/* Đọc danh sách dán vào: tên, điện thoại, email theo thứ tự bất kỳ */
function parseL(t){const out=[],seen=new Set(),r={bad:0,dup:0,over:0};t.replace(/^\ufeff/,'').split(/\r?\n/).filter(x=>x.trim()).forEach((ln,i)=>{const c=ln.split(/[\t;,]/).map(x=>x.trim().replace(/^"|"$/g,'')),em=(c.find(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))||'').toLowerCase(),pr=c.map(x=>x.replace(/[\s.\-()]/g,'').replace(/^\+?84(?=\d{9}$)/,'0')).find(x=>/^0\d{9}$/.test(x))||'',nm=c.find(x=>x&&!x.includes('@')&&!/\d{6}/.test(x.replace(/\D/g,'')))||'';
  if(!em&&!pr){if(i||!/tên|name|email|điện thoại|phone/i.test(ln))r.bad++;return}
  if(pr&&seen.has(pr)||em&&seen.has(em)){r.dup++;return}if(pr)seen.add(pr);if(em)seen.add(em);if(out.length>=5000){r.over++;return}out.push({name:nm||'Chưa có tên',ph:pr.replace(/(\d{4})(\d{3})(\d{3})/,'$1 $2 $3'),em})});return{out,...r}}
const toC=(o,i,k,m)=>({id:`${k}_${i}`,g:'',prog:'',prov:'',st:0,act:0,con:true,mkt:m,email:!!o.em,zalo:false,phone:!!o.ph,dnc:false,rec:0,...o});
const impBox=()=>{const a=U.ad,r=parseL(a.txt||'');return`<span>Hợp lệ</span><b>${nf(r.out.length)}</b><span class="sm">người, ${nf(r.out.filter(x=>x.ph).length)} có điện thoại, ${nf(r.out.filter(x=>x.em).length)} có email</span>${r.dup||r.bad||r.over?`<ul class="note mts">${r.dup?`<li>Bỏ ${r.dup} dòng trùng</li>`:''}${r.bad?`<li>Bỏ ${r.bad} dòng thiếu điện thoại và email hợp lệ</li>`:''}${r.over?`<li>Vượt giới hạn 5,000 người, bỏ ${nf(r.over)} dòng cuối</li>`:''}</ul>`:''}${r.out.length?`<h3 class="mt">Xem trước</h3><ul class="pvr">${r.out.slice(0,5).map(x=>`<li><b>${esc(x.name)}</b><small>${esc([x.ph,x.em].filter(Boolean).join(', '))}</small></li>`).join('')}</ul>${r.out.length>5?`<p class="sm mute">và ${nf(r.out.length-5)} người khác</p>`:''}`:'<p class="sm mute mts">Chọn file hoặc dán danh sách để xem trước.</p>'}`};
const aud0=G.aud;
G.aud=()=>{const a=U.ad,im=isImp(a),sg=a.id?'':`<h3 class="oh">Nguồn</h3><div class="ops" style="margin-bottom:18px">${[['crm','Lọc từ lead trong CRM','Chọn điều kiện, tệp tự cập nhật theo CRM'],['import','Nhập danh sách bên ngoài','Từ file CSV hoặc dán từ Excel']].map(([k,t,s])=>`<button data-a="audsrc" data-k="${k}" aria-pressed="${(im?'import':'crm')===k}"><b>${t}</b><small>${s}</small></button>`).join('')}</div>`;
 if(!im)return aud0().replace('<div class="db">','<div class="db">'+sg);
 const nm=`<label class="f">Tên tệp<input type="text" data-i="audn" value="${esc(a.name)}" placeholder="Ví dụ: Danh sách hội chợ việc làm tháng 12"></label><label class="f">Mô tả <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="2" maxlength="500" data-i="audd" placeholder="Ví dụ: Phiếu thu tại gian tư vấn của trường">${esc(a.desc||'')}</textarea></label>`;
 return dh('Tạo tệp đối tượng')+`<div class="db">${sg}${nm}<div class="edit"><div><label class="f upl">Chọn file CSV<input type="file" accept=".csv,.txt,text/csv" data-i="audf"></label><label class="f">Hoặc dán danh sách: họ tên, điện thoại, email<textarea rows="8" data-i="audt" placeholder="Trần Gia Hân, 0900 003 101, giahan@vidu.example">${esc(a.txt||'')}</textarea></label><label class="ck"><input type="checkbox" data-i="audc" data-k="ok" ${a.ok?'checked':''}><span>Những người này đã đồng ý để trường xử lý thông tin, và trường lưu được bằng chứng đồng ý. (bắt buộc)</span></label><label class="ck"><input type="checkbox" data-i="audc" data-k="mk" ${a.mk?'checked':''}><span>Họ cũng đồng ý nhận tin quảng cáo. Nếu không chọn, tệp chỉ dùng được cho thông báo dịch vụ.</span></label></div><div class="sumbox" id="imps">${impBox()}</div></div></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="audsave">Lưu tệp</button></div>`};
I.audt=v=>{U.ad.txt=v;const b=$('#imps');if(b)b.innerHTML=impBox()};
I.audc=(v,d,e)=>{U.ad[d.k]=e.checked};
I.audf=(v,d,e)=>{const f=e.files&&e.files[0];if(f)f.text().then(t=>{if(/\u0000|^PK/.test(t.slice(0,200)))return toast('File này là Excel. Lưu lại dạng CSV hoặc copy các ô rồi dán vào bên dưới.');$('[data-i=audt]').value=t;I.audt(t)})};
const save0=A.audsave;
Object.assign(A,{
 audnew(){U.ad={name:'',src:'crm',rule:R00()};U.dlg=['aud'];drawDlg()},audsrc(d){U.ad.src=d.k;drawDlg()},
 audsave(){const a=U.ad;if(!isImp(a))return save0();if(!a.name.trim())return toast('Nhập tên tệp trước khi lưu.');if(a.id){Object.assign(audOf(a.id),{name:a.name.trim(),desc:(a.desc||'').trim()});close();render();return toast('Đã lưu tệp')}const r=parseL(a.txt||'');if(!r.out.length)return toast('Chưa có dòng hợp lệ. Mỗi dòng cần có số điện thoại hoặc email.');if(!a.ok)return toast('Cần xác nhận những người này đã đồng ý để trường xử lý thông tin.');S.auds.unshift({id:'a'+(++S.seq),name:a.name.trim(),desc:(a.desc||'').trim(),src:'import',rule:R00(),list:r.out,mk:!!a.mk,at:S.now});close();render();toast(`Đã tạo tệp “${a.name.trim()}”, ${nf(r.out.length)} người`)}
});
/* ===== Lọc trạng thái Master Plan ===== */
U.ps='';A.psf=d=>{U.ps=d.k;render()};
const plSeg=()=>`<div class="lbar"><div class="seg" role="group" aria-label="Trạng thái">${['','Đang thực hiện','Sắp bắt đầu','Tạm dừng','Bản nháp','Đã kết thúc'].map(k=>`<button data-a="psf" data-k="${k}" aria-pressed="${U.ps===k}">${k||'Tất cả'}<b>${k?S.plans.filter(p=>pSt(p)[0]===k).length:S.plans.length}</b></button>`).join('')}</div></div>`;
/* ===== Phân trang dùng chung ===== */
U.pz=20;
function pgOf(list,key){if(U.pk!==key){U.pk=key;U.pn=1}const n=Math.max(1,Math.ceil(list.length/U.pz));U.pn=Math.min(U.pn||1,n);const s=(U.pn-1)*U.pz;return{rows:list.slice(s,s+U.pz),s,n,total:list.length}}
const pager=(p,w='lead')=>{if(!p.total)return'';const c=U.pn,set=[...new Set([1,c-1,c,c+1,p.n])].filter(x=>x>0&&x<=p.n).sort((a,b)=>a-b);let last=0;const bs=set.map(x=>{const g=x-last>1?'<span class="mute">…</span>':'';last=x;return g+`<button data-a="pg" data-n="${x}"${x===c?' aria-current="page"':''} aria-label="Trang ${x}">${x}</button>`}).join('');return`<div class="pgr"><span class="sm mute">${nf(p.s+1)}–${nf(p.s+p.rows.length)} trong ${nf(p.total)} ${w}</span><span class="gap"></span><label class="sm mute">Mỗi trang <select class="in" data-i="pz" aria-label="Số dòng mỗi trang">${opts({10:'10',20:'20',50:'50',100:'100'},U.pz)}</select></label><nav aria-label="Phân trang"><button data-a="pg" data-n="${c-1}" aria-label="Trang trước"${c<2?' disabled':''}>${ico('chevron-left')}</button>${bs}<button data-a="pg" data-n="${c+1}" aria-label="Trang sau"${c>=p.n?' disabled':''}>${ico('chevron-right')}</button></nav></div>`};
A.pg=d=>{U.pn=+d.n;render();const t=$('.pgt');if(t&&t.getBoundingClientRect().top<0)t.scrollIntoView({block:'start'})};
I.pz=v=>{U.pz=+v;U.pn=1;render()};

/* ===== Email của lead mẫu ===== */
const mailN=n=>flat(n).replace(/[^a-z ]/g,'').split(' ').slice(-2).join('');
const mkMail=l=>{const n=+String(l.id).replace(/\D/g,'')||0;return n%6===0?'':`${mailN(l.name)}${n}@vidu.example`};
const norm2=norm;norm=function(){norm2();S.leads.forEach(l=>{if(l.email===undefined)l.email=mkMail(l)})};

/* ===== Bảng lead ===== */
const srcGo=l=>{const a=l.ad&&S.ads.find(x=>x.id===l.ad),t=l.pt&&S.pts.find(x=>x.id===l.pt),p=post(l.post);return a?`data-a="page" data-ad="${a.id}"`:t?`data-a="pt" data-id="${t.id}"`:p?`data-a="page" data-post="${p.id}"`:''};
const srcBtn=l=>{const s=lsrc(l),g=srcGo(l),x=`${s[0]}<span>${esc(s[1])}</span>`;return g?`<button class="srcb" ${g}>${x}</button>`:`<span class="srcb">${x}</span>`};
const ldTbl=(x,key,none,cp)=>{const p=pgOf(x,'L'+key);return`<div class="panel lpn pgt"><div class="tw"><table class="ltb ltl ldt"><thead><tr><th class="n">STT</th><th>Lead</th><th>Số điện thoại</th><th>Email</th><th>Tài khoản social ${tipI(SCT)}</th><th>Phản hồi của lead</th><th>Nguồn</th><th>Đến từ</th><th>Ngành quan tâm</th><th>Thời gian</th><th>Smart CRM</th></tr></thead><tbody>${p.rows.map((l,i)=>`<tr><td class="n">${p.s+i+1}</td><td><button class="link" data-a="lead" data-id="${l.id}">${esc(l.name)}</button></td><td class="tm">${esc(l.phone)||'<span class="mute">Chưa có</span>'}</td><td class="eml">${esc(l.email).replace('@','<wbr>@')||'<span class="mute">Chưa có</span>'}</td><td>${socC(l)}</td><td>${fbC(l)}</td><td>${l.src}</td><td>${srcBtn(l)}${cp?`<button class="link sm" data-a="camp" data-id="${l.camp}">${esc(camp(l.camp).name)}</button>`:''}</td><td>${pgn(l.prog)}</td><td class="tm">${fd(l.at)}<br>${ft(l.at)}</td><td>${l.crm?tag('Đã chuyển','good')+`<div class="sm mute" style="margin-top:4px">${STG[l.stage]}</div>`:tag(why(l)||'Đang chờ','bad')}</td></tr>`).join('')||`<tr><td colspan="11" class="mute">${none}</td></tr>`}</tbody></table></div>${pager(p)}</div>`};

/* ===== Link bài đã đăng, trang bài viết và chỉ số ===== */
const ACC={fb:['Đại học Gia Định','facebook.com/gdu.example'],ig:['@gdu.example','Tài khoản doanh nghiệp, gắn với trang Facebook'],tt:['@gdu.example','Tài khoản doanh nghiệp'],yt:['Đại học Gia Định','youtube.com/@gdu.example'],zalo:['Đại học Gia Định','OA ID 0000000000000000000'],li:['Đại học Gia Định','linkedin.com/school/gdu-example'],email:['Phòng Tuyển sinh','tuyensinh@gdu.example'],gg:['GDU Tuyển sinh','Mã khách hàng 000-000-0000'],sms:['GDU-DEMO','Brandname, qua nhà cung cấp SMS']};
const pnum=(s,n)=>{let h=7,o='';for(const c of s+'gdu')h=(h*31+c.charCodeAt(0))%2147483647;while(o.length<n){h=(h*48271)%2147483647;o+=h%1e4}return'1'+o.slice(0,n-1)};
const pcode=(s,n)=>{const d=pnum(s,n*2);let o='';for(let i=0;i<n;i++)o+='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[+d.slice(i*2,i*2+2)%56];return o};
const plink=p=>({fb:()=>`https://www.facebook.com/gdu.example/posts/${pnum(p.id,15)}`,ig:()=>`https://www.instagram.com/p/${pcode(p.id,11)}/`,tt:()=>`https://www.tiktok.com/@gdu.example/video/${pnum(p.id,19)}`,yt:()=>`https://www.youtube.com/watch?v=${pcode(p.id,11)}`,zalo:()=>`https://officialaccount.me/d?id=${pcode(p.id,16).toLowerCase()}`,li:()=>`https://www.linkedin.com/feed/update/urn:li:activity:${pnum(p.id,19)}`}[p.ch]?.()||'');
const linkDd=p=>p.status!=='published'?'<span class="mute">Có sau khi bài được đăng</span>':plink(p)?`<button class="link plk" data-a="page" data-post="${p.id}">${esc(plink(p))}</button> <button class="btn s" data-a="cpl" data-id="${p.id}">${ico('copy')}Sao chép</button>`:'<span class="mute">Email không có link công khai</span>';
A.cpl=d=>{const t=plink(post(d.id));navigator.clipboard?navigator.clipboard.writeText(t).then(()=>toast('Đã sao chép link'),()=>toast('Trình duyệt không cho sao chép. Hãy bôi đen link để chép.')):toast('Trình duyệt không cho sao chép. Hãy bôi đen link để chép.')};
const resIc=p=>{const m=p.m,n=S.leads.filter(l=>l.post===p.id).length;return`<h3 class="mt">Kết quả</h3><ul class="rsi">${[['eye','#2563EB',p.ch==='email'?'Lượt mở':'Lượt xem',m.v],['thumbs-up','#4F46E5','Like',m.l],['share-2','#0F766E','Share',m.s],['message-circle','#BE5504','Bình luận',m.c],['mouse-pointer-click','#7C3AED','Bấm form',m.k],['user-plus','#15803D','Lead',n]].filter(x=>x[3]!=null).map(([i,c,t,v])=>`<li style="--c:${c}"><i>${ico(i)}</i><span><b>${nf(v)}</b><small>${t}</small></span></li>`).join('')}</ul>`};
A.page=d=>{const a=d.ad&&S.ads.find(x=>x.id===d.ad);if(a){const f=afOf(a);pvAd(a,{l:FA[a.ch]?.[f]?.[0]||'Quảng cáo',bd:a.budget},FA[a.ch]?.[f]?.[1]||'');U.pv.ad=a.id;return pdraw()}const p=post(d.post);A.prev({id:p.content,ch:p.ch,post:p.id});U.pv.po=p.id;pdraw()};
const prev0=G.prev;
G.prev=()=>{const v=U.pv,h=prev0();if(!v.po&&!v.ad)return h;const a=v.ad&&S.ads.find(x=>x.id===v.ad),p=v.po&&post(v.po),i=h.indexOf('<div class="pvm">'),ch=a?a.ch:p.ch;
 return dh(p?'Bài viết đã đăng':'Quảng cáo',`<div class="row mts">${chb(ch)}<b class="sm">${cn(ch)}</b><span class="sm mute">${esc(p?con(p.content).title:a.name)}</span></div>`)+`<div class="pvl"><div class="pvs">${p?`<div><h3>Link bài viết</h3><p class="sm plt">${esc(plink(p))}</p><button class="btn s mts" data-a="cpl" data-id="${p.id}">${ico('copy')}Sao chép</button></div><dl class="one"><dt>Giờ đăng</dt><dd>${fdt(p.at)}</dd><dt>Chiến dịch</dt><dd>${esc(camp(p.camp).name)}</dd></dl>${p.m?`<div>${resIc(p).replace('class="mt"','')}</div>`:''}`:`<dl class="one"><dt>Chiến dịch</dt><dd>${esc(camp(a.camp).name)}</dd><dt>Loại quảng cáo</dt><dd>${v.only.l}</dd><dt>Nội dung</dt><dd>${aPts(a).map(c=>`${TY[c.type]}: ${esc(c.title)}`).join('<br>')}</dd><dt>Ngân sách mỗi ngày</dt><dd>${tr(a.budget)}</dd><dt>Lead</dt><dd>${S.leads.filter(l=>l.ad===a.id).length}</dd></dl>`}<p class="sm mute">${p?'Trang mô phỏng: bài mẫu chưa đăng thật nên link chưa mở được trên nền tảng.':'Trang mô phỏng nội dung dùng trong quảng cáo.'}</p></div>`+h.slice(i)};

/* ===== Lịch đăng: ngày, tuần, tháng, năm ===== */
const monOf=d=>day(addD(d,-((D(d+'T00:00').getDay()+6)%7)));
U.cv='week';U.cd='2026-12-19';
const castK=k=>`<button class="pc cast ${k.st==='sent'?'published':k.st==='scheduled'?'':'held'}" data-a="cast" data-id="${k.id}"><span class="row">${chb(k.ch)}${ft(k.at)}${k.st==='sent'?' Đã gửi':k.st==='review'?' Chờ duyệt':''}</span>${esc(k.name)}</button>`;
const calMap=()=>{const m={};for(const p of S.posts)(m[day(p.at)]??=[]).push({at:p.at,p});for(const k of S.casts)(m[day(k.at)]??=[]).push({at:k.at,k});for(const d in m)m[d].sort((a,b)=>a.at.localeCompare(b.at));return m};
const bad1=x=>x.p?['failed','held'].includes(pst(x.p)):x.k.st==='fail'||x.k.st==='review';
const mini=x=>{const o=x.p||x.k,t=x.p?con(x.p.content).title:x.k.name,s=x.p?pst(x.p):x.k.st==='sent'?'published':x.k.st==='scheduled'?'':'held';return`<button class="pc mi ${x.k?'cast ':''}${s}" data-a="${x.p?'post':'cast'}" data-id="${o.id}"${x.p&&x.p.status==='scheduled'?' draggable="true"':''} title="${esc(t)}">${chb(o.ch)}<b>${ft(x.at)}</b><span>${esc(t)}</span></button>`};
const calD=()=>{const d=U.cd,l=calMap()[d]||[],hs=l.map(x=>+x.at.slice(11,13)),a=Math.min(7,...hs),b=Math.max(21,...hs);return`<div class="cday">${[...Array(b-a+1)].map((_,i)=>{const h=a+i,s=`${d}T${p2(h)}`,it=l.filter(x=>+x.at.slice(11,13)===h);return`<div class="ses${S.now.startsWith(s)?' now':''}">${p2(h)}:00</div><div class="cell ${s+':59'<S.now?'past':''}" data-drop="${s}:00">${it.map(x=>x.p?pcard(x.p):castK(x.k)).join('')}</div>`}).join('')}</div>`};
const calM=()=>{const m=U.cd.slice(0,7),s=monOf(m+'-01'),mp=calMap(),last=new Date(+m.slice(0,4),+m.slice(5),0).getDate(),n=Math.ceil(((D(m+'-01T00:00').getDay()+6)%7+last)/7)*7;return`<div class="tw"><div class="cmon">${[1,2,3,4,5,6,0].map(w=>`<div class="hd">${WD[w]}</div>`).join('')}${[...Array(n)].map((_,i)=>{const d=day(addD(s,i)),l=mp[d]||[],mx=l.length>3?2:3;return`<div class="cell ${d.slice(0,7)!==m?'oth ':''}${d<day(S.now)?'past':''}" data-drop="${d}"><button class="dn1${d===day(S.now)?' now':''}" data-a="cday" data-d="${d}" aria-label="Xem ngày ${fd(d)}">${+d.slice(8)}</button>${l.slice(0,mx).map(mini).join('')}${l.length>mx?`<button class="mor" data-a="cday" data-d="${d}">+${l.length-mx} mục nữa</button>`:''}</div>`}).join('')}</div></div>`};
const calY=()=>{const y=U.cd.slice(0,4),mp=calMap();return`<div class="cyr">${[...Array(12)].map((_,i)=>{const m=`${y}-${p2(i+1)}`,f=(D(m+'-01T00:00').getDay()+6)%7,last=new Date(+y,i+1,0).getDate();let c=0,e=0;const cells=[...Array(last)].map((_,j)=>{const d=`${m}-${p2(j+1)}`,l=mp[d]||[],er=l.filter(bad1).length;c+=l.length;e+=er;return`<button data-a="cday" data-d="${d}" class="${l.length?'h'+Math.min(3,l.length):''}${er?' er':''}${d===day(S.now)?' now':''}" aria-label="${fd(d)}${l.length?`, ${l.length} mục`:''}"${l.length?` data-tip="${esc(`${fd(d)}: ${l.length} mục${er?`, ${er} cần xử lý`:''}`)}"`:''}>${j+1}</button>`}).join('');return`<section class="panel"><button class="mh" data-a="cmon" data-d="${m}-01"><b>Tháng ${i+1}</b><span>${c?`${c} mục`:'Trống'}${e?`<em>${e} cần xử lý</em>`:''}</span></button><div class="mg">${['T2','T3','T4','T5','T6','T7','CN'].map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat(f)}${cells}</div></section>`}).join('')}</div>`};
V.cal=()=>{const v=U.cv,d=U.cd,w=monOf(d),lb={day:`${WD[D(d+'T00:00').getDay()]}, ${fd(d)}`,week:`${fd(w)} đến ${fd(day(addD(w,6)))}`,month:`Tháng ${d.slice(5,7)}/${d.slice(0,4)}`,year:`Năm ${d.slice(0,4)}`}[v],nm={day:'ngày',week:'tuần',month:'tháng',year:'năm'}[v];
 return head('Lịch đăng',{day:'Kéo bài sang giờ khác để đổi lịch, hoặc bấm vào bài để chỉnh giờ chính xác.',week:'Kéo bài sang buổi khác để đổi lịch, hoặc bấm vào bài để chỉnh giờ chính xác.',month:'Kéo bài sang ngày khác để đổi lịch, giờ đăng giữ nguyên. Bấm vào số ngày để xem chi tiết ngày đó.',year:'Bấm vào một ngày để xem chi tiết, hoặc bấm tên tháng để mở lịch tháng.'}[v])+`<div class="lbar cbar"><div class="seg" role="group" aria-label="Kiểu xem">${[['day','Ngày'],['week','Tuần'],['month','Tháng'],['year','Năm']].map(([k,t])=>`<button data-a="cv" data-k="${k}" aria-pressed="${v===k}">${t}</button>`).join('')}</div><span class="gap"></span><button class="btn" data-a="cnow">Hôm nay</button><button class="btn icx" data-a="cgo" data-n="-1" aria-label="Lùi một ${nm}">${ico('chevron-left')}</button><b class="clb" aria-live="polite">${lb}</b><button class="btn icx" data-a="cgo" data-n="1" aria-label="Tới một ${nm}">${ico('chevron-right')}</button></div>`+{day:calD,week:calW,month:calM,year:calY}[v]()+calLog()};
Object.assign(A,{cv(d){U.cv=d.k;render()},cnow(){U.cd=day(S.now);render()},cday(d){U.cd=d.d;U.cv='day';tipOff();render();scrollTo(0,0)},cmon(d){U.cd=d.d;U.cv='month';render();scrollTo(0,0)},
 cgo(d){const n=+d.n,v=U.cv;if(v==='day'||v==='week')U.cd=day(addD(U.cd,n*(v==='day'?1:7)));else{const y=+U.cd.slice(0,4),m=+U.cd.slice(5,7)-1+n*(v==='month'?1:12),t=new Date(y,m,1),mx=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();U.cd=`${t.getFullYear()}-${p2(t.getMonth()+1)}-${p2(Math.min(mx,+U.cd.slice(8)))}`}render()}});

/* ===== Tệp đối tượng: danh sách, chi tiết, thêm, xóa ===== */
(()=>{const r=rng(321),ho=['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ'],de=['Gia','Minh','Thanh','Ngọc','Bảo','Khánh','Thu','Quốc','Hoài','Anh'],te=['An','Bình','Châu','Duy','Giang','Hân','Khoa','Linh','My','Nam','Phúc','Quỳnh','Thảo','Trang','Tuấn','Vy'];CRM.forEach((c,i)=>{c.name=[pick(ho,r),pick(de,r),pick(te,r)].join(' ');c.ph=c.phone?`0900 1${p2(Math.floor(i/1000))} ${String(i%1000).padStart(3,'0')}`:'';c.em=c.email?`${mailN(c.name)}${i+1}@vidu.example`:''})})();
delWhy.aud=id=>{const n=audCamps(audOf(id)).length;return n?`Đang gắn với ${n} chiến dịch`:''};
const audLk=a=>!!delWhy.aud(a.id);
const audNt=a=>audNote(a)+(a.add?.length||a.rm?.length?`. ${[a.add?.length&&`Thêm tay ${a.add.length}`,a.rm?.length&&`${a.add?.length?'bỏ':'Đã bỏ'} ${a.rm.length}`].filter(Boolean).join(', ')} lead`:'');
V.aud=()=>head('Tệp đối tượng','Tạo tệp từ lead trong Smart CRM hoặc nhập danh sách bên ngoài, dùng để gửi thông báo và chạy quảng cáo.',`<button class="btn p big" data-a="audnew">${ico('plus')}Tạo tệp</button>`)+`<div class="panel lpn"><div class="tw"><table class="ltb"><thead><tr><th class="n">STT</th><th>Tệp</th><th>Nguồn</th><th class="n">Trong tệp</th><th class="n">Email</th><th class="n">Zalo</th><th class="n">SMS</th><th class="ct">Chiến dịch</th><th></th></tr></thead><tbody>${S.auds.map((a,i)=>{const c=audCamps(a),t=c.length?c.map(x=>'• '+x.name).join('\n'):'Chưa dùng ở chiến dịch nào';return`<tr><td class="n">${i+1}</td><td><button class="link" data-a="audv" data-id="${a.id}">${esc(a.name)}</button>${a.desc?`<div class="sm ds1">${esc(a.desc)}</div>`:''}<div class="sm mute">${esc(audNt(a))}</div></td><td>${isImp(a)?tag('Nhập ngoài','warn'):tag('Smart CRM','v')}</td><td class="n"><b>${nf(inAud(a).length)}</b></td>${['email','zalo','sms'].map(h=>`<td class="n">${nf(reach(a,h,'qc').ok.length)}</td>`).join('')}<td class="ct"><button type="button" class="cc${c.length?'':' z'}" data-tip="${esc(t)}" aria-label="${c.length} chiến dịch">${c.length}</button></td><td>${dotsK('aud',a.id,a.name)}</td></tr>`}).join('')||'<tr><td colspan="9" class="mute">Chưa có tệp nào. Bấm “Tạo tệp” để bắt đầu.</td></tr>'}</tbody></table></div><p class="sm mute" style="padding:8px">Cột Email, Zalo, SMS là số người có thể nhận tin quảng cáo: đã đồng ý, có thông tin liên hệ, không nằm trong danh sách từ chối và chưa vượt giới hạn số tin mỗi tuần.</p></div>`;
MN.aud=id=>{const a=audOf(id),k=audLk(a);return mi('audv',id,'eye','Xem danh sách lead')+(k?'':mi('audadd',id,'user-plus','Thêm lead'))+mi('castnew','','send','Gửi thông báo','',`data-aud="${id}"`)+mi('audedit',id,'pencil','Chỉnh sửa')+mi('auddup',id,'copy','Nhân bản')+delMi('aud',id)};
U.aq='';I.aq=v=>{U.aq=v;render()};
const audRows=(l,q)=>{q=flat(q.trim());const n=q.replace(/\D/g,'');return q?l.filter(c=>flat(c.name).includes(q)||(c.em||'').includes(q)||n.length>2&&(c.ph||'').replace(/\D/g,'').includes(n)):l};
const ruleBox=a=>{const r=a.rule,v=l=>l.length?l.map(x=>`<span class="rch">${esc(x)}</span>`).join(''):'<span class="mute">Tất cả</span>',ad=a.add?.length||0,rm=a.rm?.length||0;return`<section class="panel rbx"><h2>${ico('list-filter')}Điều kiện lọc</h2><dl>${[['Nhóm',v(r.g.map(x=>GRP[x]))],['Ngành quan tâm',v(r.prog.map(pgn))],['Tỉnh thành',v(r.prov)],['Trạng thái trong CRM',v(r.st.map(x=>CST[x]))],['Có tương tác trong',r.act?`<span class="rch">${r.act} ngày qua</span>`:'<span class="mute">Bất kỳ lúc nào</span>']].map(([k,x])=>`<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>${ad||rm?`<p class="sm mute">Ngoài điều kiện lọc: ${[ad&&`thêm tay ${nf(ad)} lead`,rm&&`đã bỏ ${nf(rm)} lead`].filter(Boolean).join(', ')}.</p>`:''}</section>`};
V.audv=()=>{const a=audOf(U.av);if(!a){U.view='aud';return V.aud()}const im=isImp(a),k=audLk(a),cs=audCamps(a),all=inAud(a).map((c,i)=>({...c,i})),x=audRows(all,U.aq),p=pgOf(x,'A'+a.id+U.aq);
 return`<button class="back" data-a="go" data-v="aud">${ico('arrow-left')}Tệp đối tượng</button>`+head(`${esc(a.name)} ${im?tag('Nhập ngoài','warn'):tag('Smart CRM','v')}`,im?esc(audNt(a)):'Tệp tự cập nhật theo điều kiện lọc bên dưới.',`<button class="btn" data-a="audedit" data-id="${a.id}">${ico('pencil')}Chỉnh sửa</button>${k?`<button class="btn" data-a="auddup" data-id="${a.id}">${ico('copy')}Nhân bản</button>`:`<button class="btn dng2" data-a="del" data-id="${a.id}" data-t="aud">${ico('trash-2')}Xóa tệp</button>`}<button class="btn p" data-a="castnew" data-aud="${a.id}">${ico('send')}Gửi thông báo</button>`)+(a.desc?`<p class="cds">${esc(a.desc)}</p>`:'')+(k?`<p class="note" style="margin-bottom:16px">Tệp đang gắn với ${cs.length} chiến dịch: ${cs.map(c=>`<button class="link" data-a="camp" data-id="${c.id}">${esc(c.name)}</button>`).join(', ')}. Vì vậy không thêm, xóa lead hoặc xóa tệp được. Nhân bản tệp nếu cần danh sách khác.</p>`:'')+(im?'':ruleBox(a))+`<div class="lbar"><label class="srch wd2">${ico('search')}<input type="search" placeholder="Tên, điện thoại, email" aria-label="Tìm trong tệp" data-i="aq" value="${esc(U.aq)}"></label><span class="sm mute">${nf(x.length)} lead</span><span class="gap"></span>${k?'':`<button class="btn" data-a="audadd" data-id="${a.id}">${ico('user-plus')}Thêm lead</button>`}</div><div class="panel lpn pgt"><div class="tw"><table class="ltb ${k?'ltl':''}"><thead><tr><th class="n">STT</th><th>Họ tên</th><th>Số điện thoại</th><th>Email</th>${im?'':'<th>Nhóm</th><th>Ngành quan tâm</th><th>Tỉnh thành</th><th>Trạng thái trong CRM</th>'}<th>Nhận quảng cáo</th>${k?'':'<th></th>'}</tr></thead><tbody>${p.rows.map((c,i)=>`<tr><td class="n">${p.s+i+1}</td><td><b class="nm1">${esc(c.name)}</b></td><td class="tm">${esc(c.ph)||'<span class="mute">Chưa có</span>'}</td><td class="eml">${esc(c.em||'').replace('@','<wbr>@')||'<span class="mute">Chưa có</span>'}</td>${im?'':`<td>${GRP[c.g]}</td><td>${pgn(c.prog)}</td><td>${c.prov}</td><td>${CST[c.st]}</td>`}<td>${c.mkt?tag('Đồng ý','good'):tag('Không','')}</td>${k?'':`<td><button class="dots rd" data-a="audrm" data-id="${a.id}" data-c="${im?c.i:c.id}" data-tip="Xóa khỏi tệp" aria-label="Xóa ${esc(c.name)} khỏi tệp">${ico('trash-2')}</button></td>`}</tr>`).join('')||`<tr><td colspan="10" class="mute">${U.aq?'Không có lead khớp từ khóa.':'Tệp chưa có lead nào.'}</td></tr>`}</tbody></table></div>${pager(p)}</div>`};
/* Hộp thoại: tên, mô tả; điều kiện lọc chỉ chọn khi tạo */
const aud1=G.aud;
G.aud=()=>{const a=U.ad;if(a.id)return dh('Chỉnh sửa tệp')+`<div class="db"><label class="f">Tên tệp<input type="text" data-i="audn" value="${esc(a.name)}"></label><label class="f">Mô tả <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="2" maxlength="500" data-i="audd" placeholder="Ví dụ: Dùng để mời Open Day tháng 1">${esc(a.desc||'')}</textarea></label></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="audsave">Lưu tệp</button></div>`;return aud1()};
/* Thêm lead vào tệp */
const addList=()=>{const a=audOf(U.aa.id),inn=new Set(inAud(a).map(c=>c.id)),l=audRows(CRM.filter(c=>!inn.has(c.id)),U.aa.q);return`<p class="sm mute" style="margin:4px 0 8px">${nf(l.length)} lead ngoài tệp${l.length>30?', hiện 30 người đầu. Gõ để tìm người cụ thể.':''}</p>${l.slice(0,30).map(c=>`<label class="adr"><input type="checkbox" data-i="aac" data-c="${c.id}" ${U.aa.sel.includes(c.id)?'checked':''}><span><b>${esc(c.name)}</b><small>${esc([c.ph,c.em].filter(Boolean).join(', ')||'Chưa có thông tin liên hệ')}</small></span><small>${GRP[c.g]}, ${c.prov}</small></label>`).join('')||'<p class="mute">Không tìm thấy lead phù hợp.</p>'}`};
G.audadd=()=>{const a=audOf(U.aa.id);return dh('Thêm lead vào tệp',`<p class="sm mute">${esc(a.name)}</p>`)+(isImp(a)?`<form data-f="aadd"><div class="db"><label class="f">Họ tên<input type="text" name="n" required maxlength="80"></label><div class="g2"><label class="f">Số điện thoại<input type="tel" name="p" placeholder="0900 000 000"></label><label class="f">Email<input type="email" name="e"></label></div><label class="ck"><input type="checkbox" name="ok" required><span>Người này đã đồng ý để trường xử lý thông tin${a.mk?' và nhận tin quảng cáo, giống những người khác trong tệp':''}.</span></label></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Thêm vào tệp</button></div></form>`:`<div class="db"><label class="srch">${ico('search')}<input type="search" style="width:100%" placeholder="Tìm lead trong CRM theo tên, điện thoại, email" aria-label="Tìm lead trong CRM" data-i="aaq" value="${esc(U.aa.q)}"></label><div id="aal" class="mts">${addList()}</div></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="aaok" id="aab" disabled>Thêm vào tệp</button></div>`)};
I.aaq=v=>{U.aa.q=v;$('#aal').innerHTML=addList()};
I.aac=(v,d,e)=>{const s=U.aa.sel,c=+d.c;e.checked?s.push(c):s.splice(s.indexOf(c),1);const b=$('#aab');b.disabled=!s.length;b.textContent=s.length?`Thêm ${s.length} lead`:'Thêm vào tệp'};
const audPut=(a,ids)=>{a.add??=[];a.rm??=[];for(const c of ids){a.rm=a.rm.filter(x=>x!==c);if(!match(CRM[c],a.rule)&&!a.add.includes(c))a.add.push(c)}};
Object.assign(A,{audv(d){U.av=d.id;U.aq='';go('audv')},audadd(d){const a=audOf(d.id);if(audLk(a))return toast(delWhy.aud(d.id)+' nên không thêm được.');U.aa={id:d.id,q:'',sel:[]};U.dlg=['audadd'];drawDlg()},
 aaok(){const a=audOf(U.aa.id),n=U.aa.sel.length;audPut(a,U.aa.sel);close();render();toast(`Đã thêm ${n} lead vào tệp`)},
 audrm(d){const a=audOf(d.id);if(audLk(a))return toast(delWhy.aud(d.id)+' nên không xóa được.');let n;if(isImp(a))n=a.list.splice(+d.c,1)[0].name;else{const c=+d.c;n=CRM[c].name;a.add=(a.add||[]).filter(x=>x!==c);if(match(CRM[c],a.rule))(a.rm??=[]).push(c)}tipOff();render();toast(`Đã xóa ${n} khỏi tệp`)},
 auddup(d){const a=JSON.parse(JSON.stringify(audOf(d.id)));a.id='a'+(++S.seq);a.name+=' (bản sao)';S.auds.unshift(a);A.audv({id:a.id});toast('Đã nhân bản tệp. Bản sao có thể thêm, xóa lead.')}});
document.addEventListener('submit',e=>{if(e.target.dataset.f!=='aadd')return;const d=new FormData(e.target),a=audOf(U.aa.id),r=parseL([d.get('n').replace(/[,;\t]/g,' '),d.get('p'),d.get('e')].join('\t')).out[0];if(!r||d.get('p').trim()&&!r.ph)return toast(r?'Số điện thoại cần đủ 10 số, bắt đầu bằng 0.':'Nhập số điện thoại hoặc email hợp lệ.');if(a.list.some(x=>r.ph&&x.ph===r.ph||r.em&&x.em===r.em))return toast('Người này đã có trong tệp.');if(a.list.length>=5000)return toast('Tệp đã đủ 5,000 người.');a.list.unshift({...r,name:d.get('n').trim()});close();render();toast('Đã thêm 1 lead vào tệp')});
/* Xóa tệp qua hộp xác nhận chung */
const del1=G.del,delok1=A.delok;
G.del=id=>U.dlg[2]!=='aud'?del1(id):dh('Xóa tệp đối tượng')+`<div class="db"><p>Xóa tệp <b>${esc(audOf(id).name)}</b>? Không thể khôi phục sau khi xóa.</p><p class="sm mute mts">${isImp(audOf(id))?'Danh sách đã nhập sẽ bị xóa theo.':'Lead trong Smart CRM không bị ảnh hưởng.'}</p></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn dng" data-a="delok" data-id="${id}" data-t="aud">Xóa</button></div>`;
A.delok=d=>{if(d.t!=='aud')return delok1(d);if(audLk(audOf(d.id)))return toast('Tệp vừa được gắn vào chiến dịch nên không xóa được.');const n=audOf(d.id).name;S.auds=S.auds.filter(a=>a.id!==d.id);go('aud');toast(`Đã xóa “${n}”`)};
/* ===== Lọc lead theo Nguồn và Đến từ ===== */
const srcKey=l=>{const a=l.ad&&S.ads.find(x=>x.id===l.ad),t=l.pt&&S.pts.find(x=>x.id===l.pt),p=post(l.post);return a?'a:'+a.id:t?'t:'+t.id:p?`p:${p.ch}:${p.content}`:l.src==='Nhập file'?'f':'o'};
const srcLb=l=>{const a=l.ad&&S.ads.find(x=>x.id===l.ad),p=post(l.post),s=lsrc(l)[1];return a?`${s} (${cn(a.ch)})`:srcKey(l)[0]==='p'?`${s} (${cn(p.ch)})`:s};
const fromSel=(at,list,v)=>{const m={};list.forEach(l=>m[srcKey(l)]??=srcLb(l));const e=Object.entries(m).sort((a,b)=>a[1].localeCompare(b[1],'vi'));return`<select class="in frs" aria-label="Đến từ" ${at}>${opts(Object.fromEntries(e),v||null,'Đến từ: tất cả')}</select>`};
const leadFl=pl=>{const all=pl?S.leads.filter(l=>camp(l.camp).plan===U.pl):leadsOf(U.camp),sr=[...new Set(all.map(l=>l.src))].sort((a,b)=>a.localeCompare(b,'vi'));return`<select class="in" aria-label="Nguồn" data-i="ts">${opts(Object.fromEntries(sr.map(x=>[x,x])),U.ts||null,'Mọi nguồn')}</select>${fromSel('data-i="tf"',all.filter(l=>!U.ts||l.src===U.ts),U.tf)}`};
I.ts=v=>{U.ts=v;U.tf='';render()};I.tf=v=>{U.tf=v;render()};
U.ld.from='';const ld0=I.ld;I.ld=(v,d,e)=>{if(d.k==='src'||d.k==='camp')U.ld.from='';return ld0(v,d,e)};

/* ===== Tài khoản kết nối ===== */
const acOf=ch=>{const l=S.accs.filter(a=>a.ch===ch&&a.on);return l.find(a=>a.def)||l[0]};
const syncC=()=>{for(const k of Object.keys({...CH,...CHX}))S.conn[k]=acOf(k)?1:0};
const ACL={fb:['Link trang','facebook.com/ten-trang'],ig:['Tên tài khoản','@ten-tai-khoan'],tt:['Tên tài khoản','@ten-tai-khoan'],yt:['Link kênh','youtube.com/@ten-kenh'],zalo:['OA ID','Dãy số OA ID'],li:['Link trang','linkedin.com/school/ten-truong'],email:['Địa chỉ gửi','ten@truong.edu.vn'],gg:['Mã khách hàng','123-456-7890'],sms:['Nhà cung cấp SMS','Tên nhà cung cấp']};
V.integ=()=>head('Kết nối và tích hợp','Quản lý tài khoản dùng để đăng bài, chạy quảng cáo, gửi thông báo và nhận lead.',`<button class="btn p big" data-a="accnew">${ico('plus')}Thêm tài khoản</button>`)+`
 <section class="panel"><h2>Tài khoản kết nối</h2><div class="tw"><table class="ltb"><thead><tr><th class="n">STT</th><th>Kênh</th><th>Tài khoản kết nối</th><th>Trạng thái</th><th>Đăng bài</th><th>Chỉ số</th><th>Nguồn lead</th><th></th></tr></thead><tbody>${Object.keys({...CH,...CHX}).flatMap(k=>S.accs.filter(a=>a.ch===k)).map((a,i)=>{const n=S.accs.filter(x=>x.ch===a.ch).length;return`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap">${chb(a.ch)}${cn(a.ch)}</span></td><td><b class="acn">${esc(a.name)}</b>${n>1&&acOf(a.ch)===a?' '+tag('Mặc định','v'):''}<div class="sm mute">${esc(a.hd)}</div>${a.on?'':'<div class="sm erx">Cần đăng nhập lại</div>'}</td><td>${a.on?tag('Đang kết nối','good'):tag(a.off?'Đã ngắt':'Hết hạn','bad')}</td>${CAP[a.ch].map(t=>`<td>${t}</td>`).join('')}<td>${dotsK('acc',a.id,a.name)}</td></tr>`}).join('')}</tbody></table></div><p class="sm mute mts">Kênh có nhiều tài khoản sẽ dùng tài khoản mặc định để đăng bài và gửi tin. Phạm vi từng kênh là thiết kế dự kiến, cần đối chiếu tài liệu API khi làm chi tiết.</p></section>
 <div class="mt"><section class="panel"><h2>Điều cần xử lý sớm</h2><ul class="log"><li><b>TikTok.</b> Ứng dụng chưa được kiểm duyệt chỉ đăng được ở chế độ riêng tư, nên cần nộp hồ sơ sớm. <a href="https://developers.tiktok.com/doc/content-sharing-guidelines" target="_blank" rel="noopener">Hướng dẫn của TikTok</a></li><li><b>Facebook.</b> Chỉ số impressions đã được thay bằng views, nên thiết kế theo views ngay từ đầu. <a href="https://developers.facebook.com/blog/post/2025/08/15/page-insights-api-updates/" target="_blank" rel="noopener">Thông báo của Meta</a></li><li><b>Dữ liệu cá nhân.</b> Luật 91/2025/QH15 có hiệu lực từ 01/01/2026. Cần pháp chế duyệt mẫu đồng ý, nhất là khi lead là học sinh chưa đủ tuổi. <a href="https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx" target="_blank" rel="noopener">Toàn văn luật</a></li><li><b>Nội dung AI.</b> Ảnh, video AI mô phỏng người hoặc sự kiện thật phải gắn nhãn từ 01/03/2026. <a href="https://baolamdong.vn/luat-tri-tue-nhan-tao-2025-bat-buoc-gan-nhan-noi-dung-do-ai-tao-ra-tu-thang-32026-427428.html" target="_blank" rel="noopener">Báo Lâm Đồng</a></li></ul></section></div>`;
MN.acc=id=>{const a=S.accs.find(x=>x.id===id),m=S.accs.filter(x=>x.ch===a.ch).length>1;return mi('conn',id,a.on?'pause':'play',a.on?'Ngắt kết nối':'Kết nối lại',a.on?'r':'g')+(m&&a.on&&acOf(a.ch)!==a?mi('accdef',id,'check','Đặt làm mặc định'):'')+(a.on?'':'<hr>'+mi('accrm',id,'trash-2','Gỡ tài khoản','r'))};
G.accnew=()=>{const k=U.ac.ch;return dh('Thêm tài khoản')+`<form data-f="accnew"><div class="db"><div class="sub">Kênh</div><div class="chips">${Object.keys({...CH,...CHX}).map(c=>`<button type="button" data-a="acch" data-k="${c}" aria-pressed="${c===k}">${chb(c)}${cn(c)}</button>`).join('')}</div><label class="f">Tên tài khoản<input type="text" name="n" required maxlength="80" value="${esc(U.ac.n)}" data-i="acn" placeholder="Ví dụ: Đại học Gia Định, Khoa CNTT"></label><label class="f">${ACL[k][0]}<input type="text" name="h" required maxlength="120" placeholder="${ACL[k][1]}"></label>${S.accs.some(a=>a.ch===k&&a.on)?'<label class="ck"><input type="checkbox" name="d"><span>Đặt làm tài khoản mặc định của kênh này</span></label>':''}<p class="note">Ở bản chính thức, bước này mở trang đăng nhập của ${cn(k)} để cấp quyền. Không nhập mật khẩu hoặc mã truy cập vào đây.</p></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Kết nối</button></div></form>`};
I.acn=v=>{U.ac.n=v};
Object.assign(A,{accnew(){U.ac={ch:'fb',n:''};U.dlg=['accnew'];drawDlg()},acch(d){U.ac.ch=d.k;drawDlg()},
 conn(d){const a=S.accs.find(x=>x.id===d.id);a.on=!a.on;a.off=!a.on;syncC();render();toast(a.on?`Đã kết nối lại ${a.name}. Bài bị lỗi có thể đăng lại từ Lịch đăng.`:`Đã ngắt ${a.name}`)},
 accdef(d){const a=S.accs.find(x=>x.id===d.id);S.accs.forEach(x=>{if(x.ch===a.ch)x.def=x===a});render();toast(`Đã đặt ${a.name} làm mặc định cho ${cn(a.ch)}`)},
 accrm(d){const a=S.accs.find(x=>x.id===d.id);if(a.on)return;S.accs=S.accs.filter(x=>x!==a);syncC();render();toast(`Đã gỡ ${a.name}`)}});

/* ===== Direct Marketing: trạng thái từng người nhận ===== */
const ERR={email:[['Hộp thư đầy',1],['Địa chỉ email không tồn tại',0],['Máy chủ nhận tạm từ chối',1]],zalo:[['Hết thời gian chờ phản hồi',1],['Người nhận đã chặn OA',0]],sms:[['Thuê bao tắt máy',1],['Số không còn sử dụng',0]]};
const RS={sent:['Đã gửi','v'],read:['Đã đọc','good'],rep:['Đã phản hồi','good'],fail:['Gửi lỗi','bad'],wait:['Chờ gửi',''],skip:['Không gửi','warn']};
function castM(k){const v=Object.values(k.rc),n=s=>v.filter(x=>x.s===s).length,rep=n('rep'),rd=k.ch==='sms'?null:n('read')+rep,sent=n('sent')+n('read')+rep;k.m={...k.m,sent,fail:n('fail'),open:rd,rep};k.m.click=Math.min(k.m.click||0,rd??sent);if(k.ab){const q=k.m.ab||(k.m.ab=[.97,1.04]),o=rd/(sent||1);k.m.a=o*q[0];k.m.b=o*q[1]}}
function mkRc(k,ids,r){const q={email:[.03,.34,.035],zalo:[.05,.62,.07],sms:[.04,0,.02]}[k.ch],er=ERR[k.ch];k.rc={};for(const id of ids){const z=r(),rd=r(),mn=Math.floor(3+r()*r()*2400),t0=k.sat||k.at;let x={s:'sent',t:t0};if(z<q[0])x={s:'fail',t:t0,e:Math.floor(r()*er.length)};else{const t=iso(new Date(+D(t0)+mn*6e4)),s=rd<q[2]?'rep':rd<q[1]?'read':'';if(s&&t<=S.now)x={s,t};else if(s)x={s:'sent',t:t0,n:s,nt:t}}k.rc[id]=x}}
function sendCast(k,r=Math.random){const x=reach(audOf(k.aud),k.ch,k.kind),n=x.ok.length,v=()=>.88+r()*.24;k.sat=S.now>k.at?k.sat||k.at:k.at;mkRc(k,x.ok.map(c=>c.id),r);k.m={click:Math.round(n*{email:.06,zalo:.09,sms:.03}[k.ch]*v())};if(k.ab)k.m.ab=[.96+r()*.03,1.02+r()*.03].sort(()=>r()-.5);k.st='sent';k.ck=k.m.click;castM(k);for(const c of x.ok)if(k.kind==='qc'&&k.rc[c.id].s!=='fail')S.sent[c.id]=(S.sent[c.id]||0)+1}
/* Người đọc và phản hồi dần theo giờ mô phỏng */
const castRun=()=>S.casts.forEach(k=>{if(!k.rc)return;let ch=0;for(const x of Object.values(k.rc))if(x.n&&x.nt<=S.now){x.s=x.n;x.t=x.nt;delete x.n;delete x.nt;ch=1}if(ch){if(k.ck)k.m.click=k.ck;castM(k)}});
const tick0=A.tick;A.tick=()=>{tick0();castRun();render()};
const norm3=norm;norm=function(){norm3();S.facts.forEach(f=>f.ok=true);if(!S.accs)S.accs=Object.keys(ACC).map((ch,i)=>({id:'ac'+i,ch,name:ACC[ch][0],hd:ACC[ch][1],on:!!S.conn[ch],def:true}));syncC();S.posts.forEach(p=>{if(p.status==='published'&&!p.acc)p.acc=ACC[p.ch][0]});S.casts.forEach((k,i)=>{if(k.st==='sent'&&!k.rc){const r=rng(40+i);mkRc(k,reach(audOf(k.aud),k.ch,k.kind).ok.map(c=>c.id),r);k.ck=k.m?.click||0;castM(k)}})};
const whyNo=(c,k)=>(k.kind==='qc'?!c.mkt:!c.con)?(k.kind==='qc'?'Chưa đồng ý nhận quảng cáo':'Chưa đồng ý xử lý dữ liệu'):!(k.ch==='email'?c.email:k.ch==='zalo'?c.zalo:c.phone)?(k.ch==='email'?'Không có email':k.ch==='zalo'?'Chưa kết nối Zalo OA':'Không có số điện thoại'):k.kind==='qc'&&k.ch==='sms'&&c.dnc?'Trong danh sách không quảng cáo':k.kind==='qc'&&c.rec+(S.sent[c.id]||0)>=S.rules.cap?'Đã đủ số tin trong tuần':'';
const castRows=k=>inAud(audOf(k.aud)).map(c=>{const x=k.rc?.[c.id];if(x)return{c,s:x.s,t:x.t,a:x.a||k.sat||k.at,why:x.s==='fail'?ERR[k.ch][x.e][0]+(x.re?`, đã gửi lại ${x.re} lần`:''):''};const y=whyNo(c,k);return{c,s:y||k.rc?'skip':'wait',t:'',why:y||(k.rc?'Không đủ điều kiện lúc gửi':'')}});
const inSt={'':()=>1,sent:x=>['sent','read','rep'].includes(x.s),read:x=>['read','rep'].includes(x.s),rep:x=>x.s==='rep',fail:x=>x.s==='fail',wait:x=>x.s==='wait',skip:x=>x.s==='skip'};
Object.assign(U,{ct:'',cq:'',cs:''});
/* Ba mốc của từng người nhận: gửi, đọc, phản hồi */
const stCells=(k,y)=>{const no='<td><span class="mute">–</span></td>',at=(t,c)=>`<td><span class="stm ${c}">${ico('check')}<span>${fd(t)}<br>${ft(t)}</span></span></td>`;if(!inSt.sent(y))return`<td>${tag(...RS[y.s])}</td>${no}${no}`;
 const rp=y.s==='rep',rd=y.s==='read'?y.t:rp?iso(new Date((+D(y.a)+ +D(y.t))/2)):'';return at(y.a,'s1')+(k.ch==='sms'?'<td><span class="mute sm">Không đo được</span></td>':rd?at(rd,'s2'):no)+(rp?at(y.t,'s3'):no)};
V.castv=()=>{const k=S.casts.find(x=>x.id===U.ct);if(!k){U.view='camps';return V.camps()}const c=camp(k.camp),a=audOf(k.aud),all=castRows(k),n=s=>all.filter(inSt[s]).length,m=k.m,done=!!k.rc,sent=n('sent'),fl=n('fail'),x=audRows(all.filter(inSt[U.cs]||inSt['']).map(y=>({...y.c,y})),U.cq),p=pgOf(x,'K'+k.id+U.cs+'|'+U.cq),pr=v=>sent?pc(v/sent)+' số đã gửi':'';
 const kp=(s,t,i,cl,v,sb)=>`<button class="stc" style="--c:${cl}" data-a="cst" data-k="${s}" aria-pressed="${U.cs===s}"><i>${ico(i)}</i><span><small>${t}</small><b>${v}</b><small>${sb||'&nbsp;'}</small></span></button>`;
 return`<button class="back" data-a="camp" data-id="${c.id}">${ico('arrow-left')}${esc(c.name)}</button>`+head(`${esc(k.name)} ${pill(KST[k.st])}`,`${kdL(k)} qua ${cn(k.ch)}, gửi lúc ${fdt(k.at)}.`,`${done?'':`<button class="btn dng2" data-a="castdel" data-id="${k.id}">Hủy thông báo</button><button class="btn" data-a="castedit" data-id="${k.id}">${ico('pencil')}Chỉnh sửa</button>`}<button class="btn" data-a="ctest" data-id="${k.id}">${ico('eye')}Gửi thử</button>${k.st==='review'?`<button class="btn p" data-a="castok" data-id="${k.id}"${S.role==='lead'?'':' disabled'}>Duyệt</button>`:k.st==='scheduled'?`<button class="btn p" data-a="csend" data-id="${k.id}">${ico('send')}Gửi ngay</button>`:k.st==='fail'?`<button class="btn p" data-a="castre" data-id="${k.id}">${ico('rotate-ccw')}Gửi lại</button>`:fl?`<button class="btn p" data-a="resend" data-id="${k.id}">${ico('rotate-ccw')}Gửi lại ${nf(fl)} tin lỗi</button>`:''}`)+`${k.err?`<p class="note bad" style="margin-bottom:16px">${esc(k.err)}</p>`:''}
 <div class="stcs">${kp('','Trong tệp','users','#2563EB',nf(all.length),done?`${nf(n('skip'))} người không gửi`:`${nf(n('wait'))} người sẽ nhận`)}${kp('sent','Đã gửi','send','#4F46E5',done?nf(sent):'–',done?pc(sent/((sent+fl)||1))+' tới nơi':'Chưa gửi')}${kp('read','Đã đọc','eye','#0F766E',done&&k.ch!=='sms'?nf(n('read')):'–',k.ch==='sms'?'SMS không đo được':done?pr(n('read')):'')}${kp('rep','Đã phản hồi','reply','#15803D',done?nf(n('rep')):'–',done?pr(n('rep')):'')}${kp('fail','Gửi lỗi','triangle-alert','#C0392B',done?nf(fl):'–',done?fl?'Có thể gửi lại':'Không có lỗi':'')}</div>
 <section class="panel rbx cinf"><dl><div><dt>Tệp đối tượng</dt><dd><button class="link" data-a="audv" data-id="${a.id}">${esc(a.name)}</button></dd></div>${done?`<div><dt>Bấm link</dt><dd>${nf(m.click)}</dd></div>`:''}${k.tp?`<div><dt>${kdL(k)}</dt><dd>${esc(tpRec(k)?.n||'Gửi cho mọi người trong tệp')}</dd></div>`:''}${k.ch==='email'&&k.tp?`<div><dt>Email</dt><dd><button class="link" data-a="kmail" data-id="${k.id}">${esc(k.sj)}</button></dd></div>`:k.ch==='email'?`<div><dt>Email</dt><dd><button class="link" data-a="prev" data-id="${k.content}" data-ch="email" data-cast="${k.id}">${esc(con(k.content).title)}</button></dd></div>`:`<div style="grid-column:span 2"><dt>Nội dung tin</dt><dd>${esc(full(k))}</dd></div>`}${m&&m.a?`<div style="grid-column:span 2"><dt>Thử tiêu đề</dt><dd class="abt">${['a','b'].map(z=>`<span>${esc(con(k.content).data['s'+z])}: <b>${pc(m[z])} mở</b> ${m[z]===Math.max(m.a,m.b)?tag('Được chọn','good'):''}</span>`).join('')}</dd></div>`:''}</dl>${atcN(k)?`<div class="atl"><b class="sm">Đính kèm</b>${hasL(k)?`<button class="rch" data-a="fview" data-let="${LT[k.id]=k,k.id}">${ico('file-text')}${esc(tpFile(k))}</button>`:''}${(k.atc?k.files||[]:[]).map(f=>f.id?`<button class="rch" data-a="fview" data-id="${f.id}">${ico(TI[con(f.id).type])}${esc(con(f.id).title)}</button>`:`<button class="rch" data-a="fview" data-f="${esc(fkey(f))}">${ico('file-text')}${esc(f.n)}, ${fsz(f.sz)}</button>`).join('')}</div>`:''}${k.tests?.length?`<p class="sm mute">Gửi thử gần nhất: ${esc(k.tests[0].to)}, ${fdt(k.tests[0].at)}</p>`:''}</section>
 <div class="lbar"><label class="srch wd2">${ico('search')}<input type="search" placeholder="Tên, điện thoại, email" aria-label="Tìm người nhận" data-i="cq" value="${esc(U.cq)}"></label><select class="in" aria-label="Trạng thái" data-i="cs">${opts({...(done?{sent:'Đã gửi',...(k.ch==='sms'?{}:{read:'Đã đọc'}),rep:'Đã phản hồi',fail:'Gửi lỗi'}:{wait:'Chờ gửi'}),skip:'Không gửi'},U.cs||null,'Mọi trạng thái')}</select><span class="sm mute">${nf(x.length)} người</span></div>
 <div class="panel lpn pgt"><div class="tw"><table class="ltb"><thead><tr><th class="n">STT</th><th>Họ tên</th><th>Số điện thoại</th><th>Email</th><th>Đã gửi</th><th>Đã đọc</th><th>Đã phản hồi</th><th>Ghi chú</th><th></th></tr></thead><tbody>${p.rows.map((z,i)=>{const y=z.y;return`<tr><td class="n">${p.s+i+1}</td><td><b class="nm1">${esc(z.name)}</b></td><td class="tm">${esc(z.ph)||'<span class="mute">Chưa có</span>'}</td><td class="eml">${esc(z.em||'').replace('@','<wbr>@')||'<span class="mute">Chưa có</span>'}</td>${stCells(k,y)}<td class="sm">${esc(y.why)||'<span class="mute">–</span>'}</td><td>${y.s==='fail'?`<button class="btn s" data-a="resend" data-id="${k.id}" data-c="${z.id}">Gửi lại</button>`:''}</td></tr>`}).join('')||'<tr><td colspan="9" class="mute">Không có người nhận khớp bộ lọc.</td></tr>'}</tbody></table></div>${pager(p,'người')}</div>`};
I.cq=v=>{U.cq=v;render()};I.cs=v=>{U.cs=v;render()};
/* Điều kiện chung trước khi gửi ngay */
const nowErr=k=>{const h=+S.now.slice(11,13)+ +S.now.slice(14,16)/60,bad=f=>kPts(k).map(con).some(f);return!S.conn[k.ch]?`${cn(k.ch)} đang mất kết nối. Kết nối lại trong mục Kết nối và tích hợp.`:bad(c=>expAt(c,S.now))?'Nội dung đã hết hạn sử dụng. Gia hạn trước khi gửi lại.':bad(c=>c.status!=='approved')?'Nội dung chưa được duyệt lại.':k.kind==='qc'&&k.ch!=='email'&&(h<S.rules.from||h>=S.rules.to)?`Tin quảng cáo chỉ gửi từ ${S.rules.from} giờ đến ${S.rules.to} giờ.`:''};
const TO1=k=>k.ch==='email'?['Email nhận thử','ten@truong.edu.vn']:['Số điện thoại nhận thử','0900 000 000'];
G.ctest=id=>{const k=S.casts.find(x=>x.id===id),l=TO1(k),em=k.ch==='email';return dh('Gửi thử',`<p class="sm mute">${esc(k.name)}</p>`)+`<form data-f="ctest" data-id="${id}" novalidate><div class="db"><label class="f">${l[0]}<input type="text" name="to" ${em?'inputmode="email" autocomplete="email"':'inputmode="tel"'} placeholder="${l[1]}" value="${esc(U.lt?.[k.ch]||'')}"></label><p class="sm mute">Nhập tối đa 5 ${em?'email':'số'}, cách nhau bằng dấu phẩy. Tin thử không tính vào thống kê.</p><h3 class="mt">Nội dung gửi thử</h3><div class="bub mts">${k.tp&&em?`<b>[Gửi thử] ${esc(k.sj.replace(/\{\{ten\}\}/g,'Minh Anh'))}</b><br>${esc(k.text.replace(/\{\{ten\}\}/g,'Minh Anh'))}`:em?`<b>[Gửi thử] ${esc(con(k.content).data.sa.replace(/\{\{ten\}\}/g,'Minh Anh'))}</b><br>${esc(eHead(con(k.content).data))}`:esc(full(k)).replace(/\{\{ten\}\}/g,'Minh Anh')}</div>${atcN(k)?`<p class="sm mute mts">Kèm ${atcN(k)} file: ${atcL(k).map(x=>esc(x.n)).join(', ')}</p>`:''}<p class="note mt">Đây là bản demo nên hệ thống chỉ ghi nhận, chưa gửi tin thật.</p></div><div class="df"><button type="button" class="btn" data-a="close">Hủy</button><button class="btn p">Gửi thử</button></div></form>`};
Object.assign(A,{cast(d){const k=S.casts.find(x=>x.id===d.id);U.ct=k.id;U.camp=k.camp;U.cq='';U.cs='';go('castv')},cst(d){U.cs=d.k;render()},
 castdel(d){const k=S.casts.find(x=>x.id===d.id);if(k.rc)return;S.casts=S.casts.filter(x=>x!==k);U.camp=k.camp;go('camp');toast('Đã hủy thông báo')},
 castre(d){const k=S.casts.find(x=>x.id===d.id),e=nowErr(k);if(e)return toast(e);if(!isOn(camp(k.camp)))return toast('Chiến dịch chưa chạy. Kích hoạt chiến dịch trước khi gửi.');delete k.err;k.sat=S.now;k.at=S.now;sendCast(k);render();toast(`Đã gửi “${k.name}” tới ${nf(k.m.sent)} người`)},
 ctest(d){U.dlg=['ctest',d.id];drawDlg()},
 resend(d){const k=S.casts.find(x=>x.id===d.id),e=nowErr(k);if(e)return toast(e);const ids=d.c!=null?[d.c]:Object.keys(k.rc).filter(i=>k.rc[i].s==='fail');let ok=0,last='';for(const i of ids){const x=k.rc[i];if(x.s!=='fail')continue;x.re=(x.re||0)+1;x.t=x.a=S.now;const[t,tmp]=ERR[k.ch][x.e];if(tmp){x.s='sent';delete x.e;ok++;if(k.kind==='qc')S.sent[i]=(S.sent[i]||0)+1}else last=t}castM(k);if(U.cs==='fail'&&!k.m.fail)U.cs='';render();const b=ids.length-ok;toast(ids.length===1?ok?'Đã gửi lại thành công':`Vẫn lỗi: ${last}. Cần cập nhật thông tin liên hệ trong CRM.`:`Gửi lại thành công ${nf(ok)} tin.${b?` ${nf(b)} tin vẫn lỗi do địa chỉ không dùng được hoặc bị chặn.`:''}`)}});
document.addEventListener('submit',e=>{const f=e.target,q=f.dataset.f;if(q==='ctest'){const k=S.casts.find(x=>x.id===f.dataset.id),em=k.ch==='email',l=[...new Set(new FormData(f).get('to').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean))];if(!l.length)return toast(em?'Nhập email nhận thử.':'Nhập số điện thoại nhận thử.');if(l.length>5)return toast('Tối đa 5 địa chỉ mỗi lần gửi thử.');const b=l.find(x=>em?!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x):!/^0\d{9}$/.test(x.replace(/[\s.]/g,'')));if(b)return toast(`“${b}” chưa đúng định dạng.`);if(!S.conn[k.ch])return toast(`${cn(k.ch)} đang mất kết nối.`);(U.lt??={})[k.ch]=l.join(', ');(k.tests??=[]).unshift({to:l.join(', '),at:S.now});close();render();toast(`Đã ghi nhận gửi thử tới ${l.join(', ')}`)}
 if(q==='accnew'){const d=new FormData(f),ch=U.ac.ch,n=d.get('n').trim(),h=d.get('h').trim();if(!n||!h)return toast('Nhập đủ tên và thông tin tài khoản.');if(S.accs.some(a=>a.ch===ch&&a.hd.toLowerCase()===h.toLowerCase()))return toast('Tài khoản này đã có trong danh sách.');const def=!!d.get('d')||!acOf(ch);if(def)S.accs.forEach(a=>{if(a.ch===ch)a.def=false});S.accs.push({id:'ac'+(++S.seq),ch,name:n,hd:h,on:true,def});syncC();close();render();toast(`Đã thêm ${n} vào ${cn(ch)}`)}});

/* Gửi ngay thông báo đã lên lịch, có bước xác nhận */
const sendErr=k=>nowErr(k)||(!isOn(camp(k.camp))?'Chiến dịch chưa chạy. Kích hoạt chiến dịch và Master Plan trước khi gửi.':!reach(audOf(k.aud),k.ch,k.kind).ok.length?'Không có ai trong tệp nhận được tin qua kênh này.':'');
G.csend=id=>{const k=S.casts.find(x=>x.id===id),a=audOf(k.aud),x=reach(a,k.ch,k.kind),c=camp(k.camp),n=x.ok.length;return dh('Gửi ngay',`<p class="sm mute">${esc(k.name)}</p>`)+`<div class="db"><p>Gửi tới <b>${nf(n)} người</b> qua <b>${cn(k.ch)}</b> ngay bây giờ? Sau khi gửi không thể thu hồi.</p><dl class="mt"><dt>Tệp đối tượng</dt><dd>${esc(a.name)}</dd><dt>Không gửi</dt><dd>${nf(x.total-n)} người không đủ điều kiện</dd>${atcN(k)?`<dt>Đính kèm</dt><dd>${atcN(k)} file</dd>`:''}<dt>Lịch cũ</dt><dd>${fdt(k.at)}, sẽ được bỏ</dd></dl>${day(S.now)<c.from?`<p class="note mt">Chiến dịch bắt đầu ngày ${fd(c.from)}. Thông báo này sẽ được gửi sớm hơn.</p>`:''}</div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="csendok" data-id="${id}">Gửi tới ${nf(n)} người</button></div>`};
Object.assign(A,{csend(d){const k=S.casts.find(x=>x.id===d.id),e=sendErr(k);if(e)return toast(e);U.dlg=['csend',d.id];drawDlg()},
 csendok(d){const k=S.casts.find(x=>x.id===d.id);if(k.st!=='scheduled')return close();const e=sendErr(k);if(e)return toast(e);k.at=k.sat=S.now;sendCast(k);S.log.unshift({at:S.now,t:`${cn(k.ch)}: ${k.name}. Gửi ngay tới ${nf(k.m.sent)} người.`});close();render();toast(`Đã gửi “${k.name}” tới ${nf(k.m.sent)} người${k.m.fail?`, ${nf(k.m.fail)} tin lỗi`:''}`)}});
/* ===== File đính kèm của thông báo ===== */
const AT_OK=['poster','video','brochure','leaflet'],ATL={email:[20,'Email'],zalo:[5,'Zalo OA']};
const kPts=k=>[k.content,...(k.ch!=='sms'&&k.atc?(k.files||[]).map(f=>f.id):[])].filter(Boolean);
const hasL=k=>!!k.tp&&k.ch!=='sms'&&k.let!==false;
const atcN=k=>(k.ch!=='sms'&&k.atc?(k.files||[]).length:0)+(hasL(k)?1:0);
const fsz=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
const atcErr=k=>{if(k.ch==='sms'||!k.atc)return[];const e=[],f=k.files||[],[mx,nm]=ATL[k.ch],up=f.filter(x=>!x.id),sz=up.reduce((a,x)=>a+x.sz,0);if(!f.length)e.push('Chọn ít nhất một nội dung đính kèm, hoặc chọn Không đính kèm.');if(sz>mx*1048576)e.push(`File tải lên ${fsz(sz)}, vượt giới hạn ${mx} MB của ${nm}.`);f.filter(x=>x.id).map(x=>con(x.id)).forEach(c=>{if(expAt(c,k.at))e.push(`“${c.title}” hết hạn ngày ${fd(c.exp)}, trước giờ gửi.`)});return e};
U.kq='';
const atN=k=>{const n=(k.files||[]).filter(x=>x.id).length;return n?`Đã chọn ${n}`:'Chưa chọn nội dung nào'};
const atList=k=>{const f=k.files||[],q=flat(U.kq.trim()),l=S.contents.filter(c=>AT_OK.includes(c.type)&&okUse(c)&&(!q||flat(c.title+' '+TY[c.type]+' '+c.tags.join(' ')).includes(q)));return sugH('kc',l,c=>`<div class="adr t-${c.type}"><input type="checkbox" id="at_${c.id}" data-i="katf" data-id="${c.id}" ${f.some(x=>x.id===c.id)?'checked':''}><label for="at_${c.id}"><span class="cover">${cover(c)}</span><span><b>${esc(c.title)}</b><small>${TY[c.type]}${c.exp?', hết hạn '+fd(c.exp):''}</small>${tgS(c)}</span></label><button type="button" class="btn s" data-a="kprev" data-id="${c.id}" aria-label="Xem ${esc(c.title)}">${ico('eye')}Xem</button></div>`)||`<p class="sm mute" style="padding:12px 0">${q?'Không có nội dung khớp từ khóa.':'Chưa có poster, video hoặc ấn phẩm nào đã duyệt.'}</p>`};
const atcBox=k=>{const f=k.files||[],v=f.some(x=>x.id&&con(x.id).type==='video');return`<div class="sub">Đính kèm nội dung</div><div class="ops atq"><button type="button" data-a="katc" data-k="0" aria-pressed="${!k.atc}"><b>Không đính kèm</b></button><button type="button" data-a="katc" data-k="1" aria-pressed="${!!k.atc}"><b>Có đính kèm</b><small>Poster, video, brochure, leaflet hoặc file</small></button></div>${k.atc?`<div class="atb"><div class="row sp"><b class="sm">Từ Kho nội dung</b><span class="sm mute" id="atn">${atN(k)}</span></div><label class="srch mts">${ico('search')}<input type="search" style="width:100%" placeholder="Tìm poster, video, brochure, leaflet" aria-label="Tìm trong Kho nội dung" data-i="katq" value="${esc(U.kq)}"></label><div class="atp" id="atl">${atList(k)}</div><label class="f upl mts">Hoặc tải file từ máy<input type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg" data-i="katu"></label>${f.filter(x=>!x.id).map(x=>`<div class="atf">${ico('file-text')}<span>${esc(x.n)}<small>${fsz(x.sz)}</small></span><button type="button" class="btn s" data-a="kprev" data-f="${esc(fkey(x))}">${ico('eye')}Xem</button><button type="button" class="btn s" data-a="katx" data-n="${f.indexOf(x)}">Bỏ</button></div>`).join('')}<p class="sm mute mts">Tổng file tải lên tối đa ${ATL[k.ch][0]} MB với ${ATL[k.ch][1]}.<span id="atv">${v?' Video được gửi dưới dạng link xem.':''}</span></p></div>`:''}`};
const emPv=k=>{const c=k.content&&con(k.content);return c?`<span class="cover t-email">${cover(c)}</span><span><b>${esc(c.data.sa.replace(/\{\{ten\}\}/g,'Minh Anh'))}</b><small>${esc(c.data.pre||eHead(c.data))}</small></span><button type="button" class="btn s" data-a="kprev" data-id="${c.id}" data-ch="email">${ico('eye')}Preview</button>`:'<span class="sm mute">Chọn một email để xem trước template.</span>'};
const castMsg=(k,em)=>kTag(k,em)+(k.tp?tpMsg(k):k.ch==='email'?`<label class="f">Email đã duyệt<select data-i="kc" data-k="content">${emO(k,em)}</select></label><div class="emp" id="emp">${emPv(k)}</div><label class="ck"><input type="checkbox" data-i="kab" ${k.ab?'checked':''}><span>Thử tiêu đề A và B với 20% tệp, sau đó gửi bản có tỉ lệ mở cao hơn cho phần còn lại</span></label>`:`<label class="f">Nội dung<textarea rows="5" data-i="kc" data-k="text" placeholder="Dùng {{ten}} để chèn tên người nhận">${esc(k.text)}</textarea></label>`)+(k.ch==='sms'?'<p class="sm mute" style="margin:-6px 0 14px">SMS không hỗ trợ file đính kèm.</p>':atcBox(k));
function kRe(){if(U.dlg?.[0]==='cnew'){const y=$('dialog').scrollTop;drawDlg();$('dialog').scrollTop=y}else render();castSum()}
Object.assign(A,{katc(d){U.kc.atc=d.k==='1';U.kq='';U.kc.files??=[];kRe()},katx(d){U.kc.files.splice(+d.n,1);kRe()}});
I.katf=(v,d,e)=>{const k=U.kc;k.files=e.checked?[...k.files,{id:d.id}]:k.files.filter(x=>x.id!==d.id);$('#atn').textContent=atN(k);$('#atv').textContent=k.files.some(x=>x.id&&con(x.id).type==='video')?' Video được gửi dưới dạng link xem.':'';castSum()};
I.katq=v=>{U.kq=v;$('#atl').innerHTML=atList(U.kc)};
A.kprev=d=>{const r=U.dlg?.[0]==='cnew'?U.dlg:null;if(r)U.rty=$('dialog').scrollTop;if(d.ch!=='email'){if(d.let)LT[d.let]=U.kc;U.ret=r;return fOpen(d)}A.prev(U.kc.tp?{obj:kMail(U.kc),ch:'email'}:{id:d.id,ch:'email'});U.ret=r;if(atcN(U.kc)){U.pv.fl=atcL(U.kc);pdraw()}};
I.katu=(v,d,e)=>{const k=U.kc;for(const f of e.files){if(!/\.(pdf|docx?|xlsx?|pptx?|png|jpe?g)$/i.test(f.name)){toast(`“${f.name}” không thuộc loại file được hỗ trợ.`);continue}FB[fkey({n:f.name,sz:f.size})]=f;if(!k.files.some(x=>x.n===f.name))k.files.push({n:f.name,sz:f.size})}kRe()};

/* ===== Tạo chiến dịch theo từng bước ===== */
const WZ={'':['type','info','content','review'],social:['type','info','content','sched','review'],cast:['type','info','aud','msg','review'],ads:['type','info','content','ad','review'],lead:['type','info','review']};
const WZT={type:'Loại chiến dịch',info:'Thông tin chung',content:'Nội dung',sched:'Kênh và lịch đăng',aud:'Tệp đối tượng',msg:'Soạn thông báo',ad:'Nền tảng và ngân sách',review:'Kiểm tra'};
const wSt=w=>WZ[w.kind][w.i];
const PCT={article:'Bài viết',poster:'Poster',video:'Video'};
const wBar=w=>{const s=WZ[w.kind];return`<ol class="stp" style="grid-template-columns:repeat(${s.length},1fr)">${s.map((k,i)=>`<li class="${i===w.i?'on':i<w.i?'ok':''}"><button data-a="wgo" data-n="${i}" ${i===w.i?'aria-current="step"':i<w.i?'':'disabled'}><i>${i<w.i?ico('check'):i+1}</i><span>${WZT[k]}</span></button></li>`).join('')}</ol>`};
/* Bài ghép: một bài viết làm phần chữ, kèm poster hoặc video */
const VD=c=>c.data.ratio==='9:16';
/* Loại bài của từng kênh: tên, khung preview, hàm chọn nội dung chính (null là không đăng được), lý do, nội dung kèm */
const FM={
 fb:{post:['Bài viết','feed',o=>o.a,'cần bài viết',o=>[...o.ps,...o.vs]],photo:['Ảnh','feed',o=>o.ps[0],'cần poster',o=>[o.a,...o.ps.slice(1)]],story:['Story','story',o=>o.ps[0]||o.vs.find(VD),'cần poster hoặc video dọc',()=>[]],reel:['Reels','reels',o=>o.vs.find(VD),'cần video dọc',o=>[o.a]],video:['Video','feed',o=>o.vs[0],'cần video',o=>[o.a]]},
 ig:{post:['Bài viết','feed',o=>o.ps[0],'cần poster',o=>[o.a,...o.ps.slice(1),...o.vs]],story:['Story','story',o=>o.ps[0]||o.vs.find(VD),'cần poster hoặc video dọc',()=>[]],reel:['Reels','reels',o=>o.vs.find(VD),'cần video dọc',o=>[o.a]]},
 tt:{video:['Video','fyp',o=>o.vs[0],'cần video',o=>[o.a]]},
 yt:{short:['Shorts','shorts',o=>o.vs.find(VD),'cần video dọc',o=>[o.a]],video:['Video','watch',o=>o.vs.find(v=>!VD(v)),'cần video ngang',o=>[o.a]]},
 zalo:{post:['Bài viết OA','read',o=>o.a||o.ps[0],'cần bài viết hoặc poster',o=>o.ps]},
 li:{post:['Bài viết','feed',o=>o.a,'cần bài viết',o=>o.ps],photo:['Ảnh','feed',o=>o.ps[0],'cần poster',o=>[o.a,...o.ps.slice(1)]]}};
const grpO=g=>{const c=g.ids.map(con);return{a:c.find(x=>x.type==='article'),ps:c.filter(x=>x.type==='poster'),vs:c.filter(x=>x.type==='video')}};
/* Loại quảng cáo của từng nền tảng trả phí */
const FA={fb:FM.fb,ig:FM.ig,tt:FM.tt,zalo:{post:['Bài viết','read',o=>o.a,'cần bài viết',o=>o.ps],photo:['Ảnh','read',o=>o.ps[0],'cần poster',o=>[o.a]]},gg:{search:['Tìm kiếm','search',o=>o.a,'cần bài viết',()=>[]],display:['Hiển thị','display',o=>o.ps[0],'cần poster',o=>[o.a]],short:['YouTube Shorts','shorts',o=>o.vs.find(VD),'cần video dọc',o=>[o.a]],video:['Video YouTube','watch',o=>o.vs.find(v=>!VD(v)),'cần video ngang',o=>[o.a]]}};
const wM=w=>w.kind==='ads'?FA:FM;
const fmOk=(g,ch,M=FM)=>{const o=grpO(g);return Object.keys(M[ch]||{}).filter(f=>M[ch][f][2](o))};
const grpCh=(g,ch,f,M=FM)=>{const o=grpO(g),m=M[ch][f]?.[2](o);return m?{content:m.id,att:[...new Set(M[ch][f][4](o).filter(x=>x&&x!==m).map(x=>x.id))]}:null};
const fmOf=p=>FM[p.ch]?.[p.fm]?p.fm:FM[p.ch]?fmOk({ids:[p.content,...(p.att||[])]},p.ch)[0]||'':'';
const fmL=p=>p.ch==='email'?'Email':FM[p.ch]?.[fmOf(p)]?.[0]||'Bài viết',fmP=p=>FM[p.ch]?.[fmOf(p)]?.[1]||'';
const grpT=g=>Object.entries(PCT).map(([k,t])=>[g.ids.filter(i=>con(i).type===k).length,t]).filter(x=>x[0]).map(([n,t])=>n>1?`${n} ${t.toLowerCase()}`:t).join(' + ');
const gN=w=>w.kind==='ads'?'Bộ nội dung':'Bài';
function wPlan(){const w=U.wz,M=wM(w),ads=w.kind==='ads',sg=JSON.stringify(w.gs);if(w.psg!==sg){w.psg=sg;w.fm={};w.posts=[]}const old=Object.fromEntries(w.posts.map(p=>[[p.g,p.ch,p.fm],p]));let n=0;const st=w.from>day(S.now)?w.from:day(addD(S.now,1)),inR=p=>day(p.at)>=w.from&&day(p.at)<=w.to&&p.at>S.now;w.posts=[];
 w.gs.forEach((g,i)=>{for(const ch of Object.keys(M)){if(!w.ch.includes(ch))continue;const ok=fmOk(g,ch,M);if(!ok.length)continue;const on=w.fm[i+ch]??=[ok[0]],d=day(addD(st,n++));Object.keys(M[ch]).filter(f=>on.includes(f)&&ok.includes(f)).forEach((f,q)=>{const o=old[[i,ch,f]];if(ads)return w.posts.push(o||{g:i,ch,fm:f,...grpCh(g,ch,f,M),budget:0});w.posts.push(o&&(o.ed||inR(o))?o:{g:i,ch,fm:f,...grpCh(g,ch,f),at:iso(new Date(+D(`${d>w.to?w.to:d}T${GOLD[ch]}`)+q*18e5))})})}});if(ads)adBud(w)}
const wCh=w=>`<div class="chg">${Object.keys(wM(w)).filter(c=>w.ch.includes(c)).map(c=>`<section class="chc"><div class="row sp"><span class="row" style="gap:9px">${chb(c)}<b>${cn(c)}</b></span><span class="sm mute">${w.posts.filter(p=>p.ch===c).length} ${w.kind==='ads'?'quảng cáo':'bài'}</span></div>${w.gs.map((g,i)=>{const ok=fmOk(g,c,wM(w)),on=w.fm[i+c]||[];return`<div class="chr">${w.gs.length>1?`<small>${gN(w)} ${i+1}: ${grpT(g)}</small>`:''}<div class="fmc">${Object.entries(wM(w)[c]).map(([f,x])=>ok.includes(f)?`<button data-a="wfm" data-g="${i}" data-c="${c}" data-f="${f}" aria-pressed="${on.includes(f)}">${ico(on.includes(f)?'check':'plus')}${x[0]}</button>`:`<button class="off" data-a="wfmx" data-t="${x[0]} trên ${cn(c)} ${x[3]}." aria-disabled="true">${x[0]}<small>${x[3]}</small></button>`).join('')}</div></div>`}).join('')}</section>`).join('')}</div>`;
const wLib=()=>{const w=U.wz,all=S.contents.filter(c=>okUse(c)&&PCT[c.type]),q=flat(w.q.trim()),l=all.filter(c=>(!w.ft||c.type===w.ft)&&(!q||flat(c.title+' '+c.tags.join(' ')).includes(q))),sel=w.gs[w.g].ids;
 return`<section class="panel"><div class="lbar" style="margin-bottom:14px"><div class="seg" role="group" aria-label="Loại nội dung">${[['','Tất cả'],...Object.entries(PCT)].map(([k,t])=>`<button data-a="wft" data-k="${k}" aria-pressed="${w.ft===k}">${t}<b>${k?all.filter(c=>c.type===k).length:all.length}</b></button>`).join('')}</div><label class="srch">${ico('search')}<input type="search" placeholder="Tìm nội dung" aria-label="Tìm nội dung" data-i="wq" value="${esc(w.q)}"></label></div>${tagRow('wz',all)}${sugG('wz',l,c=>{const on=sel.includes(c.id);return`<button class="wcard t-${c.type}" data-a="wpick" data-id="${c.id}" aria-pressed="${on}"><span class="cover">${cover(c)}</span><span class="wck">${on?ico('check'):ico('plus')}</span><span class="wtx"><small>${ico(TI[c.type])}${TY[c.type]}</small><b>${esc(c.title)}</b><small>${c.exp?'Hết hạn '+fd(c.exp):'Không giới hạn thời gian'}</small>${tgS(c)}</span></button>`})}<p class="sm mute mt">Chỉ hiện nội dung đã duyệt và còn hạn trong Kho nội dung.</p></section>`};
const wItem=(id,g)=>{const c=con(id);return`<li class="t-${c.type}"><span class="ib">${ico(TI[c.type])}</span><span><b>${esc(c.title)}</b><small>${TY[c.type]}</small></span><button class="dots" data-a="wrm" data-id="${id}" data-g="${g}" aria-label="Bỏ ${esc(c.title)}">${ico('trash-2')}</button></li>`};
const W={
 type:w=>`<h2 class="cq">Bạn muốn tạo loại chiến dịch nào?</h2><div class="tcs two wt4">${Object.entries(KD).map(([k,v])=>`<button class="k-${k}" data-a="wkind" data-k="${k}" aria-pressed="${w.kind===k}"><span class="ib">${ico(v[0])}</span><b>${v[1]} ${inf(k)}</b><small>${v[2]}</small></button>`).join('')}</div>`,
 info:w=>{const p=mpl(w.plan),i=(k,l,x)=>`<label class="f">${l}<input data-i="wz" data-k="${k}" value="${esc(w[k])}" ${x}></label>`;return`<section class="panel"><label class="f">Master Plan<select data-i="wz" data-k="plan">${opts(Object.fromEntries(S.plans.filter(q=>q.st!=='done').map(q=>[q.id,q.name])),w.plan,'Chọn Master Plan')}</select></label>${p?`<p class="sm mute" style="margin:-6px 0 14px">Kế hoạch từ ${fd(p.from)} đến ${fd(p.to)}.${w.kind==='ads'?` Ngân sách còn phân bổ được ${tr(Math.max(0,p.budget-alloc(p.id)))}.`:''}</p>`:''}${i('name','Tên chiến dịch','type="text" placeholder="Ví dụ: Tư vấn mùa thi tại Đồng Nai"')}<label class="f">Mô tả <span class="mute" style="font-weight:400">(không bắt buộc)</span><textarea rows="3" maxlength="500" data-i="wz" data-k="desc" placeholder="Ví dụ: Thu hút học sinh lớp 12 đăng ký tư vấn trước kỳ thi">${esc(w.desc)}</textarea></label><div class="fg">${i('from','Bắt đầu','type="date"')}${i('to','Kết thúc','type="date"')}${i('target',TGL[w.kind],'type="number" min="1"')}${w.kind==='cast'?i('target2',TG2,'type="number" min="1"'):''}${w.kind==='ads'?i('budget','Ngân sách (đồng)','type="number" min="0" step="500000"'):''}${w.kind==='cast'?'':`<label class="f">Đối tượng<select data-i="wz" data-k="aud">${opts(AU,w.aud)}</select></label>`}<label class="f">Phụ trách<select data-i="wz" data-k="owner" data-pp>${staffO(w.owner)}</select></label></div></section>`},
 content:w=>`<div class="c2 wc2">${wLib()}<aside><h2>${w.kind==='ads'?'Nội dung quảng cáo':'Bài đăng'} <span class="mute">(${w.gs.length})</span></h2><p class="sm mute">${w.kind==='ads'?'Mỗi bộ có thể kết hợp bài viết với poster, video. Một bộ chạy được trên nhiều nền tảng và nhiều loại quảng cáo. Nội dung bạn chọn sẽ vào bộ đang được tô viền.':'Mỗi bài có thể kết hợp bài viết với poster, video. Nội dung bạn chọn sẽ vào bài đang được tô viền.'}</p>${w.gs.map((g,i)=>`<section class="wgr${i===w.g?' on':''}"><div class="row sp"><button class="wgh" data-a="wg" data-n="${i}" aria-pressed="${i===w.g}"><b>${gN(w)} ${i+1}</b><small>${grpT(g)||'Chưa có nội dung'}</small></button>${w.gs.length>1?`<button class="btn s" data-a="wgx" data-n="${i}">Xóa</button>`:''}</div>${g.ids.length?`<ul>${g.ids.map(id=>wItem(id,i)).join('')}</ul>`:`<p class="sm mute">${i===w.g?'Chọn bài viết, poster hoặc video ở danh sách bên cạnh.':'Bấm vào đây để chọn nội dung.'}</p>`}${g.ids.length>1?`<button class="link sm" data-a="wsplit" data-n="${i}">${w.kind==='ads'?'Tách thành từng bộ riêng':'Tách thành từng bài riêng'}</button>`:''}</section>`).join('')}<button class="btn" style="width:100%" data-a="wga">${ico('plus')}Thêm ${w.kind==='ads'?'bộ nội dung':'bài'}</button></aside></div>`,
 sched:w=>`<section class="panel"><h3>Kênh đăng</h3><div class="chips">${Object.keys(CH).filter(k=>k!=='email').map(k=>`<button data-a="wch" data-k="${k}" aria-pressed="${w.ch.includes(k)}">${chb(k)}${CH[k][1]}${S.conn[k]?'':' (mất kết nối)'}</button>`).join('')}</div>${w.ch.length?`<h3 class="mt">Loại bài đăng trên từng kênh</h3><p class="sm mute" style="margin-bottom:10px">Chọn một hoặc nhiều loại cho mỗi kênh. Mỗi loại được chọn thành một bài trong lịch.</p>${wCh(w)}`:''}<h3 class="mt">Lịch đề xuất, ${w.posts.length} bài</h3><div class="tw"><table class="ltb ltl"><thead><tr><th class="n">STT</th><th>Kênh</th><th>Loại bài</th><th>Nội dung</th><th>Giờ đăng</th><th></th><th></th></tr></thead><tbody>${w.posts.map((p,i)=>`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap">${chb(p.ch)}${CH[p.ch][1]}</span></td><td><b class="nm1">${FM[p.ch][p.fm][0]}</b>${w.gs.length>1?`<div class="sm mute">Bài ${p.g+1}</div>`:''}</td><td><b class="nm1">${esc(con(p.content).title)}</b>${p.att.length?`<div class="sm mute">Kèm ${p.att.map(x=>`${TY[con(x).type].toLowerCase()} “${esc(con(x).title)}”`).join(', ')}</div>`:`<div class="sm mute">${TY[con(p.content).type]}</div>`}</td><td><input class="in" type="datetime-local" aria-label="Giờ đăng" data-i="wt" data-n="${i}" value="${p.at}" min="${S.now}"></td><td><button class="btn s" data-a="wpv" data-n="${i}">${ico('eye')}Preview</button></td><td><button class="btn s" data-a="wdel" data-n="${i}">Bỏ</button></td></tr>`).join('')||'<tr><td colspan="7" class="mute">Chưa có bài nào. Chọn kênh và loại bài ở trên.</td></tr>'}</tbody></table></div></section>`,
 aud:w=>`<section class="panel"><div class="row sp" style="margin-bottom:12px"><div><h3 style="margin:0">Chọn tệp nhận thông báo</h3><p class="sm mute">Danh sách lấy từ menu Tệp đối tượng.</p></div><button class="btn" data-a="audnew">${ico('plus')}Tạo tệp mới</button></div><label class="srch" style="margin-bottom:12px">${ico('search')}<input type="search" style="width:100%" placeholder="Tìm tệp theo tên" aria-label="Tìm tệp" data-i="waq" value="${esc(w.aq)}"></label><div class="tw"><table class="ltb tpt"><thead><tr><th></th><th class="n">STT</th><th>Tệp</th><th>Nguồn</th><th class="n">Trong tệp</th><th class="n">Email</th><th class="n">Zalo</th><th class="n">SMS</th></tr></thead><tbody>${S.auds.filter(a=>flat(a.name).includes(flat(w.aq.trim()))).map((a,i)=>`<tr class="${w.kc.aud===a.id?'sel':''}"><td><input type="radio" name="wtep" id="tep_${a.id}" data-i="wtep" data-id="${a.id}" ${w.kc.aud===a.id?'checked':''}></td><td class="n">${i+1}</td><td><label for="tep_${a.id}" class="nm1" style="cursor:pointer">${esc(a.name)}<div class="sm mute" style="font-weight:400">${a.desc?`<span class="ds1">${esc(a.desc)}</span>`:''}${esc(audNt(a))}</div></label></td><td>${isImp(a)?tag('Nhập ngoài','warn'):tag('Smart CRM','v')}</td><td class="n"><b>${nf(inAud(a).length)}</b></td>${['email','zalo','sms'].map(h=>`<td class="n">${nf(reach(a,h,'qc').ok.length)}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="8" class="mute">Không có tệp phù hợp.</td></tr>'}</tbody></table></div><p class="sm mute mts">Cột Email, Zalo, SMS là số người có thể nhận tin quảng cáo qua kênh đó.</p></section>`,
 msg:w=>{U.kc=w.kc;const k=w.kc,em=S.contents.filter(c=>c.type==='email'&&okUse(c));return`<div class="c2"><section class="panel"><label class="f">Tên thông báo<input type="text" data-i="kc" data-k="name" value="${esc(k.name)}" placeholder="Ví dụ: Nhắc lịch Open Day"></label>${tpBox(k)}<div class="sub">Kênh</div><div class="chips">${['email','zalo','sms'].map(h=>`<button data-a="kch" data-k="${h}" aria-pressed="${k.ch===h}">${chb(h)}${cn(h)}</button>`).join('')}</div>${castMsg(k,em)}<label class="f">Thời gian gửi<input type="datetime-local" data-i="kc" data-k="at" min="${S.now}" value="${k.at}"></label></section><aside class="sumbox"><p class="sm mute">Tệp: <b>${esc(audOf(k.aud).name)}</b></p><div class="sumbox" id="sum" style="padding:0;background:none;box-shadow:none">${castSH()}</div></aside></div>`},
 ad:w=>`<section class="panel"><h3>Nền tảng</h3><div class="chips">${Object.keys(FA).map(k=>`<button data-a="wch" data-k="${k}" aria-pressed="${w.ch.includes(k)}">${chb(k)}${cn(k)}${S.conn[k]?'':' (mất kết nối)'}</button>`).join('')}</div>${w.ch.length?`<h3 class="mt">Loại quảng cáo trên từng nền tảng</h3><p class="sm mute" style="margin-bottom:10px">Chọn một hoặc nhiều loại. Mỗi loại được chọn thành một quảng cáo có ngân sách riêng, dễ so sánh chi phí mỗi lead.</p>${wCh(w)}`:''}<div class="row sp mt"><h3 style="margin:0">Danh sách quảng cáo, ${w.posts.length} mục</h3>${w.posts.length?'<button class="btn s" data-a="wbud">Chia đều ngân sách</button>':''}</div><div class="tw mts"><table class="ltb ltl"><thead><tr><th class="n">STT</th><th>Nền tảng</th><th>Loại quảng cáo</th><th>Nội dung</th><th>Ngân sách mỗi ngày (đồng)</th><th></th><th></th></tr></thead><tbody>${w.posts.map((p,i)=>`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap">${chb(p.ch)}${cn(p.ch)}</span></td><td><b class="nm1">${FA[p.ch][p.fm][0]}</b>${w.gs.length>1?`<div class="sm mute">Bộ ${p.g+1}</div>`:''}</td><td>${cTx(p)}</td><td><input class="in" type="number" min="50000" step="50000" data-i="wad" data-k="budget" data-n="${i}" aria-label="Ngân sách mỗi ngày" value="${p.budget}"></td><td><button class="btn s" data-a="wpv" data-n="${i}">${ico('eye')}Preview</button></td><td><button class="btn s" data-a="wdel" data-n="${i}">Bỏ</button></td></tr>`).join('')||'<tr><td colspan="7" class="mute">Chưa có quảng cáo nào. Chọn nền tảng và loại quảng cáo ở trên.</td></tr>'}</tbody></table></div></section><section class="panel mt"><h3>Áp dụng cho mọi quảng cáo</h3><div class="fg mts"><label class="f">Ngân sách chiến dịch (đồng)<input type="number" min="0" step="500000" data-i="wabu" data-k="budget" value="${w.budget}"></label><label class="f">Nhắm đến<select data-i="was" data-k="t">${opts(ADT,w.as.t)}</select></label>${w.as.t==='area'?`<label class="f">Khu vực<input type="text" data-i="was" data-k="area" value="${esc(w.as.area)}" placeholder="Ví dụ: TP. Hồ Chí Minh, Đồng Nai"></label>`:`<label class="f">Tệp đối tượng<select data-i="was" data-k="aud">${opts(Object.fromEntries(S.auds.map(x=>[x.id,x.name])),w.as.aud)}</select></label>`}<label class="f">Từ ngày<input type="date" data-i="was" data-k="from" value="${w.as.from}"></label><label class="f">Đến ngày<input type="date" data-i="was" data-k="to" value="${w.as.to}"></label><label class="f">Trần chi phí mỗi lead (đồng)<input type="number" min="0" step="10000" data-i="was" data-k="max" value="${w.as.max}"></label></div><label class="ck"><input type="checkbox" data-i="was" data-k="auto" ${w.as.auto?'checked':''}><span>Tự dừng khi vượt trần</span></label>${w.axp?`<p class="sm mute">Ngày kết thúc lấy theo nội dung hết hạn sớm nhất, ${fd(w.axp)}.</p>`:''}<div id="wadn">${wAdN(w)}</div></section>`,
 review:w=>{const ed=(k,t)=>`<div class="row sp"><h3 style="margin:0">${t}</h3><button class="btn s" data-a="wgo" data-n="${WZ[w.kind].indexOf(k)}">Sửa</button></div>`,wr=wWarn(w);let b=`<section class="panel">${ed('info','Thông tin chung')}<div class="mts">${wzRev(w)}</div></section>`;
  if(w.kind==='social')b+=`<section class="panel mt">${ed('sched',`Bài đăng, ${w.posts.length} bài trên ${new Set(w.posts.map(p=>p.ch)).size} kênh`)}<div class="tw mts"><table class="ltb ltl"><thead><tr><th class="n">STT</th><th>Giờ đăng</th><th>Kênh</th><th>Loại bài</th><th>Nội dung</th></tr></thead><tbody>${w.posts.slice().sort((a,b)=>a.at.localeCompare(b.at)).map((p,i)=>`<tr><td class="n">${i+1}</td><td class="tm">${fdt(p.at)}</td><td><span class="row" style="flex-wrap:nowrap">${chb(p.ch)}${CH[p.ch][1]}</span></td><td>${FM[p.ch][p.fm][0]}</td><td>${esc(con(p.content).title)}${attT(p)}</td></tr>`).join('')}</tbody></table></div></section>`;
  if(w.kind==='cast')b+=`<section class="panel mt">${ed('msg',w.skip?'Thông báo':'Thông báo đầu tiên')}<dl class="mts"><dt>Tệp đối tượng</dt><dd>${esc(audOf(w.kc.aud).name)}, ${nf(inAud(audOf(w.kc.aud)).length)} người</dd>${w.skip?'<dt>Thông báo</dt><dd>Soạn sau khi tạo chiến dịch</dd>':`<dt>Tên thông báo</dt><dd>${esc(w.kc.name)}</dd><dt>Loại tin</dt><dd>${kdL(w.kc)}${tpRec(w.kc)?`: ${esc(tpRec(w.kc).n)}`:''}</dd><dt>Kênh</dt><dd>${cn(w.kc.ch)}</dd><dt>${w.kc.ch==='email'?'Email':'Nội dung'}</dt><dd>${esc(w.kc.ch==='email'?w.kc.tp?w.kc.sj:con(w.kc.content).title:full(w.kc))}</dd>${w.kc.ch==='sms'?'':`<dt>Đính kèm</dt><dd>${atcN(w.kc)?atcL(w.kc).map(x=>`${esc(x.n)} (${esc(x.s)})`).join('<br>'):'Không'}</dd>`}<dt>Thời gian gửi</dt><dd>${fdt(w.kc.at)}</dd><dt>Sẽ nhận tin</dt><dd>${nf(reach(audOf(w.kc.aud),w.kc.ch,w.kc.kind).ok.length)} người</dd>`}</dl></section>`;
  if(w.kind==='ads')b+=`<section class="panel mt">${ed('ad',`Quảng cáo, ${w.posts.length} mục trên ${new Set(w.posts.map(p=>p.ch)).size} nền tảng`)}<div class="tw mts"><table class="ltb ltl"><thead><tr><th class="n">STT</th><th>Nền tảng</th><th>Loại quảng cáo</th><th>Nội dung</th><th>Ngân sách mỗi ngày</th></tr></thead><tbody>${w.posts.map((p,i)=>`<tr><td class="n">${i+1}</td><td><span class="row" style="flex-wrap:nowrap">${chb(p.ch)}${cn(p.ch)}</span></td><td>${FA[p.ch][p.fm][0]}</td><td>${esc(con(p.content).title)}${attT(p)}</td><td>${tr(p.budget)}</td></tr>`).join('')}</tbody></table></div><p class="sm mute mts">Chạy từ ${fd(w.as.from)} đến ${fd(w.as.to)}. ${ADT[w.as.t]} ${esc(w.as.t==='area'?w.as.area:audOf(w.as.aud).name)}.</p></section>`;
  if(w.kind==='lead')b+='<p class="note ok mt">Sau khi tạo, hệ thống mở luôn phần tạo QR, landing page hoặc form.</p>';
  return b+(wr.length?`<ul class="note mt">${wr.map(x=>`<li>${x}</li>`).join('')}</ul>`:w.kind==='lead'?'':'<p class="note ok mt">Đã đủ thông tin để tạo chiến dịch.</p>')}
};
const cTx=p=>`<b class="nm1">${esc(con(p.content).title)}</b>${p.att?.length?`<div class="sm mute">Kèm ${p.att.map(x=>`${TY[con(x).type].toLowerCase()} “${esc(con(x).title)}”`).join(', ')}</div>`:`<div class="sm mute">${TY[con(p.content).type]}</div>`}`;
/* Chia đều phần ngân sách còn lại cho các quảng cáo chưa chỉnh tay */
function adBud(w){const f=w.posts.filter(p=>!p.ed);if(!f.length||!w.as)return;const d=Math.max(1,wDays(w)),left=+w.budget/d-w.posts.filter(p=>p.ed).reduce((t,p)=>t+p.budget,0),b=Math.max(50000,Math.floor(left/f.length/10000)*10000);f.forEach(p=>p.budget=b)}
const wDays=w=>Math.round((D(w.as.to+'T00:00')-D(w.as.from+'T00:00'))/864e5)+1;
const wAdT=w=>Math.max(0,wDays(w))*w.posts.reduce((t,p)=>t+(+p.budget||0),0);
const wAdN=w=>{const t=wAdT(w),o=t>+w.budget;return`<p class="note ${o?'bad':'ok'} mts">Dự kiến chi ${tr(t)} trong ${Math.max(0,wDays(w))} ngày, ngân sách chiến dịch ${tr(+w.budget)}.${o?' Mỗi quảng cáo cần tối thiểu 50,000 đ một ngày. Tăng ngân sách chiến dịch, bỏ bớt quảng cáo hoặc rút ngắn thời gian.':''}</p>`};
const wWarn=w=>{const o=[],lost=w.kind==='social'||w.kind==='ads'?w.posts.map(p=>p.ch):[],b=[...new Set(lost)].filter(k=>!S.conn[k]);if(b.length)o.push(`${b.map(cn).join(', ')} đang mất kết nối. Kết nối lại trước giờ chạy, nếu không sẽ bị lỗi.`);return o};
/* Lỗi của từng bước, rỗng là được đi tiếp */
const wErr=(w,s)=>{if(s==='type')return w.kind?'':'Chọn loại chiến dịch.';if(s==='info')return cErr(w);
 if(s==='content')return w.gs.some(g=>g.ids.length)?'':'Chọn ít nhất một nội dung.';
 if(s==='sched'){if(!w.posts.length)return'Cần ít nhất một bài trong lịch.';const a=w.posts.find(p=>p.at<=S.now||day(p.at)<w.from||day(p.at)>w.to);if(a)return`Bài lúc ${fdt(a.at)} nằm ngoài thời gian chiến dịch, ${fd(w.from)} đến ${fd(w.to)}.`;const x=w.posts.find(p=>expAt(exC(p),p.at));return x?`“${exC(x).title}” hết hạn ngày ${fd(exC(x).exp)}, trước giờ đăng.`:''}
 if(s==='aud')return audOf(w.kc.aud)?inAud(audOf(w.kc.aud)).length?'':'Tệp này chưa có lead nào.':'Chọn một tệp đối tượng.';
 if(s==='msg'){if(w.skip)return'';const k=w.kc,e=castErr(k).e;return e[0]||(day(k.at)<w.from||day(k.at)>w.to?`Thời gian gửi phải nằm trong chiến dịch, ${fd(w.from)} đến ${fd(w.to)}.`:'')}
 if(s==='ad'){const a=w.as;if(!w.posts.length)return'Chọn ít nhất một loại quảng cáo.';const ce=cErr(w);if(ce)return ce;if(a.t==='area'&&!a.area.trim())return'Nhập khu vực.';if(a.t!=='area'&&!audOf(a.aud))return'Chọn tệp đối tượng.';if(!a.from||!a.to||a.to<a.from||a.from<w.from||a.to>w.to)return`Ngày chạy phải nằm trong chiến dịch, ${fd(w.from)} đến ${fd(w.to)}.`;if(w.posts.some(p=>!(p.budget>=50000)))return'Ngân sách mỗi ngày tối thiểu 50,000 đồng.';const x=w.posts.flatMap(ptsC).find(c=>c.exp&&a.to>c.exp);if(x)return`“${x.title}” hết hạn ngày ${fd(x.exp)}. Chọn ngày kết thúc sớm hơn.`;return wAdT(w)>+w.budget?'Tổng chi dự kiến vượt ngân sách chiến dịch.':''}
 return''};
V.cwiz=()=>{const w=U.wz;if(!w){U.view='camps';return V.camps()}const s=wSt(w),last=s==='review',bp=w.bp&&mpl(w.bp);
 return`<button class="back" data-a="${bp?'plan':'go'}" ${bp?`data-id="${bp.id}"`:'data-v="camps"'}>${ico('arrow-left')}${bp?esc(bp.name):'Chiến dịch'}</button><div class="head" style="margin-bottom:14px"><div class="row"><h1>Tạo chiến dịch</h1>${w.kind&&w.i?`<span class="cty k-${w.kind}">${ico(KD[w.kind][0])}${KD[w.kind][1]}</span>`:''}</div></div>${wBar(w)}${W[s](w)}${s==='type'?'':navB('<button class="btn big" data-a="wback">Quay lại</button>',last?'<button class="btn big" data-a="wdraft">Lưu bản nháp</button><button class="btn p big" data-a="wdone">Tạo chiến dịch</button>':`${s==='msg'?'<button class="btn big" data-a="wskip">Soạn sau</button>':''}<button class="btn p big" data-a="wnext">Tiếp tục</button>`)}`};
const wTo=n=>{U.wz.i=n;render();scrollTo(0,0)};
function wEnter(w,s){
 if(s==='sched'){w.gs=w.gs.filter(g=>g.ids.length);w.g=0;wPlan()}
 if(s==='ad'){w.as??={t:'sim',aud:S.auds[0]?.id,area:'',from:w.from,to:w.to,max:300000,auto:true};const xs=w.gs.flatMap(g=>g.ids).map(i=>con(i).exp).filter(x=>x&&x>=w.from).sort()[0],zz=xs&&xs<w.to?xs:w.to,sg=w.from+zz;if(w.asg!==sg){w.as.from=w.from;w.as.to=zz;w.asg=sg}w.axp=zz<w.to?zz:'';w.gs=w.gs.filter(g=>g.ids.length);w.g=0;wPlan()}
 if(s==='msg'){w.skip=false;if(!w.kc.name)w.kc.name=w.name.trim();if(day(w.kc.at)<w.from||day(w.kc.at)>w.to)w.kc.at=w.from+'T09:00';if(w.kc.at<=S.now)w.kc.at=day(addD(S.now,1))+'T09:00'}}
Object.assign(A,{
 wiz(d={}){const k=d.kind||'',w=U.wz={i:k?1:0,kind:k,bp:d.plan||'',plan:d.plan||(S.plans.filter(p=>p.st!=='done').length===1?S.plans[0].id:''),name:'',desc:'',aud:'hs12',owner:OWN[0],from:day(addD(S.now,1)),to:day(addD(S.now,30)),target:50,target2:5,budget:5000000,ch:k==='ads'?['fb','ig','tt']:['fb','ig','zalo'],posts:[],gs:[{ids:[]}],g:0,ft:'',q:'',aq:'',kc:{name:'',kind:'qc',aud:'',ch:'email',content:'',text:'',ab:false,at:'',atc:false,files:[]}};w.kc.at=w.from+'T09:00';fitP(w);go('cwiz')},
 wkind(d){const w=U.wz;if(w.kind!==d.k){w.kind=d.k;w.psg='';w.ch=d.k==='ads'?['fb','ig','tt']:['fb','ig','zalo']}wTo(1)},wgo(d){if(+d.n<U.wz.i)wTo(+d.n)},wback(){wTo(U.wz.i-1)},
 wnext(){const w=U.wz,e=wErr(w,wSt(w));if(e)return toast(e);wEnter(w,WZ[w.kind][w.i+1]);wTo(w.i+1)},
 wskip(){const w=U.wz;w.skip=true;wTo(w.i+1)},
 wft(d){U.wz.ft=d.k;render()},wg(d){U.wz.g=+d.n;render()},
 wga(){const w=U.wz,e=w.gs.findIndex(g=>!g.ids.length);if(e>=0)w.g=e;else{w.gs.push({ids:[]});w.g=w.gs.length-1}render()},
 wgx(d){const w=U.wz;w.gs.splice(+d.n,1);w.g=Math.min(w.g>+d.n?w.g-1:w.g,w.gs.length-1);render()},
 wsplit(d){const w=U.wz,g=w.gs[+d.n];w.gs.splice(+d.n,1,...g.ids.map(i=>({ids:[i]})));w.g=+d.n;render()},
 wrm(d){const g=U.wz.gs[+d.g];g.ids=g.ids.filter(x=>x!==d.id);render()},
 wpick(d){const w=U.wz,t=con(d.id).type,l=w.gs[w.g].ids,i=l.indexOf(d.id);if(i>=0)l.splice(i,1);else{{if(t==='article'&&l.some(x=>con(x).type==='article'))return toast((w.kind==='ads'?'Mỗi bộ chỉ có một bài viết làm phần chữ. Bấm “Thêm bộ nội dung” để tạo bộ khác.':'Mỗi bài chỉ có một bài viết làm phần chữ. Bấm “Thêm bài” để tạo bài khác.'));if(l.length>=10)return toast('Kết hợp tối đa 10 nội dung.')}l.push(d.id)}render()},
 wch(d){const w=U.wz;w.ch=w.ch.includes(d.k)?w.ch.filter(x=>x!==d.k):[...w.ch,d.k];wPlan();render()},wdel(d){const w=U.wz,p=w.posts[+d.n],k=p.g+p.ch;w.fm[k]=w.fm[k].filter(f=>f!==p.fm);wPlan();render()},
 wfm(d){const w=U.wz,l=w.fm[d.g+d.c]??=[],i=l.indexOf(d.f);i<0?l.push(d.f):l.splice(i,1);wPlan();render()},wfmx(d){toast(d.t)},
 wpv(d){const p=U.wz.posts[+d.n];pvAd(p,U.wz.kind==='ads'?{l:FA[p.ch][p.fm][0],bd:p.budget}:{l:FM[p.ch][p.fm][0],at:p.at},wM(U.wz)[p.ch][p.fm][1])},
 wbud(){const w=U.wz;w.posts.forEach(p=>p.ed=0);adBud(w);render()},
 wdraft(){A.wdone({dr:1})},
 wdone(d){const dr=!!(d&&d.dr),w=U.wz;for(const[i,s]of WZ[w.kind].entries()){const e=wErr(w,s);if(e){wTo(i);return toast(e)}}
  const id='c'+(++S.seq),k=w.kind,ld=S.role==='lead';S.camps.unshift({id,kind:k,plan:w.plan,name:w.name.trim(),desc:w.desc.trim(),aud:w.aud,from:w.from,to:w.to,target:+w.target,budget:k==='ads'?+w.budget:0,on:!dr,ran:!dr,owner:w.owner,ch:k==='social'?[...new Set(w.posts.map(p=>p.ch))]:[],...(k==='cast'?{tep:w.kc.aud,target2:+w.target2}:{})});let m='Đã tạo chiến dịch';
  if(k==='social'){for(const p of w.posts)S.posts.push({id:'p'+(++S.seq),camp:id,status:'scheduled',content:p.content,...(p.att.length?{att:p.att}:{}),ch:p.ch,fm:p.fm,at:p.at});m+=`, ${w.posts.length} bài đã vào lịch`}
  if(k==='cast'&&!w.skip){const q=w.kc;S.casts.push({...q,camp:id,id:'k'+(++S.seq),ab:q.ch==='email'&&q.ab,st:ld?'scheduled':'review'});m+=ld?', thông báo đã lên lịch':', thông báo chờ duyệt'}
  if(k==='ads'){const a=w.as;for(const p of w.posts.slice().reverse())S.ads.unshift({id:'d'+(++S.seq),name:`${con(p.content).title}, ${FA[p.ch][p.fm][0]}`,camp:id,ch:p.ch,fm:p.fm,content:p.content,...(p.att.length?{att:p.att}:{}),t:a.t,aud:a.t==='area'?'':a.aud,area:a.area,budget:+p.budget,from:a.from,to:a.to,max:+a.max,auto:a.auto,spend:0,imp:0,clk:0,st:ld?'on':'review'});m+=`, ${w.posts.length} quảng cáo ${ld?'sẵn sàng chạy':'chờ duyệt'}`}
  U.wz=null;U.camp=id;go('camp');if(dr)return toast('Đã lưu chiến dịch thành bản nháp. Kích hoạt khi sẵn sàng.');toast(m);if(k==='cast'&&w.skip)A.castnew({camp:id});if(k==='lead')A.ptnew({camp:id})}
});
onChange.wz=(v,d)=>{if(d.k==='plan'){fitP(U.wz);render()}};
I.wq=v=>{U.wz.q=v;render()};I.waq=v=>{U.wz.aq=v;render()};I.wtep=(v,d)=>{U.wz.kc.aud=d.id;render()};I.wt=(v,d)=>{if(v){const p=U.wz.posts[+d.n];p.at=v;p.ed=1}};
I.wad=(v,d)=>{const w=U.wz;w.posts[+d.n].budget=+v;w.posts[+d.n].ed=1;$('#wadn').innerHTML=wAdN(w)};
I.was=(v,d,e)=>{const w=U.wz;w.as[d.k]=d.k==='auto'?e.checked:d.k==='max'?+v:v;if(d.k==='from'||d.k==='to')adBud(w);if(d.k==='t'||d.k==='from'||d.k==='to')render();else $('#wadn').innerHTML=wAdN(w)};
const kc1=I.kc;I.kc=(v,d)=>{kc1(v,d);const e=$('#emp');if(d.k==='content'&&e)e.innerHTML=emPv(U.kc)};

/* File đính kèm hiển thị trong Preview email */
const atcL=k=>k&&atcN(k)?[...(hasL(k)?[{lk:(LT[k.id||'new']=k,k.id||'new'),ic:'file-text',n:tpFile(k),s:'Thư PDF',t:'brochure'}]:[]),...(k.ch!=='sms'&&k.atc?k.files||[]:[]).map(f=>{const c=f.id&&con(f.id);return c?{id:c.id,ic:TI[c.type],n:c.type==='video'?c.title:`${c.title}.${c.type==='poster'?'png':'pdf'}`,s:c.type==='video'?'Link xem video':TY[c.type],t:c.type}:{f:fkey(f),ic:/\.(png|jpe?g)$/i.test(f.n)?'image':'file-text',n:f.n,s:fsz(f.sz),t:'article'}})]:null;
const atcV=m=>{const l=U.pv?.fl;if(!l?.length)return'';const el=(x,c,h)=>`<button class="${c} t-${x.t}" data-a="pvat" ${x.lk?`data-let="${x.lk}"`:x.id?`data-id="${x.id}"`:`data-f="${esc(x.f)}"`} aria-label="Xem ${esc(x.n)}">${h}</button>`;
 if(m==='row')return`<span class="gch">${l.map(x=>el(x,'gcp',ico(x.ic)+`<em>${esc(x.n)}</em>`)).join('')}</span>`;
 if(m==='side')return`<div><h3>File đính kèm (${l.length})</h3><div class="sat">${l.map(x=>el(x,'sai',`<span class="ib">${ico(x.ic)}</span><span><b>${esc(x.n)}</b><small>${esc(x.s)}, bấm để xem</small></span>`)).join('')}</div></div>`;
 return`<div class="gat ${m}"><b>${l.length} file đính kèm</b><div>${l.map(x=>el(x,'gac',`<span class="cover">${x.id?cover(con(x.id)):ico(x.ic)}</span><span class="gan">${ico(x.ic)}<span><b>${esc(x.n)}</b><small>${esc(x.s)}</small></span></span>`)).join('')}</div></div>`};
Object.assign(A,{pvat(d){const u=U.pv;pstop();fOpen(d,u)},pvup(){pstop();U.pv=U.pv.up;pdraw()}});

/* ===== Xem riêng nội dung của một file, không kèm khung nền tảng ===== */
const FB={},fkey=f=>f.n+'|'+f.sz;let fUrl='';
function fOpen(d,up){clearTimeout(vt);if(fUrl){URL.revokeObjectURL(fUrl);fUrl=''}const c=d.id&&con(d.id),b=d.f&&FB[d.f];if(b)fUrl=URL.createObjectURL(b);U.pv={file:d.let?{n:tpFile(LT[d.let]),s:'Thư PDF'}:{n:c?c.title:d.f.split('|')[0],s:c?TY[c.type]:fsz(+d.f.split('|')[1])},c:d.let?{title:'',type:'letter',data:{},k:LT[d.let]}:c||{title:'',type:'file',data:{}},at:null,ch:'',pl:'',sc:0,play:false,more:false,up};U.dlg=['prev'];pdraw()}
A.fview=d=>fOpen(d);
const fBody=()=>{const c=U.pv.c,n=U.pv.file.n;if(c.type==='letter')return letH(c.k);if(c.type==='poster')return`<div class="fvp">${poster(c.data)}</div>`;if(c.type==='video')return`<div class="fvv${c.data.ratio==='16:9'?' w':''}">${vbox(c)}<p class="sm">Cảnh ${U.pv.sc%c.data.scenes.length+1}/${c.data.scenes.length}${c.data.scenes[U.pv.sc%c.data.scenes.length].vo?`. Lời đọc: ${esc(c.data.scenes[U.pv.sc%c.data.scenes.length].vo)}`:''}</p></div>`;if(c.data.pn)return`<div class="prt ${c.type}">${broHTML(c)}</div>`;
 if(fUrl&&/\.(png|jpe?g)$/i.test(n))return`<img class="fvi" src="${fUrl}" alt="${esc(n)}">`;if(fUrl&&/\.pdf$/i.test(n))return`<iframe class="fvf" src="${fUrl}" title="${esc(n)}"></iframe>`;
 return`<div class="fvn"><span class="ib">${ico('file-text')}</span><b>${esc(n)}</b><p class="mute">${fUrl?'Loại file này không xem trực tiếp trên trình duyệt được. Tải về để mở.':'Bản demo không lưu file tải lên sau khi tải lại trang. Chọn lại file để xem.'}</p></div>`};
const prev2=G.prev;G.prev=()=>{const p=U.pv;if(!p.file)return prev2();return dh(esc(p.file.n),`<p class="sm mute">${esc(p.file.s)}</p>`).replace('<button class="btn s" data-a="close">',`<span class="row" style="margin-left:auto">${fUrl?`<a class="btn s" href="${fUrl}" download="${esc(p.file.n)}">Tải về</a>`:''}${p.up?`<button class="btn s" data-a="pvup">${ico('arrow-left')}Quay lại email</button>`:''}</span><button class="btn s" data-a="close">`)+`<div class="pvm fvm">${fBody()}</div>`};

/* ===== Chỉnh sửa thông báo chưa gửi ===== */
A.castedit=d=>{const k=S.casts.find(x=>x.id===d.id);if(k.rc)return toast('Thông báo đã gửi nên không chỉnh sửa được.');const q=U.kc=JSON.parse(JSON.stringify(k)),m=[];q.files=q.files||[];q.text=q.text||'';q.content=q.content||'';q.files.length||(q.atc=false);if(q.content&&!okUse(con(q.content))){q.content='';m.push('email')}const n=q.files.length;q.files=q.files.filter(f=>!f.id||okUse(con(f.id)));if(q.files.length<n)m.push('file đính kèm');if(q.at<=S.now)q.at=day(addD(S.now,1))+'T09:00';U.dlg=['cnew'];drawDlg();castSum();if(m.length)toast(`Chọn lại ${m.join(' và ')}: nội dung cũ đã hết hạn hoặc chưa được duyệt.`)};
function castUpd(k){const o=S.casts.find(x=>x.id===k.id);if(!o||o.rc){close();render();return toast('Thông báo vừa được gửi nên không lưu thay đổi được.')}const ld=S.role==='lead';Object.assign(o,k,{ab:k.ch==='email'&&k.ab,st:ld?'scheduled':'review'});if(k.ch==='email'&&!k.tp)o.text='';else if(k.ch!=='email'||k.tp) o.content='';if(k.ch==='sms'){o.atc=false;o.files=[]}delete o.err;close();U.camp=o.camp;render();toast(ld?`Đã lưu “${o.name}”, gửi lúc ${fdt(o.at)}`:`Đã lưu và gửi duyệt “${o.name}”`)}

/* ===== Dropdown chọn nhiều (điều kiện lọc của tệp đối tượng) ===== */
const msTx=(o,v,ph)=>{const l=o.filter(([i])=>v.includes(i)).map(x=>x[1]);return l.length?l.slice(0,2).map(x=>`<span class="rch">${esc(x)}</span>`).join('')+(l.length>2?`<span class="rch">+${l.length-2}</span>`:''):`<span class="mute">${ph||'Tất cả'}</span>`};
const msO={};
/* Nơi lưu lựa chọn: trường tổ chức event hoặc điều kiện của tệp */
const msV=k=>k==='sch'?U.sch:U.ad.rule[k],msPh=k=>k==='sch'?'Chọn trường':'';
const msel=(k,o,v)=>{msO[k]=o;return`<div class="msw"><button type="button" class="ms" id="ms_${k}" popovertarget="msp_${k}" aria-labelledby="msl_${k} ms_${k}" aria-expanded="false">${msTx(o,v,msPh(k))}</button><div class="msp" id="msp_${k}" popover role="group" aria-labelledby="msl_${k}">${o.length>5?`<label class="srch">${ico('search')}<input type="search" placeholder="${k==='sch'?'Tìm theo tên trường hoặc tỉnh thành':'Tìm'}" aria-label="Tìm lựa chọn" data-i="msq"></label>`:''}<div class="msl">${o.map(([i,t])=>`<label><input type="checkbox" data-i="msc" data-k="${k}" data-v="${i}" ${v.includes(i)?'checked':''}><span>${esc(t)}</span></label>`).join('')}<p class="sm mute" hidden>${k==='sch'?'Chưa có trường này trong danh sách.':'Không có lựa chọn phù hợp.'}</p></div><div class="msf">${k==='sch'?'<button type="button" class="link sm" data-a="schadd" hidden></button>':`<button type="button" class="link sm" data-a="msall" data-k="${k}">Chọn tất cả</button>`}<button type="button" class="link sm" data-a="msnone" data-k="${k}">Bỏ chọn</button><button type="button" class="btn s p" popovertarget="msp_${k}" popovertargetaction="hide">Xong</button></div></div></div>`};
const msUp=k=>{const v=msV(k);$('#ms_'+k).innerHTML=msTx(msO[k],v,msPh(k));$$(`#msp_${k} [data-i=msc]`).forEach(x=>x.checked=v.includes(k==='st'?+x.dataset.v:x.dataset.v));if(k==='sch'){schNt();return msPos(k)}const b=document.createElement('div');b.innerHTML=G.aud();const s=$('dialog .sumbox');if(s)s.innerHTML=b.querySelector('.sumbox').innerHTML;msPos(k)};
const msPos=k=>{const b=$('#ms_'+k),p=$('#msp_'+k);if(!b||!p.matches(':popover-open'))return;const r=b.getBoundingClientRect(),h=p.offsetHeight;p.style.width=r.width+'px';p.style.left=r.left+'px';p.style.top=(r.bottom+5+h>innerHeight-8&&r.top-h-5>8?r.top-h-5:Math.max(8,Math.min(r.bottom+5,innerHeight-h-8)))+'px'};
I.msc=(v,d,e)=>{const l=msV(d.k),x=d.k==='st'?+d.v:d.v,i=l.indexOf(x);e.checked?i<0&&l.push(x):i>=0&&l.splice(i,1);msUp(d.k)};
I.msq=(v,d,e)=>{const p=e.closest('.msp'),q=flat(v.trim());let n=0;p.querySelectorAll('.msl label').forEach(l=>{const s=!q||flat(l.textContent).includes(q);l.hidden=!s;n+=s});p.querySelector('.msl p').hidden=!!n;const b=p.querySelector('[data-a=schadd]');if(b){const w=v.trim().replace(/\s+/g,' ');b.hidden=n>0||w.length<4||Object.values(schAll()).some(x=>flat(x[0])===flat(w));b.textContent=`Thêm “${w}”`;b.dataset.n=w}};
Object.assign(A,{msall(d){U.ad.rule[d.k]=msO[d.k].map(x=>x[0]);msUp(d.k)},msnone(d){msV(d.k).length=0;msUp(d.k)}});
document.addEventListener('toggle',e=>{const p=e.target;if(!p.classList?.contains('msp'))return;const k=p.id.slice(4),b=$('#ms_'+k),o=e.newState==='open';b?.setAttribute('aria-expanded',o);if(o){msPos(k);p.querySelector('input').focus({preventScroll:true})}else{const q=p.querySelector('[data-i=msq]');if(q&&q.value){q.value='';I.msq('',{},q)}}},true);
for(const ev of['scroll','resize'])addEventListener(ev,e=>{if(e.target.closest?.('.msp'))return;const p=$('.msp:popover-open');if(p)msPos(p.id.slice(4))},true);
/* ===== 6 loại tin theo Conversation Activity của CRM hiện tại =====
   Hồ sơ, học bổng, sự kiện dưới đây là dữ liệu mẫu, bản thật lấy từ CRM. */
const LT={};
const T6={
 teaser:{n:'Chào mừng tân sinh viên',g:'Chào mừng',d:'Chuỗi tin truyền cảm hứng dành riêng cho thế hệ sinh viên khóa mới',ic:'party-popper',c:'#1F5BD8',h:'THƯ CHÀO MỪNG TÂN SINH VIÊN',cta:'Xem hành trình tân sinh viên',sj:()=>`{{ten}} ơi, ${UNI} chào đón bạn`,
  sec:()=>[[`Chào mừng bạn đến với ${UNI}. Chúng tôi rất vui khi bạn quan tâm và lựa chọn đồng hành cùng trường.`,`${UNI} gửi đến bạn lời chào mừng thân mến. Một chặng đường mới đang chờ bạn phía trước.`],['Những tuần đầu tiên, bạn sẽ làm quen với giảng viên, bạn cùng lớp, câu lạc bộ và cách học ở đại học.','Bạn sẽ có thời gian làm quen với lớp học, khuôn viên trường và các hoạt động sinh viên trước khi bước vào học kỳ chính.'],['Nếu cần hỗ trợ về hồ sơ, chỗ ở hoặc lịch học, bạn chỉ cần trả lời tin này, Phòng Tuyển sinh sẽ liên hệ lại.','Có điều gì chưa rõ, bạn cứ phản hồi ngay tại đây. Chúng tôi sẽ hỗ trợ từng bước cho đến ngày nhập học.']],
  msg:()=>`${UNI} chào mừng {{ten}}. Trường gửi bạn thư chào mừng và những điều cần biết cho tân sinh viên.`},
 alumni:{n:'Giới thiệu Cựu sinh viên tiêu biểu',g:'Cựu sinh viên',d:'Xây dựng lòng tin qua câu chuyện của cựu sinh viên',ic:'graduation-cap',c:'#7C3AED',h:'THƯ GIỚI THIỆU CỰU SINH VIÊN TIÊU BIỂU',cta:'Xem câu chuyện cựu sinh viên',pick:'Chọn cựu sinh viên',lt:'Thành tích',
  rec:[{id:'al1',n:'Trần Minh Khang',i:[['Ngành','Công nghệ thông tin'],['Khóa','2021']],l:['Top 1 cuộc thi lập trình cấp quốc gia']},{id:'al2',n:'Lê Hoàng Yến',i:[['Ngành','Quản trị kinh doanh'],['Khóa','2020']],l:['Đồng sáng lập một dự án khởi nghiệp sinh viên']}],
  sj:x=>`Gặp ${x.n}, cựu sinh viên ngành ${x.i[0][1]}`,
  sec:x=>[[`Trường xin giới thiệu với bạn ${x.n}, cựu sinh viên khóa ${x.i[1][1]}, ngành ${x.i[0][1]}.`,`Hôm nay, ${UNI} muốn kể cho bạn nghe về ${x.n}, từng là sinh viên ngành ${x.i[0][1]} khóa ${x.i[1][1]}.`],['Câu chuyện của cựu sinh viên giúp bạn hình dung rõ hơn việc học trên lớp gắn với công việc sau này như thế nào.','Qua hành trình này, bạn có thể thấy những gì học ở trường được dùng ra sao khi đi làm.'],['Nếu muốn trao đổi trực tiếp về ngành học, bạn hãy phản hồi tin này, trường sẽ sắp xếp buổi tư vấn.','Bạn muốn hỏi thêm về ngành hoặc cơ hội thực tập, hãy trả lời tin này để được kết nối.']],
  msg:x=>`Chào {{ten}}, trường gửi bạn câu chuyện của ${x.n}, cựu sinh viên ngành ${x.i[0][1]}. Phản hồi tin này nếu bạn muốn được tư vấn về ngành.`},
 tour:{n:'Tham quan GDU',g:'Tham quan ảo',d:'Khám phá không gian học tập qua chuyến tham quan ảo 360 độ',ic:'map',c:'#0F766E',h:'THƯ MỜI THAM QUAN GDU',cta:'Bắt đầu tham quan 360 độ',pick:'Chọn chuyến tham quan',lt:'Điểm dừng chính',
  rec:[{id:'to1',n:'Một ngày là sinh viên GDU',i:[],l:['Cổng trường','Sân bóng','Căn tin']},{id:'to2',n:'Sinh viên năng động',i:[],l:['Cổng trường','Sân trường','Khu hoạt động nhóm']},{id:'to3',n:'Dấu ấn GDU',i:[],l:['Sân bóng','Căn tin']}],
  sj:x=>`Mời {{ten}} tham quan GDU: ${x.n}`,
  sec:x=>[[`Trường mời bạn tham gia chuyến tham quan ảo “${x.n}”, xem trước không gian học tập ngay trên điện thoại.`,`Chưa có dịp ghé trường, bạn vẫn có thể đi một vòng cùng chuyến tham quan ảo “${x.n}”.`],[`Chuyến đi có ${x.l.length} điểm dừng: ${x.l.map(q=>q.toLowerCase()).join(', ')}. Bạn xoay màn hình để nhìn toàn cảnh từng nơi.`,`Bạn sẽ đi qua ${x.l.map(q=>q.toLowerCase()).join(', ')} với góc nhìn 360 độ.`],['Sau khi xem, nếu muốn đến tham quan trực tiếp, hãy phản hồi tin này để trường xếp lịch đón bạn.','Muốn ghé trường thật, bạn chỉ cần trả lời tin này, chúng tôi sẽ hẹn ngày phù hợp.']],
  msg:x=>`Chào {{ten}}, mời bạn tham quan ảo GDU 360 độ với chuyến “${x.n}”. Phản hồi tin này nếu bạn muốn đến trường trực tiếp.`},
 scholar:{n:'Thông báo học bổng',g:'Học bổng',d:'Thông tin học bổng, giá trị, thời hạn và điều kiện chi tiết',ic:'award',c:'#B45309',h:'THÔNG BÁO HỌC BỔNG',cta:'Xem điều kiện và đăng ký',pick:'Chọn học bổng',lt:'Điều kiện học bổng',
  rec:[{id:'sc1',n:'Học bổng cấp 1',i:[['Giá trị','25%'],['Hiệu lực','01/01/2027 đến 28/02/2027']],l:['GPA từ 8.0','Có giải thưởng cấp tỉnh','Có chứng chỉ IELTS 6.0'],end:'2027-02-28'},{id:'sc2',n:'Học bổng cấp 2',i:[['Giá trị','50%'],['Hiệu lực','01/01/2027 đến 28/02/2027']],l:['GPA từ 8.5','Có giải thưởng cấp tỉnh','Có chứng chỉ IELTS 6.5'],end:'2027-02-28'}],
  sj:x=>`{{ten}} ơi, xem điều kiện ${x.n} của GDU`,
  sec:x=>[[`${UNI} thông báo chương trình ${x.n}, giá trị ${x.i[0][1]} học phí.`,`Trường gửi bạn thông tin về ${x.n} với mức hỗ trợ ${x.i[0][1]} học phí.`],[`Học bổng áp dụng từ ${x.i[1][1]}. Bạn hãy đối chiếu các điều kiện bên dưới trước khi nộp.`,`Thời gian nhận hồ sơ từ ${x.i[1][1]}. Danh sách điều kiện nằm ngay bên dưới.`],['Nếu chưa chắc mình đủ điều kiện, hãy phản hồi tin này để được kiểm tra hồ sơ.','Bạn cần hỗ trợ chuẩn bị hồ sơ, hãy trả lời tin này để Phòng Tuyển sinh liên hệ.']],
  msg:x=>`Chào {{ten}}, GDU có ${x.n}, giá trị ${x.i[0][1]} học phí, áp dụng ${x.i[1][1]}. Phản hồi tin này để được kiểm tra điều kiện.`},
 workshop:{n:'Mời tham gia Workshop',g:'Workshop',d:'Thư mời sự kiện, kèm thời gian và hạn đăng ký',ic:'presentation',c:'#BE185D',h:'THƯ MỜI THAM GIA WORKSHOP',cta:'Đăng ký tham gia',pick:'Chọn workshop',lt:'',
  rec:[{id:'wk1',n:'Workshop ngành CNTT',i:[['Thời gian','10:00 đến 12:00, 16/01/2027'],['Hạn đăng ký','14/01/2027']],l:[],end:'2027-01-14'},{id:'wk2',n:'Sự kiện cuộc thi Trí tuệ nhân tạo',i:[['Thời gian','10:00 đến 12:00, 23/01/2027'],['Hạn đăng ký','20/01/2027']],l:[],end:'2027-01-20'},{id:'wk3',n:'Trải nghiệm 1 ngày sinh viên GDU',i:[['Thời gian','10:00 đến 12:00, 10/04/2026'],['Hạn đăng ký','08/04/2026']],l:[],end:'2026-04-08'}],
  sj:x=>`Mời {{ten}} tham gia ${x.n}`,
  sec:x=>[[`${UNI} trân trọng mời bạn tham gia “${x.n}”.`,`Trường dành cho bạn một chỗ tại “${x.n}”.`],[`Chương trình diễn ra lúc ${x.i[0][1]}. Hạn đăng ký là ${x.i[1][1]}.`,`Bạn ghi lại lịch nhé: ${x.i[0][1]}, nhớ đăng ký trước ${x.i[1][1]}.`],['Số chỗ có hạn. Bạn phản hồi tin này hoặc bấm nút bên dưới để giữ chỗ.','Để giữ chỗ, bạn chỉ cần trả lời tin này hoặc đăng ký theo nút bên dưới.']],
  msg:x=>`Chào {{ten}}, GDU mời bạn tham gia “${x.n}”, ${x.i[0][1]}. Hạn đăng ký ${x.i[1][1]}. Phản hồi tin này để giữ chỗ.`},
 student:{n:'Giới thiệu Sinh viên ưu tú đang theo học',g:'Sinh viên đang học',d:'Góc nhìn thực tế từ sinh viên đang học tại trường',ic:'user-round-check',c:'#15803D',h:'THƯ GIỚI THIỆU SINH VIÊN ĐẠI SỨ',cta:'Xem thông tin và đặt câu hỏi',pick:'Chọn sinh viên',lt:'Thành tích',
  rec:[{id:'st1',n:'Phạm Khánh Linh',i:[['Ngành','Công nghệ truyền thông'],['Chuyên ngành','Đồ họa kỹ thuật số'],['Khóa','2023']],l:['Top 1 cuộc thi thiết kế cấp trường']},{id:'st2',n:'Đỗ Gia Huy',i:[['Ngành','Công nghệ thông tin'],['Chuyên ngành','Trí tuệ nhân tạo'],['Khóa','2024']],l:['Thành viên đội thi lập trình của trường']}],
  sj:x=>`Hỏi chuyện học cùng ${x.n}, sinh viên GDU`,
  sec:x=>[[`Để bạn có thêm góc nhìn trước khi chọn ngành, trường xin giới thiệu ${x.n}, sinh viên khóa ${x.i[2][1]} ngành ${x.i[0][1]}.`,`${x.n} đang học chuyên ngành ${x.i[1][1]} tại ${UNI}, và sẵn sàng chia sẻ trải nghiệm học tập với bạn.`],['Bạn có thể hỏi về chương trình học, cách cân bằng việc học với hoạt động câu lạc bộ hoặc làm thêm.','Từ lịch học, đồ án đến đời sống sinh viên, bạn đều có thể đặt câu hỏi.'],['Phản hồi tin này kèm câu hỏi của bạn, trường sẽ chuyển đến bạn sinh viên đại sứ.','Hãy trả lời tin này với điều bạn muốn biết, chúng tôi sẽ kết nối cho bạn.']],
  msg:x=>`Chào {{ten}}, ${x.n}, sinh viên ngành ${x.i[0][1]} tại GDU, sẵn sàng trả lời câu hỏi của bạn về việc học. Phản hồi tin này để đặt câu hỏi.`}
};
const TPV={gold:['Thư trang trọng','Nền trắng, đường viền vàng đồng'],navy:['Thư nền xanh','Phần đầu xanh đậm của trường']};
const kdL=k=>T6[k.tp]?.n||KIND[k.kind];
const tpRec=k=>T6[k.tp]?.rec?.find(x=>x.id===k.rec);
const tpEnd=x=>x.end&&x.end<day(S.now);
const tpFile=k=>`Thư GDU - ${tpRec(k)?.n||T6[k.tp].n}.pdf`;
const tpOk=k=>!T6[k.tp].pick||!!tpRec(k);
const ten1=s=>String(s).replace(/\{\{ten\}\}/g,'Minh Anh');
function tpGen(k,all){const t=T6[k.tp],x=tpRec(k);if(!tpOk(k)){k.sec=[];k.sj='';k.text='';k.te=k.se=false;return}if(all){k.sv=t.sec(x).map(()=>0);k.sec=t.sec(x).map(a=>a[0]);k.te=k.se=false}if(!k.se)k.sj=t.sj(x);if(!k.te)k.text=t.msg(x)+(k.ch==='email'?'':` Xem chi tiết: ${URL_}`)}
const kMail=k=>{const t=T6[k.tp];return{id:'',type:'email',title:t.n,brief:{topic:'tuyensinh',prog:'',aud:'hs12',tone:'gan'},exp:'',data:{sa:k.sj,sb:'',pre:t.g,head:tpRec(k)?.n||t.n,body:k.text,pts:'',cta:t.cta,end:hasL(k)?'Nội dung đầy đủ nằm trong thư đính kèm.':''}}};
const tpErr=k=>{const e=[],t=T6[k.tp],x=tpRec(k);if(!tpOk(k))return[`${t.pick}.`];if(x?.end&&day(k.at)>x.end)e.push(`“${x.n}” hết hạn ngày ${fd(x.end)}, trước giờ gửi.`);if(k.ch==='email'&&!k.sj.trim())e.push('Nhập tiêu đề email.');if(!k.text.trim())e.push('Nhập nội dung tin.');if(hasL(k)&&k.sec.some(s=>!s.trim()))e.push('Có đoạn trong thư đang để trống.');const a=audit({type:'raw',raw:k.sec.join('\n')+'\n'+k.sj+(k.ch==='email'?'\n'+k.text:'')});if(a.words.length)e.push('Có từ bị cấm: '+a.words.join(', ')+'.');return e};
/* Thư dạng trang giấy */
const letH=k=>{const t=T6[k.tp],x=tpRec(k);return`<article class="let ${k.tpl||'gold'}"><header><img src="${AS.logo}" alt="${UNI}"><div><b>PHÒNG TUYỂN SINH</b><span>${UNI}</span><span>${URL_}</span></div></header><h2>${t.h}</h2>${x?`<p class="ls">${esc(x.n)}</p>`:''}<p class="lg1">Kính gửi:<b>Minh Anh</b></p><p>${esc(ten1(k.sec[0]||''))}</p>${x&&(x.i.length||x.l.length)?`<div class="lc"><b>${esc(x.n)}</b>${x.i.length?`<dl>${x.i.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`:''}${x.l.length?`<small>${t.lt}</small><ul>${x.l.map(q=>`<li>${esc(q)}</li>`).join('')}</ul>`:''}</div>`:''}${k.sec.slice(1).map(s=>`<p>${esc(ten1(s))}</p>`).join('')}<footer><div><span>Trân trọng,</span><b>Phòng Tuyển sinh</b></div><span class="lcta">${t.cta}</span></footer></article>`};
/* Phần chọn loại tin, dữ liệu, mẫu thư và nội dung thư */
const tcard=(a,v,on,ic,c,n,d)=>`<button type="button" class="tkc" style="--c:${c}" data-a="${a}" data-k="${v}" aria-pressed="${on}"><i>${ico(ic)}</i><span><b>${n}</b><small>${d}</small></span></button>`;
const tpBox=k=>{const t=T6[k.tp];return`<div class="sub">Loại tin</div><div class="tkg">${Object.entries(T6).map(([v,x])=>tcard('ktp',v,k.tp===v,x.ic,x.c,x.n,x.d)).join('')}${tcard('ktp','qc',!k.tp&&k.kind==='qc','megaphone','#4F46E5',KIND.qc,'Tự soạn hoặc dùng email đã duyệt, chỉ gửi người đồng ý nhận quảng cáo')}${tcard('ktp','tb',!k.tp&&k.kind==='tb','bell','#475569',KIND.tb,'Nhắc lịch, bổ sung hồ sơ, báo kết quả, không có nội dung mời gọi')}</div>${t?`${t.pick?`<div class="sub">${t.pick}</div><div class="rcs">${t.rec.map(x=>{const ex=tpEnd(x);return`<button type="button" class="rcd" data-a="krec" data-k="${x.id}" aria-pressed="${k.rec===x.id}"${ex?' disabled':''}><span class="row sp"><b>${esc(x.n)}</b>${ex?tag('Đã hết hạn','bad'):''}</span>${x.i.length?`<dl>${x.i.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`:''}${x.l.length?`<small>${t.lt}</small><ul>${x.l.map(q=>`<li>${esc(q)}</li>`).join('')}</ul>`:''}</button>`}).join('')}</div>`:''}${tpOk(k)?`<div class="sub">Mẫu thư</div><div class="ops">${Object.entries(TPV).map(([v,[n,d]])=>`<button type="button" data-a="ktpl" data-k="${v}" aria-pressed="${(k.tpl||'gold')===v}"><b>${n}</b><small>${d}</small></button>`).join('')}</div><div class="atb"><div class="row sp"><b>Nội dung thư</b><span class="row"><button type="button" class="btn s aiw" data-a="kai" data-n="all">${ico('sparkles')}AI viết lại toàn bộ</button><button type="button" class="btn s" data-a="kprev" data-let="new">${ico('eye')}Xem thư</button></span></div>${k.sec.map((s,i)=>`<div class="sec"><div class="row sp"><label for="sec${i}">Đoạn ${i+1}</label><button type="button" class="link sm" data-a="kai" data-n="${i}">AI viết lại</button></div><textarea id="sec${i}" rows="3" data-i="ksec" data-n="${i}">${esc(s)}</textarea></div>`).join('')}<p class="sm mute">Dùng {{ten}} để chèn tên người nhận. Bản demo dùng các câu viết sẵn thay cho AI.</p></div>`:''}`:''}`};
const tpMsg=k=>!tpOk(k)?`<p class="note" style="margin-bottom:14px">${T6[k.tp].pick} để hệ thống soạn nội dung.</p>`:`${k.ch==='email'?`<label class="f">Tiêu đề email<input type="text" data-i="kc" data-k="sj" value="${esc(k.sj)}"></label>`:''}<label class="f">${k.ch==='email'?'Nội dung email':'Nội dung tin'}<textarea rows="4" data-i="kc" data-k="text">${esc(k.text)}</textarea></label>${k.ch==='email'?`<div class="emp"><span class="ib2">${ico('mail')}</span><span><b>Email kèm nội dung trên</b><small>Xem trên máy tính và điện thoại</small></span><button type="button" class="btn s" data-a="kprev" data-ch="email">${ico('eye')}Preview</button></div>`:''}${k.ch==='sms'?'':`<label class="ck"><input type="checkbox" data-i="klet" ${k.let!==false?'checked':''}><span>Đính kèm thư dạng PDF (${esc(tpFile(k))})</span></label>`}`;
Object.assign(A,{
 ktp(d){const k=U.kc;if(T6[d.k]){if(k.tp===d.k)return;k.tp=d.k;k.kind='qc';k.rec='';k.tpl=k.tpl||'gold';k.content='';k.ab=false;k.let=true;tpGen(k,1)}else{if(k.tp){k.text='';k.tp='';k.rec='';k.sec=[]}k.kind=d.k}kRe()},
 krec(d){const k=U.kc;if(k.rec===d.k)return;const had=k.te||k.se||k.sed;k.rec=d.k;k.sed=false;tpGen(k,1);kRe();if(had)toast('Đã soạn lại nội dung theo lựa chọn mới')},
 ktpl(d){U.kc.tpl=d.k;kRe()},
 kai(d){const k=U.kc,a=T6[k.tp].sec(tpRec(k)),f=i=>{k.sv[i]=(k.sv[i]+1)%a[i].length;k.sec[i]=a[i][k.sv[i]]};d.n==='all'?a.forEach((_,i)=>f(i)):f(+d.n);kRe();toast(d.n==='all'?'Đã viết lại toàn bộ thư':`Đã viết lại đoạn ${+d.n+1}`)},
 kmail(d){const k=S.casts.find(x=>x.id===d.id);A.prev({obj:kMail(k),ch:'email',cast:k.id})}
});
I.ksec=(v,d)=>{const k=U.kc;k.sec[+d.n]=v;k.sed=true;castSum()};
I.klet=(v,d,e)=>{U.kc.let=e.checked;castSum()};
const kc2=I.kc;I.kc=(v,d)=>{if(U.kc.tp){if(d.k==='text')U.kc.te=true;if(d.k==='sj')U.kc.se=true}kc2(v,d)};
const kch0=A.kch;A.kch=d=>{const k=U.kc;k.ch=d.k;if(k.tp)tpGen(k);kRe()};
const norm4=norm;norm=function(){norm4();S.camps.forEach(c=>{if(c.kind==='cast'&&!c.target2)c.target2=Math.max(1,Math.round(c.target/10))})};
/* ===== Paid Media: nội dung kết hợp và loại quảng cáo ===== */
const aPts=a=>[a.content,...(a.att||[])].map(con);
const afOf=a=>FA[a.ch]?.[a.fm]?a.fm:fmOk({ids:[a.content,...(a.att||[])]},a.ch,FA)[0]||'';
function pvAd(p,only,pl){A.prev({id:p.content,ch:p.ch});U.pv.ch=p.ch;U.pv.at=p.att?.length?p.att.map(con):null;U.pv.pl=pl;U.pv.only=only;pdraw()}
I.wabu=v=>{const w=U.wz;w.budget=+v;$('#wadn').innerHTML=wAdN(w)};
/* Hộp thoại Tạo quảng cáo trong chi tiết chiến dịch */
const anOk=a=>fmOk({ids:a.ids},a.ch,FA);
const anFix=()=>{const a=U.an,ok=anOk(a);a.fms=a.fms.filter(f=>ok.includes(f));if(!a.fms.length&&ok.length)a.fms=[ok[0]];a.content=a.fms.length?grpCh({ids:a.ids},a.ch,a.fms[0],FA).content:a.ids[0]||''};
const anFm=()=>{const a=U.an,ok=anOk(a);return Object.entries(FA[a.ch]).map(([f,x])=>ok.includes(f)?`<button type="button" data-a="anfm" data-f="${f}" aria-pressed="${a.fms.includes(f)}">${ico(a.fms.includes(f)?'check':'plus')}${x[0]}</button>`:`<button type="button" class="off" data-a="wfmx" data-t="${x[0]} trên ${cn(a.ch)} ${x[3]}." aria-disabled="true">${x[0]}<small>${x[3]}</small></button>`).join('')};
const anLs=()=>{const a=U.an,q=flat(U.kq.trim()),l=S.contents.filter(c=>okUse(c)&&PCT[c.type]&&(!q||flat(c.title+' '+TY[c.type]+' '+c.tags.join(' ')).includes(q)));return sugH('an',l,c=>`<div class="adr t-${c.type}"><input type="checkbox" id="an_${c.id}" data-i="anc" data-id="${c.id}" ${a.ids.includes(c.id)?'checked':''}><label for="an_${c.id}"><span class="cover">${cover(c)}</span><span><b>${esc(c.title)}</b><small>${TY[c.type]}${c.exp?', hết hạn '+fd(c.exp):''}</small>${tgS(c)}</span></label></div>`)||'<p class="sm mute" style="padding:12px 0">Không có nội dung phù hợp.</p>'};
G.adnew=()=>{const a=U.an;return dh('Tạo quảng cáo')+`<div class="db"><div class="edit"><div><label class="f">Tên quảng cáo<input type="text" data-i="an" data-k="name" value="${esc(a.name)}" placeholder="Ví dụ: Form tư vấn ngành Marketing"></label><label class="f">Chiến dịch<select data-i="an" data-k="camp">${campOpts(a.camp,null,['ads'])}</select></label><div class="sub">Nội dung, kết hợp được bài viết, poster, video</div>${tagRow('an',S.contents.filter(c=>okUse(c)&&PCT[c.type]))}<label class="srch mts">${ico('search')}<input type="search" style="width:100%" placeholder="Tìm trong Kho nội dung" aria-label="Tìm nội dung" data-i="anq" value="${esc(U.kq)}"></label><div class="atp" id="anl" style="margin-bottom:16px">${anLs()}</div><div class="sub">Nền tảng</div><div class="chips">${Object.keys(FA).map(h=>`<button type="button" data-a="ach2" data-k="${h}" aria-pressed="${a.ch===h}">${chb(h)}${cn(h)}</button>`).join('')}</div><div class="sub">Loại quảng cáo</div><div class="fmc" id="anf" style="margin:6px 0 16px">${anFm()}</div></div><div><label class="f">Nhắm đến<select data-i="ant">${opts(ADT,a.t)}</select></label>${a.t==='area'?`<label class="f">Khu vực<input type="text" data-i="an" data-k="area" value="${esc(a.area)}" placeholder="Ví dụ: TP. Hồ Chí Minh, Đồng Nai"></label>`:`<label class="f">Tệp<select data-i="an" data-k="aud">${opts(Object.fromEntries(S.auds.map(x=>[x.id,x.name])),a.aud)}</select></label>`}<label class="f">Ngân sách mỗi ngày cho từng loại (đồng)<input type="number" min="50000" step="50000" data-i="an" data-k="budget" value="${a.budget}"></label><div class="fg"><label class="f">Từ ngày<input type="date" data-i="an" data-k="from" value="${a.from}"></label><label class="f">Đến ngày<input type="date" data-i="an" data-k="to" value="${a.to}"></label></div><label class="f">Trần chi phí mỗi lead (đồng)<input type="number" min="0" step="10000" data-i="an" data-k="max" value="${a.max}"></label><label class="ck"><input type="checkbox" data-i="anauto" ${a.auto?'checked':''}><span>Tự dừng khi vượt trần</span></label><div class="sumbox" id="asum"></div></div></div></div><div class="df"><button class="btn" data-a="close">Hủy</button><button class="btn p" data-a="adsave">${S.role==='lead'?'Chạy quảng cáo':'Gửi duyệt'}</button></div>`};
const adErr0=adErr;adErr=function(a){const r=adErr0({...a,budget:a.budget*Math.max(1,a.fms.length)}),c=a.ids.map(con).find(c=>c.exp&&a.to>c.exp);r.e=r.e.filter(x=>!x.startsWith('Ngân sách ngày tối thiểu')&&!x.startsWith('Nội dung hết hạn')&&!x.startsWith('Chọn nội dung'));if(!a.ids.length)r.e.unshift('Chọn ít nhất một nội dung.');else if(!a.fms.length)r.e.unshift(`Nội dung đã chọn chưa chạy được trên ${cn(a.ch)}.`);if(!(a.budget>=50000))r.e.push('Ngân sách mỗi ngày tối thiểu 50,000 đồng.');if(c)r.e.push(`“${c.title}” hết hạn ngày ${fd(c.exp)}. Chọn ngày kết thúc sớm hơn.`);return r};
const anUp=()=>{anFix();$('#anf').innerHTML=anFm();adSum()};
I.anq=v=>{U.kq=v;$('#anl').innerHTML=anLs()};
I.anc=(v,d,e)=>{const a=U.an;if(e.checked){if(con(d.id).type==='article'&&a.ids.some(i=>con(i).type==='article')){e.checked=false;return toast('Mỗi quảng cáo chỉ có một bài viết làm phần chữ.')}a.ids.push(d.id)}else a.ids=a.ids.filter(x=>x!==d.id);anUp()};
Object.assign(A,{
 adnew(d){const cc=needCamp('ads',d.camp);if(!cc)return;const t=day(addD(S.now,1)),from=cc.from>t?cc.from:t,z=day(addD(from,13));U.kq='';U.an={name:'',camp:cc.id,ch:'fb',content:'',ids:d.content?[d.content]:[],fms:[],t:'sim',aud:S.auds[0]?.id,area:'',budget:300000,from,to:z<cc.to?z:cc.to,max:300000,auto:true};anFix();U.dlg=['adnew'];drawDlg();adSum()},
 ach2(d){U.an.ch=d.k;U.an.fms=[];anFix();drawDlg();adSum()},
 anfm(d){const a=U.an,i=a.fms.indexOf(d.f);if(i>=0&&a.fms.length===1)return toast('Cần ít nhất một loại quảng cáo.');i<0?a.fms.push(d.f):a.fms.splice(i,1);anUp()},
 adsave(){const a=U.an,{e}=adErr(a),ld=S.role==='lead';if(e.length)return toast(e[0]);const{ids,fms,...b}=a;for(const f of fms){const g=grpCh({ids},a.ch,f,FA);S.ads.unshift({...b,name:a.name.trim()+(fms.length>1?`, ${FA[a.ch][f][0]}`:''),fm:f,content:g.content,...(g.att.length?{att:g.att}:{}),id:'d'+(++S.seq),spend:0,imp:0,clk:0,st:ld?'on':'review'})}U.camp=a.camp;go('camp');toast(`${ld?'Đã tạo':'Đã gửi duyệt'} ${fms.length} quảng cáo`)}
});
onChange.wabu=()=>{adBud(U.wz);render()};
/* ===== Trường tổ chức event (Web & Event) =====
   Danh sách mẫu, bản thật lấy từ mục Schools trong CRM. */
const SCH={gdu:['Đại học Gia Định, tổ chức tại trường','TP. Hồ Chí Minh'],gd:['THPT Gia Định','TP. Hồ Chí Minh'],nth:['THPT Nguyễn Thượng Hiền','TP. Hồ Chí Minh'],tp:['THPT Trần Phú','TP. Hồ Chí Minh'],nct:['THPT Nguyễn Công Trứ','TP. Hồ Chí Minh'],pn:['THPT Phú Nhuận','TP. Hồ Chí Minh'],nhc:['THPT Nguyễn Hữu Cầu','TP. Hồ Chí Minh'],ltv:['THPT chuyên Lương Thế Vinh','Đồng Nai'],nq:['THPT Ngô Quyền','Đồng Nai'],hlk:['THPT chuyên Hoàng Lê Kha','Tây Ninh'],ndc:['THPT Nguyễn Đình Chiểu','Đồng Tháp'],ltt:['THPT chuyên Lý Tự Trọng','Cần Thơ'],cvl:['THPT Châu Văn Liêm','Cần Thơ'],tl:['THPT chuyên Thăng Long','Lâm Đồng'],btx:['THPT Bùi Thị Xuân','Lâm Đồng'],nd:['THPT chuyên Nguyễn Du','Đắk Lắk']};
const schAll=()=>({...SCH,...(S.schx||{})});
const schN=i=>{const x=schAll()[i];return x?x[0]+(x[1]?`, ${x[1]}`:''):i};
const schO=()=>Object.keys(schAll()).map(i=>[i,schN(i)]);
/* Chọn trường khi tạo QR: mỗi trường một QR để đếm lead riêng */
const schBox=v=>`<div class="sub" id="msl_sch">Trường tổ chức event</div>${msel('sch',schO(),v)}<p class="sm mute" id="schn" style="margin:-8px 0 6px"></p>`;
const schNt=()=>{const e=$('#schn');if(!e)return;const n=U.sch.length,w=$('#ptsch').hidden;e.textContent=n>1?`Tạo ${n} QR, mỗi trường một QR để đếm lead riêng.`:'Không bắt buộc. Chọn nhiều trường thì mỗi trường có một QR riêng.';$('#ptb').textContent=n>1&&!w?`Tạo ${n} QR`:'Tạo QR'};
I.ptty=v=>{$('#ptsch').hidden=v==='web';schNt()};
/* Enter trong ô tìm không được gửi form */
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.i==='msq')e.preventDefault()});
A.schadd=d=>{const n=d.n;if(!n)return;S.schx??={};const id='x'+(++S.seq);S.schx[id]=[n,''];U.sch.push(id);save();const p=$('#msp_sch'),q=p.querySelector('[data-i=msq]');msO.sch=schO();p.querySelector('.msl p').insertAdjacentHTML('beforebegin',`<label><input type="checkbox" data-i="msc" data-k="sch" data-v="${id}" checked><span>${esc(n)}</span></label>`);q.value='';I.msq('',{},q);msUp('sch');toast(`Đã thêm ${n}`)};
/* Kết quả theo từng trường */
const schT=c=>{const l=[...new Set(S.pts.filter(p=>p.camp===c.id&&p.sch).map(p=>p.sch))];if(!l.length)return'';const row=i=>{const p=S.pts.filter(p=>p.camp===c.id&&p.sch===i),v=p.reduce((t,x)=>t+x.views,0),n=S.leads.filter(x=>p.some(q=>q.id===x.pt)).length;return[p,v,n]};return`<section class="panel" style="margin-bottom:20px"><h2>Trường tổ chức event</h2><div class="tw"><table><thead><tr><th class="n">STT</th><th>Trường</th><th class="n">QR</th><th class="n">Lượt mở</th><th class="n">Lead</th></tr></thead><tbody>${l.map((i,k)=>{const[p,v,n]=row(i);return`<tr><td class="n">${k+1}</td><td><b class="nm1">${esc(schAll()[i]?.[0]||i)}</b><div class="sm mute">${esc(schAll()[i]?.[1]||'')}</div></td><td class="n">${p.length}</td><td class="n">${nf(v)}</td><td class="n"><b>${nf(n)}</b></td></tr>`}).join('')}</tbody></table></div></section>`};
/* Mô tả mẫu, bỏ mục đích và trường lưu ở chiến dịch của bản cũ */
const DSC={c1:'Giới thiệu các ngành đào tạo để học sinh lớp 12 biết và đăng ký tư vấn.',c1_a:'Chạy quảng cáo về form tư vấn, ưu tiên TP. Hồ Chí Minh và các tỉnh lân cận.',c1_n:'Nhắc thí sinh đã nộp hồ sơ bổ sung giấy tờ còn thiếu.',c1_p:'Thu lead từ website và landing page tuyển sinh.',c2:'Tăng lượt biết đến ngày Open Day 17/01/2027.',c2_a:'Mời học sinh lớp 12 đăng ký tham gia Open Day.',c2_n:'Gửi thư mời Open Day cho học sinh đã quan tâm.',c2_p:'Đặt QR tại các buổi hướng nghiệp để học sinh đăng ký Open Day.',c4:'Giới thiệu chương trình thạc sĩ cho cử nhân và người đi làm.',c3:'Truyền thông học bổng Tài năng 2027 đến phụ huynh.'};
const DSA={a1:'Nhóm ưu tiên của đợt tuyển sinh 2027.',a2:'Dùng cho thông tin học phí và học bổng.',a5:'Dùng để gửi lời mời sự kiện và giới thiệu chương trình thạc sĩ.'};
const norm5=norm;norm=function(){norm5();const p=S.pts.find(x=>x.id==='t2');if(p&&p.camp==='c2_p'&&!p.sch)p.sch='gd';S.camps.forEach(c=>{c.desc??=DSC[c.id]||'';delete c.topic;delete c.sch});S.auds.forEach(a=>a.desc??=DSA[a.id]||'')};
/* ===== Email template HTML: tải file hoặc dán ===== */
function hz(d){return d.src==='html'}
function emH(c){return c.type==='email'&&hz(c.data)}
const hC=new Map();
/* Đọc HTML: bỏ phần email không hỗ trợ, lấy chữ để kiểm tra */
function hP(h=''){let r=hC.get(h);if(r)return r;const d=new DOMParser().parseFromString(h,'text/html'),rm=new Set(),B=d.body;
 for(const[q,n]of[['script,noscript','JavaScript'],['iframe,object,embed,video,audio','khung nhúng'],['form,input,button,select,textarea','biểu mẫu'],['link,base,meta[http-equiv=refresh]','file CSS hoặc chuyển trang']])d.querySelectorAll(q).forEach(e=>{if(e.tagName==='META'||e.tagName!=='FORM'){e.remove()}else e.replaceWith(...e.childNodes);rm.add(n)});
 d.querySelectorAll('*').forEach(e=>{for(const a of[...e.attributes])if(/^on/i.test(a.name)||/^(javascript|vbscript|data:text)/i.test(a.value.replace(/[\s\u0000-\u001f]/g,''))){e.removeAttribute(a.name);rm.add('JavaScript')}});
 const im=[...d.images],rel=im.filter(i=>!/^(https?:|data:image|cid:)/i.test(i.getAttribute('src')||'')).length,html='<!DOCTYPE html>'+d.documentElement.outerHTML.replace(/\{\{\s*(\w+)\s*\}\}/g,'{{$1}}');
 const t=B.cloneNode(true);t.querySelectorAll('style').forEach(e=>e.remove());t.querySelectorAll('img').forEach(e=>e.replaceWith(`\n${e.alt}\n`));t.querySelectorAll('p,div,td,th,li,h1,h2,h3,h4,h5,h6,br,a').forEach(e=>e.after('\n'));
 const tx=t.textContent.replace(/\{\{\s*(\w+)\s*\}\}/g,'{{$1}}').replace(/[ \t\u00a0]+/g,' ').replace(/\s*\n\s*/g,'\n').trim(),H=[...B.querySelectorAll('h1,h2,h3')].map(x=>x.textContent.trim()).find(Boolean);
 r={html,tx,hd:(H||tx.split('\n').find(x=>x.length>3)||'Template HTML').slice(0,90),rm:[...rm],rel,tt:d.title.trim(),tag:/<[a-z!][^>]*>/i.test(h),kb:Math.round(new Blob([h]).size/1024),un:/\{\{link_huy\}\}|hủy đăng ký|hủy nhận|unsubscribe/i.test(html),vr:[...new Set((html.match(/\{\{[^{}]{1,40}\}\}/g)||[]).filter(x=>!['{{ten}}','{{link_huy}}'].includes(x)))]};
 if(hC.size>30)hC.clear();hC.set(h,r);return r}
const eHead=d=>hz(d)?hP(d.html).hd:d.head||'';
const eh0=emailHTML;emailHTML=function(d,name,unc){if(!hz(d))return eh0(d,name,unc);const h=hP(d.html||'');
 const ft=h.un?'':`<div style="background:#F1F3F7;padding:16px 28px;font:13px/1.6 Roboto,Arial,sans-serif;color:#5A5E70;text-align:center">Bạn nhận email này vì đã đồng ý nhận thông tin từ ${UNI}.<br><a href="{{link_huy}}" style="color:#1F5BD8">Hủy đăng ký</a></div>`,top=(d.pre?`<div style="display:none">${esc(d.pre)}</div>`:'')+(unc?'<div style="background:#FBF1D8;padding:8px 28px;font:13px Roboto,Arial,sans-serif">Bản mẫu, số liệu chưa xác nhận</div>':'');
 const o=h.html.replace(/<body[^>]*>/i,m=>m+top).replace(/<\/body>(?![\s\S]*<\/body>)/i,()=>ft+'</body>');return name?o.replace(/\{\{ten\}\}/g,()=>esc(name)):o};
const hEd=d=>{const f=(k,l)=>`<label class="f">${l}<input type="text" data-i="d" data-k="${k}" value="${esc(d[k])}"></label>`;return`<label class="f upl">Tải file HTML<input type="file" accept=".html,.htm,text/html" data-i="emf"></label><label class="f">Hoặc dán nội dung HTML<textarea class="code" rows="13" spellcheck="false" data-i="d" data-k="html" placeholder="Dán mã HTML, hoặc copy thẳng nội dung email đang xem rồi dán vào đây">${esc(d.html)}</textarea></label><div class="row" style="margin:-6px 0 16px"><button type="button" class="btn s" data-a="hins" data-t="{{ten}}">Chèn tên người nhận</button><button type="button" class="btn s" data-a="hins" data-t="{{link_huy}}">Chèn link hủy đăng ký</button></div>`+f('sa','Tiêu đề A')+f('sb','Tiêu đề B (không bắt buộc)')+f('pre','Dòng xem trước (không bắt buộc)')};
/* Ghi chú riêng cho template HTML trong phần kiểm tra */
const hNt=d=>{if(!d.html.trim())return'';const h=hP(d.html),w=t=>`<li class="wa">${t}</li>`;return(h.tag?'':w('Chưa thấy thẻ HTML nào, email sẽ hiện như chữ thường.'))+(h.rm.length?w(`Đã tự bỏ phần email không hỗ trợ: ${h.rm.join(', ')}`):'')+(h.rel?w(`${h.rel} ảnh dùng đường dẫn trong máy nên người nhận không xem được. Đổi sang link ảnh bắt đầu bằng https.`):'')+(h.vr.length?w(`Biến chưa hỗ trợ: <b>${h.vr.map(esc).join(', ')}</b>. Dùng {{ten}} cho tên người nhận.`):'')+(h.kb>100?w(`Mã HTML nặng ${h.kb} KB. Gmail có thể cắt bớt email trên 100 KB.`):'')+`<li>${h.un?'Có link hủy đăng ký':'Template chưa có link hủy đăng ký, hệ thống tự thêm ở cuối email'}</li>`};
A.emsrc=d=>{const c=U.st.cur,x=c.data;if((x.src||'')===d.k)return;x.src=d.k;x.html??='';touch();outDraw()};
const hSet=(v,m)=>{const x=U.st.cur.data;x.html=v;const t=hP(v).tt;if(!x.sa.trim()&&t)x.sa=t;touch();outDraw();toast(m)};
I.emf=(v,d,e)=>{const f=e.files&&e.files[0];if(!f)return;if(!/\.html?$/i.test(f.name)){e.value='';return toast('Chọn file .html hoặc .htm. Nếu có file ZIP, hãy giải nén trước.')}if(f.size>512e3){e.value='';return toast('File lớn hơn 500 KB. Thay ảnh nhúng trong file bằng link ảnh rồi tải lại.')}const c=U.st.cur;f.text().then(t=>{if(U.st.cur!==c)return;if(!t.trim())return toast('File đang trống.');hSet(t,`Đã tải “${f.name}”`)})};
A.hins=d=>{const e=$('textarea.code');if(e.value&&!e.selectionStart&&!e.selectionEnd){e.focus();return toast('Bấm vào vị trí cần chèn trong mã HTML trước.')}e.setRangeText(d.t,e.selectionStart,e.selectionEnd,'end');e.focus();I.d(e.value,{k:'html'})};
/* Copy từ trang web hoặc email đang xem: lấy phần có định dạng thay vì chữ thường */
document.addEventListener('paste',e=>{const t=e.target;if(!t.matches?.('textarea.code'))return;const p=e.clipboardData.getData('text/plain'),h=e.clipboardData.getData('text/html');if(!h||/<[a-z!][^>]*>/i.test(p))return;e.preventDefault();const m=h.match(/<!--StartFragment-->([\s\S]*)<!--EndFragment-->/i);t.setRangeText(m?m[1]:h.replace(/^\s*<meta[^>]*>/i,''),t.selectionStart,t.selectionEnd,'end');I.d(t.value,{k:'html'});toast('Đã dán kèm định dạng')});

/* ===== Tag ===== */
const tN=t=>flat(t).replace(/[^a-z0-9]+/g,' ').trim(),hasTag=(c,t)=>c.tags.some(x=>tN(x)===tN(t));
const allTags=(l=S.contents)=>{const m={};l.forEach(c=>c.tags.forEach(t=>{const k=tN(t);(m[k]??=[t,0])[1]++}));return Object.values(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'vi'))};
const tgS=c=>c.tags.length?`<em class="tgs">${c.tags.map(t=>`<em>${esc(t)}</em>`).join('')}</em>`:'';
const tgB=c=>[TP[c.brief.topic],c.brief.prog&&PG[c.brief.prog],c.brief.aud&&AU[c.brief.aud]].filter(Boolean);
const tagIn=c=>{const all=allTags().map(x=>x[0]),sg=[...new Map([...tgB(c),...all].map(t=>[tN(t),t])).values()].filter(t=>!hasTag(c,t)).slice(0,6);return`<div class="tgr"><b class="sm">Tag</b><div class="tgi">${c.tags.map((t,i)=>`<span class="tgx">${esc(t)}<button type="button" data-a="tgrm" data-n="${i}" aria-label="Bỏ tag ${esc(t)}">×</button></span>`).join('')}<input type="text" list="tgl" maxlength="60" data-i="tgn" aria-label="Thêm tag" placeholder="${c.tags.length?'Thêm tag':'Nhập tag rồi nhấn Enter'}"></div></div><datalist id="tgl">${all.filter(t=>!hasTag(c,t)).map(t=>`<option value="${esc(t)}">`).join('')}</datalist>${sg.length?`<div class="tgg"><span class="sm mute">Gợi ý</span>${sg.map(t=>`<button type="button" data-a="tgad" data-t="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>`:''}<p class="sm mute">Khi tạo bài đăng, quảng cáo hoặc thông báo, hệ thống đề xuất nội dung theo tag. Gắn tag không làm nội dung phải duyệt lại.</p>`};
const tagBox=c=>`<div class="tgb" id="tgb">${tagIn(c)}</div>`;
const tgC=()=>U.dlg?.[0]==='tags'?con(U.dlg[1]):U.st.cur;
const tgDraw=f=>{const b=$('#tgb');if(!b)return;b.innerHTML=tagIn(tgC());if(f)b.querySelector('input').focus()};
function tgAdd(v){const c=tgC();let n=0;for(let t of v.split(/[,;\n]/)){t=t.trim().replace(/^#+/,'').replace(/\s+/g,' ').slice(0,30);if(!tN(t))continue;if(hasTag(c,t)){toast(`Đã có tag “${t}”`);continue}if(c.tags.length>=10){toast('Mỗi nội dung có tối đa 10 tag.');break}c.tags.push((allTags().find(x=>tN(x[0])===tN(t))||[t])[0]);n++}if(n)save();return n}
I.tgn=(v,d,e)=>{if(/[,;]$/.test(v)){tgAdd(v);tgDraw(1)}};
/* Rời ô nhập: lưu ngay, vẽ lại sau để không nuốt cú bấm nút bên cạnh */
onChange.tgn=(v,d,e)=>{if(!v.trim()||!e.isConnected)return;tgAdd(v);e.value='';setTimeout(()=>{if(e.isConnected)tgDraw(document.activeElement===e)},220)};
document.addEventListener('keydown',e=>{const t=e.target;if(t.dataset?.i!=='tgn')return;if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const v=t.value;t.value='';tgAdd(v);tgDraw(1)}else if(e.key==='Backspace'&&!t.value&&tgC().tags.length){tgC().tags.pop();save();tgDraw(1)}});
Object.assign(A,{tgad(d){tgAdd(d.t);tgDraw()},tgrm(d){tgC().tags.splice(+d.n,1);save();tgDraw()},tags(d){U.dlg=['tags',d.id];drawDlg()},tgok(){const i=$('[data-i=tgn]');if(i.value.trim())tgAdd(i.value);close();render();toast('Đã lưu tag')}});
G.tags=id=>{const c=con(id);return dh('Gắn tag',`<p class="sm mute">${esc(c.title)}</p>`)+`<div class="db">${tagBox(c)}</div><div class="df"><span></span><button class="btn p" data-a="tgok">Xong</button></div>`};

/* ===== Đề xuất nội dung theo tag =====
   x: wz = tạo chiến dịch, kc = thông báo, an = quảng cáo, pk = bài đăng. Chưa chọn tay thì tự dò tag trong tên, mô tả. */
U.tgs={};
const cTxt=id=>{const c=camp(id);return c?[[c.name,c.desc],mpl(c.plan)?.name]:[[],'']},wTxt=()=>{const w=U.wz;return[[w.name,w.desc],mpl(w.plan)?.name]};
const tgTxt=x=>{const[l,p]=x==='wz'||x==='kc'&&U.view==='cwiz'&&U.dlg?.[0]!=='cnew'?wTxt():cTxt(U[x].camp);return[[...l,U[x].name,x==='kc'&&T6[U.kc.tp]?.n],[p]]};
const tgSel=x=>{if(U.tgs[x])return U.tgs[x];const all=allTags().map(a=>a[0]);for(const l of tgTxt(x)){const t=` ${tN(l.filter(Boolean).join(' . '))} `,f=all.filter(a=>t.includes(` ${tN(a)} `));if(f.length)return f}return[]};
const sug=(x,l)=>{const s=tgSel(x),n=c=>s.filter(t=>hasTag(c,t)).length;return[l.filter(n).sort((a,b)=>n(b)-n(a)),l.filter(c=>!n(c))]};
const tagRow=(x,l)=>{const s=tgSel(x),a=allTags(l).map(t=>t[0]),o=[...a.filter(t=>s.some(y=>tN(y)===tN(t))),...a.filter(t=>!s.some(y=>tN(y)===tN(t)))].slice(0,12);return o.length?`<div class="tgp" role="group" aria-label="Đề xuất theo tag"><span class="sm"><b>${ico('tag')}Đề xuất theo tag</b></span>${o.map(t=>`<button type="button" data-a="tgt" data-x="${x}" data-t="${esc(t)}" aria-pressed="${s.some(y=>tN(y)===tN(t))}">${esc(t)}</button>`).join('')}</div>`:''};
const sugL=(x,l,f,w)=>{if(!l.length)return'';const[a,b]=sug(x,l);return a.length?`<h4 class="sgh">Đề xuất <span>${a.length}</span></h4>${w(a.map(f).join(''))}${b.length?`<h4 class="sgh o">Nội dung khác <span>${b.length}</span></h4>${w(b.map(f).join(''))}`:''}`:w(b.map(f).join(''))};
const sugH=(x,l,f)=>sugL(x,l,f,h=>h),sugG=(x,l,f)=>sugL(x,l,f,h=>`<div class="wlib">${h}</div>`)||'<p class="mute">Không có nội dung phù hợp.</p>';
const emO=(k,em)=>{const[a,b]=sug('kc',em),o=l=>l.map(c=>`<option value="${c.id}"${c.id===k.content?' selected':''}>${esc(c.title)}${emH(c)?' (HTML)':''}</option>`).join('');return'<option value="">Chọn email</option>'+(a.length?`<optgroup label="Đề xuất theo tag">${o(a)}</optgroup>${b.length?`<optgroup label="Email khác">${o(b)}</optgroup>`:''}`:o(b))};
const kTag=(k,em)=>{const l=[...(k.ch==='email'&&!k.tp?em:[]),...(k.atc&&k.ch!=='sms'?S.contents.filter(c=>AT_OK.includes(c.type)&&okUse(c)):[])];return l.length?tagRow('kc',l):''};
A.tgt=d=>{const s=[...tgSel(d.x)],i=s.findIndex(t=>tN(t)===tN(d.t));i<0?s.push(d.t):s.splice(i,1);U.tgs[d.x]=s;if(d.x==='wz')return render();if(d.x==='kc')return kRe();const y=$('dialog').scrollTop;drawDlg();$('dialog').scrollTop=y;if(d.x==='an')adSum()};
for(const[a,x]of[['wiz',['wz','kc']],['castnew',['kc']],['castedit',['kc']],['adnew',['an']]]){const f=A[a];A[a]=(d,b)=>{x.forEach(i=>delete U.tgs[i]);return f.call(A,d,b)}}
/* Tạo bài đăng từ trang chiến dịch: chọn nội dung đã đề xuất rồi xếp lịch */
const pkL=()=>{const q=flat(U.pk.q.trim()),l=S.contents.filter(c=>okUse(c)&&FIT[c.type].length&&(!q||flat(c.title+' '+TY[c.type]+' '+c.tags.join(' ')).includes(q)));return sugH('pk',l,c=>`<div class="adr t-${c.type}"><label><span class="cover">${cover(c)}</span><span><b>${esc(c.title)}</b><small>${TY[c.type]}${c.exp?', hết hạn '+fd(c.exp):''}</small>${tgS(c)}</span></label><button type="button" class="btn s p" data-a="sched" data-id="${c.id}" data-camp="${U.pk.camp}" aria-label="Xếp lịch ${esc(c.title)}">Xếp lịch</button></div>`)||'<p class="sm mute" style="padding:12px 0">Không có nội dung phù hợp.</p>'};
A.pick=d=>{U.pk={camp:d.camp,q:''};delete U.tgs.pk;U.dlg=['pick'];drawDlg()};I.pkq=v=>{U.pk.q=v;$('#pkl').innerHTML=pkL()};
G.pick=()=>dh('Chọn nội dung để đăng',`<p class="sm mute">${esc(camp(U.pk.camp).name)}</p>`)+`<div class="db">${tagRow('pk',S.contents.filter(c=>okUse(c)&&FIT[c.type].length))}<label class="srch">${ico('search')}<input type="search" style="width:100%" placeholder="Tìm theo tên hoặc tag" aria-label="Tìm nội dung" data-i="pkq" value="${esc(U.pk.q)}"></label><div id="pkl" class="atp pkl">${pkL()}</div></div><div class="df"><button class="btn" data-a="close">Đóng</button><button class="btn" data-a="go" data-v="library">Mở Kho nội dung</button></div>`;

const TGS={n1:['Tuyển sinh','Công nghệ thông tin'],n2:['Tuyển sinh','Marketing'],n3:['Tuyển sinh','Quản trị kinh doanh'],n4:['Open Day','Học sinh lớp 12'],n5:['Open Day'],n6:['Open Day','Thư mời'],n7:['Thạc sĩ','Người đi làm'],n8:['Open Day','Nhắc lịch'],n9:['Học bổng','Phụ huynh'],n10:['Tuyển sinh','Công nghệ thông tin','Phụ huynh'],n11:['Open Day'],n12:['Học bổng','Hồ sơ']};
const norm6=norm;norm=function(){S.contents.forEach(c=>{c.tags??=[...(TGS[c.id]||[])]});norm6()};
const nb0=newBlank;newBlank=function(){nb0();U.st.cur.tags=[]};
{const f=A.sched;A.sched=(d,b)=>{f.call(A,d,b);$('dialog').scrollTop=0}}
/* ===== Tài khoản social và phản hồi của lead =====
   Cảm xúc ở bản mẫu dò theo từ khóa, bản thật gọi mô hình AI qua máy chủ. */
const SOC={fb:'Facebook',zalo:'Zalo',ig:'Instagram',tt:'TikTok',yt:'YouTube',li:'LinkedIn'};
const SN={pos:['Tích cực','good','smile'],neu:['Trung tính','','meh'],neg:['Tiêu cực','bad','frown']},SNO={pos:'Tích cực',neu:'Trung tính',neg:'Tiêu cực',none:'Chưa có phản hồi'};
const W0='(?<!\\p{L})',W1='(?!\\p{L})',rx=l=>new RegExp(W0+'(?:'+l.join('|')+')'+W1,'giu');
const NEG=rx(['thất vọng','không ai (?:trả lời|gọi|liên hệ)','chưa ai (?:trả lời|gọi|liên hệ)','chưa thấy (?:trả lời|phản hồi|gọi lại)','không hài lòng','không quan tâm','không thích','không rõ ràng','khó hiểu','khó chịu','bực(?: mình)?','tệ','làm phiền','phiền quá','spam','đừng (?:gọi|gửi|nhắn)','(?:cao|đắt|mắc|lâu|chậm) quá','quá (?:cao|đắt|lâu|chậm|tệ)','hơi (?:cao|đắt|chậm)','hủy đăng ký','lừa đảo','kém']);
const POS=rx(['cảm ơn','cám ơn','hài lòng','nhiệt tình','hữu ích','rõ ràng','tuyệt(?: vời)?','rất hay','hay quá','hay lắm','đẹp','thích','dễ hiểu','yên tâm','háo hức','vui(?! lòng)','tốt(?! nghiệp)','sẽ (?:đăng ký|tham gia|nộp hồ sơ)','muốn (?:đăng ký|tham gia|học)']),NOT=/(?:không|chưa|chẳng|đừng)\s+(?:phải là\s+|\p{L}+\s+)?$/iu;
const sent=t=>{const a=[],b=[];let s=0;t=String(t).normalize('NFC');const cut=t.toLowerCase().search(/(?<!\p{L})nhưng(?!\p{L})/u),w=i=>cut>=0&&i>cut?2:1;
 let u=t.replace(NEG,(m,i)=>{const n=typeof i==='number'?i:0;if(NOT.test(t.slice(0,n)))return' '.repeat(m.length);a.push(m.toLowerCase());s-=w(n);return' '.repeat(m.length)});
 for(const m of u.matchAll(POS)){if(NOT.test(u.slice(0,m.index))){a.push('không '+m[0].toLowerCase());s-=w(m.index)}else{b.push(m[0].toLowerCase());s+=w(m.index)}}
 const k=s>0?'pos':s<0?'neg':'neu';return{s:k,w:[...new Set(k==='pos'?b:k==='neg'?a:[])]}};
const mkFb=(t,ch,at,via)=>{const r=sent(t);return{t,ch,at,via,s:r.s,w:r.w}};
const socH=(ch,n)=>['ig','tt','yt'].includes(ch)?'@'+slug(n).replace(/-/g,'.'):n;
const lsK=l=>l.fb[0]?.s||'none',socQ=l=>l.soc.map(x=>x.n).join(' ').toLowerCase();
const snT=s=>`<span class="sn ${s}">${ico(SN[s][2])}${SN[s][0]}</span>`;
const NA='<span class="mute">Chưa có</span>',SCT='Tài khoản mà lead dùng để bình luận hoặc nhắn tin trên bài đăng, quảng cáo ở cột Đến từ.\n\nLead chỉ bấm link rồi điền form thì mạng xã hội không cho biết tài khoản.';
const tipI=t=>`<span class="inf" role="img" data-tip="${esc(t)}" aria-label="${esc(t)}">${ico('info')}</span>`;
const lCh=l=>l.post?post(l.post)?.ch:l.ad?S.ads.find(a=>a.id===l.ad)?.ch:'',socS=l=>[...l.soc].sort((a,b)=>(b.ch===lCh(l))-(a.ch===lCh(l)));
const socC=l=>l.soc.length?`<div class="scs">${socS(l).slice(0,2).map(x=>`<span title="${SOC[x.ch]}">${chb(x.ch)}<span>${esc(x.n)}<small>${x.by}</small></span></span>`).join('')}${l.soc.length>2?`<button class="link sm" data-a="lead" data-id="${l.id}">Thêm ${l.soc.length-2}</button>`:''}</div>`:NA;
const fbC=l=>{const f=l.fb[0];return f?`<button type="button" class="fbc" data-a="lead" data-id="${l.id}" aria-label="Xem ${l.fb.length} phản hồi của ${esc(l.name)}">${snT(f.s)}${l.fb.length>1?`<small>${l.fb.length} phản hồi</small>`:''}<span>${esc(f.t)}</span></button>`:NA};
const snSeg=(l,v)=>`<div class="seg snf" role="group" aria-label="Cảm xúc của phản hồi gần nhất">${[['','Tất cả',l.length],...Object.entries(SNO).map(([k,t])=>[k,t,l.filter(x=>lsK(x)===k).length])].map(([k,t,n])=>`<button data-a="lsn" data-k="${k}" aria-pressed="${(v||'')===k}">${t}<b>${nf(n)}</b></button>`).join('')}</div>`;
A.lsn=d=>{U.ld.sen=d.k;render()};I.tsn=v=>{U.tsn=v;render()};
/* Chi tiết lead */
const socP=x=>x.post&&post(x.post)?con(post(x.post).content).title:x.ad&&S.ads.find(a=>a.id===x.ad)?.name||'';
const socB=l=>`<h3 class="mt">Tài khoản social</h3>${l.soc.length?`<ul class="scl">${socS(l).map(x=>`<li>${chb(x.ch)}<span><b>${esc(x.n)}</b><small>${x.by} trên ${SOC[x.ch]}${socP(x)?`, ${x.ad?'quảng cáo':'bài'} “${esc(socP(x))}”`:''}</small></span></li>`).join('')}</ul>`:'<p class="sm mute">Chưa có. Lead chưa bình luận hoặc nhắn tin trên bài đăng, nên mạng xã hội không cho biết tài khoản.</p>'}`;
const fbB=l=>{const n=k=>l.fb.filter(x=>x.s===k).length,t=l.fb.length;return`<h3 class="mt">Phản hồi của lead${t?` (${t})`:''}</h3>${t?`<div class="snb" role="img" aria-label="${Object.keys(SN).map(k=>`${SN[k][0]} ${n(k)}`).join(', ')}">${Object.keys(SN).filter(n).map(k=>`<i class="${k}" style="flex:${n(k)}"></i>`).join('')}</div><p class="sm mute">${Object.keys(SN).map(k=>`${SN[k][0]} ${n(k)}`).join(', ')}</p><ul class="fbl">${l.fb.map((x,i)=>`<li><div class="row sp"><span class="row sm">${x.ch?chb(x.ch):''}<b>${esc(x.via)}</b><span class="mute">${fdt(x.at)}</span></span><select class="in sns ${x.s}" data-i="fbs" data-id="${l.id}" data-n="${i}" aria-label="Cảm xúc">${opts({pos:'Tích cực',neu:'Trung tính',neg:'Tiêu cực'},x.s)}</select></div><p>${esc(x.t)}</p><small class="mute">${x.ed?'Nhân viên đã chỉnh cảm xúc':x.w?.length?`Dựa trên: ${x.w.map(esc).join(', ')}`:'Không có từ thể hiện cảm xúc rõ'}</small></li>`).join('')}</ul>`:'<p class="sm mute">Chưa có phản hồi nào.</p>'}<form data-f="fb" data-id="${l.id}" class="fbf"><label class="f">Ghi nhận phản hồi mới<textarea name="t" rows="2" maxlength="500" placeholder="Nhập nguyên văn phản hồi, hệ thống tự phân tích cảm xúc"></textarea></label><div class="row"><select class="in" name="via" aria-label="Nhận qua">${opts(Object.fromEntries(['Điện thoại','Zalo','Email','Gặp trực tiếp'].map(x=>[x,x])),'Điện thoại')}</select><button class="btn">Ghi nhận</button></div></form>`};
const ldRe=()=>{const y=$('dialog').scrollTop;render();if(U.dlg){drawDlg();$('dialog').scrollTop=y}};
onChange.fbs=(v,d)=>{const x=lead(d.id).fb[+d.n];x.s=v;x.ed=1;ldRe();toast(`Đã chuyển sang ${SN[v][0].toLowerCase()}`)};
const fmX=d=>{const t=(d.get('msg')||'').trim();return{soc:[],fb:t?[mkFb(t,'',S.now,'Form')]:[]}};
document.addEventListener('submit',e=>{const f=e.target,k=f.dataset.f;if(k!=='fb')return;e.preventDefault();const d=new FormData(f),l=lead(f.dataset.id);
 const t=d.get('t').trim();if(!t)return toast('Nhập nội dung phản hồi.');const v=d.get('via'),x=mkFb(t,v==='Zalo'?'zalo':v==='Email'?'email':'',S.now,v);l.fb.unshift(x);ldRe();toast(`Đã ghi nhận, cảm xúc ${SN[x.s][0].toLowerCase()}`)});
/* Dữ liệu mẫu: tài khoản luôn cùng nền tảng với bài đăng hoặc quảng cáo mà lead đã tương tác */
const FBT={c:['Ngành này học phí một năm bao nhiêu ạ?','Trường mình đẹp quá, em muốn đăng ký tư vấn','Xét học bạ cần những giấy tờ gì ạ?','Bài viết rất hay, cảm ơn trường','Em hỏi mấy hôm rồi mà chưa ai trả lời','Có học bổng cho học sinh tỉnh không ạ?'],m:['Em nhận được thông tin rồi, cảm ơn thầy cô tư vấn nhiệt tình','Học phí hơi cao so với gia đình em','Em sẽ tham gia Open Day cùng mẹ','Cho em xin lịch học của ngành với ạ','Em chờ lâu quá, chưa thấy gọi lại','Em đang cân nhắc thêm một trường nữa','Thông tin rõ ràng, dễ hiểu','Gửi tin nhiều quá, đừng gửi nữa ạ']};
const sdL=l=>{if(l.src==='Inbox'&&lCh(l)==='yt')l.src='Bình luận';const n=+String(l.id).replace(/\D/g,'')||0,r=rng(n*7+3),sc=l.src==='Bình luận'||l.src==='Inbox',ch=lCh(l),h=c=>['ig','tt','yt'].includes(c)?'@'+mailN(l.name)+n:l.name;l.soc=[];l.fb=[];
 if(!sc&&!/^0900 00/.test(l.phone))return;const a=+D(l.at),z=+D(S.now);
 const add=(t,c,via,d)=>l.fb.unshift(mkFb(t,c,iso(new Date(a+(z-a)*d)),via));
 if(SOC[ch]&&(sc||r()<.5)){const ib=l.src==='Inbox'||!sc&&ch!=='yt'&&r()<.25;l.soc.push({ch,n:h(ch),by:ib?'Đã nhắn tin':'Đã bình luận',...(l.post?{post:l.post}:{ad:l.ad})});add(pick(FBT.c,r),ch,ib?'Tin nhắn':'Bình luận',0)}
 if(z-a>36e5&&r()<.4){const o=l.soc[0]&&r()<.5?[ch,'Tin nhắn']:['email','Email'];add(pick(FBT.m,r),...o,.3+r()*.2);if(r()<.3)add(pick(FBT.m,r),...o,.6+r()*.3)}};
/* Bản 32 gắn nhầm tài khoản khác nền tảng: tạo lại dữ liệu mẫu, giữ phần người dùng đã nhập */
const sdM=l=>{const pool=new Set([...FBT.c,...FBT.m]),f=(l.fb||[]).filter(x=>!pool.has(x.t)),own=l.src==='Bình luận'&&f.some(x=>x.via==='Bình luận');if(own){l.soc=(l.soc||[]).filter(x=>x.by==='Từ bình luận').map(x=>({...x,by:'Đã bình luận',post:l.post}));l.fb=f}else{sdL(l);l.fb=[...l.fb,...f].sort((x,y)=>y.at.localeCompare(x.at))}l.s2=1};
const norm7=norm;norm=function(){norm7();S.leads.forEach(l=>{if(!l.s2)sdM(l)})};
/* ----- Khởi động ----- */
const seed1=seed;seed=function(){seed1();seed2();norm()};
(function(){try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.v===3){S=x;norm();return}}catch(e){}seed()})();
U.cd=day(S.now);

﻿/* ===== Kết nối Backend API thật cho Poster & Video ===== */
const _uiIdx = location.pathname.indexOf('/ui');
const API_BASE = location.protocol === 'file:' ? 'http://localhost:8111' : (_uiIdx > 0 ? location.pathname.slice(0, _uiIdx) : '');
const apiUrl = p => `${API_BASE}${p}`;
window._dynamicVoices = null;
window._dynamicBgm = null;
fetch(apiUrl('/v1/projects/voices')).then(r => r.ok ? r.json() : null).then(d => {
  if (d && Array.isArray(d.voices) && d.voices.length) window._dynamicVoices = d.voices;
}).catch(() => {});
fetch(apiUrl('/v1/projects/bgm')).then(r => r.ok ? r.json() : null).then(d => {
  if (d && Array.isArray(d.tracks) && d.tracks.length) window._dynamicBgm = d.tracks;
}).catch(() => {});

async function pollJob(statusPath, onProgress, maxTries = 120, intervalMs = 2000) {
  for (let i = 0; i < maxTries; i++) {
    const res = await fetch(apiUrl(statusPath));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (onProgress) onProgress(data);
    const st = (data.status || '').toLowerCase();
    if (st === 'completed' || st === 'done' || st === 'succeeded') return data;
    if (st === 'failed' || st === 'error') throw new Error(data.error || 'Job thất bại trên máy chủ');
    await new Promise(r => setTimeout(r, intervalMs));
  }
  throw new Error('Hết thời gian chờ xử lý trên máy chủ');
}

function buildPosterPrompt(c) {
  const d = c.data || {};
  const lines = [
    d.title ? `Tiêu đề chính (giữ nguyên văn): ${d.title}` : '',
    d.sub ? `Dòng phụ (giữ nguyên văn): ${d.sub}` : '',
    d.info ? `Thông tin chi tiết (giữ nguyên số liệu): ${d.info}` : '',
    d.cta ? `Lời kêu gọi hành động: ${d.cta}` : '',
    'Phong cách poster giáo dục chuyên nghiệp của Đại học Gia Định (GDU), bố cục rõ ràng, dễ đọc.'
  ].filter(Boolean);
  return lines.join('\n');
}

function buildDefaultVideoPrompt(b) {
  return [
    `Tạo video marketing ${(TP[b.topic] || b.topic || 'tuyển sinh').toLowerCase()}`,
    b.prog ? `ngành ${PG[b.prog] || b.prog}` : '',
    `tại trường Đại học Gia Định (GDU)`,
    `dành cho ${AU[b.aud] || b.aud || 'học sinh lớp 12'}.`,
    `Giọng văn: ${TO[b.tone] || b.tone || 'Gần gũi'}.`,
    `Nhấn mạnh học thực chiến, giá trị khác biệt và cơ hội nghề nghiệp rõ ràng.`
  ].filter(Boolean).join(' ');
}

function buildVideoPrompt(b, f) {
  const base = (b.msg || '').trim() || buildDefaultVideoPrompt(b);
  const useFacts = b.vidUseFacts !== false;
  const factsStr = useFacts ? f.map(x => `${x.label}: ${x.value}`).join('; ') : '';
  return [
    base,
    factsStr ? `Số liệu chính xác bắt buộc dùng: ${factsStr}.` : ''
  ].filter(Boolean).join(' ');
}

/* Ghi đè modal AI để hiển thị trạng thái kết nối backend & tùy chọn nâng cao cho Video */
const _G_ai_orig = G.ai;
G.ai = () => {
  let html = _G_ai_orig();
  const t = U.st.cur?.type;
  if (t === 'poster' || t === 'video') {
    html = html.replace(
      'Bản mẫu soạn bằng khuôn có sẵn. Khi triển khai, bước này gọi mô hình AI qua máy chủ.',
      'Đã kết nối máy chủ AI backend (/v1/posters & /v1/projects/generate).'
    );
  }
  if (t === 'video') {
    const b = U.st.brief;
    if (!b.vidDur) b.vidDur = 45;
    if (!b.vidQuality) b.vidQuality = 'final';
    if (!b.vidTheme) b.vidTheme = 'auto';
    if (b.vidImages === undefined) b.vidImages = true;
    if (b.vidBgm === undefined) b.vidBgm = true;
    if (b.vidBgmTrack === undefined) b.vidBgmTrack = 'truyen_cam_hung_uplifting.mp3';
    if (b.vidUseFacts === undefined) b.vidUseFacts = true;
    if (!b.vidVoice) b.vidVoice = 'bschool-9s.wav';
    if (!(b.msg || '').trim()) {
      b.msg = buildDefaultVideoPrompt(b);
      html = _G_ai_orig().replace(
        'Bản mẫu soạn bằng khuôn có sẵn. Khi triển khai, bước này gọi mô hình AI qua máy chủ.',
        'Đã kết nối máy chủ AI backend (/v1/posters & /v1/projects/generate).'
      );
    }
    html = html.replace(
      'Nội dung <span style="color:#dc2626">*</span>',
      'Prompt / Yêu cầu nội dung video <span class="mute" style="font-weight:400">(đã tự điền sẵn từ Bước 2 — bạn có thể chỉnh sửa trực tiếp)</span>'
    );
    html = html.replace('Ý cần nhấn mạnh', 'Prompt / Yêu cầu nội dung video');
    html = html.replace('(không bắt buộc)', '(đã tự điền sẵn từ Bước 2 — bạn có thể chỉnh sửa trực tiếp)');

    const extraVideoOpts = `
      <div class="mts" style="border-top:1px solid var(--ln);padding-top:12px">
        <div class="row" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:140px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Thời lượng mục tiêu</label>
            <select class="in" onchange="U.st.brief.vidDur=+this.value">
              <option value="30" ${+b.vidDur===30?'selected':''}>30 giây (Nhanh)</option>
              <option value="45" ${+b.vidDur===45?'selected':''}>45 giây (Khuyên dùng)</option>
              <option value="60" ${+b.vidDur===60?'selected':''}>60 giây (Chi tiết)</option>
            </select>
          </div>
          <div style="flex:1;min-width:140px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Chất lượng xuất</label>
            <select class="in" onchange="U.st.brief.vidQuality=this.value">
              <option value="final" ${b.vidQuality==='final'?'selected':''}>Bản chính (1080p Full HD)</option>
              <option value="preview" ${b.vidQuality==='preview'?'selected':''}>Xem nhanh (720p)</option>
            </select>
          </div>
        </div>
        <div class="row mts" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:160px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Giọng đọc MC</label>
            <select class="in" onchange="U.st.brief.vidVoice=this.value;const vp=document.getElementById('voice-preview-player');if(vp){vp.pause();vp.src=apiUrl('/v1/projects/voices/'+encodeURIComponent(this.value));}">
              <option value="bschool-9s.wav" selected>Bschool (Nữ trẻ năng động)</option>
            </select>
            <audio id="voice-preview-player" controls preload="none" style="width:100%;height:32px;margin-top:6px" src="${esc(apiUrl('/v1/projects/voices/'+encodeURIComponent(b.vidVoice||'bschool-9s.wav')))}"></audio>
          </div>
          <div style="flex:1;min-width:160px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Tông màu giao diện</label>
            <select class="in" onchange="U.st.brief.vidTheme=this.value">
              <option value="auto" ${b.vidTheme==='auto'?'selected':''}>Tự động theo ngành (Auto)</option>
              <option value="dark-pink" ${b.vidTheme==='dark-pink'?'selected':''}>Tối nổi bật</option>
              <option value="light-blue" ${b.vidTheme==='light-blue'?'selected':''}>Sáng năng động</option>
            </select>
          </div>
        </div>
        <div class="row mts" style="gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:220px">
            <label class="sm mute" style="display:block;margin-bottom:4px">Nhạc nền (BGM — 100% không bản quyền)</label>
            <select class="in" onchange="U.st.brief.vidBgmTrack=this.value;U.st.brief.vidBgm=Boolean(this.value);const p=document.getElementById('bgm-preview-player');if(p){p.pause();if(this.value){p.src=apiUrl('/v1/projects/bgm/'+encodeURIComponent(this.value));p.style.display='block';}else{p.removeAttribute('src');p.style.display='none';}}">
              <option value="" ${!b.vidBgmTrack?'selected':''}>Không dùng nhạc nền</option>
              ${(window._dynamicBgm || [
                {id:'truyen_cam_hung_uplifting.mp3', label:'Truyền cảm hứng (Uplifting)'},
                {id:'vui_tuoi_happy.mp3', label:'Vui tươi / Tích cực (Happy)'},
                {id:'pop_hien_dai.mp3', label:'Pop hiện đại (TikTok/Reels)'},
                {id:'acoustic_am_ap.mp3', label:'Acoustic ấm áp (Tư vấn gần gũi)'},
                {id:'ambient_cong_nghe.mp3', label:'Ambient công nghệ / Chuyên nghiệp'}
              ]).map(tr => `<option value="${esc(tr.id)}" ${b.vidBgmTrack===tr.id?'selected':''}>${esc(tr.label)}</option>`).join('')}
            </select>
            <audio id="bgm-preview-player" controls preload="none" style="width:100%;height:32px;margin-top:6px;display:${b.vidBgmTrack?'block':'none'}" ${b.vidBgmTrack?`src="${esc(apiUrl('/v1/projects/bgm/'+encodeURIComponent(b.vidBgmTrack)))}"`:''}></audio>
          </div>
          <div style="flex:1;min-width:160px;display:flex;flex-direction:column;justify-content:flex-end;gap:6px">
            <label class="row" style="gap:6px;cursor:pointer;font-size:13px">
              <input type="checkbox" ${b.vidImages?'checked':''} onchange="U.st.brief.vidImages=this.checked"> Xen kẽ ảnh minh họa AI
            </label>
            <label class="row" style="gap:6px;cursor:pointer;font-size:13px">
              <input type="checkbox" ${b.vidUseFacts?'checked':''} onchange="U.st.brief.vidUseFacts=this.checked"> Đưa số liệu (chỉ tiêu, học phí) vào video
            </label>
          </div>
        </div>
      </div>`;
    html = html.replace('Đã kết nối máy chủ AI backend', extraVideoOpts + '<div class="mts">Đã kết nối máy chủ AI backend');
    html = html.replace('(/v1/posters & /v1/projects/generate).', '(/v1/posters & /v1/projects/generate).</div>');
  }
  return html;
};

/* Ghi đè nút "Tạo nội dung" trong modal AI cho Poster & Video */
let _aiProgTimer = null;
function startAiVideoProgress() {
  stopAiVideoProgress();
  const t0 = Date.now();
  const paint = () => {
    const sec = Math.floor((Date.now() - t0) / 1000);
    let pct = 8, stage = 'Đang phân tích prompt & viết kịch bản Marketing...';
    if (sec < 12) {
      pct = Math.min(30, 8 + Math.round((sec / 12) * 22));
      stage = '1/3 • Đang phân tích prompt & viết kịch bản Marketing...';
    } else if (sec < 32) {
      pct = Math.min(65, 30 + Math.round(((sec - 12) / 20) * 35));
      stage = '2/3 • Đang thiết kế giao diện & hoạt ảnh từng cảnh...';
    } else {
      pct = Math.min(95, 65 + Math.round(((sec - 32) / 25) * 30));
      stage = '3/3 • Đang tổng hợp giọng đọc MC nghe thử...';
    }
    let box = $('#ai-video-progress');
    if (!box) {
      const targetLine = Array.from(document.querySelectorAll('div,p,li,span')).find(
        el => el.children.length === 0 && (el.textContent || '').includes('Đọc yêu cầu và chân dung người đọc')
      );
      const host = targetLine?.parentElement || document.querySelector('main');
      if (!host) return;
      box = document.createElement('div');
      box.id = 'ai-video-progress';
      box.style.cssText = 'max-width:460px;width:100%;margin:0 auto 20px;text-align:left;padding:14px 16px;border:1px solid var(--ln);border-radius:12px;background:#fff';
      if (targetLine && host.contains(targetLine)) host.insertBefore(box, targetLine);
      else host.prepend(box);
    }
    box.innerHTML =
      `<div class="row" style="justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:8px">` +
        `<span>${stage}</span><span>${pct}%</span>` +
      `</div>` +
      `<div style="height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden">` +
        `<div style="height:100%;width:${pct}%;background:#2563eb;border-radius:999px;transition:width .4s ease"></div>` +
      `</div>` +
      `<div class="sm mute" style="margin-top:8px">Đã chạy: <b>${sec}s</b> • Dự kiến ~35–50 giây</div>`;
  };
  paint();
  _aiProgTimer = setInterval(paint, 500);
}
function stopAiVideoProgress() {
  if (_aiProgTimer) { clearInterval(_aiProgTimer); _aiProgTimer = null; }
  const box = $('#ai-video-progress');
  if (box) box.remove();
}

const _A_airun_orig = A.airun;
A.airun = async function() {
  const s = U.st, c = s.cur;
  if (!c || (c.type !== 'poster' && c.type !== 'video')) {
    return _A_airun_orig.call(this);
  }
  s.undo = hasTx(c) ? { data: JSON.parse(JSON.stringify(c.data)), mode: c.mode, id: c } : null;
  close();
  s.busy = 1;
  s.play = false;
  clearTimeout(vt);
  render();
  if (c.type === 'video') startAiVideoProgress();

  const b = { ...s.brief };
  const f = (typeof ensureCustomFacts === 'function' ? ensureCustomFacts(b) : factsFor(b)).filter(x => (x.label || '').trim() && (x.value || '').trim());

  try {
    if (c.type === 'poster') {
      const res = await fetch(apiUrl('/v1/posters/generate-copy'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: TP[b.topic] || b.topic,
          major: b.prog ? (PG[b.prog] || b.prog) : '',
          audience: AU[b.aud] || b.aud,
          tone: TO[b.tone] || b.tone,
          highlights: b.msg || '',
          facts: f.map(x => ({ label: x.label, value: x.value }))
        })
      });
      if (!res.ok) throw new Error(await res.text());
      const out = await res.json();
      c.data.title = out.title || c.data.title;
      c.data.sub = out.subtitle || c.data.sub;
      c.data.info = out.info || c.data.info;
      c.data.cta = out.cta || c.data.cta;
      c.mode = 'ai';
      c.brief = b;
      const ratio = ['1:1', '4:5', '9:16', '16:9'].includes(c.data.size) ? c.data.size : '4:5';
      const fd = new FormData();
      fd.append('mode', 'ai');
      fd.append('prompt', buildPosterPrompt(c));
      fd.append('aspect_ratio', ratio);
      fd.append('image_size', '2K');
      const imgRes = await fetch(apiUrl('/v1/posters'), { method: 'POST', body: fd });
      if (!imgRes.ok) throw new Error(await imgRes.text());
      const job = await imgRes.json();
      const posterId = job.id || job.poster_id;
      await pollJob(`/v1/posters/${posterId}`);
      c.data.img = apiUrl(`/v1/posters/${posterId}/image?t=${Date.now()}`);
      c.data.ai = true;
      stopAiVideoProgress();
      s.busy = -1;
      touch();
      render();
      toast('Đã tạo ảnh poster bằng Gemini AI thành công!');
    } else if (c.type === 'video') {
      const vidOpts = {
        theme: b.vidTheme || 'auto',
        target_duration_sec: +(b.vidDur || 45),
        allow_image_scenes: b.vidImages !== false,
        creative_mode: 'dynamic_html',
        quality: b.vidQuality || 'final',
        aspect_ratio: c.data.ratio === '16:9' ? '16:9' : '9:16',
        voice: b.vidVoice || 'bschool-9s.wav',
        enable_bgm: Boolean(b.vidBgmTrack),
        bgm_name: b.vidBgmTrack || null,
      };
      const res = await fetch(apiUrl('/v1/projects/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: buildVideoPrompt(b, f),
          ...vidOpts,
          render_video: false,
          generate_audio: true,
        })
      });
      if (!res.ok) throw new Error(await res.text());
      const out = await res.json();
      const sb = out.storyboard;
      if (sb && Array.isArray(sb.scenes) && sb.scenes.length) {
        c.data.scenes = sb.scenes.map(sc => ({
          d: Math.max(2, Math.round(sc.actual_sec || sc.estimated_sec || 5)),
          tx: sc.title || '',
          vo: sc.narration || '',
          sh: sc.image_prompt || sc.layout_type || 'Infographic động'
        }));
        c.data._storyboard = sb;
        c.data._vidOpts = vidOpts;
        c.data._audioUrl = out.audio_url ? apiUrl(out.audio_url + '?t=' + Date.now()) : '';
        c.data._audioSnapshot = JSON.stringify(c.data.scenes.map(x => (x.vo || '').trim()));
        delete c.data._videoUrl;
      }
      c.mode = 'ai';
      c.brief = b;
      s.sc = 0;
      stopAiVideoProgress();
      s.busy = -1;
      touch();
      render();
      toast('Đã tạo kịch bản & giọng đọc nghe thử! Kiểm tra xong hãy bấm Chốt & Xuất Video.');
    }
  } catch (err) {
    console.warn('Backend AI fallback:', err);
    s.busy = -1;
    gen(c.mode === 'ai' ? s.v + 1 : 0);
    toast('Không gọi được máy chủ AI (' + (err.message || 'lỗi mạng') + '), đang dùng bản mẫu cục bộ.');
  }
};

/* Thêm nút Render AI thật cho Poster (Gemini) và Video (MP4) */
A.genAiPoster = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'poster') return;
  const d = c.data;
  const ratio = ['1:1', '4:5', '9:16', '16:9'].includes(d.size) ? d.size : '4:5';
  const prompt = buildPosterPrompt(c);
  if (!prompt.trim()) return toast('Nhập tiêu đề hoặc nội dung poster trước khi tạo ảnh AI.');
  d._aiBusy = 'Đang gửi yêu cầu tạo ảnh Gemini AI...';
  outDraw();
  try {
    const fd = new FormData();
    fd.append('mode', 'ai');
    fd.append('prompt', prompt);
    fd.append('aspect_ratio', ratio);
    fd.append('image_size', '2K');
    const res = await fetch(apiUrl('/v1/posters'), { method: 'POST', body: fd });
    if (!res.ok) throw new Error(await res.text());
    const job = await res.json();
    const posterId = job.id || job.poster_id;
    d._aiBusy = `Đang vẽ poster AI (ID: ${posterId})...`;
    outDraw();
    await pollJob(`/v1/posters/${posterId}`, st => {
      d._aiBusy = `Trạng thái poster AI: ${st.status || 'processing'}...`;
      const el = $('#ai-status-msg');
      if (el) el.textContent = d._aiBusy;
    });
    d.img = apiUrl(`/v1/posters/${posterId}/image?t=${Date.now()}`);
    d.ai = true;
    delete d._aiBusy;
    touch();
    outDraw();
    toast('Đã tạo ảnh poster bằng Gemini AI thành công!');
  } catch (err) {
    delete d._aiBusy;
    outDraw();
    toast('Lỗi tạo ảnh poster AI: ' + (err.message || err));
  }
};

function syncStoryboardFromScenes(d) {
  if (!d._storyboard || !Array.isArray(d._storyboard.scenes)) return null;
  const sb = JSON.parse(JSON.stringify(d._storyboard));
  sb.scenes = d.scenes.map((sc, idx) => {
    const orig = sb.scenes[idx] || sb.scenes[sb.scenes.length - 1] || {};
    return {
      ...orig,
      scene_id: idx + 1,
      title: sc.tx || orig.title || `Cảnh ${idx + 1}`,
      narration: sc.vo || orig.narration || '',
      estimated_sec: Math.max(2, +sc.d || orig.estimated_sec || 5),
    };
  });
  return sb;
}

A.regenAiAudio = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'video') return;
  const d = c.data;
  const sb = syncStoryboardFromScenes(d);
  if (!sb) return toast('Chưa có kịch bản AI để tạo lại giọng đọc.');
  const opts = d._vidOpts || {};
  d._audioBusy = 'Đang tạo lại giọng đọc cho phần đã sửa...';
  outDraw();
  try {
    const res = await fetch(apiUrl('/v1/projects/preview-audio'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyboard: sb,
        voice: opts.voice || 'bschool-9s.wav',
        enable_bgm: false,
      })
    });
    if (!res.ok) throw new Error(await res.text());
    const out = await res.json();
    d._storyboard = out.storyboard;
    if (out.storyboard && Array.isArray(out.storyboard.scenes)) {
      out.storyboard.scenes.forEach((sc, i) => {
        if (d.scenes[i] && sc.actual_sec) d.scenes[i].d = Math.max(2, Math.round(sc.actual_sec));
      });
    }
    d._audioUrl = apiUrl(out.audio_url + '?t=' + Date.now());
    d._audioSnapshot = JSON.stringify(d.scenes.map(x => (x.vo || '').trim()));
    delete d._audioBusy;
    touch();
    outDraw();
    toast(`Đã cập nhật giọng đọc (${out.tts_sec}s, giữ cache ${out.cache_hits} cảnh)!`);
  } catch (err) {
    delete d._audioBusy;
    outDraw();
    toast('Lỗi tạo lại giọng đọc: ' + (err.message || err));
  }
};

let _vidProgTimer = null;
function startRenderVideoProgress(d, jobId) {
  stopRenderVideoProgress();
  const t0 = Date.now();
  const isPreview = (d._vidOpts?.quality || 'final') === 'preview';
  const estTotal = isPreview ? 120 : 210;
  const paint = () => {
    const sec = Math.floor((Date.now() - t0) / 1000);
    const pct = Math.min(95, 5 + Math.round((sec / estTotal) * 90));
    let stage = '1/3 • Đang chuẩn bị giọng đọc & khởi tạo worker...';
    if (sec >= 15 && sec < estTotal - 25) stage = '2/3 • Đang render các cảnh hoạt ảnh HTML & ảnh AI...';
    else if (sec >= estTotal - 25) stage = '3/3 • Đang ghép video MP4 & lồng nhạc nền...';
    const mm = Math.floor(sec / 60), ss = sec % 60;
    const elapsedStr = mm > 0 ? `${mm}p ${String(ss).padStart(2, '0')}s` : `${ss}s`;
    const box = $('#vid-render-progress');
    if (!box) return;
    box.innerHTML =
      `<div class="row" style="justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:8px">` +
        `<span>${stage}</span><span>${pct}%</span>` +
      `</div>` +
      `<div style="height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden">` +
        `<div style="height:100%;width:${pct}%;background:#2563eb;border-radius:999px;transition:width .4s ease"></div>` +
      `</div>` +
      `<div class="sm mute" style="margin-top:8px">Job: <b>${jobId || '...'}</b> • Đã chạy: <b>${elapsedStr}</b> • Dự kiến ~${isPreview ? '2 phút (720p)' : '3–4 phút (1080p)'}</div>`;
  };
  paint();
  _vidProgTimer = setInterval(paint, 500);
}
function stopRenderVideoProgress() {
  if (_vidProgTimer) { clearInterval(_vidProgTimer); _vidProgTimer = null; }
}

A.renderAiVideo = async function() {
  const c = U.st.cur;
  if (!c || c.type !== 'video') return;
  const d = c.data;
  const opts = d._vidOpts || {};
  const sb = syncStoryboardFromScenes(d);
  d._vidBusy = 'Đang gửi job render video MP4 lên máy chủ...';
  outDraw();
  try {
    let res;
    if (sb) {
      res = await fetch(apiUrl('/v1/projects/render-storyboard'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyboard: sb,
          quality: opts.quality || 'final',
          voice: opts.voice || 'bschool-9s.wav',
          enable_bgm: opts.enable_bgm !== false,
          bgm_name: opts.bgm_name || null,
        })
      });
    } else {
      const prompt = d.scenes.map((x, i) => `Cảnh ${i + 1}: ${x.tx}. Lời đọc: ${x.vo}`).join('\n');
      res = await fetch(apiUrl('/v1/projects/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          theme: opts.theme || 'auto',
          target_duration_sec: Math.max(15, d.scenes.reduce((a, x) => a + (+x.d || 4), 0)),
          allow_image_scenes: opts.allow_image_scenes !== false,
          creative_mode: 'dynamic_html',
          quality: opts.quality || 'final',
          voice: opts.voice || 'bschool-9s.wav',
          enable_bgm: opts.enable_bgm !== false,
          render_video: true
        })
      });
    }
    if (!res.ok) throw new Error(await res.text());
    const job = await res.json();
    const jobId = job.job_id;
    d._vidBusy = `Đang render video (Job: ${jobId})...`;
    outDraw();
    startRenderVideoProgress(d, jobId);
    await pollJob(job.status_url || `/v1/projects/generated/${jobId}`, st => {
      d._vidBusy = `Render video (${jobId}): ${st.status || 'processing'}${st.stage ? ' - ' + st.stage : ''}...`;
    }, 180, 3000);
    stopRenderVideoProgress();
    d._videoUrl = apiUrl(job.video_url || `/v1/projects/generated/${jobId}/video`);
    d.ai = true;
    delete d._vidBusy;
    touch();
    outDraw();
    toast('Đã render video MP4 thành công!');
  } catch (err) {
    stopRenderVideoProgress();
    delete d._vidBusy;
    outDraw();
    toast('Lỗi render video: ' + (err.message || err));
  }
};

/* Chèn nút gọi Backend thật vào khung Preview của Poster & Video */
const _pv_orig = pv;
pv = function() {
  _pv_orig();
  const c = U.st.cur, e = $('#pv');
  if (!c || !e) return;
  const d = c.data;
  if (c.type === 'video') {
    const hasAiDraft = Boolean(d._storyboard || d._audioUrl);
    if (hasAiDraft) {
      const curVoSnap = JSON.stringify((d.scenes || []).map(x => (x.vo || '').trim()));
      const voChanged = Boolean(d._audioSnapshot && curVoSnap !== d._audioSnapshot);

      const audioBox = document.createElement('div');
      audioBox.className = 'mts';
      audioBox.style.cssText = 'padding:12px;border:1px solid var(--ln);border-radius:12px;background:#f8fafc';
      audioBox.innerHTML =
        `<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">` +
          `<strong style="font-size:13px">Giọng đọc nghe thử (trước khi xuất video)</strong>` +
          `<button class="btn sm" data-a="regenAiAudio" ${d._audioBusy ? 'disabled' : ''}>${d._audioBusy ? 'Đang tạo lại giọng...' : 'Tạo lại giọng đọc'}</button>` +
        `</div>` +
        (voChanged ? `<div class="sm" style="margin-bottom:8px;padding:8px 10px;border-radius:8px;background:#fef3c7;color:#92400e">Lời đọc đã thay đổi so với bản audio hiện tại — bấm <b>Tạo lại giọng đọc</b> (~4s) để cập nhật trước khi xuất video.</div>` : '') +
        (d._audioUrl ? `<audio id="ai-preview-audio" controls style="width:100%" src="${esc(d._audioUrl)}"></audio>` : `<div class="sm mute">Chưa có file giọng đọc nghe thử.</div>`);
      e.appendChild(audioBox);
      const audioEl = audioBox.querySelector('#ai-preview-audio');
      if (audioEl && Array.isArray(d.scenes) && d.scenes.length) {
        audioEl.addEventListener('timeupdate', () => {
          const t = audioEl.currentTime || 0;
          let acc = 0, targetIdx = d.scenes.length - 1;
          for (let i = 0; i < d.scenes.length; i++) {
            const dur = Math.max(1, +(d._storyboard?.scenes?.[i]?.actual_sec || d.scenes[i].d || 5));
            acc += dur;
            if (t < acc) { targetIdx = i; break; }
          }
          if (U.st.sc !== targetIdx) {
            U.st.sc = targetIdx;
            const sc = d.scenes[targetIdx];
            const cardTitle = e.querySelector('h1,h2,h3,.pv-t,strong');
            const statusSpan = Array.from(e.querySelectorAll('span,div')).find(
              el => el.children.length === 0 && /^Cảnh \d+ trên \d+/.test((el.textContent || '').trim())
            );
            if (statusSpan) statusSpan.textContent = `Cảnh ${targetIdx + 1} trên ${d.scenes.length}. Đang phát giọng đọc cảnh ${targetIdx + 1}.`;
            if (sc) {
              const boxText = e.querySelector('.vid, .vprev, [style*="aspect-ratio"]');
              if (boxText) {
                const lines = boxText.querySelectorAll('div,p,h1,h2,h3');
                if (lines.length >= 2) {
                  lines[lines.length - 2].textContent = sc.tx || '';
                  lines[lines.length - 1].textContent = sc.vo || '';
                }
              }
            }
          }
        });
      }

      const bar = document.createElement('div');
      bar.className = 'row mts';
      bar.innerHTML = `<button class="btn p" data-a="renderAiVideo" ${d._vidBusy || d._audioBusy ? 'disabled' : ''}>${ico('sparkles')}${d._vidBusy ? 'Đang xuất video MP4...' : 'Chốt kịch bản & Xuất Video MP4'}</button>` +
        (d._videoUrl ? `<a class="btn" href="${esc(d._videoUrl)}" download="video-gdu.mp4">Tải MP4</a>` : '');
      e.appendChild(bar);
      if (d._vidBusy) {
        const pbox = document.createElement('div');
        pbox.id = 'vid-render-progress';
        pbox.className = 'mts';
        pbox.style.cssText = 'padding:12px 14px;border:1px solid var(--ln);border-radius:12px;background:#fff';
        e.appendChild(pbox);
      }
    }
    if (d._videoUrl) {
      const vw = document.createElement('div');
      vw.className = 'mts';
      vw.innerHTML = `<video controls playsinline style="width:100%;max-height:480px;border-radius:12px;background:#000" src="${esc(d._videoUrl)}"></video>`;
      e.appendChild(vw);
    }
  }
};

render();document.fonts?.ready.then(()=>render());



(function(){
  const SOCIAL_API_BASE=location.origin+'/v1/social';
  let socialConnected=false;
  async function sapi(path,opts={}){
    const p=path.replace(/^\/v1/,'');
    const res=await fetch(SOCIAL_API_BASE+p,{headers:{'Content-Type':'application/json',...(opts.headers||{})},...opts});
    const data=await res.json().catch(()=>({}));
    if(!res.ok){const msg=data?.detail?.issues?data.detail.issues.map(i=>`${i.field}: ${i.message}`).join(' | '):data?.detail||`HTTP ${res.status}`;throw new Error(msg);}
    return data;
  }
  function buildSocialPayload(p,c){
    const ch=p.ch;
    const text=c.type==='article'?(c.data.t&&(c.data.t[ch]||c.data.t.fb))||c.title:c.type==='poster'?`${c.data.title||c.title}\n${c.data.sub||''}\n${c.data.info||''}`:c.type==='video'?(c.data.scenes||[]).map(s=>s.tx).join('\n')||c.title:c.title;
    const media=c.data?.img?[{url:c.data.img}]:[];
    if(ch==='zalo')return{type:'normal',title:(c.title||'Bài viết GDU').slice(0,150),author:'Đại học Gia Định',description:(text.split('\n')[0]||c.title||'Thông tin từ GDU').slice(0,300),cover:{cover_type:'photo',photo_url:c.data?.img||'https://giadinh.edu.vn/cover.jpg'},body:[{type:'text',content:text}],media};
    if(ch==='yt')return{title:(c.title||'Video GDU').slice(0,100),description:text,media};
    if(ch==='tt')return{title:text,media};
    if(ch==='ig')return{caption:text,media};
    return{message:text,text,media};
  }
  async function syncSocialLogs(){try{const logs=await sapi('/v1/posts/logs?org_id=gdu&limit=20');if(Array.isArray(logs))S.log=logs.map(l=>({at:(l.created_at||S.now).slice(0,16),t:`[${l.event_type}] ${l.message}`}));}catch(_){}}
  async function syncSocialAccs(){try{const accs=await sapi('/v1/accounts?org_id=gdu');if(Array.isArray(accs)&&accs.length){const apiChs=new Set(accs.map(a=>a.platform));const keep=(S.accs||[]).filter(a=>!apiChs.has(a.ch));S.accs=[...accs.map(a=>({id:a.id,ch:a.platform,name:a.name,hd:a.handle,on:a.is_active&&!a.refresh_needed,off:!a.is_active,def:a.is_default,_remote:true})),...keep];if(typeof syncC==='function')syncC();}}catch(_){}}
  async function initSocial(){
    try{await sapi('/health');socialConnected=true;}catch(_){socialConnected=false;}
    if(!socialConnected)return;
    await syncSocialAccs();await syncSocialLogs();if(typeof render==='function')render();
    const origNow=A.now;
    A.now=async function(d){
      const p=post(d.id);if(!p)return origNow(d);const c=con(p.content);if(!c)return origNow(d);
      toast(`Đang gửi bài lên Social Service (${CH[p.ch]?.[1]||p.ch})...`);
      try{
        let rid=p._remoteId;
        if(!rid){
          const cr=await sapi('/v1/posts',{method:'POST',body:JSON.stringify({org_id:'gdu',campaign_id:p.camp||'c1',content_id:p.content,platform:p.ch,post_type:c.type==='video'?'video':c.type==='poster'?'photo':p.ch==='zalo'?'article':'feed',scheduled_at:new Date().toISOString(),campaign_active:true,content_approved:c.status==='approved',callback_url:location.origin+'/v1/social/webhooks/job-status',payload:buildSocialPayload(p,c)})});
          rid=cr.id;p._remoteId=rid;
        }
        const res=await sapi(`/v1/posts/${rid}/publish-now`,{method:'POST'});
        if(res.status==='PUBLISHED'){p.status='published';p.at=S.now;p._publicUrl=res.public_url;delete p.err;await syncSocialLogs();if(typeof save==='function')save();if(typeof render==='function')render();if(U.dlg&&U.dlg[0]==='post')drawDlg();toast(`Đã đăng qua Prefect Flow! URL: ${res.public_url}`);}
        else{p.status='failed';p.err=res.error||'Lỗi khi đăng bài';await syncSocialLogs();if(typeof render==='function')render();toast(p.err);}
      }catch(err){p.status='failed';p.err=err.message;if(typeof render==='function')render();toast('Lỗi Validator / API: '+err.message);}
    };
  }
  setTimeout(initSocial,300);
})();
