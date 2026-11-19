import { Router } from 'express';
import { prisma } from '../config/prisma.js';
const router=Router();
router.get('/verify/:token',async(req,res,next)=>{
 try {const l=await prisma.officialLetter.findUnique({where:{verificationToken:req.params.token}});
 if(!l||l.status!=='APPROVED')return res.status(404).json({valid:false});
 res.json({valid:true,number:l.number,date:l.approvedAt,recipient:l.recipient,subject:l.subject,issuer:'GOLDEN KEY INFO'});
 }catch(e){next(e)}
});
export default router;
