let API_BASE = localStorage.getItem("aegis_api_url") || "http://127.0.0.1:8001/api";

let globalScanTarget = "127.0.0.1";
let globalScanPorts = [];
let globalPredictions = [];

function getHeaders() {
    return { 'Content-Type': 'application/json' };
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? 'check-circle' : 'alert-circle';
    toast.innerHTML = `<i data-lucide="${icon}"></i> <span>${message}</span>`;
    container.appendChild(toast);
    if (window.lucide) window.lucide.createIcons({ root: toast });
    setTimeout(() => {
        toast.style.animation = 'fadeOutRight 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

document.addEventListener("DOMContentLoaded", () => {
    // Navigation Logic
    const navItems = document.querySelectorAll(".nav-item");
    const sections = document.querySelectorAll(".view-section");
    const pageHeader = document.getElementById("page-header");
    const pageSubtitle = document.getElementById("page-subtitle");

    const titles = {
        "dashboard": { title: "Global Threat Dashboard", sub: "Real-time infrastructure analysis & AI-driven insights" },
        "predict": { title: "Attack Surface Prediction", sub: "GenAI forecasting based on vulnerabilities and topology" },
        "remediate": { title: "Automated Incident Response", sub: "Dynamic playbook generation & root cause analysis" },
        "simulate": { title: "Adversary Simulation", sub: "AI-driven Red Teaming to validate defenses" }
    };

    navItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const targetId = item.getAttribute("data-target");

            // Update Nav
            navItems.forEach(nav => nav.classList.remove("active"));
            item.classList.add("active");

            // Update Sections
            sections.forEach(sec => sec.classList.remove("active"));
            document.getElementById(targetId).classList.add("active");

            // Update Headers
            if (titles[targetId]) {
                pageHeader.textContent = titles[targetId].title;
                pageSubtitle.textContent = titles[targetId].sub;
            }
        });
    });

    // Initialize Dashboard
    checkSystemHealth();
    fetchDashboardStats();
    initChart();

    // Settings logic
    const settingsModal = document.getElementById("settings-modal");
    document.getElementById("settings-btn").addEventListener("click", () => {
        document.getElementById("api-key-input").value = API_KEY;
        document.getElementById("api-url-input").value = API_BASE;
        settingsModal.classList.remove("hidden");
    });
    document.getElementById("close-settings-btn").addEventListener("click", () => settingsModal.classList.add("hidden"));

    document.getElementById("save-settings-btn").addEventListener("click", () => {
        API_KEY = document.getElementById("api-key-input").value;
        API_BASE = document.getElementById("api-url-input").value;
        localStorage.setItem("aegis_api_key", API_KEY);
        localStorage.setItem("aegis_api_url", API_BASE);
        settingsModal.classList.add("hidden");
        showToast("Settings saved successfully.");
        checkSystemHealth();
        fetchDashboardStats(); // refresh
    });

    // Export Logic
    document.getElementById("export-playbook-btn").addEventListener("click", () => exportToPDF("playbook-results", "Aegis Generated Playbook"));
    document.getElementById("export-sim-btn").addEventListener("click", () => exportToPDF("simulation-results", "Aegis Red Team Simulation Report"));

    // Event Listeners for Actions
    document.getElementById("run-prediction-btn").addEventListener("click", runPrediction);
    document.getElementById("generate-playbook-btn").addEventListener("click", generatePlaybook);
    document.getElementById("run-simulation-btn").addEventListener("click", runSimulation);
});

async function checkSystemHealth() {
    const statusInd = document.getElementById("system-status-indicator");
    const statusText = document.getElementById("system-status-text");
    try {
        const response = await fetch(`${API_BASE}/health`);
        if (response.ok) {
            const data = await response.json();
            const indClass = data.status === 'healthy' ? 'online' : 'warning';
            statusInd.innerHTML = `<div class="status-indicator ${indClass}"></div>`;
            statusText.textContent = data.status === 'healthy' ? `LLM Online (${data.model_configured})` : 'LLM Degraded';
        } else {
            statusInd.innerHTML = `<div class="status-indicator warning"></div>`;
            statusText.textContent = 'Backend Error';
        }
    } catch (e) {
        statusInd.innerHTML = `<div class="status-indicator warning"></div>`;
        statusText.textContent = 'Backend Offline';
    }
}

