import React,{useRef,useState} from 'react'
import {StepsCard} from './StepsCard'
import {GrokOrb,LOOKS} from './clean-orb'
import './TaskProgress.css'
export function useTaskProgress(){
 const [steps,set]=useState([]), run=useRef(0)
 function start(...labels){
   const id=++run.current
   let at=performance.now(),index=0
   const list=labels.map((label,i)=>({id:String(i),label,title:label,status:i?'pending':'running',startedAt:i?null:Date.now(),logs:[]}))
   const draw=()=>{if(id===run.current)set(list.map(s=>({...s})))}
   draw()
   return (error)=>{
     if(!list[index]||id!==run.current)return
     const now=performance.now();Object.assign(list[index],{status:error?'error':'done',ms:now-at,logs:[{text:typeof error==='string'?error:list[index].label+(error?'未完成':'完成'),tone:error?'err':'ok'}]});at=now
     if(!error&&list[++index])Object.assign(list[index],{status:'running',startedAt:Date.now()})
     draw()
   }
 }
 const current=steps.find(s=>s.status==='error'||s.status==='running')
 const status=current?.status||'done'
 const totalMs=steps.reduce((sum,s)=>sum+(s.ms||0),0)
 const progress=steps.length>0&&<div className="task-progress noPrint" aria-live="polite">
   {status==='running' ? <div className="steps-pill is-running" role="status"><GrokOrb size={17} look={LOOKS.working} active />{current.label} · {1+steps.indexOf(current)}/{steps.length}</div> :
   <StepsCard key={run.current} steps={steps} status={status} totalMs={totalMs} defaultCollapsed={status==='done'}/>}
 </div>
 return [start,progress]
}

