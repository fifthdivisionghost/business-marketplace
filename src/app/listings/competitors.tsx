"use client";
import {useEffect,useState} from "react";
export function CompetitorControls(){
  const [businesses,setBusinesses]=useState<{id:string;name:string}[]>([]);
  const [message,setMessage]=useState('');
  useEffect(()=>{void fetch('/api/buyer-affiliations',{cache:'no-store'}).then(async r=>{if(r.ok)setBusinesses((await r.json()).businesses);}).catch(()=>setMessage('Registry unavailable.'));},[]);
  return <section aria-label="Seller competitor exclusions"><h2>Direct-competitor exclusions</h2><p>Manage identified competitors for a listing you own. Matching uses reviewed business identifiers and declared ownership, control, representation and investment. Concealed affiliations or collusion cannot be detected perfectly. No viewer identities are provided.</p>
    <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void fetch('/api/competitor-exclusions',{method:'POST',headers:{'content-type':'application/json','x-marketplace-csrf':'1'},body:JSON.stringify({listingId:f.get('listingId'),businessId:f.get('businessId'),excluded:f.get('excluded')==='true',version:Number(f.get('version'))})}).then(async r=>{const b=await r.json();setMessage(r.ok?`Recorded. Exclusion version ${b.version}.`:r.status===409?'Stale version. Reload the exclusions.':'Request denied or unavailable.');}).catch(()=>setMessage('Service unavailable.'));}}>
      <label>Owned listing ID<input name="listingId" required/></label><label>Competitor<select name="businessId" required>{businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Action<select name="excluded"><option value="true">Exclude</option><option value="false">Remove exclusion</option></select></label><label>Current exclusion version (0 for new)<input name="version" type="number" min={0} required/></label><button>Save competitor decision</button>
    </form>
    <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void fetch('/api/competitor-exclusions?listingId='+encodeURIComponent(String(f.get('listingId'))),{cache:'no-store'}).then(async r=>setMessage(r.ok?JSON.stringify((await r.json()).exclusions):'Exclusions unavailable.')).catch(()=>setMessage('Service unavailable.'));}}><label>Owned listing ID<input name="listingId" required/></label><button>Load exclusion versions</button></form>
    <p role="status">{message}</p>
  </section>;
}
