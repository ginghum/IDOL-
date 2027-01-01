import test from 'node:test';
import assert from 'node:assert/strict';
import {maskDarkBackground} from '../src/portraits.js';
function image(w,h,color){const p=new Uint8ClampedArray(w*h*4);for(let i=0;i<p.length;i+=4)p.set(color,i);return p;}
function rect(p,w,x1,y1,x2,y2,color){for(let y=y1;y<y2;y++)for(let x=x1;x<x2;x++)p.set(color,(y*w+x)*4);}
const alpha=(p,w,x,y)=>p[(y*w+x)*4+3];
test('dark outer matte removes while black enclosed clothes and foreground stay',()=>{
 const w=100,h=140,p=image(w,h,[22,8,28,255]);rect(p,w,27,17,73,125,[150,110,140,255]);rect(p,w,30,20,70,122,[22,8,28,255]);
 // Interior dark cloth differs slightly, so it must not be mistaken for the backdrop.
 rect(p,w,30,20,70,122,[27,12,34,255]);
 assert.equal(maskDarkBackground(p,w,h),true);assert.equal(alpha(p,w,0,0),0);assert.equal(alpha(p,w,50,60),255);assert.equal(alpha(p,w,28,40),255);
});
test('preserve existing transparency and light backgrounds',()=>{
 for(const color of [[18,8,20,0],[210,216,222,255]]){const p=image(40,60,color),before=p.slice();assert.equal(maskDarkBackground(p,40,60),false);assert.deepEqual(p,before);}
});
test('reject a flat dark image rather than erasing everything',()=>{
 const p=image(40,60,[22,8,28,255]),before=p.slice();assert.equal(maskDarkBackground(p,40,60),false);assert.deepEqual(p,before);
});