async function fetchDashboardStats() {
    try {
        const response = await fetch(`${API_BASE}/dashboard/stats`, { headers: getHeaders() });
        if (response.ok) {
            const data = await response.json();
            document.getElementById("stat-threats").textContent = data.active_threats;
            document.getElementById("stat-vulns").textContent = data.vulnerabilities;
            document.getElementById("stat-incidents").textContent = data.incidents_resolved;
            document.getElementById("stat-confidence").textContent = data.ai_confidence_score + "%";

            // Update action log dynamically
            const logContainer = document.getElementById("dashboard-action-log");
            if (logContainer && data.recent_logs) {
                logContainer.innerHTML = '';
                data.recent_logs.forEach(log => {
                    logContainer.innerHTML += `<li><span class="time">${log.time}</span><span class="action">${log.action}</span></li>`;
                });
            }
        } else {
            showToast("Failed to fetch dashboard stats.", "error");
        }
    } catch (e) {
        console.error("Failed to fetch stats", e);
    }
}

function exportToPDF(elementId, title) {
    const el = document.getElementById(elementId);
    if (!el || el.classList.contains("hidden")) {
        showToast("No content to export.", "error");
        return;
    }
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
        <head>
            <title>${title}</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #1e293b; line-height: 1.6; }
                h1, h2, h3 { border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 20px; }
                pre { background: #f1f5f9; padding: 20px; border-radius: 8px; white-space: pre-wrap; font-family: Consolas, monospace; border: 1px solid #cbd5e1; }
                code { background: #f1f5f9; padding: 3px 6px; border-radius: 4px; font-weight: 600; }
                .footer { margin-top: 50px; font-size: 12px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; }
            </style>
        </head>
        <body>
            <h2>${title}</h2>
            ${elementId === 'simulation-results' ? '<pre>' + el.innerText + '</pre>' : el.innerHTML}
            <div class="footer">Generated securely by Aegis.ai GenAI Cyber Defense at ${new Date().toLocaleString()}</div>
        </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
}

function initChart() {
    const ctx = document.getElementById('threatChart').getContext('2d');
    new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Ransomware', 'Phishing', 'DDoS', 'Zero-Day', 'Insider Threat'],
            datasets: [{
                data: [35, 25, 15, 15, 10],
                backgroundColor: [
                    '#ff003c', // magenta
                    '#ffb000', // warning
                    '#00f0ff', // cyan
                    '#00ff66', // neon green
                    '#6b21a8'  // accent
                ],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#94a3b8', font: { family: 'Outfit' } }
                }
            },
            cutout: '70%'
        }
    });
}

