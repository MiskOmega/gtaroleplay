// ==========================================
// CORE PHONE OS
// ==========================================
window.addEventListener('message', function(event) {
    let e = event.data;
    if (e.action === "openPhone") {
        document.getElementById('phone-container').classList.remove('hidden');
        
        // Update the owner name on the Home Screen
        document.getElementById('owner-name').innerText = e.data.name.toUpperCase();

        updateClock();
    }
});

// Close Phone Logic
document.getElementById('close-btn').addEventListener('click', closePhone);
document.addEventListener('keydown', e => { if (e.key === "Escape") closePhone(); });

function closePhone() {
    document.getElementById('phone-container').classList.add('hidden');
    document.querySelectorAll('.app-view').forEach(app => app.classList.add('hidden'));
    document.getElementById('home-screen').classList.remove('hidden');
    
    fetch(`https://${GetParentResourceName()}/closePhone`, { method: 'POST', body: JSON.stringify({}) });
}

function updateClock() {
    const now = new Date();
    document.getElementById('clock').innerText = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    if (!document.getElementById('phone-container').classList.contains('hidden')) {
        setTimeout(updateClock, 1000);
    }
}

// App Router
window.openApp = function(appName) {
    document.getElementById('home-screen').classList.add('hidden');
    if (appName === 'hacknet') { document.getElementById('app-hacknet').classList.remove('hidden'); initHackGame(); }
    if (appName === 'dialer') document.getElementById('app-dialer').classList.remove('hidden');
    if (appName === 'settings') document.getElementById('app-settings').classList.remove('hidden');
    if (appName === 'garage') { document.getElementById('app-garage').classList.remove('hidden'); fetchVehicles(); }
    
    // BANK ROUTING WITH LOADING SCREEN
    if (appName === 'bank') { 
        document.getElementById('app-bank').classList.remove('hidden');
        document.getElementById('bank-loading').classList.remove('hidden');
        document.getElementById('bank-setup').classList.add('hidden');
        document.getElementById('bank-dashboard').classList.add('hidden');
        
        // Simulate a 1.5 second "Connection" delay for immersion
        setTimeout(fetchBankData, 1500); 
    }
}

window.closeApp = function() {
    document.querySelectorAll('.app-view').forEach(app => app.classList.add('hidden'));
    document.getElementById('home-screen').classList.remove('hidden');
    isGameOver = true; // Stop hack loop if playing
}

// ==========================================
// BANKING APP LOGIC
// ==========================================
function fetchBankData() {
    fetch(`https://${GetParentResourceName()}/getBankData`, { method: 'POST', body: JSON.stringify({}) })
    .then(res => res.json())
    .then(data => {
        document.getElementById('bank-loading').classList.add('hidden');
        
        if (!data.hasAccount) {
            document.getElementById('bank-setup').classList.remove('hidden');
            document.getElementById('bank-dashboard').classList.add('hidden');
        } else {
            document.getElementById('bank-setup').classList.add('hidden');
            document.getElementById('bank-dashboard').classList.remove('hidden');
            
            document.getElementById('bank-ui-name').innerText = data.name.toUpperCase();
            document.getElementById('bank-ui-routing').innerText = data.routing;
            document.getElementById('bank-ui-cash').innerText = data.cash.toLocaleString();
            document.getElementById('bank-ui-bank').innerText = data.bank.toLocaleString();
            
            // Reset Inputs
            document.getElementById('bank-cash-input').value = "";
            document.getElementById('bank-wire-routing').value = "";
            document.getElementById('bank-wire-amount').value = "";
            
            // Reset Delete Box
            document.getElementById('delete-warning').classList.remove('hidden');
            document.getElementById('delete-confirm-box').classList.add('hidden');
            document.getElementById('delete-routing-input').value = "";
        }
    });
}

