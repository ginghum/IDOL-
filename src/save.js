import {freshSave,migrateSave,validateSave,SAVE_VERSION} from './progression.js';
const KEY='idol-infinity-save-v1',DB='idol-infinity',STORE='saves';
let database,expected=null,lastTime=0;
export function revision(x){return x?String(x.saveRevision||((x.id||'')+':'+(x.updatedAt||0))):null}
const latest=xs=>xs.filter(Boolean).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0];
export function validBackup(x){try{return !!x&&!!migrateSave(x)}catch{return false}}
export function chooseValidBackup(xs){return xs.filter(validBackup).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))[0]}
export function assertRevision(expected,current){if(revision(current)!==expected)throw Error('別の画面でセーブが更新されました。再読み込みして続けてください。')}
async function db(){
 if(database)return database;
 if(!globalThis.indexedDB)throw Error('IndexedDB unavailable');
 database=await new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
 return database;
}
async function readIdb(key){const d=await db();return new Promise((res,rej)=>{const req=d.transaction(STORE).objectStore(STORE).get(key);req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)})}
async function writeIdb(x,expectedIdb){
 const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(STORE,'readwrite'),os=tx.objectStore(STORE);let conflict=null;const req=os.get('current');req.onsuccess=()=>{try{assertRevision(expectedIdb,req.result)}catch(err){conflict=err;tx.abort();return;}if(validBackup(req.result))os.put(req.result,'backup');os.put(x,'current')};tx.oncomplete=()=>res();tx.onerror=()=>rej(conflict||tx.error);tx.onabort=()=>rej(conflict||tx.error)});
}
async function storeIdb(key,x){const d=await db();return new Promise((res,rej)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put(x,key);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}
const readLocal=k=>{try{const x=localStorage.getItem(k);return {value:x?JSON.parse(x):undefined,corrupt:false}}catch{return {value:undefined,corrupt:true}}};
async function current(){let idb;try{idb=await readIdb('current')}catch{}return {idb,latest:latest([idb,readLocal(KEY).value])};}
export async function loadSave(){
 const candidates=[];let corrupt=false;
 let primary;try{primary=await readIdb('current');if(primary)candidates.push(primary);const q=await readIdb('backup');if(q)candidates.push(q)}catch{}
 const loc=readLocal(KEY),bak=readLocal(KEY+'-backup');for(const r of [loc,bak]){if(r.value)candidates.push(r.value);corrupt ||= r.corrupt;}
 const top=latest([primary,loc.value]);expected=revision(top);lastTime=top?.updatedAt||0;
 candidates.sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
 if(candidates[0]?.schemaVersion>SAVE_VERSION)throw Error('新しいバージョンで作成したセーブです。アプリを更新してください。');
 for(const x of candidates){try{return migrateSave(x)}catch{corrupt=true}}
 if(corrupt)throw Error('セーブデータを読み込めません。保存ファイルから復旧してください。');
 return freshSave();
}
let queue=Promise.resolve();
export function persist(s){
 // Monotonic save ordering survives a backwards device clock. Each write is unique.
 s.updatedAt=lastTime=Math.max(Date.now(),lastTime+1);
 s.saveRevision=globalThis.crypto?.randomUUID?.()||String(s.updatedAt)+':'+Math.random();
 const x=structuredClone(s);try{validateSave(x)}catch(err){return Promise.reject(err)}
 const write=async()=>{
  const before=await current();assertRevision(expected,before.latest);
  let ok=false;
  try{await writeIdb(x,revision(before.idb));ok=true}catch(err){if(err?.message?.includes('別の画面'))throw err}
  try{const old=readLocal(KEY).value;if(old&&revision(old)!==expected&&revision(old)!==revision(before.latest)&&old.updatedAt>=before.latest?.updatedAt)assertRevision(expected,old);if(validBackup(old))localStorage.setItem(KEY+'-backup',JSON.stringify(old));localStorage.setItem(KEY,JSON.stringify(x));ok=true}catch(err){if(err?.message?.includes('別の画面'))throw err}
  if(!ok)throw Error('セーブに失敗しました。エクスポートしてください。');
  expected=revision(x);
 };
 // Serialize writes within a tab; a browser lock serializes across tabs where supported.
 const job=queue.catch(()=>{}).then(()=>globalThis.navigator?.locks?.request?globalThis.navigator.locks.request('idol-infinity-save-write',write):write());
 queue=job;return job;
}
async function backupSnapshot(s,key){
 if(!s)return;await queue.catch(()=>{});assertRevision(expected,(await current()).latest);
 const x=structuredClone(s);let ok=false;
 try{await storeIdb(key,x);ok=true}catch{}
 try{localStorage.setItem(KEY+'-'+key,JSON.stringify(x));ok=true}catch{}
 if(!ok)throw Error('操作前のバックアップに失敗しました。現在のデータをエクスポートしてください。');
}
export const backupBeforeImport=s=>backupSnapshot(s,'pre-import');
export const backupBeforeReset=s=>backupSnapshot(s,'pre-reset');
export async function getResetBackup(){let a;try{a=await readIdb('pre-reset')}catch{}const x=chooseValidBackup([a,readLocal(KEY+'-pre-reset').value]);if(!x)throw Error('リセット前のバックアップはありません');return migrateSave(x);}
export async function getPreviousBackup(){let a;try{a=await readIdb('backup')}catch{}const x=chooseValidBackup([a,readLocal(KEY+'-backup').value]);if(!x)throw Error('利用可能な前回バックアップはありません');return migrateSave(x);}
export async function getImportBackup(){let a;try{a=await readIdb('pre-import')}catch{}const x=latest([a,readLocal(KEY+'-pre-import').value]);if(!x)throw Error('取り込み前のバックアップはありません');return migrateSave(x);}
export function exportSave(s){validateSave(s);const blob=new Blob([JSON.stringify(s,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='IDOL-infinity-save-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export async function importSave(file){if(!file||file.size>10*1024*1024)throw Error('ファイルが大きすぎます');return migrateSave(JSON.parse(await file.text()))}