async function runPrediction() {
    const btn = document.getElementById("run-prediction-btn");
    const loader = document.getElementById("prediction-loader");
    const predictResults = document.getElementById("prediction-results");
    const scanResults = document.getElementById("scan-results");
    const portsList = document.getElementById("ports-list");
    const targetIp = document.getElementById("target-ip").value;
    const statusText = document.getElementById("prediction-status-text");

    btn.disabled = true;
    predictResults.classList.add("hidden");
    if (scanResults) scanResults.classList.add("hidden");
    loader.style.display = "flex";
    if (statusText) statusText.textContent = `Scanning ${targetIp} for open ports...`;

    try {
        // 1. SCAN THE NETWORK
        const scanRes = await fetch(`${API_BASE}/scan`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ target: targetIp })
        });

        if (!scanRes.ok) throw new Error("Scanner failed to start.");
        const scanData = await scanRes.json();

        // Show scan results
        if (portsList) {
            portsList.innerHTML = '';
            if (scanData.scan.open_ports.length === 0) {
                portsList.innerHTML = '<li><span class="action">No open common ports discovered.</span></li>';
            } else {
                scanData.scan.open_ports.forEach(p => {
                    portsList.innerHTML += `<li><span class="time">Port ${p.port} (${p.service})</span> <span class="action text-muted">${p.banner ? p.banner : "Open"}</span></li>`;
                });
            }
        }
        if (scanResults) scanResults.classList.remove("hidden");

        globalScanTarget = targetIp;
        globalScanPorts = scanData.scan.open_ports;
        document.getElementById("sim-target").value = globalScanTarget;

        // 2. RUN GENAI PREDICTION
        if (statusText) statusText.textContent = "GenAI analyzing scan results mapped against MITRE ATT&CK...";

        const payload = {
            target: targetIp,
            open_ports: scanData.scan.open_ports,
            threat_landscape: scanData.scan.derived_insights.threat_landscape,
            network_topology: scanData.scan.derived_insights.network_topology
        };

        const response = await fetch(`${API_BASE}/predict`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP error ${response.status}`);
        }

        const data = await response.json();
        globalPredictions = data.predictions;

        // Update the Remediation dropdown list
        const incidentSelect = document.getElementById("incident-select");
        if (incidentSelect) {
            incidentSelect.innerHTML = '';
            if (globalPredictions.length === 0) {
                incidentSelect.innerHTML = `<option value="" disabled>No vulnerabilities found to remediate.</option>`;
            } else {
                globalPredictions.forEach((pred, index) => {
                    incidentSelect.innerHTML += `<option value="${index}">${pred.name} (Likelihood: ${(pred.probability * 100).toFixed(0)}%)</option>`;
                });
            }
        }

        predictResults.innerHTML = '';
        data.predictions.forEach(pred => {
            let sevClass = pred.severity.toLowerCase(); // critical, high, medium

            const card = document.createElement('div');
            card.className = `prediction-card ${sevClass}`;
            card.innerHTML = `
                <h4>${pred.name} <span class="prob-badge">${(pred.probability * 100).toFixed(0)}% Likelihood</span></h4>
                <p>${pred.description}</p>
                <div class="mitigation"><strong>GenAI Remediation Playbook Target:</strong> ${pred.recommended_mitigation}</div>
            `;
            predictResults.appendChild(card);
        });

        // Refresh dashboard numbers
        fetchDashboardStats();

    } catch (e) {
        predictResults.innerHTML = `<p class="text-magenta"><i data-lucide="alert-triangle"></i> Error connecting to engine: ${e.message}</p>`;
        if (window.lucide) window.lucide.createIcons({ root: predictResults });
        showToast("Prediction logic failed.", "error");
    }

    loader.style.display = "none";
    predictResults.classList.remove("hidden");
    btn.disabled = false;
}

// Playbook Generation
async function generatePlaybook() {
    const btn = document.getElementById("generate-playbook-btn");
    const loader = document.getElementById("playbook-loader");
    const results = document.getElementById("playbook-results");
    const incidentIndex = document.getElementById("incident-select").value;

    if (!incidentIndex || globalPredictions.length === 0) {
        showToast("Please run an infrastructure scan and select an identified vulnerability first.", "error");
        return;
    }

    const selectedIncident = globalPredictions[incidentIndex];

    btn.disabled = true;
    results.classList.add("hidden");
    loader.style.display = "flex";

    try {
        const payload = {
            type: selectedIncident.name,
            description: selectedIncident.description,
            endpoint: globalScanTarget
        };

        const response = await fetch(`${API_BASE}/remediate`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP error ${response.status}`);
        }

        const data = await response.json();

        results.innerHTML = marked.parse(data.playbook);
        document.getElementById("export-playbook-btn").classList.remove("hidden");
        showToast("Playbook generated successfully.");

    } catch (e) {
        results.innerHTML = `<p class="text-magenta"><i data-lucide="alert-triangle"></i> Error: ${e.message}</p>`;
        if (window.lucide) window.lucide.createIcons({ root: results });
        showToast("Playbook generation failed.", "error");
        document.getElementById("export-playbook-btn").classList.add("hidden");
    }

    loader.style.display = "none";
    results.classList.remove("hidden");
    btn.disabled = false;
}

// Simulation Logic
async function runSimulation() {
    const btn = document.getElementById("run-simulation-btn");
    const loader = document.getElementById("simulation-loader");
    const results = document.getElementById("simulation-results");
    const target = document.getElementById("sim-target").value;

    if (!globalScanPorts || globalScanPorts.length === 0) {
        showToast("No active scan context found. Please run a prediction scan on the target first.", "error");
        return;
    }

    btn.disabled = true;
    results.classList.add("hidden");
    loader.style.display = "flex";

    try {
        const payload = {
            target: target,
            open_ports: globalScanPorts
        };

        const response = await fetch(`${API_BASE}/simulate`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`HTTP error ${response.status}`);
        }

        const data = await response.json();

        // Use marked for basic markdown conversion even in terminal container
        results.innerHTML = marked.parse(data.report);
        document.getElementById("export-sim-btn").classList.remove("hidden");
        showToast("Simulation completed.");

    } catch (e) {
        results.innerHTML = `<p class="text-magenta"><i data-lucide="alert-triangle"></i> Error: ${e.message}</p>`;
        if (window.lucide) window.lucide.createIcons({ root: results });
        showToast("Simulation failed.", "error");
        document.getElementById("export-sim-btn").classList.add("hidden");
    }

    loader.style.display = "none";
    results.classList.remove("hidden");
    btn.disabled = false;
}
