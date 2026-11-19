import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { prisma } from '../config/prisma.js';
import { auth } from '../middleware/auth.js';

const router = Router();
const staffRoles = new Set(['SUPER_ADMIN','DIRECTOR','BRANCH_MANAGER','RECEPTION_MANAGER','LAWYER','ACCOUNTANT']);
const directorRoles = new Set(['SUPER_ADMIN','DIRECTOR']);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const font = path.join(root, 'fonts/DejaVuSans.ttf');
const bold = path.join(root, 'fonts/DejaVuSans-Bold.ttf');
const logo = path.join(root, 'assets/golden-key-logo.jpg');
const own = (req, letter) => (letter.companyId || null) === (req.user.companyId || null);
const fail = (res, code, message) => res.status(code).json({ error: message });
const isStaff = (req,res,next) => staffRoles.has(req.user.role) ? next() : fail(res,403,'Рухсат йўқ');
router.use(auth, isStaff);

router.get('/', async (req,res,next) => {
 try { const letters = await prisma.officialLetter.findMany({where:{companyId:req.user.companyId || null},orderBy:{createdAt:'desc'},take:300});res.json({letters}); }
 catch(e){next(e)}
});
router.post('/', async (req,res,next) => {
 try {
  const {direction,recipient,subject,content,externalNumber,attachmentUrl} = req.body || {};
  if (!['INCOMING','OUTGOING'].includes(direction) || !recipient?.trim() || !subject?.trim() || !content?.trim()) return fail(res,400,'Йўналиш, қабул қилувчи, мавзу ва матн шарт');
  if ([recipient,subject,content].some((v)=>typeof v!=='string') || recipient.length>500 || subject.length>500 || content.length>30000) return fail(res,400,'Матн узунлиги нотўғри');
  const letter = await prisma.officialLetter.create({data:{direction,recipient:recipient.trim(),subject:subject.trim(),content:content.trim(),externalNumber:externalNumber?.slice(0,120)||null,attachmentUrl:attachmentUrl?.slice(0,1000)||null,status:direction==='INCOMING'?'REGISTERED':'DRAFT',companyId:req.user.companyId||null,year:new Date().getUTCFullYear(),createdById:req.user.id}});
  res.status(201).json({letter});
 } catch(e){next(e)}
});
router.post('/:id/submit', async (req,res,next)=>{
 try { const l=await prisma.officialLetter.findUnique({where:{id:req.params.id}});
  if(!l||!own(req,l))return fail(res,404,'Хат топилмади');
  if(l.direction!=='OUTGOING'||!['DRAFT','REJECTED'].includes(l.status))return fail(res,409,'Хатни тасдиққа юбориб бўлмайди');
  if(l.createdById!==req.user.id&&!directorRoles.has(req.user.role))return fail(res,403,'Рухсат йўқ');
  res.json({letter:await prisma.officialLetter.update({where:{id:l.id},data:{status:'PENDING'}})});
 }catch(e){next(e)}
});
router.post('/:id/reject', async(req,res,next)=>{
 try {if(!directorRoles.has(req.user.role))return fail(res,403,'Директор тасдиғи керак');
 const l=await prisma.officialLetter.findUnique({where:{id:req.params.id}});
 if(!l||!own(req,l))return fail(res,404,'Хат топилмади');
 if(l.status!=='PENDING')return fail(res,409,'Фақат кутаётган хат рад этилади');
 res.json({letter:await prisma.officialLetter.update({where:{id:l.id},data:{status:'REJECTED'}})});
 }catch(e){next(e)}
});
router.post('/:id/approve', async(req,res,next)=>{
 try {if(!directorRoles.has(req.user.role))return fail(res,403,'Директор тасдиғи керак');
 const result=await prisma.$transaction(async tx=>{
  const l=await tx.officialLetter.findUnique({where:{id:req.params.id}});
  if(!l||!own(req,l))return {error:404};
  if(l.direction!=='OUTGOING'||l.status!=='PENDING')return {error:409};
  // Atomic conditional claim prevents simultaneous duplicate approval.
  const claim=await tx.officialLetter.updateMany({where:{id:l.id,status:'PENDING'},data:{status:'APPROVED'}});
  if(claim.count!==1)return {error:409};
  const year=new Date().getUTCFullYear();
  const scope=(l.companyId||'global').replace(/[^a-zA-Z0-9_-]/g,'_');
  const sequenceId=`${scope}:CH:${year}`;
  const seq=await tx.officialLetterSequence.upsert({where:{id:sequenceId},create:{id:sequenceId,lastValue:1},update:{lastValue:{increment:1}}});
  const number=`GK-CH-${year}-${String(seq.lastValue).padStart(4,'0')}`;
  return {letter:await tx.officialLetter.update({where:{id:l.id},data:{number,year,verificationToken:crypto.randomBytes(24).toString('hex'),approvedAt:new Date(),approvedById:req.user.id}})};
 });
 if(result.error)return fail(res,result.error,result.error===404?'Хат топилмади':'Хат аллақачон кўриб чиқилган');
 res.json(result);
 }catch(e){next(e)}
});
router.get('/:id/pdf',async(req,res,next)=>{
 try {const l=await prisma.officialLetter.findUnique({where:{id:req.params.id}});
 if(!l||!own(req,l))return fail(res,404,'Хат топилмади');
 if(l.direction!=='OUTGOING'||l.status!=='APPROVED'||!l.verificationToken)return fail(res,409,'PDF фақат директор тасдиғидан кейин чиқади');
 const base=(process.env.PUBLIC_BACKEND_URL||`${req.protocol}://${req.get('host')}`).replace(/\/$/,'');
 const url=`${base}/api/official-letters/verify/${l.verificationToken}`;
 const qr=await QRCode.toDataURL(url,{margin:1,width:220});
 res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="${l.number}.pdf"`);
 const pdf=new PDFDocument({size:'A4',margin:52,bufferPages:true});pdf.pipe(res);pdf.registerFont('regular',font);pdf.registerFont('bold',bold);
 pdf.image(logo,52,42,{fit:[85,58]});pdf.font('bold').fontSize(15).fillColor('#b91c1c').text('GOLDEN KEY INFO',150,52);
 pdf.font('regular').fontSize(9).fillColor('#444').text('Масъулияти чекланган жамият',150,76);
 pdf.moveTo(52,112).lineTo(543,112).strokeColor('#b91c1c').lineWidth(2).stroke();
 pdf.font('regular').fontSize(10).fillColor('#222').text(`${new Date(l.approvedAt).toLocaleDateString('ru-RU')}    № ${l.number}`,52,130);
 pdf.font('bold').text(l.recipient,290,164,{width:250,align:'right'});
 pdf.font('bold').fontSize(12).text(l.subject,52,230,{width:490,align:'center'});
 pdf.font('regular').fontSize(11).text(l.content,52,275,{width:490,align:'justify',lineGap:5});
 const bottom=pdf.y+35;if(bottom>635)pdf.addPage();
 const y=Math.min(Math.max(pdf.y+25, 370), pdf.page.height-165);
 pdf.font('bold').fontSize(10).text('Директор __________________',52,y,{width:310});
 pdf.image(Buffer.from(qr.split(',')[1],'base64'),455,y-12,{width:85,height:85});
 pdf.font('regular').fontSize(7).fillColor('#666').text('Ҳақиқийлигини QR орқали текширинг',52,pdf.page.height-55,{width:490,align:'center'});
 pdf.end();
 }catch(e){next(e)}
});
export default router;
