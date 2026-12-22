import { createTrack, TRACKS } from '../public/js/track.js';
for (const id in TRACKS) { const t0=Date.now(), t = createTrack(id), c = {}; let min=1e9, mi;
 for (const p of t.pts) for (const s of [-1,1]) c[p.side[s]]=(c[p.side[s]]||0)+1;
 for (let i=0;i<t.n;i+=3) for (let j=i+60;j<t.n;j+=3){const d=Math.hypot(t.pts[i].x-t.pts[j].x,t.pts[i].z-t.pts[j].z); if(d<min){min=d;mi=[i,j,(t.pts[i].y-t.pts[j].y).toFixed(1)]}}
 const e=t.pts[t.n-1]; console.log(id,'len',t.length,'drop',t.drop|0,'grid',t.grid.nx,t.grid.nz,c,'minLegDist',min.toFixed(1),mi,'end',e.x|0,e.z|0,(e.th*57.3)|0,'ms',Date.now()-t0);}
