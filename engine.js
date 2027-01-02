// CSV state machine supports quoted fields, doubled quotes, CRLF and embedded newlines.
function parseCSV(input) {
  const text = input.replace(/^\uFEFF/,'');
  let row = [], field = '', quoted = false, closed = false, headers;
  const records = [];
  const invalid = msg => {throw new Error(`Record ${records.length+2}: ${msg}`)};
  function endField() {
    row.push(field);
    field = '';
    closed = false;
    if (row.length > 100) throw new Error('Use at most 100 columns.');
  }
  function endRow() {
    if (!row.length && !field && !closed) return;
    endField();
    if (!headers) {
      headers = row;
      if (new Set(headers).size !== headers.length ||
          !['user','result','time'].every(key => headers.includes(key))) {
        throw new Error('Use unique headers including time, user and result.');
      }
    } else {
      if (row.length !== headers.length) invalid('incorrect column count.');
      const user = row[headers.indexOf('user')].trim();
      const result = row[headers.indexOf('result')];
      const time = utc(row[headers.indexOf('time')]);
      if (!user || user.length>128 || /[\x00-\x1f]/.test(user)) invalid('use a single-line account name of 1–128 characters.');
      if (result!=='failure' && result!=='success') invalid('expected success or failure.');
      if (!time) invalid('expected an ISO timestamp with seconds and Z or ±HH:MM.');
      records.push({time,user,result});
      if (records.length>5000) throw new Error('Use at most 5,000 events.');
    }
    row = [];
  }
  for (let i=0; i<text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch!=='"') field+=ch;
      else if (text[i+1]==='"') {field+='"'; i++}
      else {quoted=false; closed=true}
    } else if (ch===',') endField();
    else if (ch==='\r' || ch==='\n') {
      endRow();
      if (ch==='\r' && text[i+1]==='\n') i++;
    } else if (closed) invalid('unexpected character after closing quote.');
    else if (ch==='"') {
      if (field) invalid('unexpected quote.');
      quoted = true;
    } else field+=ch;
  }
  if (quoted) invalid('unterminated quote.');
  endRow();
  if (!records.length) throw new Error('No login events found.');
  if (new Set(records.map(e=>e.user)).size>500) throw new Error('Use at most 500 accounts.');
  return records.sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
}

function utc(value) {
  const match = /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!match || value.startsWith('0000') || !Number.isFinite(Date.parse(value))) return null;
  if (new Date(match[1]).toISOString().slice(0,10)!==match[1]) return null;
  const stamp = new Date(value);
  if (stamp.getUTCFullYear()<1 || stamp.getUTCFullYear()>9999) return null;
  return stamp.toISOString().replace('.000Z','Z').replace(/(\.\d{3})Z/,'$1000Z').replace('Z','+00:00');
}

// Keep event indices separate from the portable report, including for tied timestamps.
function analyze(events,limit,minutes) {
  const queues = new Map(), active = new Map(), cases = [];
  events.forEach(({time,user,result},index)=>{
    if (!queues.has(user)) queues.set(user,[]);
    const queue = queues.get(user);
    while (queue.length && Date.parse(time)-Date.parse(events[queue[0]].time)>minutes*60000) queue.shift();
    if (queue.length<limit) active.delete(user);
    if (result==='success') {
      if (active.has(user)) {
        const entry=active.get(user);
        entry.indices.push(index);
        Object.assign(entry.alert,{priority:'high',successful_login:time});
        active.delete(user);
      }
      queue.length=0;
    } else {
      queue.push(index);
      if (queue.length===limit) {
        const alert={user,opened:time,priority:'review',failure_times:queue.map(i=>events[i].time)};
        const entry={alert,indices:[...queue],key:[limit,minutes,index].join('/')};
        active.set(user,entry);
        cases.push(entry);
      } else if (queue.length>limit) {
        const entry=active.get(user);
        entry.alert.failure_times.push(time);
        entry.indices.push(index);
      }
    }
  });
  return cases.sort((a,b)=>Number(a.alert.priority!=='high')-Number(b.alert.priority!=='high'));
}
