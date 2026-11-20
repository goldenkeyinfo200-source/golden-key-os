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
// Company letterhead details supplied by the organization.
const company = {
 name: '«GOLDEN KEY INFO» масъулияти чекланган жамияти',
 address: 'Фарғона вилояти, Қўқон шаҳри, Туркистон кўчаси, 6-G',
 bank: '«Hamkorbank» АТБ Қўқон бўлими', account: '2020 8000 8007 3423 9001',
 mfo: '00083', tin: '304692047', phone: '+998 99 999 79 73',
 email: 'goldenkeyinfo200@gmail.com', director: 'Таджибаев Азим Иркинджанович'
};
router.get('/:id/pdf',async(req,res,next)=>{
 try {
  const l=await prisma.officialLetter.findUnique({where:{id:req.params.id}});
  if(!l||!own(req,l))return fail(res,404,'Хат топилмади');
  if(l.direction!=='OUTGOING'||l.status!=='APPROVED'||!l.verificationToken)return fail(res,409,'PDF фақат директор тасдиғидан кейин чиқади');
  const base=(process.env.PUBLIC_BACKEND_URL||`${req.protocol}://${req.get('host')}`).replace(/\/$/,'');
  const url=`${base}/api/official-letters/verify/${l.verificationToken}`;
  const qr=await QRCode.toBuffer(url,{margin:1,width:240});
  const pdf=new PDFDocument({size:'A4',margin:48,bufferPages:true,autoFirstPage:false});
  pdf.registerFont('regular',font);pdf.registerFont('bold',bold);
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`attachment; filename="${l.number}.pdf"`);
  pdf.pipe(res);
  const W=595.28,H=841.89,L=48,R=547;
  const drawHeader=()=>{
   pdf.image(logo,L,34,{fit:[76,62]});
   pdf.font('bold').fontSize(15).fillColor('#a11b24').text('GOLDEN KEY INFO',138,36,{width:405});
   pdf.font('regular').fontSize(8).fillColor('#333').text('МАСЪУЛИЯТИ ЧЕКЛАНГАН ЖАМИЯТИ',138,58,{width:405});
   pdf.fontSize(7.5).text(company.address,138,73,{width:405});
   pdf.text(`Тел.: ${company.phone}  |  ${company.email}`,138,88,{width:405});
   pdf.moveTo(L,111).lineTo(R,111).strokeColor('#a11b24').lineWidth(1.5).stroke();
   pdf.font('regular').fontSize(7.7).fillColor('#333');
   pdf.text(`СТИР: ${company.tin}  |  МФО: ${company.mfo}  |  Ҳ/р: ${company.account}`,L,119,{width:499});
   pdf.text(`Банк: ${company.bank}`,L,132,{width:499});
  };
  const drawFooter=()=>{
   pdf.moveTo(L,H-43).lineTo(R,H-43).strokeColor('#ddd').lineWidth(.5).stroke();
   pdf.font('regular').fontSize(7).fillColor('#666').text('GOLDEN KEY INFO МЧЖ  •  Расмий электрон ҳужжат',L,H-36,{width:499,align:'center',lineBreak:false});
  };
  // Reserve a smaller bottom margin for the fixed footer; PDFKit otherwise
  // auto-creates a second page when writing footer text below y=794.
  const addPage=()=>{pdf.addPage({size:'A4',margins:{top:48,left:48,right:48,bottom:18}});drawHeader();drawFooter();};
  addPage();
  pdf.font('regular').fontSize(9).fillColor('#222').text(`${new Date(l.approvedAt).toLocaleDateString('ru-RU')}    № ${l.number}`,L,161,{width:499});
  pdf.font('bold').fontSize(9.5);
  const recipientHeight=pdf.heightOfString(l.recipient,{width:270});
  pdf.text(l.recipient,277,184,{width:270,align:'right'});
  let y=Math.max(238,184+recipientHeight+20);
  pdf.font('bold').fontSize(11);
  const subjectHeight=pdf.heightOfString(l.subject,{width:499,align:'center'});
  if(y+subjectHeight>H-175){addPage();y=161;}
  pdf.text(l.subject,L,y,{width:499,align:'center'});
  y+=subjectHeight+25;
  const paragraphs=l.content.split(/\n/);
  pdf.font('regular').fontSize(10).fillColor('#222');
  for(const paragraph of paragraphs){
   const t=paragraph.trim()||' ';
   const opts={width:499,align:'left',lineGap:4};
   const lineHeight=pdf.currentLineHeight(true)+4;
   const words=t.split(/\s+/);
   let line='';
   const writeLine=(str)=>{
    if(y+lineHeight>H-167){addPage();y=162;}
    pdf.text(str,L,y,{width:499,lineBreak:false});y+=lineHeight;
   };
   for(const word of words){
    const next=line?`${line} ${word}`:word;
    if(line && pdf.widthOfString(next)>499){writeLine(line);line=word;}else line=next;
   }
   if(line)writeLine(line);
   y+=9;
  }
  if(y+116>H-53){addPage();y=164;}
  y+=20;
  pdf.font('bold').fontSize(9).fillColor('#222').text('Директор',L,y,{width:95});
  pdf.font('regular').text('________________',145,y,{width:120});
  pdf.font('bold').fontSize(9).text('Таджибаев А.И.',275,y,{width:180});
  pdf.image(qr,460,y-12,{width:78,height:78});
  pdf.font('regular').fontSize(7).fillColor('#666').text('QR орқали текшириш',449,y+69,{width:100,align:'center'});
  pdf.end();
 }catch(e){next(e)}
});
export default router;