window.createBankAccount = function() {
    fetch(`https://${GetParentResourceName()}/createAccount`, { method: 'POST' });
    
    // Show loading spinner briefly, then refresh data
    document.getElementById('bank-setup').classList.add('hidden');
    document.getElementById('bank-loading').classList.remove('hidden');
    setTimeout(fetchBankData, 500); 
}

window.bankDeposit = function() {
    let amt = document.getElementById('bank-cash-input').value;
    if (amt > 0) {
        fetch(`https://${GetParentResourceName()}/deposit`, { method: 'POST', body: JSON.stringify({amount: amt}) });
        setTimeout(fetchBankData, 300); // Refresh UI balances
    }
}

window.bankWithdraw = function() {
    let amt = document.getElementById('bank-cash-input').value;
    if (amt > 0) {
        fetch(`https://${GetParentResourceName()}/withdraw`, { method: 'POST', body: JSON.stringify({amount: amt}) });
        setTimeout(fetchBankData, 300); // Refresh UI balances
    }
}

window.bankWire = function() {
    let routing = document.getElementById('bank-wire-routing').value;
    let amt = document.getElementById('bank-wire-amount').value;
    if (routing.length === 6 && amt > 0) {
        fetch(`https://${GetParentResourceName()}/wireMoney`, { method: 'POST', body: JSON.stringify({routing: routing, amount: amt}) });
        setTimeout(fetchBankData, 300); // Refresh UI balances
    }
}

window.showDeleteConfirm = function() {
    document.getElementById('delete-warning').classList.add('hidden');
    document.getElementById('delete-confirm-box').classList.remove('hidden');
}

window.confirmBankDelete = function() {
    let input = document.getElementById('delete-routing-input').value;
    let actual = document.getElementById('bank-ui-routing').innerText;
    
    if (input === actual) {
        fetch(`https://${GetParentResourceName()}/deleteAccount`, { method: 'POST' });
        
        // Show loading spinner, then refresh to show the "No Account" screen
        document.getElementById('bank-dashboard').classList.add('hidden');
        document.getElementById('bank-loading').classList.remove('hidden');
        setTimeout(fetchBankData, 500);
    } else {
        // Shakes the input if wrong
        let inputEl = document.getElementById('delete-routing-input');
        inputEl.style.borderColor = "var(--dva-pink)";
        setTimeout(() => inputEl.style.borderColor = "var(--border-active)", 1000);
    }
}

// ==========================================
// DIALER APP LOGIC
// ==========================================
let currentDial = "";
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq) {
    if(audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.1);
    osc.stop(audioCtx.currentTime + 0.1);
}

window.pressDial = function(num) {
    if (currentDial.length < 15) {
        currentDial += num;
        document.getElementById('dial-screen').innerText = currentDial;
        playTone(600 + (parseInt(num) || 5) * 50);
    }
}

window.clearDial = function() {
    currentDial = currentDial.slice(0, -1);
    document.getElementById('dial-screen').innerText = currentDial;
}

window.executeCall = function() {
    const status = document.getElementById('dial-status');
    if (currentDial === "911") {
        status.innerText = "CALLING EMERGENCY SERVICES...";
        status.style.color = "#ff3366";
        playTone(800); setTimeout(() => playTone(800), 500);
    } else if (currentDial === "411") {
        status.innerText = "CALLING DIRECTORY ASSISTANCE...";
        status.style.color = "#3b82f6";
        playTone(400); setTimeout(() => playTone(400), 500);
    } else if (currentDial !== "") {
        status.innerText = "CALLING " + currentDial + "...";
        status.style.color = "var(--terminal-green)";
        playTone(500); setTimeout(() => playTone(500), 1000);
    }
    
    setTimeout(() => {
        status.innerText = "ENTER NUMBER";
        status.style.color = "var(--text-dim)";
        currentDial = "";
        document.getElementById('dial-screen').innerText = "";
    }, 3000);
}

// ==========================================
// SETTINGS APP LOGIC
// ==========================================
window.setTheme = function(themeName) {
    const phone = document.querySelector('.phone-frame');
    phone.classList.remove('theme-white', 'theme-red', 'theme-blue', 'theme-green', 'theme-rainbow');
    phone.classList.add('theme-' + themeName);
}

