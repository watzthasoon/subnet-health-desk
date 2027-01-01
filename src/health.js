export function healthScore(s){
 let score=100; const reasons=[];
 const burn=s.emission_miner_burn??0;
 if(burn>50){score-=25;reasons.push(`miner burn ${burn.toFixed(0)}%`)}
 else if(burn>20){score-=12;reasons.push(`miner burn ${burn.toFixed(0)}%`)}
 const miners=s.active_miners??0;
 if(miners===0){score-=25;reasons.push('no active miners')}
 else if(miners<5){score-=15;reasons.push(`only ${miners} active miners`)}
 else if(miners<20){score-=6;reasons.push(`${miners} active miners`)}
 const hhi=s.hhi_normalized??0;
 if(hhi>0.25){score-=20;reasons.push(`stake concentration HHI ${hhi.toFixed(2)}`)}
 else if(hhi>0.1){score-=10;reasons.push(`stake concentration HHI ${hhi.toFixed(2)}`)}
 const nak=s.nakamoto_coefficient??99;
 if(nak<=2){score-=15;reasons.push(`nakamoto coefficient ${nak}`)}
 else if(nak<=5){score-=7;reasons.push(`nakamoto coefficient ${nak}`)}
 const vol=s.volume_24h_usd??0;
 if(vol<100){score-=10;reasons.push('24h volume <$100')}
 else if(vol<1000){score-=5;reasons.push('24h volume <$1k')}
 const em=s.emission_percent??0;
 if(em<0.01){score-=10;reasons.push(`emission share ${em.toFixed(3)}%`)}
 const px=Math.abs(s.price_evolution_h_24??0);
 if(px>30){score-=8;reasons.push(`24h price move ${(s.price_evolution_h_24).toFixed(1)}%`)}
 return {score:Math.max(0,Math.min(100,Math.round(score))),reasons};
}
export function anomalies(s){
 const out=[]; const h=healthScore(s);
 if((s.emission_miner_burn??0)>80)out.push({level:'critical',type:'miner_burn_extreme',msg:`SN${s.id} ${s.name}: miner burn ${(s.emission_miner_burn).toFixed(0)}% — emissions mostly burned`});
 if((s.active_miners??0)===0)out.push({level:'critical',type:'no_miners',msg:`SN${s.id} ${s.name}: zero active miners`});
 if((s.hhi_normalized??0)>0.25)out.push({level:'warning',type:'concentration',msg:`SN${s.id} ${s.name}: stake HHI ${(s.hhi_normalized).toFixed(2)}, top10 ${((s.top10_share??0)*100).toFixed(0)}% — weight-copying/collusion risk surface`});
 if((s.nakamoto_coefficient??99)<=2)out.push({level:'warning',type:'nakamoto_low',msg:`SN${s.id} ${s.name}: nakamoto coefficient ${s.nakamoto_coefficient}`});
 if(Math.abs(s.emission_evolution_d_1??0)>50)out.push({level:'warning',type:'emission_shift',msg:`SN${s.id} ${s.name}: emission 1d change ${(s.emission_evolution_d_1).toFixed(1)}%`});
 if(Math.abs(s.price_evolution_h_24??0)>40)out.push({level:'info',type:'price_shock',msg:`SN${s.id} ${s.name}: 24h price ${(s.price_evolution_h_24).toFixed(1)}%`});
 if(h.score<40)out.push({level:'critical',type:'health_low',msg:`SN${s.id} ${s.name}: health ${h.score}/100 (${h.reasons.join('; ')})`});
 return out;
}
export function metagraphAnomalies(neurons){
 const out=[]; const vals=neurons.filter(n=>n.is_validator);
 const lowV=vals.filter(n=>(n.vtrust??0)<0.5&&(n.stake??0)>0);
 if(vals.length&&lowV.length/vals.length>0.3)out.push({level:'warning',type:'vtrust_collapse',msg:`${lowV.length}/${vals.length} validators vtrust<0.5`});
 const inc=neurons.map(n=>n.incentive??0).sort((a,b)=>b-a);
 const total=inc.reduce((a,b)=>a+b,0);
 if(total>0&&inc[0]/total>0.5)out.push({level:'critical',type:'incentive_concentration',msg:`top miner takes ${(inc[0]/total*100).toFixed(0)}% of incentive`});
 else if(total>0&&inc.slice(0,3).reduce((a,b)=>a+b,0)/total>0.8)out.push({level:'warning',type:'incentive_concentration',msg:`top 3 miners take ${(inc.slice(0,3).reduce((a,b)=>a+b,0)/total*100).toFixed(0)}% of incentive`});
 const zero=neurons.filter(n=>(n.incentive??0)===0&&n.type==='miner').length;
 if(neurons.length&&zero/neurons.length>0.9)out.push({level:'info',type:'zero_incentive_mass',msg:`${zero}/${neurons.length} neurons zero incentive`});
 return out;
}
export async function sha256(text){
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export async function auditEntry(prev,event){
 const hash=await sha256(prev+JSON.stringify(event));
 return {...event,prev,hash};
}
