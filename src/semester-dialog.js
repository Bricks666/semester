export function openSemesterDialog(model,{onInsert,opener}){
 if(document.querySelector('#semester-dialog'))return;
 const dialog=document.createElement('dialog');dialog.id='semester-dialog';dialog.className='move-dialog';dialog.setAttribute('aria-labelledby','semester-dialog-title');
 dialog.innerHTML=`<button class="close-move" aria-label="Close add semester dialog">×</button><span class="program-tag">ADJUST YOUR PLAN</span><h2 id="semester-dialog-title">Add semester</h2><p>Insert an empty semester anywhere. Later semesters are renumbered automatically. The new semester stays available until you use it.</p><form><label class="move-source">Position<select aria-label="New semester position">${Array.from({length:model.semesters+1},(_,i)=>`<option value="${i+1}" ${i===model.semesters?'selected':''}>${i===model.semesters?'After all semesters':`Before semester ${i+1}`}</option>`).join('')}</select></label><p class="move-error" role="alert"></p><div class="move-actions"><button type="button" data-cancel-insert>Cancel</button><button class="primary" type="submit">Add semester</button></div></form>`;
 document.body.append(dialog);dialog.querySelector('.close-move').onclick=dialog.querySelector('[data-cancel-insert]').onclick=()=>dialog.close();
 dialog.querySelector('form').onsubmit=event=>{event.preventDefault();try{onInsert(Number(dialog.querySelector('select').value));dialog.close();}catch(error){dialog.querySelector('.move-error').textContent=error.message;}};
 dialog.addEventListener('close',()=>{dialog.remove();if(opener?.isConnected)opener.focus({preventScroll:true});});
 dialog.showModal();
}
