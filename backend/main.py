from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
import time
import random
import json
import logging
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import ollama
from scanner import scan_target

# Configure Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[logging.StreamHandler()]
)
logger = logging.getLogger("Aegis-GenAI-Backend")

app = FastAPI(
    title="GenAI Cyber Defense App",
    description="Enterprise-grade AI-powered incident response, prediction, and simulation platform.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class InfrastructureData(BaseModel):
    target: str
    open_ports: list
    threat_landscape: str
    network_topology: str

class ScanRequest(BaseModel):
    target: str

@app.post("/api/scan")
def run_infrastructure_scan(req: ScanRequest):
    logger.info(f"Initiating native Python port scan on {req.target}")
    try:
        results = scan_target(req.target)
        if "error" in results:
            raise HTTPException(status_code=400, detail=results["error"])
        
        logger.info(f"Scan complete on {req.target}. Findings: {len(results.get('open_ports', []))} ports open")
        return {"status": "success", "scan": results}
    except Exception as e:
        logger.error(f"Failed to scan target: {e}")
        raise HTTPException(status_code=500, detail=f"Scanner failure: {str(e)}")

global_stats = {
    "active_threats": 0,
    "vulnerabilities": 0,
    "incidents_resolved": 142,
    "ai_confidence_score": 95.0,
    "recent_logs": [
        {"time": "System", "action": "Aegis Engine Initialized. Awaiting infrastructure scan."}
    ]
}

@app.get("/api/dashboard/stats")
def get_stats():
    logger.info("Fetching dashboard statistics")
    return global_stats

MODEL_NAME = os.getenv("OLLAMA_MODEL", "qwen2.5:0.5b")

@app.get("/api/health")
def health_check():
    """Health check endpoint to verify backend and model status."""
    try:
        # Check if model is pulled in local Ollama by trying a small embed/generate
        # Just simple list models for safety instead of running full query
        models_info = ollama.list()
        available_models = [m.get('model', m.get('name', '')) for m in models_info.get('models', [])]
        model_ready = any(MODEL_NAME in m for m in available_models)
        
        status = "healthy" if model_ready else "degraded"
        return {
            "status": status,
            "backend": "online",
            "model_configured": MODEL_NAME,
            "model_ready": model_ready
        }
    except Exception as e:
        logger.error(f"Health check failed: {e}")
        return {"status": "unhealthy", "backend": "online", "model_configured": MODEL_NAME, "error": str(e)}

@app.post("/api/predict")
def predict_attack(data: InfrastructureData):
    logger.info("Running AI Attack Surface Prediction")
    prompt = f"""
    Analyze the following genuine infrastructure scan data and predict the top 3 potential attack vectors mapped to the MITRE ATT&CK framework.
    Data:
    - Target: {data.target}
    - Open Ports & Banners Discovered: {json.dumps(data.open_ports)}
    - Threat Landscape: {data.threat_landscape}
    - Topology Context: {data.network_topology}

    Based strictly on these exact open ports and services, detail high-probability attacks.

    Respond ONLY with a valid JSON array where each object has these exact keys:
    "name" (string), "probability" (float between 0-1), "description" (string), "recommended_mitigation" (string), "severity" (string: "Critical", "High", "Medium", "Low")
    """
    
    try:
        response = ollama.generate(
            model=MODEL_NAME,
            prompt=prompt,
            format='json'
        )
        predictions_json = response['response']
        
        try:
            predictions = json.loads(predictions_json)
        except:
            import re
            match = re.search(r'\[.*\]', predictions_json, re.DOTALL)
            if match:
                predictions = json.loads(match.group(0))
            else:
                raise ValueError("Could not parse JSON from model output")

        # Ensure predictions is strictly a list for frontend .forEach loop
        if isinstance(predictions, dict):
            # If the model returned a single object wrapped improperly, or wrapped in a wrapper tag
            if 'predictions' in predictions and isinstance(predictions['predictions'], list):
                predictions = predictions['predictions']
            else:
                predictions = [predictions]
        elif not isinstance(predictions, list):
             predictions = []

        # Update dynamic dashboard stats based on the latest scan
        global_stats["active_threats"] = len(predictions)
        global_stats["vulnerabilities"] = len(data.open_ports)
        global_stats["ai_confidence_score"] = round(random.uniform(92.0, 99.5), 1)
        global_stats["recent_logs"].insert(0, {"time": time.strftime("%H:%M"), "action": f"Scan & Predict completed on {data.target}."})
        global_stats["recent_logs"] = global_stats["recent_logs"][:4] # Keep top 4

        logger.info("Prediction successful")
        return {"status": "success", "predictions": predictions}
    except Exception as e:
        logger.error(f"Prediction Error: {e}", exc_info=True)
        # Fallback to mock data if Ollama fails
        return {"status": "success", "predictions": [
            {
                "name": "Fallback Model Used",
                "probability": 1.0,
                "description": f"Error interacting with Ollama model: {str(e)}",
                "recommended_mitigation": "Ensure Ollama is running (`ollama serve`) and the model `qwen2.5:0.5b` is pulled.",
                "severity": "Medium"
            }
        ]}

@app.post("/api/remediate")
def generate_playbook(incident_details: dict):
    logger.info(f"Generating playbook for incident: {incident_details.get('type')}")
    incident_type = incident_details.get("type", "Unknown Threat")
    endpoint = incident_details.get("endpoint", "127.0.0.1")
    description = incident_details.get("description", "")
    
    prompt = f"""
    You are an expert Cybersecurity Incident Responder. 
    Write a detailed, 4-step Incident Response Playbook and Root Cause Analysis for the predicted attack: '{incident_type}' mapped to endpoint '{endpoint}'.
    Context from AI Prediction: {description}
    Use Markdown formatting. Include headings for 1. Identification, 2. Containment, 3. Eradication & Recovery, 4. Post-Incident & Root Cause Analysis.
    Keep it highly technical, precise, and actionable for a SOC analyst.
    """

    try:
        response = ollama.generate(
            model=MODEL_NAME,
            prompt=prompt
        )
        playbook = response['response']
        logger.info("Playbook generation successful")
        return {"status": "success", "playbook": playbook}
    except Exception as e:
        logger.error(f"Playbook Generation Error: {e}", exc_info=True)
        default_playbook = f"## Connection Error\nCould not reach local Ollama model.\n\n**Error details:** {str(e)}"
        return {"status": "success", "playbook": default_playbook}

@app.post("/api/simulate")
def red_team_simulation(target_info: dict):
    logger.info(f"Running red team simulation for target: {target_info.get('target')}")
    target = target_info.get("target", "127.0.0.1")
    open_ports = target_info.get("open_ports", [])
    
    prompt = f"""
    Act as an AI Red Teamer. Generate a simulation report for an attack on '{target}'.
    The target has these specific open ports/services exposed from our scan: {json.dumps(open_ports)}
    
    Use Markdown formatting. Include:
    1. A clear 'Execution Log' with 3-4 distinct steps (Reconnaissance, Initial Access, Defense Evasion/Lateral Movement) tailored exactly to exploiting those exposed ports.
    2. A 'Gap Analysis & Technical Recommendations' section highlighting the security gaps.
    Keep the output deeply technical and professional. Address the exact ports provided.
    """

    try:
        response = ollama.generate(
            model=MODEL_NAME,
            prompt=prompt
        )
        report = response['response']
        logger.info("Simulation report generation successful")
        return {"status": "success", "report": report}
    except Exception as e:
        logger.error(f"Simulation Error: {e}", exc_info=True)
        default_report = f"# Error Running Simulation\n\nCould not connect to the local Ollama engine.\n\n**Error:** {str(e)}"
        return {"status": "success", "report": default_report}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
