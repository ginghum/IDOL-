import {freshSave,migrateSave,validateSave,SAVE_VERSION} from './progression.js';
const KEY='idol-infinity-save-v1',DB='idol-infinity',STORE='saves';
let database;
async function db(){
 if(database)return database;
 if(!globalThis.indexedDB)throw Error('IndexedDB unavailable');
 database=await new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 return database;
}
async function readIdb(key){const d=await db();return new Promise((res,rej)=>{const req=d.transaction(STORE).objectStore(STORE).get(key);req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})}
async function writeIdb(x){const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(STORE,'readwrite'),os=tx.objectStore(STORE);const req=os.get('current');req.onsuccess=()=>{if(req.result)os.put(req.result,'backup');os.put(x,'current')};tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}
const readLocal=k=>{try{const x=localStorage.getItem(k);return x?JSON.parse(x):undefined}catch{return undefined}};
export async function loadSave(){
 const candidates=[];let corrupt=false;
 try{for(const k of ['current','backup']){const q=await readIdb(k);if(q)candidates.push(q)}}catch{}
 for(const k of [KEY,KEY+'-backup']){const q=readLocal(k);if(q)candidates.push(q)}
 candidates.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 if(candidates[0]?.schemaVersion>SAVE_VERSION)throw Error('新しいバージョンで作成したセーブです。アプリを更新してください。');
 for(const x of candidates){try{return migrateSave(x)}catch{corrupt=true}}
 if(corrupt)throw Error('セーブデータを読み込めません。設定画面ではなく保存ファイルから復旧してください。');
 return freshSave();
}
let queue=Promise.resolve();
export function persist(s){
 s.updatedAt=Date.now();const x=structuredClone(s);validateSave(x);
 // Serialize saves to avoid a delayed earlier write replacing the newer state.
 const job=queue.catch(()=>{}).then(async()=>{
  let ok=false;
  try{await writeIdb(x);ok=true}catch{}
  try{const old=localStorage.getItem(KEY);if(old)localStorage.setItem(KEY+'-backup',old);localStorage.setItem(KEY,JSON.stringify(x));ok=true}catch{}
  if(!ok)throw Error('セーブに失敗しました。エクスポートしてください。');
 });
 queue=job;return job;
}
export function exportSave(s){validateSave(s);const blob=new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='IDOL-infinity-save-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export async function importSave(file){if(file.size>10*1024*1024)throw Error('ファイルが大きすぎます');return migrateSave(JSON.parse(await file.text()))}
