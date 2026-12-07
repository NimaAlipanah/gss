const MON = "http://127.0.0.1:4023";
const INSTANCE = "0436b135-7bae-4cf3-920d-866784ea3390";
const r = await fetch(`${MON}/api/v1/flow-monitor/instances/${INSTANCE}`);
const j = await r.json();
console.log("monitor status:", r.status);
console.log(JSON.stringify(j, null, 2).slice(0, 4000));