// ==========================================
// GARAGE APP LOGIC
// ==========================================
function fetchVehicles() {
    fetch(`https://${GetParentResourceName()}/getVehicles`, { method: 'POST', body: JSON.stringify({}) })
    .then(res => res.json())
    .then(data => {
        const list = document.getElementById('garage-list');
        list.innerHTML = '';
        
        if (!data || data.length === 0) { 
            list.innerHTML = '<div style="color:var(--text-dim); text-align:center; margin-top: 20px;">NO VEHICLES FOUND IN DATABASE</div>'; 
            return; 
        }

        data.forEach(v => {
            let stateColor = "#ff3366";
            let stateText = "OUT OF GARAGE";
            let btnDisabled = "opacity: 0.3; pointer-events: none;";
            
            if (v.state === 1) {
                stateColor = "var(--terminal-green)";
                let garageName = v.garage ? v.garage.toUpperCase() : "UNKNOWN";
                stateText = `STORED: ${garageName}`;
                btnDisabled = "";
            } else if (v.state === 2) {
                stateColor = "var(--dva-pink)";
                stateText = "IMPOUNDED";
            }

            list.innerHTML += `
                <div class="profile-card" style="display:flex; justify-content:space-between; align-items:center; border-color: ${v.state === 1 ? '#f59e0b' : 'var(--border-active)'}">
                    <div>
                        <div style="color:#fff; font-weight:bold; font-size: 1.1rem;">${v.vehicle.toUpperCase()}</div>
                        <div style="color:var(--text-dim); font-size:0.7rem; margin-top: 3px;">PLATE: <span style="color:#fff;">${v.plate}</span></div>
                        <div style="color:${stateColor}; font-size:0.6rem; margin-top: 2px;">STATUS: ${stateText}</div>
                    </div>
                    <button onclick="summonVehicle('${v.plate}')" style="background:#f59e0b; color:#000; border:none; padding:12px; border-radius:8px; cursor:pointer; transition: 0.2s; ${btnDisabled}">
                        <i class="fa-solid fa-key"></i>
                    </button>
                </div>
            `;
        });
    });
}

window.summonVehicle = function(plate) {
    fetch(`https://${GetParentResourceName()}/summonVehicle`, { method: 'POST', body: JSON.stringify({ plate: plate }) });
    closeApp();
    closePhone();
}

// ==========================================
// HACK_NET (WUMPUS) GAME LOGIC
// ==========================================
const NODES_COUNT = 20;
const LINKS = [
    [1, 4, 7], [0, 2, 9], [1, 3, 11], [2, 4, 13], [0, 3, 5],
    [4, 6, 14], [5, 7, 16], [0, 6, 8], [7, 9, 17], [1, 8, 10],
    [9, 11, 18], [2, 10, 12], [11, 13, 19], [3, 12, 14], [5, 13, 15],
    [14, 16, 19], [6, 15, 17], [8, 16, 18], [10, 17, 19], [12, 15, 18]
];

let LAYOUT_NODES = [];
let playerNode = 0, adminNode = 0, honeypots = [], proxies = [];
let exploits = 5, scanned = new Set(), isGameOver = true, hoverNode = -1;

const canvas = document.getElementById('gameCanvas');
let ctx = null;
if(canvas) { ctx = canvas.getContext('2d'); }
const logEl = document.getElementById('gameLog');

function calculateLayout() {
    if(!canvas) return;
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    
    LAYOUT_NODES = [];
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    
    const R1 = 30, R2 = 70, R3 = 110;

    for(let i=0; i<5; i++) { const a = (i * 72 - 90) * Math.PI/180; LAYOUT_NODES.push({ x: cx + R1*Math.cos(a), y: cy + R1*Math.sin(a) }); }
    for(let i=0; i<10; i++) { const a = (i * 36 - 90) * Math.PI/180; LAYOUT_NODES.push({ x: cx + R2*Math.cos(a), y: cy + R2*Math.sin(a) }); }
    for(let i=0; i<5; i++) { const a = (i * 72 - 54) * Math.PI/180; LAYOUT_NODES.push({ x: cx + R3*Math.cos(a), y: cy + R3*Math.sin(a) }); }
}

