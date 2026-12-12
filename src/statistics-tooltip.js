let owner=null,tooltip=null,hideTimer;
function remove(){clearTimeout(hideTimer);tooltip?.remove();tooltip=null;owner=null;}
export function dismissStatistics(){remove();}
function position(){
 if(!owner||!tooltip)return;
 const rect=owner.getBoundingClientRect(),box=tooltip.getBoundingClientRect(),gap=9;
 const left=Math.max(10,Math.min(rect.left+(rect.width-box.width)/2,innerWidth-box.width-10));
 let top=rect.bottom+gap;
 if(top+box.height>innerHeight-10)top=Math.max(10,rect.top-box.height-gap);
 tooltip.style.left=`${left}px`;tooltip.style.top=`${top}px`;
}
function show(trigger){
 clearTimeout(hideTimer);
 if(owner===trigger&&tooltip){position();return;}
 remove();owner=trigger;
 const content=trigger.querySelector('template[data-statistics-content]');if(!content)return;
 tooltip=document.createElement('div');tooltip.id='statistics-tooltip';tooltip.className='statistics-tooltip';tooltip.setAttribute('role','tooltip');tooltip.append(content.content.cloneNode(true));
 tooltip.onmouseenter=()=>clearTimeout(hideTimer);tooltip.onmouseleave=()=>{if(document.activeElement!==owner)remove();};
 document.body.append(tooltip);position();
}
function scheduleHide(trigger){clearTimeout(hideTimer);hideTimer=setTimeout(()=>{if(owner===trigger&&document.activeElement!==trigger&&!tooltip?.matches(':hover'))remove();},100);}
export function bindStatistics(){
 document.querySelectorAll('[data-statistics-trigger]').forEach(trigger=>{
  trigger.onmouseenter=()=>show(trigger);trigger.onmouseleave=()=>scheduleHide(trigger);
  trigger.onfocus=()=>show(trigger);trigger.onblur=()=>scheduleHide(trigger);
 });
}
document.addEventListener('keydown',event=>{if(event.key==='Escape')remove();});
window.addEventListener('resize',remove);
window.addEventListener('scroll',event=>{if(!owner||tooltip?.contains(event.target))return;if(owner.isConnected&&(owner.matches(':hover')||document.activeElement===owner))position();else remove();},true);
