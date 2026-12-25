import express from "express"


const Router=express.Router;

const router=Router({
    strict:true,
    mergeParams:true,
    caseSensitive:true
});

router.get('/',(req,res,next)=>{
    
})



export default router