// Keep the mounted battle stage and current portrait nodes during turn updates.
// All user actions remain delegated to #app; only the mutable HUD/FX are replaced.
export function updateBattleMarkup(root, html) {
 const oldLayout=root.querySelector('.battle-layout');
 if(!oldLayout)return false;
 const template=root.ownerDocument.createElement('template');
 template.innerHTML=html;
 const next=template.content, nextLayout=next.querySelector('.battle-layout');
 if(!nextLayout||oldLayout.closest('main')?.className!==nextLayout.closest('main')?.className)return false;
 const oldShell=oldLayout.closest('.app-shell'),nextShell=nextLayout.closest('.app-shell');
 const stage=oldLayout.querySelector('.battle-stage'),nextStage=nextLayout.querySelector('.battle-stage');
 const top=oldLayout.querySelector('.battle-top'),nextTop=nextLayout.querySelector('.battle-top');
 const controls=oldLayout.querySelector('.battle-controls'),nextControls=nextLayout.querySelector('.battle-controls');
 if(!oldShell||!nextShell||!stage||!nextStage||!top||!nextTop||!controls||!nextControls)return false;
 const sides=['one','two'].map(side=>[stage.querySelector('.battle-person.'+side),nextStage.querySelector('.battle-person.'+side)]);
 if(sides.some(([a,b])=>!a||!b))return false;
 // Avoid detaching already loaded images or restarting their asynchronous background masking.
 for(const [current,incoming] of sides){
  current.className=incoming.className;
  const oldImage=current.querySelector('img[data-portrait]'),newImage=incoming.querySelector('img[data-portrait]');
  if(!oldImage||!newImage||oldImage.dataset.portrait!==newImage.dataset.portrait||oldImage.alt!==newImage.alt||oldImage.dataset.portraitFailed)
   current.replaceChildren(...incoming.childNodes);
 }
 stage.className=nextStage.className;
 // The effects are disposable; the stage, audience, character frames and callout are not.
 const fixed='.battle-person,.audience,.battle-call';
 for(const child of [...stage.children])if(!child.matches(fixed))child.remove();
 const call=stage.querySelector('.battle-call'),nextCall=nextStage.querySelector('.battle-call');
 if(call&&nextCall){call.textContent=nextCall.textContent;call.title=nextCall.title;}
 for(const child of [...nextStage.children])if(!child.matches(fixed))stage.insertBefore(child,call);
 top.replaceChildren(...nextTop.childNodes);
 controls.replaceChildren(...nextControls.childNodes);
 for(const selector of ['header','nav']){
  const old=oldShell.querySelector(selector),fresh=nextShell.querySelector(selector);
  if(old&&fresh&&old.outerHTML!==fresh.outerHTML)old.replaceWith(fresh);
 }
 // Result / save-conflict overlays can still appear without remounting the stage.
 for(const child of [...root.children])if(child!==oldShell)child.remove();
 for(const child of [...next.children])if(child!==nextShell)root.append(child);
 return true;
}
