"""Synthetic stress test of the graph renderer at the maximum node limit (1,500 nodes, ~4,500 edges). Not real data: it measures the layout and rendering cost.
Usage: graph_stress.py http://127.0.0.1:8790"""
import sys, time
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8790").rstrip("/")
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome"); pg=b.new_page(viewport={"width":1440,"height":900})
    pg.goto(BASE+"/graph?paper=13526&cap=1500"); pg.wait_for_function("() => window.__cy && window.__cy.nodes().length>10",timeout=60000)
    r=pg.evaluate("""async (N)=>{const c=window.__cy; c.elements().remove(); const nodes=[],edges=[]; let s=12345; const rnd=()=>{s=(s*1664525+1013904223)>>>0; return s/4294967296};
      for(let i=0;i<N;i++) nodes.push({group:'nodes',data:{id:'s'+i,kind:'paper',label:'Synthetic '+i,year:2000+Math.floor(rnd()*25),size:8+rnd()*30,disc:i%13}});
      for(let i=0;i<N*3;i++){const a=Math.floor(Math.pow(rnd(),2)*N),b=Math.floor(rnd()*N); if(a!==b) edges.push({group:'edges',data:{id:'e'+i,source:'s'+a,target:'s'+b,kind:'cites'}})}
      const t0=performance.now(); c.add(nodes); c.add(edges); const tAdd=performance.now()-t0;
      const t1=performance.now(); const l=c.layout({name:'fcose',quality:'draft',animate:false,randomize:true}); const done=new Promise(r=>l.one('layoutstop',r)); l.run(); await done; const tLay=performance.now()-t1;
      c.fit();
      return {nodes:c.nodes().length,edges:c.edges().length,addMs:Math.round(tAdd),layoutMs:Math.round(tLay),fit:true}}""",1500)
    pg.mouse.move(720,450)
    fps=pg.evaluate("""() => new Promise(res=>{let f=0;const t0=performance.now();const tick=()=>{f++; if(performance.now()-t0<2000) requestAnimationFrame(tick); else res(f/2)}; window.__fp=1; requestAnimationFrame(tick)})""") if False else None
    import threading
    res={}
    def meas(): res['fps']=pg.evaluate("() => new Promise(r=>{let f=0;const t0=performance.now();const tick=()=>{f++; if(performance.now()-t0<2500) requestAnimationFrame(tick); else r(f/2.5)}; requestAnimationFrame(tick)})")
    # wheel zoom in and out while measuring
    pg.evaluate("() => { window.__f=0; const t0=performance.now(); const tick=()=>{window.__f++; if(performance.now()-t0<2500) requestAnimationFrame(tick); else window.__fps=window.__f/2.5}; requestAnimationFrame(tick) }")
    for i in range(12):
        pg.mouse.wheel(0,-120 if i%2==0 else 120); pg.wait_for_timeout(180)
    pg.wait_for_timeout(500); r['fps_wheel']=pg.evaluate("() => window.__fps")
    print(r); b.close()
    ok = r["nodes"] == 1500 and r["layoutMs"] < 8000 and r["fps_wheel"] >= 10
    print("graph stress:", "PASS" if ok else "FAIL"); sys.exit(0 if ok else 1)
