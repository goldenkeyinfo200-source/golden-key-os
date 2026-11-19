import React, {useEffect,useState} from 'react';
import {apiRequest,API_URL,TOKEN_KEY} from '../services/api.js';

const names={DRAFT:'Қоралама',PENDING:'Директор тасдиғини кутмоқда',APPROVED:'Тасдиқланган',REJECTED:'Рад этилган',REGISTERED:'Рўйхатга олинган'};
export function OfficialLettersPage({user}){
 const [letters,setLetters]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({direction:'OUTGOING',recipient:'',subject:'',content:'',externalNumber:''});
 const director=['SUPER_ADMIN','DIRECTOR'].includes(user?.role);
 async function reload(){try{const r=await apiRequest('/official-letters');setLetters(r.letters||[])}catch(e){setError(e.message)}}
 useEffect(()=>{reload()},[]);
 async function act(path,body){setBusy(true);setError('');try{await apiRequest(path,{method:'POST',headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});await reload();return true}catch(e){setError(e.message);return false}finally{setBusy(false)}}
 async function create(e){e.preventDefault();if(await act('/official-letters',form))setForm({direction:'OUTGOING',recipient:'',subject:'',content:'',externalNumber:''})}
 async function pdf(id){setBusy(true);setError('');try{const r=await fetch(`${API_URL}/official-letters/${id}/pdf`,{headers:{Authorization:`Bearer ${localStorage.getItem(TOKEN_KEY)}`}});if(!r.ok){const d=await r.json();throw Error(d.error||'PDF хатоси')}const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Golden-Key-letter.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){setError(e.message)}finally{setBusy(false)}}
 const inputStyle={padding:'10px',border:'1px solid #ddd',borderRadius:8,width:'100%',boxSizing:'border-box'};
 const btn={background:'#d91e28',color:'white',border:0,borderRadius:8,padding:'10px 14px',cursor:'pointer',marginRight:6};
 return <div style={{padding:24,maxWidth:1200,margin:'auto'}}><h2>Кирувчи ва чиқувчи хатлар</h2><p>Расмий рақам ва QR-кодли PDF фақат директор тасдиғидан кейин берилади.</p>
 {error&&<p role="alert" style={{color:'#b91c1c'}}>{error}</p>}
 <form onSubmit={create} style={{background:'white',padding:22,borderRadius:14,display:'grid',gap:12,marginBottom:24}}><h3>Янги хат</h3>
 <label>Тури<select style={inputStyle} value={form.direction} onChange={e=>setForm({...form,direction:e.target.value})}><option value="OUTGOING">Чиқувчи</option><option value="INCOMING">Кирувчи</option></select></label>
 <label>Кимга / кимдан<input required maxLength={500} style={inputStyle} value={form.recipient} onChange={e=>setForm({...form,recipient:e.target.value})}/></label>
 <label>Мавзу<input required maxLength={500} style={inputStyle} value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})}/></label>
 <label>Мазмун<textarea required rows={5} maxLength={30000} style={inputStyle} value={form.content} onChange={e=>setForm({...form,content:e.target.value})}/></label>
 {form.direction==='INCOMING'&&<label>Юборувчининг хат рақами<input style={inputStyle} value={form.externalNumber} onChange={e=>setForm({...form,externalNumber:e.target.value})}/></label>}
 <div><button disabled={busy} style={btn}>Сақлаш</button></div></form>
 <div style={{background:'white',padding:20,borderRadius:14}}><h3>Хатлар реестри</h3><div style={{overflowX:'auto'}}><table style={{width:'100%',borderCollapse:'collapse'}}><thead><tr>{['Рақам','Тур','Қабул қилувчи / юборувчи','Мавзу','Ҳолат','Амаллар'].map(x=><th key={x} style={{padding:10,textAlign:'left',borderBottom:'1px solid #ddd'}}>{x}</th>)}</tr></thead><tbody>{letters.map(l=><tr key={l.id}>{[l.number||'—',l.direction==='OUTGOING'?'Чиқувчи':'Кирувчи',l.recipient,l.subject,names[l.status]||l.status].map((v,i)=><td key={i} style={{padding:10,borderBottom:'1px solid #eee'}}>{v}</td>)}<td style={{padding:10}}>{l.direction==='OUTGOING'&&<>{['DRAFT','REJECTED'].includes(l.status)&&<button disabled={busy} style={btn} onClick={()=>act(`/official-letters/${l.id}/submit`)}>Тасдиққа</button>}{l.status==='PENDING'&&director&&<><button disabled={busy} style={btn} onClick={()=>act(`/official-letters/${l.id}/approve`)}>Тасдиқлаш</button><button disabled={busy} style={btn} onClick={()=>act(`/official-letters/${l.id}/reject`)}>Рад этиш</button></>}{l.status==='APPROVED'&&<button disabled={busy} style={btn} onClick={()=>pdf(l.id)}>PDF</button>}</>}</td></tr>)}</tbody></table></div></div></div>
}
