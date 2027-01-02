// Rendering-only background mask. The original artwork is never modified.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
export function maskDarkBackground(data,w,h){
 if(w<16||h<16||data.length!==w*h*4)return false;
 // Already-transparent illustrations and non-dark backgrounds keep their own alpha.
 const samples=[];for(let y=0;y<h;y+=Math.max(1,Math.floor(h/32)))for(const x of [1,w-2]){
  const p=(y*w+x)*4;if(data[p+3]<250)return false;samples.push([data[p],data[p+1],data[p+2]]);
 }
 const base=[0,1,2].map(c=>median(samples.map(s=>s[c])));
 if(Math.max(...base)>80||samples.filter(s=>Math.max(...s.map((v,c)=>Math.abs(v-base[c])))<34).length<samples.length*.8)return false;
 // Track subtle vertical background lighting using both edges, but reject outliers.
 const rows=new Float32Array(h*3);
 for(let y=0;y<h;y++)for(let c=0;c<3;c++){
  let list=[];for(const yy of [Math.max(0,y-6),y,Math.min(h-1,y+6)])for(const x of [1,3,w-4,w-2]){
   const p=(yy*w+x)*4;if(Math.max(...[0,1,2].map(k=>Math.abs(data[p+k]-base[k])))<34)list.push(data[p+c]);
  }
  rows[y*3+c]=list.length?median(list):base[c];
 }
 const size=w*h,dist=new Uint8Array(size),seen=new Uint8Array(size),queue=new Int32Array(size);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,p=i*4,r=y*3;dist[i]=Math.round(Math.max(Math.abs(data[p]-rows[r]),Math.abs(data[p+1]-rows[r+1]),Math.abs(data[p+2]-rows[r+2])));
 }
 // Close tiny gaps in dark fabric outlines before tracing the outside.
 const radius=Math.max(1,Math.round(Math.min(w,h)/110));
 const blocked=new Uint8Array(size),horizontal=new Uint8Array(size);
 // A small separable dilation of non-background pixels.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let v=0;for(let dx=-radius;dx<=radius;dx++){const xx=x+dx;if(xx>=0&&xx<w&&dist[y*w+xx]>14){v=1;break;}}horizontal[y*w+x]=v;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let v=0;for(let dy=-radius;dy<=radius;dy++){const yy=y+dy;if(yy>=0&&yy<h&&horizontal[yy*w+x]){v=1;break;}}blocked[y*w+x]=v;
 }
 let head=0,tail=0;
 const add=i=>{if(!seen[i]&&!blocked[i]){seen[i]=1;queue[tail++]=i;}};
 for(let x=0;x<w;x++){add(x);add((h-1)*w+x);}
 for(let y=0;y<h;y++){add(y*w);add(y*w+w-1);}
 const flood=()=>{while(head<tail){const i=queue[head++],x=i%w;if(x>0)add(i-1);if(x<w-1)add(i+1);if(i>=w)add(i-w);if(i<size-w)add(i+w);}};
 flood();
 if(tail<size*.13||tail>size*.88)return false;
 // Recover enclosed background gaps only when the region matches the edge color.

 for(let i=0;i<size;i++)if(!seen[i]&&!blocked[i]){
  const begin=tail;add(i);flood();let close=0;for(let j=begin;j<tail;j++)if(dist[queue[j]]<=4)close++;
  if(tail-begin<Math.max(25,size*.00035)||close<(tail-begin)*.90){for(let j=begin;j<tail;j++)seen[queue[j]]=2;}
 }
 // Expand the exterior back up to the original contour, but not through the protected gaps.
 const alpha=new Uint8Array(size);alpha.fill(255);
 for(let i=0;i<size;i++)if(seen[i]===1)alpha[i]=0;
 for(let step=0;step<radius;step++){
  const next=alpha.slice();for(let i=0;i<size;i++)if(alpha[i]&&dist[i]<=14){
   const x=i%w;if((x>0&&!alpha[i-1])||(x<w-1&&!alpha[i+1])||(i>=w&&!alpha[i-w])||(i<size-w&&!alpha[i+w]))next[i]=0;
  }alpha.set(next);
 }
 // A single soft transition pixel avoids jagged cutout edges.
 for(let i=0;i<size;i++){
  if(!alpha[i])data[i*4+3]=0;
  else if(dist[i]<=23){
   const x=i%w;if((x>0&&!alpha[i-1])||(x<w-1&&!alpha[i+1])||(i>=w&&!alpha[i-w])||(i<size-w&&!alpha[i+w]))data[i*4+3]=Math.round(255*clamp((dist[i]-9)/15,.28,1));
  }
 }
 return true;
}
const results=new Map(),hydrated=new WeakSet();
function loadImage(url,cors=true){return new Promise((resolve,reject)=>{const img=new Image();if(cors)img.crossOrigin='anonymous';img.onload=()=>resolve(img);img.onerror=reject;img.src=url;});}
async function rendered(url){
 try{
  const img=await loadImage(url);const scale=Math.min(1,1152/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  if(!maskDarkBackground(pixels.data,canvas.width,canvas.height))return url;
  ctx.putImageData(pixels,0,0);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.96));
  return blob?URL.createObjectURL(blob):url;
 }catch{return url;}
}
export function hydratePortraits(root){
 for(const node of root.querySelectorAll('img[data-portrait]')){
  const url=node.dataset.portrait;if(!url||hydrated.has(node))continue;
  hydrated.add(node);
  if(!results.has(url)){
   const promise=rendered(url).then(src=>{results.set(url,src);return src;});results.set(url,promise);
  }
  const show=src=>{if(!node.isConnected)return;node.onload=()=>{delete node.dataset.portraitFailed;node.hidden=false;node.closest('.portrait')?.classList.add('portrait-ready');};node.onerror=()=>{node.dataset.portraitFailed='1';node.hidden=true;node.closest('.portrait')?.classList.remove('portrait-ready');if(src===url)results.delete(url);};node.src=src;};
  const cached=results.get(url);if(typeof cached==='string')show(cached);else cached.then(show);
 }
}
