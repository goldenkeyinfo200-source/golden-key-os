import { Router } from 'express';
import { prisma } from '../config/prisma.js';
const router=Router();
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
router.get('/verify/:token',async(req,res,next)=>{
 try {
  const l=await prisma.officialLetter.findUnique({where:{verificationToken:req.params.token}});
  const valid=Boolean(l && l.status==='APPROVED' && l.direction==='OUTGOING');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  const row=(key,value)=>`<div class="row"><span>${escapeHtml(key)}</span><strong>${escapeHtml(value)}</strong></div>`;
  const details=valid?[
   row('Ҳужжат рақами',l.number),
   row('Тасдиқланган сана',new Date(l.approvedAt).toLocaleString('ru-RU',{timeZone:'Asia/Tashkent'})),
   row('Ҳужжат тури','Чиқувчи хат'),
   row('Қабул қилувчи',l.recipient),
   row('Мавзу',l.subject),
   row('Ташкилот','«GOLDEN KEY INFO» МЧЖ'),
   row('Раҳбар','Таджибаев Азим Иркинджанович'),
   row('СТИР','304692047')
  ].join(''): '<p>Бу QR-кодга мос тасдиқланган ҳужжат топилмади.</p>';
  res.status(valid?200:404).send(`<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GOLDEN KEY INFO — Ҳужжатни текшириш</title><style>body{margin:0;background:#f4f6f9;color:#202633;font:16px system-ui,Arial,sans-serif}.wrap{max-width:650px;margin:36px auto;padding:16px}.card{background:#fff;border-radius:18px;box-shadow:0 6px 30px #18243a14;padding:28px}.brand{text-align:center;color:#9b1723;font-weight:800;font-size:24px;letter-spacing:.5px}.sub{text-align:center;font-size:12px;color:#657080;margin:5px 0 24px}.status{text-align:center;padding:18px;border-radius:12px;background:${valid?'#e9f8ef':'#fff0ef'};color:${valid?'#176438':'#a52727'};font-weight:700;font-size:19px;margin-bottom:18px}.row{display:flex;justify-content:space-between;gap:18px;padding:13px 0;border-bottom:1px solid #e9edf2;overflow-wrap:anywhere}.row span{color:#667080;min-width:135px}.row strong{text-align:right;font-weight:600}footer{text-align:center;color:#6d7786;font-size:12px;margin-top:20px}@media(max-width:500px){.wrap{margin:8px auto;padding:8px}.card{padding:18px}.row{display:block}.row strong{display:block;text-align:left;margin-top:5px}}</style></head><body><main class="wrap"><section class="card"><div class="brand">GOLDEN KEY INFO</div><div class="sub">МАСЪУЛИЯТИ ЧЕКЛАНГАН ЖАМИЯТИ</div><div class="status">${valid?'✓ Ҳужжат тасдиқланган':'✕ Ҳужжат тасдиқланмаган'}</div>${details}</section><footer>GOLDEN KEY INFO МЧЖ · Электрон ҳужжат ҳақиқийлигини текшириш</footer></main></body></html>`);
 }catch(e){next(e)}
});
export default router;
