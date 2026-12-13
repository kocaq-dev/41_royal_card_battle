// Avatar 41 Card Battle — layered avatar renderer
const ROOT = new URL('../assets/characters/avatar-maker/', import.meta.url);
export const AVATAR_NAMES = {
  m: ['Default','Coma Hair','Mullet','Mohawk','Undercut','Buzz Cut','Botak','Sanggul','Ponytail'],
  f: ['Pendek','Bob','Medium','Panjang','Twin Bun','Kuncir Dua','Sanggul','Hijab Simple','Hijab Layer',"Hijab Syar'i"]
};
export const AVATAR_EXPRESSIONS = 'Netral,Senyum,Tertawa,Wink,Senang,Terkejut,Kaget,Bingung,Marah,Sangat Marah,Kesal,Meremehkan,Senyum Licik,Sedih,Menangis,Pilu,Hampa,Malu,Gugup,Deg-degan,Berbinar,Mengantuk,Santai,Pusing,Takut,Nangis Banyak'.split(',');
export const AVATAR_COLORS = {
  skin:[null,'#f6d3bc','#eeb98c','#d69a74','#8a5640'],
  cloth:[null,'#a642c4','#3f6fd6','#8fae45','#efe3e0','#3a3036'],
  hair:[null,'#c8a8f0','#f2c94c','#f48fb1','#4aa8e8','#8a5236','#34343c'],
  eye:[null,'#8a4be0','#2f7be8','#3cb04a','#e8a81c','#8d8d96']
};
export const AVATAR_ACCESSORIES = [
 ["h",0,"Mahkota",80,48,42,1,0],["h",1,"Daun Emas",80,58,58,1,0],["h",2,"Halo",80,30,48,1,0],["h",3,"Tanduk",80,54,58,1,0],["h",4,"Sayap Kepala",80,54,60,1,0],["h",5,"Topi Sulap",104,48,45,1,0],["h",6,"Goggles",80,64,62,1,0],
 ["w",0,"Kacamata Bulat",80,104,58,1,0],["w",1,"Kacamata Kotak",80,104,58,1,0],["w",2,"Monokel",93,108,24,1,0],["w",3,"Kacamata Hitam",80,104,60,1,0],["w",4,"Topeng Rubah",113,72,42,1,0],
 ["t",0,"Anting Rumbai",45,108,26,1,0],["t",1,"Kartu As",130,143,26,0,0],["t",2,"Pita Merah",108,64,34,1,0],["t",3,"Pita Ungu",52,64,34,1,0],["t",4,"Bunga Pink",50,75,28,1,0],["t",5,"Kupu-kupu",112,74,30,1,0],["t",6,"Rosette",114,105,25,1,0],["t",7,"Rumbai Berlian",47,108,24,1,0],["t",8,"Sayap",128,122,48,0,1],["t",9,"Rantai Berlian",80,138,46,0,0],["t",10,"Bunga Kuning",50,75,28,1,0],["t",11,"Bunga Sakura",50,75,28,1,0],["t",12,"Bunga Mawar",50,75,28,1,0],["t",13,"Bunga Lili",50,75,28,1,0],["t",14,"Bunga Ungu",50,75,28,1,0],["t",15,"Anting Bulan Bintang",45,108,25,1,0],["t",16,"Anting Berlian",45,108,22,1,0],["t",17,"Anting Tetes Merah",45,108,22,1,0],["t",18,"Anting Kristal Biru",45,108,26,1,0],["t",19,"Anting Sayap",45,108,26,1,0],["t",20,"Anting Batang Emas",45,108,26,1,0],["t",21,"Anting Mutiara",45,108,24,1,0],["t",22,"Anting Bintang",45,108,25,1,0],["t",23,"Anting Oval Emas",45,108,25,1,0]
];
const BACKGROUNDS = {
 amber:['#f59e0b','#b45309'], emerald:['#10b981','#047857'], sky:['#0ea5e9','#0369a1'],
 rose:['#f43f5e','#be123c'], violet:['#8b5cf6','#5b21b6'], slate:['#475569','#0f172a']
};
const DEF = {g:'m',base:0,skin:0,hairC:0,eyes:0,eyeC:0,topC:0,bg:'amber',acc:[]};
const IM = new Map(), CACHE = new Map(), PNG_CACHE = new Map();
const imageKeys = [];
for (const g of ['m','f']) for(let i=0;i<(g==='m'?9:10);i++) {
  imageKeys.push(`${g}${i}`,`${g}${i}-mask`);
}
for (const k of ['e','h','w','t']) {
  const n={e:26,h:7,w:5,t:24}[k];
  for(let i=0;i<n;i++) imageKeys.push(`${k}${i}`);
}
function assetUrl(key) {
  const ext=key.endsWith('-mask') && key[0]==='f' ? 'png':'webp';
  return new URL(`${key}.${ext}`,ROOT).href;
}
export async function initAvatarMaker() {
  await Promise.all(imageKeys.map(key=>new Promise((resolve,reject)=>{
    const im=new Image();
    im.onload=()=>{IM.set(key,im);resolve();};
    im.onerror=()=>reject(new Error(`Aset avatar gagal dimuat: ${key}`));
    im.src=assetUrl(key);
  })));
}
function nearest(value, list) {
  if (typeof value==='number') return Math.max(0,Math.min(list-1,value|0));
  return 0;
}
export function normalizeAvatar(input={}) {
  const a={...input};
  // Kompatibilitas data avatar lama (sebelum migrasi layered character).
  if (!('g' in a)) {
    const g=a.gender==='female'?'f':'m';
    const baseMap = g==='f'
      ? {bob:1,bun:6,cap:0,short:0,spiky:4,bald:6}
      : {short:0,spiky:3,bob:2,bun:7,cap:1,bald:6};
    const palette = (hex,arr)=>Math.max(0,arr.findIndex(x=>x && x.toLowerCase()===String(hex||'').toLowerCase()));
    const hair=a.hairStyle||'short';
    const skinHex=typeof a.skin==='string'?a.skin:'#f5cba7';
    const hairHex=typeof a.hairColor==='string'?a.hairColor:'#1e1b18';
    const shirtHex=typeof a.shirt==='string'?a.shirt:'#dc2626';
    const oldSkin=['#fde6d8','#f5cba7','#e0ac69','#c68642','#8d5524','#5c3818'];
    const oldHair=['#1e1b18','#4a2c11','#9a3412','#eab308','#dc2626','#38bdf8','#e2e8f0'];
    const oldShirt=['#dc2626','#2563eb','#059669','#d97706','#7c3aed','#1e293b','#ec4899'];
    const colorIndex=(hex,arr)=>{let best=0,dist=Infinity;arr.forEach((v,i)=>{const d=Math.abs(parseInt(hex.slice(1,3),16)-parseInt(v.slice(1,3),16))+Math.abs(parseInt(hex.slice(3,5),16)-parseInt(v.slice(3,5),16))+Math.abs(parseInt(hex.slice(5,7),16)-parseInt(v.slice(5,7),16));if(d<dist){dist=d;best=i;}});return best;};
    const expressionMap={normal:0,happy:1,wink:3,cool:0,glasses:0};
    const accMap={none:[],crown:[0],headband:[1],bowtie:[14],earring:[12]};
    return {
      ...DEF,g,base:baseMap[hair]??0,
      skin:colorIndex(skinHex,['#f6d3bc','#eeb98c','#d69a74','#8a5640']),
      hairC:colorIndex(hairHex,['#34343c','#8a5236','#8a5236','#f2c94c','#f48fb1','#4aa8e8','#c8a8f0']),
      topC:colorIndex(shirtHex,['#3a3036','#3f6fd6','#8fae45','#a642c4','#efe3e0']),
      eyes:expressionMap[a.eyes]??0, eyeC:0, bg:a.bg||'amber', acc:accMap[a.acc]||[]
    };
  }
  const g=a.g==='f'?'f':'m';
  const count=g==='f'?10:9;
  let acc=Array.isArray(a.acc)?a.acc.filter(n=>Number.isInteger(n)&&AVATAR_ACCESSORIES[n]):[];
  if(g==='f' && a.base>=7) acc=acc.filter(n=>!AVATAR_ACCESSORIES[n][2].toLowerCase().includes('anting'));
  return {
    ...DEF,g,base:nearest(a.base,count),skin:nearest(a.skin,5),
    hairC:nearest(a.hairC,7),eyes:nearest(a.eyes,26),eyeC:nearest(a.eyeC,6),
    topC:nearest(a.topC,6),bg:BACKGROUNDS[a.bg]?a.bg:'amber',
    acc:acc.filter((n,i)=>acc.findIndex(m=>AVATAR_ACCESSORIES[m][0]===AVATAR_ACCESSORIES[n][0])===i)
  };
}
export function randomAvatar(g='m') {
  const gender=g==='f'?'f':'m', count=gender==='f'?10:9;
  const r=n=>Math.floor(Math.random()*n);
  return normalizeAvatar({...DEF,g:gender,base:r(count),skin:r(5),hairC:r(7),eyes:r(26),eyeC:r(6),topC:r(6),acc:Math.random()<.45?[r(AVATAR_ACCESSORIES.length)]:[]});
}
function canvasFrom(img) {
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  c.getContext('2d').drawImage(img,0,0);return c;
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const lum=(p,i)=>.3*p[i]+.59*p[i+1]+.11*p[i+2];
function tint(data,mask,ch,hex) {
  if(!hex)return;
  const t=rgb(hex),p=data.data,m=mask.data,L=[];
  for(let i=0;i<p.length;i+=4) if(p[i+3]&&m[i+ch]>128)L.push(lum(p,i));
  if(!L.length)return;
  L.sort((a,b)=>a-b);const mid=Math.max(30,L[L.length>>1]);
  for(let i=0;i<p.length;i+=4){
    const a=m[i+ch]/255;if(!a||!p[i+3])continue;
    const k=lum(p,i)/mid;
    for(let j=0;j<3;j++){
      const v=k<=1?t[j]*k:t[j]+(255-t[j])*Math.min(1,(k-1)*mid/(256-mid));
      p[i+j]+=(v-p[i+j])*a;
    }
  }
}
function makeBase(av) {
  const key=[av.g,av.base,av.skin,av.hairC,av.topC].join(':');
  if(CACHE.has(key))return CACHE.get(key);
  const c=canvasFrom(IM.get(`${av.g}${av.base}`)),q=c.getContext('2d');
  const d=q.getImageData(0,0,c.width,c.height);
  const mask=canvasFrom(IM.get(`${av.g}${av.base}-mask`)).getContext('2d').getImageData(0,0,c.width,c.height);
  tint(d,mask,0,AVATAR_COLORS.skin[av.skin]);
  tint(d,mask,1,AVATAR_COLORS.cloth[av.topC]);
  if(!(av.g==='f'&&av.base>=7)) tint(d,mask,2,AVATAR_COLORS.hair[av.hairC]);
  q.putImageData(d,0,0);
  if(CACHE.size>48)CACHE.clear();
  CACHE.set(key,c);return c;
}
const AX=300.5,AY=368,ES=.74;
const EXP=[
[121.7,52.8],[138.4,73],[116.5,117],[125.6,82],[107.1,71],[121.8,74],[134.3,96],[119.8,109],[115.6,60],[106.7,118],[122.9,60],[136.2,75],[123.4,61],[115.3,72],[110.9,68],[121.9,109],[133.6,61],[124.9,78],[113.6,119],[107.4,91],[134,95],[133.2,119],[112.9,80],[110,71],[108,75],[154,83]
];
const BO={m:Array.from({length:9},()=>[0,0]),f:[[0,0],[1,0],[2,-8],[4,-2],[2,-3],[2,5],[13,4],[2,18],[6,18],[-2,15]]};
const BX={m:[1,1,1,1,1,1,1,1,1],f:[1,1,1,1.12,1,1.14,.90,.88,1,1]};
const BS={m:[1,1,1,1,1,1,1,1,1],f:[1,1,.95,1,.95,1,1,1,.99,.96]};
function faceImage(av) {
  const key=`face:${av.eyes}:${av.eyeC}`;
  if(CACHE.has(key))return CACHE.get(key);
  const c=canvasFrom(IM.get(`e${av.eyes}`)),hex=AVATAR_COLORS.eye[av.eyeC];
  if(hex){
    const q=c.getContext('2d'),d=q.getImageData(0,0,c.width,c.height),p=d.data,t=rgb(hex);
    for(let n=0;n<p.length;n+=4){
      const r=p[n],gg=p[n+1],b=p[n+2];
      if(av.eyes!==19&&r>90&&gg<r*.5&&b<r*.75){
        const l=r/200;p[n]=t[0]*l;p[n+1]=t[1]*l;p[n+2]=t[2]*l;
      }
    }
    q.putImageData(d,0,0);
  }
  CACHE.set(key,c);return c;
}
function compose(av) {
  const key=JSON.stringify(av);
  if(PNG_CACHE.has(key))return PNG_CACHE.get(key);
  const cv=document.createElement('canvas');cv.width=480;cv.height=504;
  const g=cv.getContext('2d');
  g.setTransform(3,0,0,3,-60,-90);g.imageSmoothingQuality='high';
  const drawAcc=back=>av.acc.forEach(n=>{
    const [gr,i,,x,y,w,,b]=AVATAR_ACCESSORIES[n];if(!!b!==back)return;
    const im=IM.get(`${gr}${i}`);if(!im)return;
    const h=w*im.height/im.width;g.drawImage(im,x+20-w/2,y+26-h/2,w,h);
  });
  drawAcc(true);
  const bimg=makeBase(av),bo=BO[av.g][av.base]||[0,0],sx=(BX[av.g][av.base]||1);
  g.drawImage(bimg,(298.5+bo[0]*sx)/3,bo[1]/3,200*sx,200);
  const e=faceImage(av),[mx,my]=EXP[av.eyes],k=(av.eyes===25?.6:ES)*(BS[av.g][av.base]||1);
  g.drawImage(e,(AX-mx*k)/3,(AY-my*k)/3,e.width*k/3,e.height*k/3);
  drawAcc(false);
  const out=document.createElement('canvas');out.width=240;out.height=240;
  out.getContext('2d').drawImage(cv,0,12,480,480,0,0,240,240);
  const png=out.toDataURL('image/png');
  if(PNG_CACHE.size>80)PNG_CACHE.clear();
  PNG_CACHE.set(key,png);return png;
}
export function renderCharacterSVG(data,sizeClass='w-14 h-14',extraClass='') {
  const av=normalizeAvatar(data),bg=BACKGROUNDS[av.bg]||BACKGROUNDS.amber;
  const uid='av41_'+Math.random().toString(36).slice(2,10);
  const png=compose(av);
  return `<svg viewBox="0 0 100 100" class="${sizeClass} rounded-full overflow-hidden shrink-0 select-none ${extraClass}" role="img" aria-label="Avatar pemain"><defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg[0]}"/><stop offset="100%" stop-color="${bg[1]}"/></linearGradient><clipPath id="${uid}_clip"><circle cx="50" cy="50" r="50"/></clipPath></defs><circle cx="50" cy="50" r="50" fill="url(#${uid})"/><image href="${png}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid meet" clip-path="url(#${uid}_clip)"/></svg>`;
}
