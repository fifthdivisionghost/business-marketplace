"use client";
import { useEffect, useState } from "react";
export function BuyerQualification() {
  const [message, setMessage] = useState("Sign in to check your application.");
  const [data, setData] = useState<{application?:{state:string;version:number;expiresAt:string|null;affiliations:{businessId:string;relationship:string}[]};policy?:{id:string};agreement?:{id:string;version:string;content:string;hash:string};acceptances?:{id:string}[]}>({});
  const [affiliations,setAffiliations]=useState<{businessId:string;relationship:string}[]>([]);
  const [businesses,setBusinesses]=useState<{id:string;name:string}[]>([]);
  async function load() {
    const response = await fetch('/api/buyer-qualification', {cache:'no-store'});
    if(!response.ok)return;
    const body=await response.json(); setData(body); setAffiliations(body.application?.affiliations??[]); setMessage(body.application?.state??'No application');
    const registry=await fetch('/api/buyer-affiliations',{cache:'no-store'});
    if(registry.ok)setBusinesses((await registry.json()).businesses);
  }
  useEffect(()=>{void load().catch(()=>setMessage('Service unavailable.'));},[]);
  async function send(body:object, path='/api/buyer-qualification') {
    try {
      const response=await fetch(path,{method:'POST',headers:{'content-type':'application/json','x-marketplace-csrf':'1'},body:JSON.stringify(body)});
      if(response.ok){await load();setMessage('Recorded. Marketplace access follows current requirements automatically.');}
      else setMessage(response.status===409?'Review, current version or reassessment is required.':response.status===401?'Sign in first.':'Request denied or invalid.');
    }catch{setMessage('Service unavailable.');}
  }
  return <section aria-label="Buyer application"><h2>Buyer verification and platform confidentiality</h2>
    <p role="status">{message}</p><p>Real admission and document intake remain disabled pending legal terms, secure evidence processing and release approval. Do not enter identity numbers or financial documents. These controls support fictional local testing only.</p>
    <p>Approval lasts six calendar months. Renewal or changed affiliations requires a fresh review, including financial capacity. A declared budget never limits eligible Starter listing prices.</p>
    <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({action:f.get('action'),intent:f.get('intent'),applicantKind:f.get('kind'),declaredBudget:Number(f.get('budget')),affiliationsDeclared:f.has('declared'),affiliations});}}>
      <label>Acquisition intent<textarea name="intent" required maxLength={300}/></label>
      <label>Applicant kind<select name="kind"><option>INDIVIDUAL</option><option>ORGANIZATION</option></select></label>
      <label>Declared acquisition budget (₹; not a visibility cap)<input name="budget" type="number" min={0} max={2147483647} required/></label>
      <label><input name="declared" type="checkbox" required/>I confirm the affiliation list below declares all relevant business relationships for this application.</label>
      <label>Request<select name="action"><option value="apply">Apply</option><option value="renew">Renew and reassess</option></select></label><button>Submit verification request</button>
    </form>
    <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({version:data.application?.version,declaredComplete:f.has('complete'),affiliations},'/api/buyer-affiliations');}}>
      <h3>Update affiliations</h3><p>Declare businesses owned, controlled, represented or invested in. Every update suspends browsing until a fresh review. Submit a complete list; an empty list expressly declares no affiliations. Up to 20 relationships may be recorded.</p>
      {affiliations.map((entry,i)=><fieldset key={i}><legend>Affiliation {i+1}</legend>
        <label>Business<select value={entry.businessId} required onChange={e=>setAffiliations(affiliations.map((v,j)=>j===i?{...v,businessId:e.target.value}:v))}><option value="">Select a business</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label>Relationship<select value={entry.relationship} onChange={e=>setAffiliations(affiliations.map((v,j)=>j===i?{...v,relationship:e.target.value}:v))}>{['OWN','CONTROL','REPRESENT','INVEST'].map(x=><option key={x}>{x}</option>)}</select></label>
        <button type="button" onClick={()=>setAffiliations(affiliations.filter((_,j)=>j!==i))}>Remove affiliation {i+1}</button></fieldset>)}
      <button type="button" disabled={affiliations.length>=20} onClick={()=>setAffiliations([...affiliations,{businessId:'',relationship:'OWN'}])}>Add affiliation</button>
      <label><input name="complete" type="checkbox" required/>This declaration is complete for this fictional test applicant.</label><button>Update and request re-review</button>
    </form>
    {data.policy&&data.agreement&&<><h3>Current platform agreement — {data.agreement.version}</h3><p>{data.agreement.content}</p><p>Fictional testing text; not approved legal terms. Additional listing-specific due-diligence permissions are separate and unavailable here.</p>
      <form onSubmit={e=>{e.preventDefault();void send({action:'accept-terms',policyId:data.policy!.id,agreementId:data.agreement!.id,hash:data.agreement!.hash,accept:true});}}><label><input type="checkbox" required/>I explicitly accept this displayed version for fictional testing.</label><button>Accept displayed confidentiality version</button></form>
      {data.acceptances?.map(a=><button key={a.id} onClick={()=>void send({action:'withdraw-terms',acceptanceId:a.id})}>Withdraw browsing acceptance</button>)}
    </>}
    <details><summary>Specialist MFA verification administrator</summary><p>General ADMIN membership is insufficient. Financial references must be opaque FICTIONAL_ test references; real evidence intake is unavailable. Review identity/intent and affiliations first, then perform a fresh capacity assessment. Expiry is calculated by the server.</p>
      <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send({action:f.get('action'),userId:f.get('userId'),version:Number(f.get('version')),status:f.get('status'),reason:'FICTIONAL_TEST',policyId:data.policy?.id,identityReviewed:f.has('identity'),intentReviewed:f.has('intent'),affiliationsReviewed:f.has('affiliations'),organizationReviewed:f.has('organization'),capacityReviewed:f.has('capacity'),entryCapacityReviewed:f.has('entry'),capacityReference:f.get('reference')||undefined});}}>
        <label>Applicant ID<input name="userId" required/></label><label>Current application version<input name="version" type="number" min={1} required/></label>
        <label>Stage<select name="action"><option value="screen">Identity/intent/affiliation screening</option><option value="decide">Capacity decision</option></select></label>
        <label>Decision<select name="status"><option>APPROVED</option><option>REJECTED</option><option>REVOKED</option></select></label>
        {['identity','intent','affiliations','organization','capacity','entry'].map(name=><label key={name}><input type="checkbox" name={name}/>Reviewed {name==='entry'?'credible route to at least one Starter acquisition':name==='organization'?'organization registration, representative authority and control':name}</label>)}
        <label>Fresh capacity reference<input name="reference" pattern="FICTIONAL_[A-Za-z0-9_-]+"/></label><button>Record specialist decision</button>
      </form><a href="/api/buyer-qualification?queue=1">Protected specialist application queue</a>
    </details>
  </section>;
}
