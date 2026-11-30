import Foundation

/// Self-contained remote-control page served by the opt-in LAN listener.
/// No CDN, external scripts, persistent credentials, or third-party calls.
enum WebControlPage {
    static let html = #"""
    <!doctype html>
    <html lang="en">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
      <meta name="color-scheme" content="dark">
      <title>OpenPresentation Control</title>
      <style>
        :root{font:16px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#e8f0f8;background:#090f19}
        *{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(circle at 80% 0,#1c3150,#090f19 55%)}
        main{max-width:1100px;margin:auto;padding:24px 18px 60px}h1{font-size:23px;margin:0}p{color:#a5b3c5;line-height:1.5}
        header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:22px;flex-wrap:wrap}
        .brand{display:flex;gap:12px;align-items:center}.logo{width:42px;height:42px;display:grid;place-items:center;border-radius:12px;background:#164f88;font-size:23px}
        .pill{border-radius:999px;padding:7px 12px;background:#253344;color:#d2e3f6;font-size:12px;font-weight:700}
        .grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,1fr);gap:18px}
        .panel{background:#142133e8;border:1px solid #324357;border-radius:17px;padding:18px;box-shadow:0 10px 35px #0003}
        .section-title{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.12em;color:#9cacc1;margin:0 0 12px}
        button,input{font:inherit}button{border:1px solid #45607a;border-radius:10px;background:#243a54;color:#fff;padding:12px 16px;cursor:pointer;font-weight:700}
        button:active{transform:scale(.98)}button:disabled{opacity:.45;cursor:not-allowed}button.primary{background:#1767b9;border-color:#408dd5}
        button.danger{background:#642631;border-color:#a64655}button.active{background:#0f7355;border-color:#36b58b}
        .controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.controls button{min-height:56px}
        .wide{grid-column:span 2}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
        .status-value{font-size:26px;font-weight:800}.sub{font-size:12px;color:#aebbd0}
        .slides{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:9px;max-height:55vh;overflow:auto}
        .slide{min-height:84px;text-align:left;background:#1d2e44;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:5px}
        .slide small{font-weight:500;color:#b9c8d9;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:100%}
        .slide.live{border-color:#30c995;background:#124d43}.slide.selected{border-color:#efb84b;background:#554321}
        .meter{display:flex;gap:5px;height:8px;margin-top:12px}.meter div{height:100%;background:linear-gradient(90deg,#26c77a 65%,#e4b944 85%,#ea6464);border-radius:5px;transition:width .14s}
        input{background:#0b1522;border:1px solid #4b627e;border-radius:9px;color:#fff;padding:13px;min-width:0;width:100%}
        #login{max-width:430px;margin:9vh auto}#app{display:none}#error{color:#ff9c9c;min-height:20px;font-size:13px}
        .time{font-variant-numeric:tabular-nums;font-weight:800;color:#7be5ce}footer{font-size:12px;color:#8a9cb2;margin-top:18px}
        @media(max-width:720px){.grid{grid-template-columns:1fr}main{padding:15px 12px 40px}.panel{padding:14px}.slides{max-height:45vh}}
      </style>
    </head>
    <body>
      <main>
        <header><div class="brand"><div class="logo">▶</div><div><h1>OpenPresentation</h1><div class="sub">Remote Show Control · Alpha</div></div></div><span class="pill" id="connection">Not connected</span></header>
        <section class="panel" id="login">
          <h2>Connect to your show</h2>
          <p>Enter the access token shown in OpenPresentation → Settings → Control on the Mac. It stays only in this browser tab's memory.</p>
          <form id="loginForm"><input id="token" type="password" autocomplete="off" placeholder="Access token" required aria-label="Access token"><button class="primary" style="width:100%;margin-top:12px">Connect</button></form>
          <p id="error" role="alert"></p>
        </section>
        <div id="app">
          <div class="grid">
            <div class="panel"><div class="row"><div><div class="section-title">Program</div><div class="status-value" id="live">No slide</div><div class="sub" id="mode">Mode: —</div></div><button id="disconnect">Disconnect</button></div>
              <div class="meter"><div id="meterL" style="width:0"></div><div id="meterR" style="width:0"></div></div>
              <div style="height:22px"></div><div class="section-title">Slides</div><div id="slides" class="slides"></div>
            </div>
            <div class="panel"><div class="section-title">Show Transport</div><div class="controls">
              <button data-command="previous">◀ Previous</button><button class="primary" data-command="next">Next ▶</button>
              <button data-command="blackout" id="blackout">Blackout</button><button data-command="clear" id="clear">Clear Slide</button>
              <button data-command="auto" id="auto">Auto: Off</button><button data-command="loop" id="loop">Loop: Off</button>
            </div><div class="row" style="margin-top:19px"><div><div class="section-title">Auto Countdown</div><span class="time" id="countdown">—</span></div></div>
              <div class="section-title" style="margin-top:24px">Master Audio</div><div class="controls">
                <button data-command="volumedown">− Volume</button><button data-command="volumeup">+ Volume</button>
                <button class="wide" data-command="mute" id="mute">Mute</button>
              </div><p class="sub" id="volume">Master volume: —</p><p id="commandError" role="alert" style="color:#ff9c9c"></p>
            </div>
          </div><footer>Control is limited to this Mac's trusted local network. There is no encryption in this alpha; do not expose port 47393 to the internet.</footer>
        </div>
      </main>
      <script>
        (() => {
          'use strict';
          let token = '', pollId = null, meterId = null, busy = false;
          const el = id => document.getElementById(id);
          const request = async (method, path) => {
            const response = await fetch('/v1/' + path, { method, cache:'no-store', headers:{Authorization:'Bearer ' + token} });
            if (!response.ok) throw Error('HTTP ' + response.status);
            return response.json();
          };
          const disconnect = () => {
            token = ''; clearInterval(pollId); clearInterval(meterId);
            pollId = meterId = null; el('app').style.display='none'; el('login').style.display='block';
            el('connection').textContent='Not connected'; el('token').value='';
          };
          const render = status => {
            el('connection').textContent='Connected';
            el('live').textContent=status.liveTitle || 'No slide on Program';
            el('mode').textContent='Mode: ' + status.mode + ' · Slide ' + (status.liveIndex || '—');
            el('volume').textContent='Master volume: ' + Math.round(status.masterVolume * 100) + '%';
            el('countdown').textContent=status.autoEnabled && status.autoRemaining > 0 ? Math.ceil(status.autoRemaining) + 's' : '—';
            for (const [id, active, label] of [['blackout',status.blackout,'Blackout'],['clear',status.cleared,'Clear Slide'],['auto',status.autoEnabled,'Auto'],['loop',status.loopEnabled,'Loop'],['mute',status.masterMuted,'Mute']]) {
              el(id).classList.toggle('active',Boolean(active));
              el(id).textContent=label + ': ' + (active ? 'On' : 'Off');
            }
            const host=el('slides');
            const currentIDs=Array.from(host.children).map(node=>node.dataset.id).join(',');
            const nextIDs=status.slides.map(slide=>slide.id).join(',');
            if(currentIDs!==nextIDs){
              host.replaceChildren();
              for(const slide of status.slides){
                const button=document.createElement('button');button.className='slide';button.dataset.id=slide.id;
                const number=document.createElement('strong');number.textContent='SLIDE '+slide.number;
                const name=document.createElement('small');name.textContent=slide.title;
                button.append(number,name);
                button.addEventListener('click',()=>command('slide-id/'+encodeURIComponent(slide.id)));
                host.append(button);
              }
            }
            for(const button of host.children){
              const slide=status.slides.find(item=>item.id===button.dataset.id);
              button.classList.toggle('live',Boolean(slide && slide.number===status.liveIndex));
              button.classList.toggle('selected',Boolean(slide && slide.number===status.selectedIndex && slide.number!==status.liveIndex));
            }
          };
          const poll = async () => {
            try { render(await request('GET','status')); el('commandError').textContent=''; }
            catch { el('connection').textContent='Offline'; el('commandError').textContent='Connection lost. Waiting for OpenPresentation…'; }
          };
          const meter = async () => {
            try { const data=await request('GET','meter');
              el('meterL').style.width=Math.max(0,Math.min(50,data.left*50))+'%';
              el('meterR').style.width=Math.max(0,Math.min(50,data.right*50))+'%';
            } catch { el('meterL').style.width='0';el('meterR').style.width='0'; }
          };
          const command = async path => {
            if(busy)return;busy=true;
            try {await request('POST','command/'+path);await poll();}
            catch(err){el('commandError').textContent='Command failed: '+err.message;}
            finally{busy=false;}
          };
          el('loginForm').addEventListener('submit',async event=>{
            event.preventDefault(); token=el('token').value.trim();
            try {const data=await request('GET','status');el('error').textContent='';
              el('login').style.display='none';el('app').style.display='block';render(data);
              pollId=setInterval(poll,1000);meterId=setInterval(meter,350);
            } catch {token='';el('error').textContent='Could not connect. Check the token and Web Control toggle on the Mac.';}
          });
          el('disconnect').addEventListener('click',disconnect);
          document.querySelectorAll('[data-command]').forEach(button=>button.addEventListener('click',()=>command(button.dataset.command)));
        })();
      </script>
    </body>
    </html>
    """#
}
