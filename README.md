# Aegis - GenAI Cyber Defense

Aegis is an enterprise-grade AI-powered incident response, prediction, and simulation platform. It uses a local large language model (LLM) via Ollama to generate attack predictions, provide dynamic response playbooks, and run red team simulations without external data privacy concerns.

## Features

*   **Global Threat Dashboard:** Real-time infrastructure analysis and AI-driven insights with telemetry charts.
*   **Attack Prediction:** GenAI forecasting based on vulnerabilities and topology.
*   **Automated Incident Response:** Dynamic playbook generation & root cause analysis.
*   **Adversary Simulation:** AI-driven Red Teaming to validate defenses.
*   **Enterprise Features:** PDF Export functionality, System Health checks, and Toast notifications.

## Prerequisites

*   Python 3.9+
*   Node.js (Optional, to serve frontend)
*   **Ollama**: Install [Ollama](https://ollama.com/) locally.
*   **LLM Model**: Pull the requested model. The default is `qwen2.5:0.5b`, which is lightweight and fast.

\`\`\`bash
ollama pull qwen2.5:0.5b
\`\`\`

## Backend Setup

1.  Navigate to the `backend` directory.
2.  Install dependencies:
    \`\`\`bash
    pip install -r requirements.txt
    \`\`\`
3.  Set your environment variables (optional, to override defaults):
    *   `OLLAMA_MODEL`: Specify a different model name if desired.
4.  Run the backend server:
    \`\`\`bash
    uvicorn main:app --reload
    \`\`\`

The backend should start at `http://127.0.0.1:8000`.

## Frontend Setup

1.  Navigate to the `frontend` directory.
2.  You can open `index.html` directly in your browser, or serve it using a simple HTTP server (like Live Server or Python's HTTP server):
    \`\`\`bash
    python -m http.server 8080
    \`\`\`
3.  Click the "Settings" (Gear icon) in the top right to configure your target backend URL if it is not running on the default `localhost:8000`.

## Architecture

*   **Frontend**: Vanilla HTML/JS/CSS with CSS Grid/Flexbox and Lucide Iteration for a dynamic, dashboard UI.
*   **Backend**: FastAPI for robust routing and auto-documentation. Interacts directly with local Ollama service for AI integrations.

## License
MIT License