function initHackGame() {
    calculateLayout();
    playerNode = 0; scanned.clear(); scanned.add(playerNode); exploits = 5; isGameOver = false; hoverNode = -1;
    if(logEl) logEl.innerHTML = '';
    
    let safeNodes = Array.from({length: NODES_COUNT}, (_, i) => i).filter(n => n !== playerNode);
    safeNodes.sort(() => Math.random() - 0.5);
    adminNode = safeNodes.pop();
    honeypots = [safeNodes.pop(), safeNodes.pop()];
    proxies = [safeNodes.pop(), safeNodes.pop()];

    hackLog("SYSTEM CONNECTED.", "");
    updateHackUI();
    checkNetwork();
    drawHack();
}

function checkNetwork() {
    let logs = [];
    if (playerNode === adminNode) return gameOver(false, "TRACED BY SYSADMIN.");
    if (honeypots.includes(playerNode)) return gameOver(false, "HONEYPOT TRIGGERED.");
    if (proxies.includes(playerNode)) {
        hackLog("PROXY DETECTED. REROUTING...", "log-special");
        let oldIdx = proxies.indexOf(playerNode);
        let avail = Array.from({length: NODES_COUNT}, (_, i) => i).filter(n => n !== playerNode);
        proxies[oldIdx] = avail[Math.floor(Math.random() * avail.length)];
        playerNode = Math.floor(Math.random() * NODES_COUNT);
        scanned.add(playerNode);
        setTimeout(() => checkNetwork(), 400);
        return;
    }

    LINKS[playerNode].forEach(n => {
        if (n === adminNode) logs.push({msg: "SIG: ADMIN", type: "log-danger"});
        if (honeypots.includes(n)) logs.push({msg: "SIG: ENCRYPTED", type: "log-warn"});
        if (proxies.includes(n)) logs.push({msg: "SIG: LATENCY", type: "log-special"});
    });

    const uniqueMsg = [...new Set(logs.map(l => l.msg))];
    if (uniqueMsg.length === 0) hackLog("LOCAL NODE SECURE.", "");
    else logs.forEach(l => { if (uniqueMsg.includes(l.msg)) { hackLog(l.msg, l.type); uniqueMsg.splice(uniqueMsg.indexOf(l.msg), 1); }});
    drawHack();
}

function tunnel(target) {
    if (isGameOver || !LINKS[playerNode].includes(target)) return;
    playerNode = target; scanned.add(playerNode); checkNetwork(); updateHackUI();
}

function injectExploit(target) {
    if (isGameOver || !LINKS[playerNode].includes(target)) return;
    exploits--; updateHackUI(); hackLog(`INJECTING 0x${target.toString(16).toUpperCase()}...`, "log-warn");

    if (target === adminNode) gameOver(true, "ADMIN NEUTRALIZED.");
    else {
        if (exploits <= 0) gameOver(false, "EXPLOITS DEPLETED.");
        else {
            hackLog("INJECTION FAILED.", "log-warn");
            if (Math.random() < 0.75) {
                hackLog("ALERT: ADMIN MIGRATION", "log-danger");
                const adj = LINKS[adminNode];
                adminNode = adj[Math.floor(Math.random() * adj.length)];
                if (adminNode === playerNode) gameOver(false, "ADMIN CAUGHT YOU."); else checkNetwork();
            }
        }
    }
    drawHack();
}

function gameOver(win, msg) {
    isGameOver = true;
    hackLog(`>> ${msg}`, win ? "" : "log-danger");
    hackLog(win ? "ACCESS GRANTED." : "ACCESS DENIED.", win ? "" : "log-danger");
    setTimeout(initHackGame, 3000);
    drawHack();
}

