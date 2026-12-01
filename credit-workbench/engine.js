/* The same deterministic analysis functions run in the browser and in the local checks. */
globalThis.P07 = (() => {
  const VERSION = '1.0.0';
  const roles = ['id','approval','anchor','charge','paid','status'];
  const blanks = new Set(['','na','n/a','null','nan']);
  const blank = x => blanks.has(String(x ?? '').trim().toLowerCase());
  const norm = x => String(x ?? '').trim().toUpperCase();
  const key = x => String(x).toLowerCase().replace(/[^a-z0-9]/g,'');
  const inc = (map, k) => map[k] = (map[k] ?? 0) + 1;
  const dict = () => Object.create(null);

  async function* csv(file, encoding = 'utf-8') {
    const reader = file.stream().getReader();
    const decoder = new TextDecoder(encoding, {fatal:true});
    let cells = [], cell = '', quoted = false, closed = false, skipLF = false;
    try {
      for (;;) {
        const {done,value} = await reader.read();
        const chunk = decoder.decode(value, {stream:!done});
        for (const c of chunk) {
          if (skipLF) { skipLF = false; if (c === '\n') continue; }
          if (quoted) {
            if (c === '"') { quoted = false; closed = true; } else cell += c;
            continue;
          }
          if (closed && c === '"') { cell += c; quoted = true; closed = false; continue; }
          if (c === ',') { cells.push(cell); cell = ''; closed = false; continue; }
          if (c === '\r' || c === '\n') {
            cells.push(cell);
            if (cells.length > 1 || cells[0].trim()) yield cells;
            cells = []; cell = ''; closed = false; skipLF = c === '\r'; continue;
          }
          if (closed) throw Error('Unexpected character after a quoted CSV field.');
          if (c === '"') {
            if (cell !== '') throw Error('Unexpected quote inside an unquoted CSV field.');
            quoted = true;
          } else cell += c;
        }
        if (done) break;
      }
      if (quoted) throw Error('Unclosed quoted field at end of CSV.');
      if (cells.length || cell.trim() || closed) yield [...cells,cell];
    } finally { await reader.cancel(); reader.releaseLock(); }
  }

  async function header(file, encoding) {
    for await (const cells of csv(file,encoding)) {
      const fields = cells.map(s=>s.trim());
      if (fields.some(x=>!x) || new Set(fields).size !== fields.length) throw Error('Blank or duplicate headers. Correct the source CSV before continuing.');
      return fields;
    }
    throw Error('The CSV is empty.');
  }

  function parseDate(raw, style = 'ISO') {
    if (blank(raw)) return null;
    const x = String(raw).trim();
    const iso = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(x);
    const us = style === 'US' && /^([0-9]{1,2})[/-]([0-9]{1,2})[/-]([0-9]{4})$/.exec(x);
    if (!iso && !us) return NaN;
    const [year, month, day] = iso ? iso.slice(1).map(Number) : [us[3],us[1],us[2]].map(Number);
    const dt = new Date(Date.UTC(year,month-1,day));
    return dt.getUTCFullYear()===year && dt.getUTCMonth()===month-1 && dt.getUTCDate()===day ? dt.getTime() : NaN;
  }
  function addMonths(time, n) {
    const d = new Date(time);
    const year = d.getUTCFullYear(), month = d.getUTCMonth() + n;
    return Date.UTC(year,month,Math.min(d.getUTCDate(), new Date(Date.UTC(year,month+1,0)).getUTCDate()));
  }
  const iso = time => new Date(time).toISOString().slice(0,10);
  const codes = value => String(value ?? '').split(/[,\n]/).map(norm).filter(Boolean);
  const aliases = {
    id:['loanid','loanidnumber','loanidentifier','loannumber'],
    approval:['approvaldate'],anchor:['firstdisbursementdate','disbursementdate'],
    charge:['chargeoffdate'],paid:['paidinfulldate','paidfulldate'],status:['loanstatus','status']
  };
  const guess = (head, role) => head.find(x => aliases[role].includes(key(x))) ?? '';

  function classify(row, config, groups = ['charged','paid','active','excluded'].map(k=>codes(config[k]))) {
    const d = Object.fromEntries(['approval','anchor','charge','paid'].map(k=>[k,parseDate(row[k],config.dateStyle)]));
    const status = norm(row.status);
    const [charge, paid, active, excluded] = groups;
    if (Object.values(d).some(Number.isNaN)) return [false,null,'invalid_date'];
    if (Object.values(d).some(v=>v!==null && v>config.cutoff)) return [false,null,'date_after_cutoff'];
    if (d.approval === null) return [false,null,'missing_approval_date'];
    if (excluded.includes(status)) return [false,null,'excluded_status'];
    if (![...charge,...paid,...active].includes(status)) return [false,null,'unmapped_status'];
    if (d.anchor === null) return [false,null,'missing_anchor_date'];
    if (d.anchor < d.approval || (d.charge !== null && d.charge < d.anchor) ||
        (d.paid !== null && d.paid < d.anchor)) return [false,null,'date_order_conflict'];
    if (charge.includes(status) !== (d.charge !== null) || paid.includes(status) !== (d.paid !== null))
      return [false,null,'status_date_conflict'];
    const horizon = addMonths(d.anchor,36);
    if (horizon > config.cutoff) return [false,null,'immature_36m'];
    if (d.charge !== null && d.charge <= horizon) return [true,1,'charge_off_within_36m'];
    if (d.charge !== null) return [true,0,'charge_off_after_36m'];
    if (d.paid !== null && d.paid <= horizon && !config.earlyPaid) return [false,null,'early_payoff_review'];
    if (d.paid !== null && d.paid <= horizon) return [true,0,'early_payoff_non_event'];
    return [true,0,'observed_without_event_36m'];
  }

  function canonical(fields,mapping,overrides) {
    const reserved = new Set(Object.values(mapping).filter(Boolean));
    const manual = new Map(Object.entries(overrides || {}));
    const head = fields.map(name=> {
      const assigned = roles.filter(role=>mapping[role] === name);
      const mapped = assigned.includes('approval') ? 'approval_date' : ({id:'loan_id',anchor:'anchor_date',charge:'charge_off_date',paid:'paid_in_full_date',status:'loan_status'})[assigned[0]];
      return reserved.has(name) ? mapped : manual.get(name) ?? key(name);
    });
    if (head.some(x=>!x) || new Set(head).size !== head.length) throw Error('Harmonized names collide. Set explicit aliases in Data inventory.');
    if ([...manual.keys()].some(x=>!fields.includes(x) || reserved.has(x))) throw Error('An alias references a missing or reserved source column.');
    return head;
  }

  function validateConfig(config, heads, target) {
    if (target) {
      config.cutoff = parseDate(config.snapshot);
      if (!Number.isFinite(config.cutoff)) throw Error('Enter the observation cutoff verified for both input files.');
      if (!config.provenance?.trim()) throw Error('Record the cutoff, anchor and dictionary evidence for this rule draft.');
      const groups = ['charged','paid','active','excluded'].map(k=>codes(config[k]));
      if (groups.slice(0,3).some(g=>!g.length)) throw Error('Enter confirmed charge-off, paid-in-full and active status values.');
      const flat = groups.flat();
      if (new Set(flat).size !== flat.length) throw Error('Status codes must appear only once across the groups.');
    }
    return heads.map((head,i)=>{
      const map = config.maps[i];
      for (const role of roles) {
        if ((map[role] && !head.includes(map[role])) || (target && role!=='id' && !map[role]))
          throw Error('Review the column mappings for dataset '+(i+1)+'.');
      }
      const selected = roles.filter(role=>map[role]);
      if (new Set(selected.map(role=>map[role])).size !== selected.length && selected.some(a=>
        selected.some(b=>a!==b && map[a]===map[b] && !(['anchor','approval'].includes(a)&&['anchor','approval'].includes(b)))))
        throw Error('A source field can be reused only for the approval and anchor roles.');
      return canonical(head,map,config.aliases[i]);
    });
  }

  function csvCell(value) {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+@-]/.test(text) ? "'"+text : text;
    return '"'+safe.replaceAll('"','""')+'"';
  }
  async function fingerprint(file) {
    if (!globalThis.crypto?.subtle) return null;
    const bytes = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
  }

  async function audit(files,heads,config,target,onProgress=()=>{},emit=null) {
    const columns = validateConfig(config,heads,target);
    const shared = columns[0].filter(c=>columns[1].includes(c)).sort();
    const sources = [], cohorts = dict(), joinedStatuses = dict();
    const seen = new Set(), repeated = new Set();
    const groups = ['charged','paid','active','excluded'].map(k=>codes(config[k]));
    if (target) {
      for (const [i,file] of files.entries()) {
        const idIndex = heads[i].indexOf(config.maps[i].id);
        if (idIndex < 0) continue;
        let record = -1;
        for await (const cells of csv(file,config.encodings[i])) {
          if (++record === 0) continue;
          const id = cells[idIndex]?.trim();
          if (cells.length === heads[i].length && !blank(id)) {
            if (seen.has(id)) repeated.add(id); else seen.add(id);
          }
          if (record % 32000 === 0) {
            onProgress(i,record,'Checking IDs');
            await new Promise(resolve=>setTimeout(resolve,0));
          }
        }
      }
      seen.clear();
    }
    const within = new Set();
    for (const [i,file] of files.entries()) {
      const head = heads[i], mapping = config.maps[i];
      const at = Object.fromEntries(roles.map(r=>[r,head.indexOf(mapping[r])]));
      const summary = {
        slot:i, name:file.name, bytes:file.size, sha256:await fingerprint(file),
        rows:0, malformed:0, missing:head.map(()=>0), invalidDates:dict(),
        statuses:dict(), reasons:dict(), eligible:0, positives:0, negatives:0,
        duplicateIdsWithin:0, duplicateIdsAcross:0, missingId:0,
        minApproval:null, maxApproval:null, approvalYears:dict(),
        columns:head.map((name,j)=>({source:name,canonical:columns[i][j],shared:shared.includes(columns[i][j])}))
      };
      if (i===1 && summary.sha256 && summary.sha256===sources[0].sha256)
        throw Error('Both slots point to identical file contents. Choose the two separate sources.');
      let isHeader = true, buffer = [];
      for await (const cells of csv(file,config.encodings[i])) {
        if (isHeader) { isHeader = false; continue; }
        const n = ++summary.rows;
        if (cells.length !== head.length) {
          summary.malformed++;
          inc(summary.reasons,'malformed_row');
          if (emit) buffer.push([i+1,n,'','','','0','','malformed_row'].join(',')+'\n');
        } else {
          for (let j=0;j<head.length;j++) if (blank(cells[j])) summary.missing[j]++;
          const row = Object.fromEntries(roles.map(r=>[r,cells[at[r]]]));
          const status = norm(row.status) || '(missing)';
          if (at.status >= 0) { inc(summary.statuses,status); inc(joinedStatuses,status); }
          for (const role of ['approval','anchor','charge','paid']) {
            if (Number.isNaN(parseDate(row[role],config.dateStyle))) inc(summary.invalidDates,role);
          }
          const approved = parseDate(row.approval,config.dateStyle);
          if (Number.isFinite(approved)) {
            const dated = iso(approved);
            if (!summary.minApproval || dated < summary.minApproval) summary.minApproval = dated;
            if (!summary.maxApproval || dated > summary.maxApproval) summary.maxApproval = dated;
            inc(summary.approvalYears,dated.slice(0,4));
          }
          let duplicate = false;
          if (at.id >= 0) {
            if (blank(row.id)) summary.missingId++;
            else {
              const id = row.id.trim();
              if (within.has(id)) summary.duplicateIdsWithin++;
              else if (i===1 && seen.has(id)) summary.duplicateIdsAcross++;
              duplicate = repeated.has(id);
              within.add(id);
            }
          }
          if (target) {
            let [eligible,label,reason] = classify(row,config,groups);
            if (at.id>=0 && blank(row.id)) [eligible,label,reason] = [false,null,'missing_loan_id'];
            if (duplicate) [eligible,label,reason] = [false,null,'repeated_loan_id'];
            inc(summary.reasons,reason);
            if (eligible) {
              summary.eligible++;
              if (label===1) summary.positives++; else summary.negatives++;
              const year = iso(approved).slice(0,4);
              const count = cohorts[year] ??= {eligible:0, positive:0,negative:0};
              count.eligible++;
              if (label===1) count.positive++; else count.negative++;
            }
            if (emit) {
              const anchor = parseDate(row.anchor,config.dateStyle);
              buffer.push([i+1,n,Number.isFinite(approved)?iso(approved):'',Number.isFinite(anchor)?iso(anchor):'',csvCell(status),Number(eligible),label??'',reason].join(',')+'\n');
            }
          }
        }
        if (n%16000===0) {
          if (emit && buffer.length) { emit(buffer.join('')); buffer = []; }
          onProgress(i,n);
          await new Promise(resolve=>setTimeout(resolve,0));
        }
      }
      if (emit && buffer.length) emit(buffer.join(''));
      if (i===0 && config.maps[1].id) for (const id of within) seen.add(id);
      within.clear();
      for (const [j,col] of summary.columns.entries()) col.missing = summary.missing[j];
      delete summary.missing;
      sources.push(summary);
    }
    return {version:VERSION, runAt:new Date().toISOString(),target,config,shared,sources,cohorts,statuses:joinedStatuses};
  }

  function metrics(rows, threshold) {
    const m = {tp:0,fp:0,tn:0,fn:0};
    for (const r of rows) {
      if (r.score>=threshold) m[r.label===1?'tp':'fp']++;
      else m[r.label===1?'fn':'tn']++;
    }
    const ratio = (x,y)=>y ? x/y : null;
    return {...m,precision:ratio(m.tp,m.tp+m.fp),recall:ratio(m.tp,m.tp+m.fn),
      prevalence:ratio(m.tp+m.fn,rows.length)};
  }

  function precisionRecall(rows) {
    const nPos = rows.filter(r=>r.label===1).length;
    if (!nPos) return {points:[],ap:null};
    const sorted = [...rows].sort((a,b)=>b.score-a.score);
    const points = [[0,1]];
    let tp=0,fp=0,ap=0,last=0;
    for (let i=0;i<sorted.length;) {
      const threshold=sorted[i].score;
      do { if (sorted[i].label===1) tp++; else fp++; i++; } while (i<sorted.length && sorted[i].score===threshold);
      const recall=tp/nPos,precision=tp/(tp+fp);
      ap+=(recall-last)*precision;
      points.push([recall,precision]);
      last=recall;
    }
    return {points,ap};
  }
  return {VERSION,roles,blank,norm,key,csv,header,parseDate,addMonths,iso,codes,guess,classify,audit,fingerprint,metrics,precisionRecall};
})();
