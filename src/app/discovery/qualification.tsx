"use client";
import {useEffect,useState} from "react";
export function BuyerQualification(){
  const [state,setState]=useState("Sign in to check your application.");
  const [policy,setPolicy]=useState<{id:string;terms:string}|null>(null);
  const [version,setVersion]=useState(1);
  async function load(){const r=await fetch('/api/buyer-qualification',{cache:'no-store'});if(!r.ok)return;const b=await r.json();setState(b.application?.state??"No application");setVersion(b.application?.version??1);setPolicy(b.policy);}
  useEffect(()=>{void load();},[]);
  async function send(body:object){try{const r=await fetch('/api/buyer-qualification',{method:'POST',headers:{'content-type':'application/json','x-marketplace-csrf':'1'},body:JSON.stringify(body)});setState(r.ok?'Request recorded':r.status===409?'Unavailable under current policy or application version.':r.status===401?'Sign in first.':'Request denied.');if(r.ok)await load();}catch{setState('Service unavailable.');}}
  return <section aria-label="Buyer application"><h2>Buyer application</h2><p role="status">{state}</p>
    <p>Describe acquisition intent only. Do not include identity numbers, financial documents or account details. Operator eligibility and appeal policies remain pending.</p>
    <form onSubmit={e=>{e.preventDefault();void send({action:'apply',intent:new FormData(e.currentTarget).get('intent')});}}>
      <label>Acquisition intent<textarea name="intent" required maxLength={300}/></label><button>Submit application</button></form>
    {policy&&<><p>{policy.terms}</p><button onClick={()=>void send({action:'accept-terms',policyId:policy.id,terms:policy.terms})}>Accept fictional test terms</button></>}
    <details><summary>Local MFA administrator decisions</summary><p>Real admissions remain blocked. Version checks prevent stale decisions. Review the applicant through the protected queue and record only a reason category.</p>
      <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({action:'decide',userId:f.get('userId'),version:Number(f.get('version')),status:f.get('status'),reason:'FICTIONAL_TEST',policyId:policy?.id,expiresAt:new Date(String(f.get('expiresAt'))).toISOString(),identityReviewed:f.has('identity'),intentReviewed:f.has('intentReviewed'),capacityReviewed:f.has('capacity')});}}>
        <label>Applicant ID<input name="userId" required/></label><label>Application version<input name="version" type="number" min={1} defaultValue={version} required/></label>
        <label>Decision<select name="status"><option>APPROVED</option><option>REJECTED</option><option>REVOKED</option></select></label>
        <label>Recheck expiry<input name="expiresAt" type="datetime-local" required/></label>
        <label><input type="checkbox" name="identity"/>Identity reviewed for fictional test</label><label><input type="checkbox" name="intentReviewed"/>Intent reviewed for fictional test</label><label><input type="checkbox" name="capacity"/>Capacity reviewed for fictional test</label>
        <button>Record MFA administrator decision</button>
      </form><a href="/api/buyer-qualification?queue=1">Protected application queue</a>
    </details>
  </section>;
}