function updateHackUI() {
    const arr = document.getElementById('arrowsVal');
    const rm = document.getElementById('roomVal');
    if(arr) arr.innerText = exploits;
    if(rm) rm.innerText = "0x" + playerNode.toString(16).padStart(2, '0').toUpperCase();
}

function hackLog(text, type) {
    if(!logEl) return;
    const div = document.createElement('div');
    div.className = `log-entry ${type}`;
    div.innerText = `> ${text}`;
    logEl.appendChild(div);
    logEl.scrollTop = logEl.scrollHeight;
}

function drawHack() {
    if(!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (LAYOUT_NODES.length === 0) return;

    for(let i=0; i<NODES_COUNT; i++) {
        const start = LAYOUT_NODES[i];
        LINKS[i].forEach(n => {
            if (n > i) {
                const end = LAYOUT_NODES[n];
                let visible = isGameOver || scanned.has(i) || scanned.has(n);
                ctx.beginPath(); ctx.moveTo(start.x, start.y); ctx.lineTo(end.x, end.y);
                if (visible) {
                    ctx.lineWidth = (i === playerNode || n === playerNode) ? 2 : 1;
                    ctx.strokeStyle = (i === playerNode || n === playerNode) ? '#00ff41' : '#2a2a2a';
                    ctx.globalAlpha = (i === playerNode || n === playerNode) ? 0.6 : 0.4;
                    ctx.stroke();
                } else {
                    ctx.strokeStyle = '#2a2a2a'; ctx.globalAlpha = 0.1; ctx.stroke();
                }
            }
        });
    }
    ctx.globalAlpha = 1;

    for(let i=0; i<NODES_COUNT; i++) {
        const p = LAYOUT_NODES[i];
        const isPlayer = (i === playerNode);
        const isConnected = LINKS[playerNode].includes(i);
        const isHover = (i === hoverNode);

        let color = '#111', borderColor = '#2a2a2a', radius = 4;

        if (isGameOver) {
            if (i === adminNode) { borderColor = '#ff007a'; radius = 6; }
            else if (honeypots.includes(i)) { borderColor = '#ef4444'; radius = 5; }
            else if (proxies.includes(i)) { borderColor = '#3b82f6'; radius = 5; }
        } else {
            if (isPlayer) { borderColor = '#00ff41'; radius = 6; } 
            else if (isConnected) { borderColor = isHover ? '#fff' : '#00ff41'; radius = isHover ? 6 : 4; color = isHover ? '#222' : '#051105'; } 
            else if (scanned.has(i)) { borderColor = '#444'; }
        }

        ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, Math.PI*2);
        ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = borderColor; ctx.stroke();
    }
    if(!isGameOver) requestAnimationFrame(drawHack);
}

if(canvas) {
    function getNodeAt(x, y) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const cx = (x - rect.left) * scaleX;
        const cy = (y - rect.top) * scaleY;

        for(let i=0; i<NODES_COUNT; i++) {
            const dx = cx - LAYOUT_NODES[i].x; const dy = cy - LAYOUT_NODES[i].y;
            if (dx*dx + dy*dy < 15*15) return i;
        }
        return -1;
    }

    canvas.addEventListener('mousemove', e => {
        if (isGameOver) return;
        const idx = getNodeAt(e.clientX, e.clientY);
        hoverNode = (idx !== -1 && LINKS[playerNode].includes(idx)) ? idx : -1;
    });

    canvas.addEventListener('mousedown', e => {
        if (isGameOver) return;
        const idx = getNodeAt(e.clientX, e.clientY);
        if (idx !== -1 && LINKS[playerNode].includes(idx)) {
            if (e.button === 2 || e.shiftKey) injectExploit(idx);
            else if (e.button === 0) tunnel(idx);
        }
    });

    canvas.addEventListener('contextmenu', e => e.preventDefault());
}
