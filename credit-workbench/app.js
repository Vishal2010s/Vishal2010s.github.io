'use strict';
const E = P07;
const icons = {
 logo:'<path d="M3 19h18M5 15l4-4 4 2 6-7M15 6h4v4"/><path d="M5 6v2m5-4v3"/>',
 overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 data:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 brief:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v2h4v-2"/>',
 chart:'<path d="M3 3v18h18M7 16l4-5 4 2 5-7"/>',
 shield:'<path d="M12 22c4-2 8-5 8-10V5l-8-3-8 3v7c0 5 4 8 8 10Z"/><path d="m8 12 3 3 5-6"/>',
 log:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
 career:'<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v6c4 3 8 3 12 0v-6m4-2v7"/>',
 book:'<path d="M12 5c-2-2-6-2-10-1v15c4-1 8-1 10 1 2-2 6-2 10-1V4c-4-1-8-1-10 1v15"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 progress:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 alert:'<path d="M10 4 3 18a1 1 0 0 0 1 2h16a1 1 0 0 0 1-2L14 4a2 2 0 0 0-4 0Zm2 5v4m0 3v.1"/>'
};
const icon = id=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[id]+'</svg>';
const sections = {
 overview:['Overview','overview'], inventory:['Data inventory','data'], target:['Target & eligibility','target'],
 underwriting:['Underwriting','brief'], validation:['Model validation','chart'], policy:['Risk & policy','shield'],
 logs:['Decision & exception log','log'], career:['Career & interview','career'], glossary:['Risk glossary','book']
};
const groups = [['Workspace','overview','inventory','target'],['Analysis','underwriting','validation','policy'],['Project records','logs','career','glossary']];
const phases = [
 ['Phase 1','Data audit & harmonization','inventory','Inventory, schema and source quality','Active',['Verify both FOIA files and dictionary','Review shared columns, units and duplicate keys','Reconcile status, date and missing-value findings']],
 ['Phase 2','Target & eligible cohort','target','36-month label, maturity and leakage','Active',['Record cutoff, anchor and status evidence','Run target audit and review exclusions','Freeze eligibility and origination-only features']],
 ['Phase 3','EDA & feature engineering','inventory','Vintage, geography and origination drivers','Pending',['Save reviewed feature dictionary']],
 ['Phase 4–5','Modeling & validation','validation','Chronological splits, calibration and model checks','Pending',['Record reproducible model and holdout evaluation']],
 ['Phase 6–8','Policy simulation & monitoring','policy','SHAP, risk bands, overrides and stress scenarios','Pending',['Record validated simulation and monitoring evidence']],
 ['Phase 9','Streamlit deployment','logs','Package and verify the Python prototype','Pending',['Record deployment verification']],
 ['Phase 10','Career packaging','career','Case study and interview evidence','Pending',['Save evidence-backed project narrative']]
];
const storeKey='p07-credit-workbench-v1';
const initial = ()=>({checks:{},log:[],config:{encodings:['utf-8','utf-8'],maps:[{},{}],aliases:[{},{}],dateStyle:'ISO',snapshot:'',charged:'',paid:'',active:'',excluded:'',earlyPaid:false,provenance:''},audit:null,profile:null,underwriting:null,policy:null,evaluation:null,reasonCodes:null,practice:{}});
let state=initial();
let storageWarning=false;
try {
 const raw=localStorage.getItem(storeKey);
 if(raw){ const saved=JSON.parse(raw); state={...state,...saved}; }
} catch {storageWarning=true;}
const files=[null,null], heads=[[],[]];
let busy=false, evaluationRows=null, evaluationCurve=null;
const integer=new Intl.NumberFormat('en-IN');
const num=x=>x==null?'—':integer.format(x);
const fixed=(x,n=2)=>x==null?'—':Number(x).toLocaleString('en-IN',{maximumFractionDigits:n,minimumFractionDigits:n});
const pct=x=>x==null?'—':fixed(x*100,1)+'%';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time=x=>x?new Date(x).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}):'—';
const slot=['FY2010–FY2019','FY2020–Present'];
const labelRole={id:'Stable loan ID (if available)',approval:'Approval date',anchor:'36-month anchor date',charge:'Charge-off date',paid:'Paid-in-full date',status:'Loan status'};
const $=(s,root=document)=>root.querySelector(s);
const route=()=>Object.hasOwn(sections,location.hash.slice(1))?location.hash.slice(1):'overview';
const link=(id,text,style='')=>'<a class="btn '+style+'" href="#'+id+'">'+text+'</a>';
const badge=(text,style='')=>'<span class="pill '+style+'">'+esc(text)+'</span>';
const card=(title,sub,content)=>'<section class="card"><div class="cardhead"><div><h2>'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</div></div>'+content+'</section>';
const heading=(tag,title,sub)=>'<header class="sectionhead"><span class="eyebrow">'+tag+'</span><h1>'+title+'</h1><p>'+sub+'</p></header>';
const empty=text=>'<div class="empty">'+text+'</div>';
const callout=(text,warn=false)=>'<div class="callout'+(warn?' warn':'')+'">'+text+'</div>';
const button=(action,text,style='')=>'<button class="btn '+style+'" type="button" data-action="'+action+'">'+text+'</button>';
const option=(value,text,selected)=>'<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(text)+'</option>';
const field=(label,html,hint='',wide=false)=>'<label class="field'+(wide?' wide':'')+'">'+label+html+(hint?'<small>'+hint+'</small>':'')+'</label>';
const input=(name,value='',type='text',attrs='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
const area=(name,value='',attrs='')=>'<textarea name="'+name+'" '+attrs+'>'+esc(value)+'</textarea>';
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const form=(id,inside,label)=>'<form id="'+id+'">'+inside+'<div class="runrow"><button class="btn primary" type="submit">'+label+'</button><span class="error" data-error role="alert"></span></div></form>';
const stat=(sym,label,value,sub)=>'<article class="stat"><div class="label">'+icon(sym)+esc(label)+'</div><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></article>';
const entries=o=>Object.entries(o??{});
const sum=(sources,key)=>sources.reduce((total,s)=>total+s[key],0);
function toast(text) {
 const el=$('#toast');el.textContent=text; clearTimeout(toast.timer);
 toast.timer=setTimeout(()=>{el.textContent='';},3600);
}
function save() {
 try {localStorage.setItem(storeKey,JSON.stringify(state));}
 catch {storageWarning=true;toast('Browser storage is unavailable. Export your audit before closing.');}
}
function addLog(entry){state.log.unshift({id:globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+state.log.length,at:new Date().toISOString(),...entry});}
const openExceptions=()=>{
 const statusUpdates=new Map();
 for(const l of state.log) if(l.kind==='Exception update' && !statusUpdates.has(l.ref)) statusUpdates.set(l.ref,l.status);
 return state.log.filter(l=>l.kind==='Exception' && statusUpdates.get(l.id)!=='Resolved');
};
const taskKey=(i,j)=>i+'-'+j;
const complete=i=>phases[i][5].every((_,j)=>!!state.checks[taskKey(i,j)]);
const phaseState=i=>complete(i)?'Complete':phases[i][4];
const progress=()=>phases.reduce(([done,total],phase,i)=>[done+phase[5].filter((_,j)=>state.checks[taskKey(i,j)]).length,total+phase[5].length],[0,0]);
function overview(){
 const [done,total]=progress(), a=state.audit, sources=(state.profile??a)?.sources??[];
 const roadmap=phases.map(([n,t,href,d],i)=>'<div class="phase '+(phaseState(i)==='Active'?'is-active':'')+'"><span class="num">'+n.replace('Phase ','')+'</span><div><a href="#'+href+'">'+t+'</a><p>'+d+'</p></div>'+badge(phaseState(i),complete(i)?'done':i<2?'active':'')+'</div>').join('');
 const steps=[['inventory','Attach the two source CSVs'],['inventory','Inspect and align shared fields'],['target','Confirm cutoff and label rules']].map(([r,t],i)=>'<a class="liststep" href="#'+r+'"><span>'+String(i+1).padStart(2,'0')+'</span><span>'+t+'</span>'+icon('chevron')+'</a>').join('');
 return '<section class="hero"><div><span class="eyebrow">SBA 7(a) portfolio project</span><h1>Commercial Credit<br>Underwriting</h1><p>Build an auditable charge-off cohort and connect underwriting judgment to credit-risk strategy.</p>'+link('inventory','Continue data audit '+icon('arrow'))+'</div></section>'+
 '<div class="stats">'+stat('data','Source files audited',sources.length+' / 2','SBA 7(a) CSVs')+stat('target','Model-eligible loans',a?.target?num(sum(a.sources,'eligible')):'—',a?.target?'Latest target run':'Awaiting target run')+stat('progress','Checklist progress',done+' / '+total,'Evidence-backed items')+stat('alert','Open exceptions',num(openExceptions().length),'Decision & exception log')+'</div>'+
 '<div class="dashboard"><div>'+card('Project phases','Track completion against saved evidence.',roadmap)+'</div><div>'+card('Next actions','Phase 1 and Phase 2 workflow',steps)+card('Evidence checklist',done+' of '+total+' items recorded.','<progress class="meter" max="'+total+'" value="'+done+'" aria-label="Evidence checklist progress"></progress><div class="runrow">'+link('logs','Open checklist','small')+'</div>')+'</div></div>';
}

function inventory(){
 const c=state.config;
 const inputs=slot.map((title,i)=>{
  const remembered=(state.profile??state.audit)?.sources[i];
  const fields=heads[i];
  const mapping=E.roles.map(r=>field(labelRole[r],'<select name="m'+i+'_'+r+'" '+(fields.length?'':'disabled')+'>'+option('','Unmapped',c.maps[i][r])+fields.map(h=>option(h,h,c.maps[i][r])).join('')+'</select>')).join('');
  return card(title,files[i]?esc(files[i].name):remembered?'Last audited: '+esc(remembered.name):'Source file pending',
   field('Select local CSV','<input aria-label="'+title+' source CSV" data-file="'+i+'" type="file" accept=".csv,text/csv">')+
   '<div class="fields">'+field('CSV encoding','<select data-encoding="'+i+'">'+option('utf-8','UTF-8',c.encodings[i])+option('windows-1252','Windows-1252',c.encodings[i])+'</select>')+
   '<div class="subtle">'+(fields.length?num(fields.length)+' source columns':'No header loaded in this session')+'</div></div>'+
   '<details '+(fields.length?'open':'')+'><summary>Column mapping & aliases</summary><div class="fields">'+mapping+
   field('Canonical aliases',area('alias'+i,entries(c.aliases[i]).map(([a,b])=>a+'='+b).join('\n'),fields.length?'':'disabled'),'One exact source header = canonical_name per line. Confirm definitions, units and timing before treating columns as equivalent.',true)+'</div></details>');
 }).join('');
 return heading('Phase 1 · '+phaseState(0),'Data inventory','Inspect both decade files, reconcile their schema, and retain source provenance. Raw CSVs are read in the browser and held for this session.')+
 '<div id="inventory-form"><div class="grid2">'+inputs+'</div></div>'+
 card('Harmonize and profile','Header matches are suggestions. Run the profile to inspect actual status values and data quality.',
  '<div class="fields">'+field('Source date format','<select id="dateStyle">'+option('ISO','YYYY-MM-DD',c.dateStyle)+option('US','YYYY-MM-DD or US month/day/year',c.dateStyle)+'</select>')+'</div>'+
  '<div class="runrow">'+button('profile','Run Phase 1 profile','primary')+' '+link('target','Target rules')+' <span id="run-status" role="status"></span></div>'+
  '<p class="subtle">The blueprint records 30 June 2026 as a historical snapshot. Verify the cutoff printed for each file you use. <a href="https://data.sba.gov/dataset/7a-504-foia" target="_blank" rel="noreferrer">SBA files and data dictionary ↗</a></p>')+
 auditView(false);
}
function auditView(target){
 const a=target?state.audit:(state.profile??state.audit);
 if(!a || (target&&!a.target)) return card(target?'Eligibility and class balance':'Audit results','',empty(target?'No Phase 2 run saved.':'No Phase 1 profile saved.'));
 const s=a.sources;
 const metrics=[['Source CSV',...s.map(x=>esc(x.name))],['Records',...s.map(x=>num(x.rows))],
 ['Malformed records',...s.map(x=>num(x.malformed))],['SHA-256',...s.map(x=>'<code>'+esc(x.sha256??'Unavailable')+'</code>')],
 ['Approval date range',...s.map(x=>x.minApproval?esc(x.minApproval)+' → '+esc(x.maxApproval):'—')],
 ['Detected duplicate ID rows within file',...s.map((x,i)=>a.config.maps[i].id?num(x.duplicateIdsWithin):'Unchecked')],
 ['Detected ID overlap with first file','—',a.config.maps.every(m=>m.id)?num(s[1].duplicateIdsAcross):'Unchecked'],
 ['Missing IDs',...s.map((x,i)=>a.config.maps[i].id?num(x.missingId):'Unchecked')]];
 if(target) metrics.push(['Eligible',...s.map(x=>num(x.eligible))],['Target 1',...s.map(x=>num(x.positives))],['Target 0',...s.map(x=>num(x.negatives))],['Excluded',...s.map(x=>num(x.rows-x.eligible))],['Event rate',...s.map(x=>pct(x.eligible?x.positives/x.eligible:null))]);
 const statusRows=Object.keys(a.statuses).sort().map(k=>[esc(k),...s.map((x,i)=>a.config.maps[i].status?num(Object.hasOwn(x.statuses,k)?x.statuses[k]:0):'Unchecked')]);
 const dates=['approval','anchor','charge','paid'].map(k=>[labelRole[k],...s.map((x,i)=>a.config.maps[i][k]?num(x.invalidDates[k]??0):'Unchecked')]);
 const cols=s.flatMap((x,i)=>x.columns.map(c=>[slot[i],esc(c.source),esc(c.canonical),c.shared?'Yes':'No',num(c.missing),pct(x.rows>x.malformed?c.missing/(x.rows-x.malformed):null)]));
 const allReasons=[...new Set(s.flatMap(x=>Object.keys(x.reasons)))].sort();
 return card(target?'Eligibility and class balance':'Audit results',(a.target?'Phase 2 run':'Phase 1 profile')+' · '+time(a.runAt),table(['Check',...slot],metrics)+
 (target?'<p class="subtle">Last run used cutoff '+esc(a.config.snapshot)+' and '+(a.config.earlyPaid?'included':'excluded')+' early payoff as a non-event.</p>'+
 '<details open><summary>Eligibility reasons</summary>'+table(['Reason',...slot],allReasons.map(k=>[esc(k.replaceAll('_',' ')),...s.map(x=>num(x.reasons[k]??0))]))+'</details>'+
 '<details><summary>Eligible class balance by approval year</summary>'+table(['Approval year','Eligible','Target 1','Target 0','Event rate'],entries(a.cohorts).sort().map(([year,x])=>[year,num(x.eligible),num(x.positive),num(x.negative),pct(x.positive/x.eligible)]))+'</details>':'')+
 '<details'+(target?'':' open')+'><summary>Observed statuses and date parsing</summary>'+table(['Status',...slot],statusRows)+table(['Invalid dates',...slot],dates)+'</details>'+
 '<details><summary>'+num(a.shared.length)+' shared canonical columns and missingness</summary><p>Missingness uses well-formed records as the denominator. Blank, NA, N/A, NULL and NaN are counted as missing.</p>'+table(['File','Source column','Canonical name','Shared','Missing','Missing %'],cols)+'</details>');
}
function target(){
 const c=state.config;
 return heading('Phase 2 · '+phaseState(1),'Target & eligibility','Produce a fixed-horizon cohort with an explicit observation cutoff and document every exclusion.')+
 card('36-month target rules','A draft runs against both selected files. Results remain provisional until the rule and exceptions are reviewed.',form('target-form',
 '<div class="fields">'+field('Verified observation cutoff',input('snapshot',c.snapshot,'date','required'),'Use a date supported by both files.')+
 field('Charge-off statuses',input('charged',c.charged,'text','required'),'Exact source codes, comma separated.')+
 field('Paid-in-full statuses',input('paid',c.paid,'text','required'))+field('Active statuses',input('active',c.active,'text','required'))+
 field('Excluded statuses',input('excluded',c.excluded),'Cancelled or unfunded statuses if confirmed.')+
 field('Early paid-in-full treatment','<select name="earlyPaid">'+option('no','Exclude for review',c.earlyPaid?'yes':'no')+option('yes','Treat as target 0',c.earlyPaid?'yes':'no')+'</select>')+
 field('Provenance and rule evidence',area('provenance',c.provenance,'required maxlength="2000"'),'Record both snapshot dates, source dictionary, anchor choice and status definitions.',true)+
 '</div><label class="checkrow"><input type="checkbox" name="flags"> Download row-level flags after this run</label>','Run Phase 2 target audit')+
 '<div class="runrow"><span id="run-status" role="status"></span>'+link('inventory','Review file mappings','small')+'</div>')+
 card('Eligibility design','Calendar months with a closed upper boundary.',callout('<strong>Eligible</strong> means the source status and dates agree and a full 36 months have elapsed by the verified cutoff. When a stable ID is mapped, all observed rows sharing a repeated ID are excluded. Where an ID is unavailable, uniqueness remains unverified.')+
 table(['Flag','Rule'],[['<code>target_36m = 1</code>','Charge-off on or after the anchor and on or before its 36-month anniversary.'],['<code>target_36m = 0</code>','Eligible loan observed without charge-off through the horizon. A later charge-off is a non-event at 36 months. Early paid-in-full treatment follows your recorded choice.'],['<code>model_eligible = 0</code>','Target is blank for immature, inconsistent, unmapped or excluded rows. An early known event in an immature cohort is kept out of this fixed-horizon build.']])+
 '<p>Use only fields known at scoring. An approval date can support a vintage feature. Actual disbursement, current status, charge-off fields and paid-in-full fields belong in the audit or target logic.</p>')+
 auditView(true);
}
const numeric=(name,value,min='0',max='',required=false)=>input(name,value,'number','step="any" '+(min!==''?'min="'+min+'" ':'')+(max!==''?'max="'+max+'" ':'')+(required?'required':''));
const from=(fd,k)=>String(fd.get(k)??'').trim();
const values=(fd,keys)=>Object.fromEntries(keys.map(k=>[k,from(fd,k)]));
const value=x=>x===''||x==null?null:Number(x);
const ratio=(a,b)=>a!==null&&b>0?a/b:null;
const xratio=x=>x===null?'Insufficient inputs':fixed(x)+'×';
const financeFields=[
 ['revenue','Revenue'],['ebitda','Normalized EBITDA'],['cfads','Cash available for debt service (CFADS)'],
 ['service','Scheduled principal and interest'],['debt','Total interest-bearing debt'],
 ['assets','Current assets'],['liabilities','Current liabilities'],['cash','Cash available'],
 ['limit','Requested limit'],['collateral','Realizable collateral value']
];
function underwriting(){
 const saved=state.underwriting, v=saved?.inputs??{};
 return heading('Analyst assessment','Financial statement underwriting','Document the borrower’s repayment capacity, liquidity and mitigants alongside the dataset analysis.')+
 card('Case assessment','Enter amounts from the same reporting period and in one currency. Leave unavailable items blank.',form('underwriting-form',
 '<div class="fields three">'+field('Case reference',input('caseId',v.caseId,'text','required maxlength="100"'))+field('Financial statement period end',input('period',v.period,'date','required'))+
 field('Currency','<select name="currency">'+['INR','USD','Other'].map(x=>option(x,x,v.currency??'INR')).join('')+'</select>')+
 financeFields.map(([k,t])=>field(t,numeric(k,v[k],['ebitda','cfads'].includes(k)?'':'0'))).join('')+
 field('Analyst rationale and evidence',area('memo',v.memo,'required maxlength="3500"'),'Record cash flow adjustments, seasonality, leverage, liquidity, covenant or guarantee mitigants and open diligence points.',true)+'</div>','Save assessment'))+
 card('Assessment ratios',saved?'Case '+esc(v.caseId)+' · '+time(saved.at):'',saved?
 table(['Metric','Calculation','Result'],[
 ['DSCR','CFADS ÷ scheduled debt service',xratio(saved.results.dscr)],['Debt / EBITDA','Debt ÷ positive normalized EBITDA',xratio(saved.results.leverage)],['Current ratio','Current assets ÷ current liabilities',xratio(saved.results.current)],['EBITDA margin','Normalized EBITDA ÷ revenue',pct(saved.results.margin)],['Collateral coverage','Realizable collateral ÷ requested limit',xratio(saved.results.coverage)]
 ])+'<p class="note">'+esc(v.memo)+'</p>':empty('No analyst case saved.'))+
 callout('Borrower financial statements, group obligations and covenant evidence are separate analyst inputs. Record their source and timing before using them in credit decisions or model features.');
}
const metricCard=(title,v)=>'<div><strong>'+title+'</strong><p class="numeric">'+esc(v)+'</p></div>';
function validation(){
 const e=state.evaluation,v=e?.inputs??{}, example='approval_date,anchor_date,target_36m,score\n2014-04-03,2014-05-01,0,0.08';
 return heading('Pending model development','Model validation','Design chronological splits and inspect independently produced scores once there is a documented model run.')+
 card('Chronological validation','Provide one row per model-eligible loan. Keep scoring and preprocessing within the correct temporal split.',form('evaluation-form',
 '<div class="fields three">'+field('Validation starts',input('val',v.val,'date','required'))+field('Out-of-time test starts',input('test',v.test,'date','required'))+
 field('Observation cutoff',input('cutoff',v.cutoff??state.audit?.config.snapshot,'date','required'))+
 field('Inspect cohort','<select name="cohort">'+[['test','Out-of-time test'],['validation','Validation'],['train','Training (diagnostic)']].map(([a,b])=>option(a,b,v.cohort??'test')).join('')+'</select>')+
 field('Decision cutoff (%)',numeric('threshold',v.threshold,'0','100',true),'Predicted positive when score is at or above this value.')+
 field('Model run / score provenance',input('source',v.source,'text','required maxlength="500"'),'Record notebook, commit or artifact; identify how eligibility and holdout were established.')+
 field('Select scored CSV','<input name="scores" type="file" accept=".csv,text/csv">','Required header names shown below.',true)+
 field('Or paste scored CSV',area('paste','','placeholder="'+esc(example)+'"'),'Format only. A row needs approval_date, anchor_date, target_36m and score, with ISO dates and score from 0 to 1.',true)+'</div>','Evaluate scored cohort'))+
 card('Precision–recall and confusion matrix',e?'Observed holdout metrics come from the supplied scores.':'Pending scored artifact',e?evaluationView(e):empty('Run a scored cohort to view average precision, the precision–recall curve and threshold results.'))+
 callout('Training labels must be observable by validation start. Validation labels must be observable by test start. Test labels must be observable by the snapshot cutoff. Calibration and threshold tuning belong in development cohorts. Record model lineage before interpreting a test result.');
}
function evaluationView(e){
 const m=e.metrics;
 const points=evaluationCurve??e.curve;
 const chart=points?.length?'<svg class="chart" viewBox="0 0 500 250" role="img" aria-label="Precision recall step curve"><path d="M48 16v195h424" fill="none" stroke="#718477"/><path d="M48 '+(211-195*m.prevalence)+'h424" stroke="#9b8d60" stroke-dasharray="5 4"/><polyline fill="none" stroke="currentColor" stroke-width="2.4" points="'+points.map(([r,p])=>(48+r*424).toFixed(2)+','+(211-p*195).toFixed(2)).join(' ')+'"/><text x="10" y="21">100%</text><text x="23" y="211">0%</text><text x="43" y="230">0%</text><text x="447" y="230">100%</text><text x="213" y="243">Recall</text><text x="61" y="28">Precision</text></svg>':empty('The selected cohort has no observed positives for a precision–recall curve.');
 return '<p>'+esc(e.inputs.source)+' · '+time(e.at)+' · Scored rows '+num(e.total)+' · invalid rows '+num(e.invalid)+' · purged for maturity '+num(e.purged)+'</p>'+
 table(['Chronological split','Rows that passed maturity','Observed positives'],entries(e.cohorts).map(([k,r])=>[esc(k),num(r.rows),num(r.positive)]))+
 '<div class="grid2"><div>'+chart+'<p class="subtle">Dashed line shows cohort prevalence.</p></div><div><div class="grid2">'+metricCard('Average precision',pct(e.ap))+metricCard('Event rate',pct(m.prevalence))+metricCard('Precision',pct(m.precision))+metricCard('Recall',pct(m.recall))+'</div>'+
 table(['At '+esc(e.inputs.threshold)+'%','Predicted event','Predicted non-event'],[['Observed event',num(m.tp),num(m.fn)],['Observed non-event',num(m.fp),num(m.tn)]])+
 (evaluationRows?'<div class="runrow">'+field('Preview threshold (%)',numeric('preview-threshold',e.inputs.threshold,'0','100'))+button('threshold','Update matrix','small')+'</div>':'')+'</div></div>';
}
function policy(){
 const p=state.policy, v=p?.inputs??{}, s=state.reasonCodes;
 return heading('Pending policy simulation','Risk, stress & policy','Inspect SHAP attributions and trial documented grade, decision and loss assumptions before portfolio validation.')+
 card('SHAP reason codes','Paste values exported from an explained model run.',form('shap-form','<div class="fields">'+
 field('Case / model / explanation reference',input('source',s?.source,'text','required maxlength="200"'))+
 field('Explained output scale',input('scale',s?.scale,'text','required maxlength="70"'),'For example log-odds or probability. Verify the positive class.')+
 field('One feature | SHAP value | optional analyst-friendly reason per line',area('lines',s?.lines,'required maxlength="9000"'),'Positive contributions increase the explained score when oriented toward the charge-off class.',true)+'</div>','Rank reason codes')+
 (s?table(['Feature','Contribution','Direction','Reason'],s.ranked.map(r=>[esc(r.feature),fixed(r.shap,4),r.shap>0?'Raises score':r.shap<0?'Lowers score':'Neutral',esc(r.reason||'Pending approved wording')])):empty('No explanation artifact added.'))+
 card('Risk grading and stress sandbox','Single case assumptions. Phase status is tracked independently of sandbox activity.',form('policy-form','<div class="fields three">'+
 field('Scenario or case reference',input('caseId',v.caseId,'text','required maxlength="100"'))+
 field('Base 36-month event probability (%)',numeric('prob',v.prob,'0','100',true))+
 field('Base LGD assumption (%)',numeric('lgd',v.lgd,'0','100',true))+
 field('EAD proxy amount',numeric('ead',v.ead,'0','',true))+
 field('Currency','<select name="currency">'+['USD','INR','Other'].map(x=>option(x,x,v.currency??'USD')).join('')+'</select>')+
 field('A / B / C / D upper cutoffs (%)',input('bands',v.bands,'text','required'),'Four increasing values. Grade E covers probabilities above D.')+
 field('Approve through (%)',numeric('approve',v.approve,'0','100',true))+
 field('Decline at or above (%)',numeric('decline',v.decline,'0','100',true))+
 field('Probability stress multiplier',numeric('stressProb',v.stressProb,'0','',true))+
 field('LGD stress change (percentage points)',numeric('stressLgd',v.stressLgd,'-100','100',true))+
 field('EAD stress multiplier',numeric('stressEad',v.stressEad,'0','',true))+
 field('Risk appetite, EAD proxy and recovery assumptions',area('evidence',v.evidence,'required maxlength="2400"'),'Capture threshold rationale, scenario name, units and approval authority.',true)+'</div>','Evaluate assumptions')+
 (p?table(['Scenario','Probability','LGD','EAD proxy','Indicative grade','Policy recommendation','Scenario loss'],p.results.map(r=>[esc(r.name),pct(r.prob),pct(r.lgd),esc(v.currency)+' '+fixed(r.ead),esc(r.grade),esc(r.action),esc(v.currency)+' '+fixed(r.loss)])):'')+
 '<div class="runrow">'+link('logs','Record a human override','small')+'</div>')+
 callout('Scenario loss uses 36-month charge-off probability × assumed LGD × EAD proxy. The historical cohort contains booked loans. The sandbox cannot estimate outcomes for previously declined applicants or establish real approval policy.'));
}
const prompts=[
 ['Cohort definition','How did you choose 36 months, handle recent active loans and decide whether early payoff should be a non-event?','Cover observation cutoff, disbursement anchor, censoring and one boundary case.'],
 ['Leakage and validation','Why did you use chronological splits, and how did you keep future outcomes out of development?','Explain origination-time availability, label availability and a held-out vintage.'],
 ['Threshold strategy','How would you choose a threshold when missed charge-offs and manual reviews have different costs?','Compare precision, recall, prevalence, expected review volumes and error costs.'],
 ['Underwriting judgment','Describe a case when ratios and analyst judgment pointed in different directions.','Use STAR. Cover cash conversion, debt service sensitivity, mitigants and the condition or limit you recommended.'],
 ['Transfer to India','How would you adapt an SBA study to an Indian SME credit-risk strategy role?','Discuss local borrower data, approval policy, booked-portfolio bias, target definition and validation on Indian cohorts.'],
 ['SHAP and overrides','How would you turn score drivers into a usable credit memo and handle a disagreement?','Explain score direction, evidence quality, review authority and post-decision tracking.']
];
const resumeDraft='Building a commercial credit-risk workbench using two SBA 7(a) FOIA cohorts, with an auditable 36-month charge-off target, eligibility rules and a chronological validation plan. Applying commercial underwriting experience to risk analytics, policy design and analyst-led decision support.';
function career(){
 return heading('India · Credit-risk analytics & strategy','Career & interview','Translate underwriting experience into evidence-backed examples for banks, NBFCs, fintechs and risk advisory teams.')+
 card('Resume-ready project wording','In-progress description', '<p class="lead">'+resumeDraft+'</p><div class="runrow">'+button('copy-resume','Copy resume wording','small')+'</div>'+
 '<p class="subtle">Add audited sample size, validated lift, calibration and policy trade-offs only after recording each result and its cohort.</p>')+
 card('Interview practice','For technical questions, use What → Why → How → When → Example in 45–90 seconds. For case stories, use Situation → Task → Action → Result.',
 prompts.map(([t,q,help],i)=>'<details><summary>'+t+'</summary><p><strong>'+q+'</strong></p><p>'+help+'</p>'+form('practice-'+i,'<div class="fields">'+field('Your practice answer',area('answer',state.practice[i]?.answer,'required maxlength="4000"'),'',true)+'</div>','Save answer')+'</details>').join(''))+
 card('India role positioning','Connect lending judgment to measurable portfolio decisions.',table(['Target role','Evidence to discuss'],[
 ['Credit-risk analytics','Cohort design, leakage inventory, out-of-time precision–recall, and model monitoring.'],
 ['Credit-risk strategy','Review capacity, cutoffs, exception governance, stress assumptions and policy trade-offs.'],
 ['Commercial underwriting / portfolio risk','Financial statement normalization, DSCR and liquidity review, mitigants, loan structure and overrides.']
 ]));
}
function glossary(){
 return heading('Reference','Risk glossary','Plain-language definitions for the target logic and commercial credit memo.')+
 card('Core terms','',table(['Term','Simple meaning','P07 example'],[
 ['<code>LE</code> (≤)','Less than or equal to. Includes the boundary.','A charge-off date on or before the 36-month anniversary is an event when all eligibility rules pass.'],
 ['<code>GT</code> (&gt;)','Greater than. Excludes the boundary.','A 36-month anniversary after the cutoff means follow-up is still incomplete.'],
 ['PD','Probability of default, or the chance a borrower defaults over a defined period.','The planned model estimates a 36-month charge-off probability. Verify the event and horizon before comparing it with a bank’s PD.'],
 ['LGD','Loss given default, or the share of exposure lost after recoveries if default happens.','An LGD assumption of 40% implies a loss of 40 for every 100 of exposure conditional on default.'],
 ['EAD','Exposure at default, or how much the lender is exposed to when default happens.','A scenario can use a documented proxy if balance-at-default is unavailable.'],
 ['DSCR','Debt service coverage ratio, or how many times cash available covers scheduled principal and interest.','A DSCR of 1.25× means 125 cash units cover 100 in scheduled payments.']
 ]))+
 card('Project references','', '<p><a href="https://data.sba.gov/dataset/7a-504-foia" target="_blank" rel="noreferrer">SBA 7(a) &amp; 504 FOIA files and data dictionary ↗</a></p><p><a href="https://www.bis.org/basel_framework/chapter/CRE/32.htm" target="_blank" rel="noreferrer">Basel credit risk components ↗</a></p><p>Project scope follows the P07 Commercial Credit Underwriting Project Blueprint. LE and GT refer to comparison operators in this workbench.</p>');
}
function logs(){
 const open=openExceptions();
 const checklist=phases.map(([n,t,,, , tasks],i)=>'<details '+(i<2?'open':'')+'><summary>'+n+' · '+t+' '+badge(phaseState(i),complete(i)?'done':i<2?'active':'')+'</summary>'+
 tasks.map((task,j)=>'<label class="checkrow"><input type="checkbox" data-check="'+taskKey(i,j)+'" '+(state.checks[taskKey(i,j)]?'checked':'')+'>'+task+'<small>'+esc(state.checks[taskKey(i,j)]?.evidence??'')+'</small></label>').join('')+'</details>').join('');
 const update=open.length?card('Open exceptions',open.length+' to review',form('resolution-form',
 '<div class="fields">'+field('Exception','<select name="ref">'+open.map(e=>option(e.id,e.title+' · '+time(e.at))).join('')+'</select>')+
 field('Disposition','<select name="status"><option>Resolved</option><option>Under review</option></select>')+
 field('Resolution or review evidence',area('evidence','','required maxlength="3000"'),'',true)+'</div>','Append update')):'';
 return heading('Project records','Decision & exception log','Save rule evidence, track exceptions through resolution, and retain the model recommendation when documenting an override.')+
 card('Phase checklist','Completion requires a source, artifact or short rationale. Each update is recorded in the log.',checklist)+
 card('Add an entry','Use case references in place of borrower names.',form('log-form','<div class="fields">'+
 field('Entry type','<select name="kind" id="record-kind"><option>Decision</option><option>Exception</option><option>Human override</option></select>')+
 field('Phase','<select name="phase">'+phases.map(p=>option(p[0],p[0]+' · '+p[1])).join('')+'</select>')+
 field('Title or case reference',input('title','','text','required maxlength="150"'))+
 field('Analyst or decision authority',input('owner','','text','required maxlength="150"'))+
 '<div id="override-fields" class="wide fields" hidden>'+field('Original recommendation',input('original','','text','maxlength="140"'))+
 field('Final recommendation',input('final','','text','maxlength="140"'))+'</div>'+
 field('Rationale and evidence',area('evidence','','required maxlength="3500"'),'Reference the dataset, rule draft, memo, model or policy version and next action.',true)+'</div>','Append entry'))+update+
 card('Audit trail',state.log.length?state.log.length+' entries saved in this browser.':'',state.log.length?table(['Recorded (IST)','Entry','Reference','Evidence'],
 state.log.map(l=>[time(l.at),badge(l.kind,l.kind==='Exception'?'warn':''),'<strong>'+esc(l.title??l.ref??'')+'</strong><br>'+esc([l.phase,l.owner,l.status].filter(Boolean).join(' · ')),
 '<div class="note">'+esc(l.evidence??'')+'</div>'+(l.original?'<div>'+esc(l.original+' → '+l.final)+'</div>':'')])):empty('No audit trail entries yet.'))+
 card('Audit export & recovery','Export a versioned JSON record with settings, fingerprints, run outputs and evidence. The import replaces the current browser records after confirmation.',
 '<div class="runrow">'+button('export',icon('download')+' Export audit JSON')+field('Restore an audit JSON','<input id="restore-file" type="file" accept=".json,application/json">')+'</div>'+
 '<p class="subtle">Raw loan CSVs and scored rows are held in memory for the session. The export can contain case notes and saved assumptions.</p>');
}
const screens={overview,inventory,target,underwriting,validation,policy,logs,career,glossary};
let lastRoute;
function render(){
 const tab=route(), changed=tab!==lastRoute;
 $('#nav').innerHTML=groups.map(([name,...links])=>'<div class="navgroup"><h2>'+name+'</h2>'+links.map(r=>'<a class="navlink" href="#'+r+'" '+(r===tab?'aria-current="page"':'')+'>'+icon(sections[r][1])+sections[r][0]+'</a>').join('')+'</div>').join('');
 $('#view').innerHTML=(storageWarning?callout('Browser storage is unavailable or could not be read. Export your work before closing.',true):'')+screens[tab]();
 for(const el of document.querySelectorAll('[data-icon]')) el.innerHTML=icon(el.dataset.icon);
 if(changed&&lastRoute){window.scrollTo(0,0);$('#view').focus({preventScroll:true});}
 lastRoute=tab;
 const run=$('#run-status');if(run&&busy) run.textContent='Audit running…';
}
function requireText(value,label){if(!value) throw Error('Enter '+label+'.');return value;}
function download(name,data,type){
 const blob=data instanceof Blob?data:new Blob([data],{type});
 const url=URL.createObjectURL(blob), a=document.createElement('a');
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function exportAudit(){
 const payload={format:'p07-workbench-audit',version:E.VERSION,exportedAt:new Date().toISOString(),state};
 download('p07-audit-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(payload,null,2),'application/json');
 toast('Audit JSON exported.');
}
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const textRecord=(obj,keys)=>plain(obj)&&keys.every(k=>typeof obj[k]==='string');
function validateBackup(s){
 if(!plain(s)||!plain(s.checks)||!plain(s.practice)||!Array.isArray(s.log)||!plain(s.config)) return false;
 const c=s.config;
 if(!textRecord(c,['dateStyle','snapshot','charged','paid','active','excluded','provenance'])||typeof c.earlyPaid!=='boolean') return false;
 if(!Array.isArray(c.encodings)||c.encodings.length!==2||!c.encodings.every(x=>['utf-8','windows-1252'].includes(x))) return false;
 if(![c.maps,c.aliases].every(a=>Array.isArray(a)&&a.length===2&&a.every(o=>plain(o)&&Object.values(o).every(v=>typeof v==='string')))) return false;
 if(!s.log.every(l=>textRecord(l,['id','at','kind'])&&Number.isFinite(Date.parse(l.at)))) return false;
 if(!Object.values(s.checks).every(x=>textRecord(x,['evidence','at'])) || !Object.values(s.practice).every(x=>textRecord(x,['answer','at']))) return false;
 for(const a of [s.audit,s.profile]) if(a && (!plain(a.config)||!Array.isArray(a.config.maps)||a.config.maps.length!==2||!a.config.maps.every(plain)||!Array.isArray(a.shared)||!Array.isArray(a.sources)||a.sources.length!==2||
  !a.sources.every(x=>plain(x)&&Number.isInteger(x.rows)&&Array.isArray(x.columns)&&x.columns.every(z=>textRecord(z,['source','canonical']))&&plain(x.invalidDates)&&plain(x.reasons)&&plain(x.statuses)))) return false;
 if(s.policy&&(!plain(s.policy.inputs)||!Array.isArray(s.policy.results)||!s.policy.results.every(plain))) return false;
 if(s.underwriting&&(!plain(s.underwriting.inputs)||!plain(s.underwriting.results))) return false;
 if(s.reasonCodes&&(!Array.isArray(s.reasonCodes.ranked)||!s.reasonCodes.ranked.every(plain))) return false;
 if(s.evaluation&&(!plain(s.evaluation.inputs)||!plain(s.evaluation.metrics)||!plain(s.evaluation.cohorts)||!Object.values(s.evaluation.cohorts).every(plain)||
 !Array.isArray(s.evaluation.curve)||!s.evaluation.curve.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))) return false;
 return true;
}
async function restore(file){
 if(!file)return;
 if(busy)throw Error('Wait for the current audit to finish.');
 const p=JSON.parse(await file.text());
 if(p.format!=='p07-workbench-audit'||p.version!==E.VERSION||!validateBackup(p.state))throw Error('Choose a compatible P07 audit export.');
 if(!confirm('Replace the current browser workspace with this audit export? Export your current workspace first if you need a copy.'))return;
 state={...initial(),...p.state}; files.fill(null);heads.fill([]);evaluationRows=null;evaluationCurve=null;save();render();toast('Audit workspace restored.');
}
function aliasMap(text) {
 const result=Object.create(null);
 for(const line of text.split('\n').map(t=>t.trim()).filter(Boolean)){
  const cut=line.indexOf('=');
  const source=line.slice(0,cut).trim(), canonical=line.slice(cut+1).trim();
  if(cut<1||!source||!/^[a-z][a-z0-9_]*$/.test(canonical)||Object.hasOwn(result,source))
   throw Error('Use a unique source header = canonical_name on each alias line.');
  result[source]=canonical;
 }
 return result;
}
function captureMapping(){
 if(route()!=='inventory')return;
 const root=$('#inventory-form');
 for(let i=0;i<2;i++) if(heads[i].length) {
  for(const role of E.roles)state.config.maps[i][role]=$('[name="m'+i+'_'+role+'"]',root).value;
  state.config.aliases[i]=aliasMap($('[name="alias'+i+'"]',root).value);
 }
 state.config.dateStyle=$('#dateStyle').value;
 save();
}
async function loadSource(i,file){
 if(!file)return;
 if(busy) throw Error('Wait for the current audit to finish.');
 const sourceHeaders=await E.header(file,state.config.encodings[i]);
 files[i]=file; heads[i]=sourceHeaders;
 const previous=state.config.maps[i];
 state.config.maps[i]=Object.fromEntries(E.roles.map(role=>[role,
  Object.hasOwn(previous,role)&&(!previous[role]||sourceHeaders.includes(previous[role]))?previous[role]:E.guess(sourceHeaders,role)
 ]));
 save();
 if(route()==='inventory')render();
 toast(slot[i]+' header loaded.');
}
async function runAudit(target,emitFlags){
 if(busy)throw Error('An audit is already running.');
 if(files.some(f=>!f))throw Error('Attach both source CSVs in Data inventory.');
 const config=JSON.parse(JSON.stringify(state.config));
 const chunks=['source_slot,source_record,approval_date,anchor_date,loan_status,model_eligible,target_36m,reason\n'];
 busy=true;
 const trigger=route()==='target'?$('#target-form button[type=submit]'):$('[data-action=profile]');
 if(trigger)trigger.disabled=true;
 const notify=text=>{const el=$('#run-status');if(el)el.textContent=text;};
 notify('Checking file fingerprints and headers…');
 try {
  const audit=await E.audit([...files],[...heads],config,target,(i,n,stage)=>notify(slot[i]+' · '+(stage??'Scanning records')+' · '+num(n)),target&&emitFlags?chunk=>chunks.push(chunk):null);
  if(target)state.audit=audit;else state.profile=audit;
  addLog({kind:'Audit run',phase:target?'Phase 2':'Phase 1',title:target?'36-month target audit':'Source profile',evidence:audit.sources.map(s=>s.name+' · '+num(s.rows)+' rows · SHA-256 '+(s.sha256??'unavailable')).join('\n')+
   (target?'\n'+JSON.stringify(audit.config)+'\nEligibility: '+num(sum(audit.sources,'eligible'))+' total, '+num(sum(audit.sources,'positives'))+' events, '+num(sum(audit.sources,'negatives'))+' non-events.':'')});
  save();
  if(target&&emitFlags)download('p07-target_36m-flags.csv',new Blob(chunks,{type:'text/csv'}));
  toast(target?'Phase 2 audit saved.':'Phase 1 profile saved.');
 }finally{busy=false;if(trigger)trigger.disabled=false;notify('');}
 render();
}
async function runEvaluation(fd){
 const v=values(fd,['val','test','cutoff','cohort','threshold','source']);
 requireText(v.source,'model run provenance');
 const [validationDate,testDate,cutoff]=['val','test','cutoff'].map(k=>E.parseDate(v[k]));
 if(!(validationDate<testDate&&testDate<=cutoff))throw Error('Require validation start < test start ≤ observation cutoff.');
 const upload=fd.get('scores'), paste=from(fd,'paste');
 if(!upload?.size&&!paste)throw Error('Select or paste a scored CSV.');
 if(upload?.size&&paste)throw Error('Choose either a file or pasted CSV for this run.');
 const source=upload?.size?upload:new Blob([paste],{type:'text/csv'});
 const cohorts={train:{rows:0,positive:0},validation:{rows:0,positive:0},test:{rows:0,positive:0}};
 let total=0,invalid=0,purged=0,header=null;
 const selected=[];
 for await(const row of E.csv(source)){
  if(!header){
   const headers=row.map(x=>x.trim());
   header=['approval_date','anchor_date','target_36m','score'].map(x=>headers.indexOf(x));
   if(header.some(x=>x<0)||new Set(headers).size!==headers.length)throw Error('Use unique headers including approval_date, anchor_date, target_36m and score.');
   header.push(headers.length);
   continue;
  }
  total++;
  if(total%16000===0)await new Promise(resolve=>setTimeout(resolve,0));
  const [approval,anchor,label,prediction]=header.slice(0,4).map(i=>row[i]?.trim()??'');
  const a=E.parseDate(approval),b=E.parseDate(anchor),score=Number(prediction);
  if(row.length!==header[4]||!Number.isFinite(a)||!Number.isFinite(b)||a>b||a>cutoff||
    !['0','1'].includes(label)||E.blank(prediction)||!Number.isFinite(score)||score<0||score>1){invalid++;continue;}
  const cohort=a<validationDate?'train':a<testDate?'validation':'test';
  const observable=cohort==='train'?validationDate:cohort==='validation'?testDate:cutoff;
  if(E.addMonths(b,36)>observable){purged++;continue;}
  cohorts[cohort].rows++;cohorts[cohort].positive+=Number(label);
  if(cohort===v.cohort)selected.push({score,label:Number(label)});
 }
 if(!total)throw Error('The scored CSV contains no data rows.');
 const pr=E.precisionRecall(selected);
 evaluationRows=selected;
 const stepped=pr.points.flatMap(([r,p],i)=>i?[[pr.points[i-1][0],p],[r,p]]:[[r,p]]);
 const stride=Math.max(1,Math.ceil(stepped.length/1200));
 evaluationCurve=stepped.filter((_,i)=>i%stride===0||i===stepped.length-1);
 const sourceHash=await E.fingerprint(source);
 state.evaluation={at:new Date().toISOString(),inputs:v,sourceName:upload?.size?upload.name:'Pasted CSV',sha256:sourceHash,total,invalid,purged,cohorts,
  thresholdRuns:[{threshold:Number(v.threshold),at:new Date().toISOString()}],metrics:E.metrics(selected,Number(v.threshold)/100),ap:pr.ap,curve:evaluationCurve};
 addLog({kind:'Evaluation',phase:'Phase 4–5',title:v.source,evidence:'Scored input SHA-256 '+(sourceHash??'unavailable')+' · '+v.cohort+' · '+num(selected.length)+' eligible rows · Average precision '+pct(pr.ap)});
}
function processUnderwriting(fd){
 const v=values(fd,['caseId','period','currency','memo',...financeFields.map(([k])=>k)]);
 requireText(v.caseId,'a case reference');requireText(v.memo,'analyst rationale');
 const n=Object.fromEntries(financeFields.map(([k])=>[k,value(v[k])]));
 const results={dscr:ratio(n.cfads,n.service),leverage:ratio(n.debt,n.ebitda),current:ratio(n.assets,n.liabilities),
  margin:ratio(n.ebitda,n.revenue),coverage:ratio(n.collateral,n.limit)};
 state.underwriting={at:new Date().toISOString(),inputs:v,results};
 addLog({kind:'Underwriting assessment',title:v.caseId,evidence:v.period+' · '+v.currency+'\n'+v.memo+'\nInputs '+JSON.stringify(n)+'\nRatios '+JSON.stringify(results)});
}
function rankShap(fd){
 const v=values(fd,['source','scale','lines']);
 requireText(v.source,'a model explanation reference');requireText(v.scale,'the explained output scale');
 const ranked=v.lines.split('\n').map(x=>x.trim()).filter(Boolean).map(line=>{
  const [feature,raw,reason='',...extra]=line.split('|').map(x=>x.trim());
  if(!feature||!raw||!Number.isFinite(Number(raw))||extra.length)throw Error('Each line needs a feature and numeric SHAP value, with optional reason text.');
  return {feature,shap:Number(raw),reason};
 });
 if(!ranked.length||new Set(ranked.map(r=>r.feature)).size!==ranked.length)throw Error('Enter one contribution per unique feature.');
 ranked.sort((a,b)=>Math.abs(b.shap)-Math.abs(a.shap));
 state.reasonCodes={...v,ranked,at:new Date().toISOString()};
 addLog({kind:'Explanation artifact',phase:'Phase 6–8',title:v.source,evidence:'Scale: '+v.scale+'\n'+v.lines});
}
function simulate(fd){
 const v=values(fd,['caseId','prob','lgd','ead','currency','bands','approve','decline','stressProb','stressLgd','stressEad','evidence']);
 requireText(v.caseId,'a case reference');requireText(v.evidence,'assumptions and rationale');
 const b=v.bands.split(/[,/]/).map(x=>x.trim());
 const bands=b.map(Number);
 if(b.length!==4||b.some(x=>!x)||bands.some((x,i)=>!Number.isFinite(x)||x<0||x>100||(i&&x<=bands[i-1])))
  throw Error('Enter four strictly increasing A–D cutoffs between 0 and 100.');
 const approve=Number(v.approve),decline=Number(v.decline);
 if(approve>=decline)throw Error('The approve cutoff must be below the decline cutoff.');
 const bounded=x=>Math.max(0,Math.min(100,x));
 const evaluate=(name,prob,lgd,ead)=>{
  const band=bands.findIndex(x=>prob<=x);
  const loss=prob*lgd*ead/10000;
  if(!Number.isFinite(ead)||!Number.isFinite(loss))throw Error('Use a smaller exposure or multiplier.');
  return {name,prob:prob/100,lgd:lgd/100,ead,grade:band<0?'E':'ABCD'[band],
   action:prob<=approve?'Approve':prob>=decline?'Decline':'Manual review',loss};
 };
 const results=[evaluate('Base',Number(v.prob),Number(v.lgd),Number(v.ead)),
  evaluate('Stress',bounded(Number(v.prob)*Number(v.stressProb)),bounded(Number(v.lgd)+Number(v.stressLgd)),Number(v.ead)*Number(v.stressEad))];
 state.policy={at:new Date().toISOString(),inputs:v,results};
 addLog({kind:'Policy sandbox',phase:'Phase 6–8',title:v.caseId,evidence:v.evidence+'\n'+JSON.stringify({inputs:v,results})});
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');
 if(!el)return;
 try{
  switch(el.dataset.action){
   case 'export':exportAudit();break;
   case 'profile':captureMapping();await runAudit(false,false);break;
   case 'threshold':{
    if(!evaluationRows)throw Error('Load the scored cohort first.');
    const raw=$('[name=preview-threshold]').value;
    const t=Number(raw);
    if(!raw||!Number.isFinite(t)||t<0||t>100)throw Error('Enter a threshold from 0 to 100.');
    const s=state.evaluation;
    s.inputs.threshold=raw;
    s.metrics=E.metrics(evaluationRows,t/100);
    s.thresholdRuns.push({threshold:t,at:new Date().toISOString()});
    save();render();break;
   }
   case 'copy-resume':
    if(navigator.clipboard){await navigator.clipboard.writeText(resumeDraft);toast('Resume wording copied.');}
    else download('p07-resume-wording.txt',resumeDraft,'text/plain');
    break;
  }
 }catch(err){
  const status=$('#run-status');
  if(el.dataset.action==='profile'&&status){status.textContent=err.message;status.className='error';}
  toast(err.message);
 }
});
document.addEventListener('change',async e=>{
 const t=e.target;
 try{
  if(t.matches('[data-file]')){
   captureMapping();
   await loadSource(Number(t.dataset.file),t.files[0]);
  }else if(t.matches('[data-encoding]')){
   if(busy){render();throw Error('Wait for the current audit to finish.');}
   captureMapping();
   const i=Number(t.dataset.encoding);
   const previous=state.config.encodings[i];
   state.config.encodings[i]=t.value;
   try {if(files[i])await loadSource(i,files[i]);else save();}
   catch(err){state.config.encodings[i]=previous;render();throw err;}
  }else if(t.matches('#inventory-form select,#inventory-form textarea,#dateStyle')){
   captureMapping();
  }else if(t.matches('[data-check]')){
   const id=t.dataset.check, [i,j]=id.split('-').map(Number);
   const evidence=prompt(t.checked?'Enter the source or completion evidence for this checklist item.':'Enter the reason for reopening this checklist item.')?.trim();
   if(!evidence){t.checked=!t.checked;return;}
   if(t.checked)state.checks[id]={evidence,at:new Date().toISOString()};
   else delete state.checks[id];
   addLog({kind:t.checked?'Checklist verified':'Checklist reopened',phase:phases[i][0],title:phases[i][5][j],evidence});
   save();render();
  }else if(t.id==='record-kind'){
   const on=t.value==='Human override', fields=$('#override-fields');
   fields.hidden=!on;
   for(const input of fields.querySelectorAll('input'))input.required=on;
  }else if(t.id==='restore-file'){
   await restore(t.files[0]);
   t.value='';
  }
 }catch(err){toast(err.message);}
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!f.matches('main form'))return;
 e.preventDefault();
 const fd=new FormData(f), error=$('[data-error]',f), submit=$('[type=submit]',f);
 error.textContent='';
 submit.disabled=true;
 try{
  const id=f.id;
  if(id==='target-form'){
   if(busy)throw Error('An audit is already running.');
   Object.assign(state.config,values(fd,['snapshot','charged','paid','active','excluded','provenance']),{earlyPaid:fd.get('earlyPaid')==='yes'});
   save();await runAudit(true,fd.has('flags'));return;
  }
  if(id==='underwriting-form')processUnderwriting(fd);
  if(id==='evaluation-form')await runEvaluation(fd);
  if(id==='shap-form')rankShap(fd);
  if(id==='policy-form')simulate(fd);
  if(id==='log-form'){
   const data=values(fd,['kind','phase','title','owner','original','final','evidence']);
   [ ['title','a title'],['owner','an analyst or authority'],['evidence','rationale and evidence'] ].forEach(([k,l])=>requireText(data[k],l));
   if(data.kind==='Human override'){
    requireText(data.original,'the original recommendation');requireText(data.final,'the final recommendation');
   }else{delete data.original;delete data.final;}
   addLog(data);
  }
  if(id==='resolution-form'){
   const data=values(fd,['ref','status','evidence']), item=openExceptions().find(x=>x.id===data.ref);
   if(!item)throw Error('Select an open exception.');
   requireText(data.evidence,'review evidence');
   addLog({kind:'Exception update',...data,title:item.title,phase:item.phase});
  }
  if(id.startsWith('practice-')){
   const i=Number(id.split('-')[1]);
   state.practice[i]={answer:requireText(from(fd,'answer'),'your practice answer'),at:new Date().toISOString()};
  }
  save();render();
  if(id.startsWith('practice-'))$('#'+id).closest('details').open=true;
  toast('Saved to this workspace.');
 }catch(err){error.textContent=err.message;toast(err.message);}
 finally{submit.disabled=false;}
});
window.addEventListener('hashchange',render);
render();
