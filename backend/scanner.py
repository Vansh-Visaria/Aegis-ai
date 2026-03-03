import socket
import concurrent.futures
from typing import Dict, List, Any

# Common ports and their typical services
COMMON_PORTS = {
    21: "FTP",
    22: "SSH",
    23: "Telnet",
    25: "SMTP",
    53: "DNS",
    80: "HTTP",
    110: "POP3",
    135: "RPC",
    139: "NetBIOS",
    143: "IMAP",
    443: "HTTPS",
    445: "SMB",
    1433: "MSSQL",
    1521: "Oracle",
    3306: "MySQL",
    3389: "RDP",
    5432: "PostgreSQL",
    5900: "VNC",
    6379: "Redis",
    8000: "HTTP-Alt",
    8080: "HTTP-Proxy",
    27017: "MongoDB"
}

def scan_port(ip: str, port: int, timeout: float = 1.0) -> Dict[str, Any]:
    """Scans a single port on the given IP and tries to grab the banner."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(timeout)
            result = s.connect_ex((ip, port))
            if result == 0:
                banner = ""
                # Try to grab a banner if it's a common text-based protocol
                if port in [21, 22, 23, 25, 80, 110, 143, 8080]:
                    try:
                        if port in [80, 8080]:
                            s.sendall(b"HEAD / HTTP/1.0\r\n\r\n")
                        banner_bytes = s.recv(1024)
                        banner = banner_bytes.decode('utf-8', errors='ignore').strip()
                    except:
                        pass
                
                return {
                    "port": port,
                    "state": "open",
                    "service": COMMON_PORTS.get(port, "Unknown"),
                    "banner": banner[:100] if banner else "" # Truncate long banners
                }
    except Exception:
        pass
    return None

def scan_target(target: str, ports: List[int] = None) -> Dict[str, Any]:
    """Scans a target for open ports using threading."""
    if not ports:
        ports = list(COMMON_PORTS.keys())
    
    try:
        ip = socket.gethostbyname(target)
    except socket.gaierror:
        return {"target": target, "error": "Could not resolve hostname."}

    open_ports = []
    
    # Use ThreadPoolExecutor for concurrent port scanning
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as executor:
        futures = {executor.submit(scan_port, ip, port): port for port in ports}
        for future in concurrent.futures.as_completed(futures):
            res = future.result()
            if res:
                open_ports.append(res)
                
    # Sort by port number
    open_ports.sort(key=lambda x: x['port'])
    
    # Analyze topology/landscape based on findings
    vulnerabilities_possible = []
    if any(p['port'] == 3389 for p in open_ports):
        vulnerabilities_possible.append("Exposed RDP port detected - High risk of brute force or BlueKeep.")
    if any(p['port'] == 445 for p in open_ports):
        vulnerabilities_possible.append("Exposed SMB port detected - High risk of EternalBlue/Ransomware lateral movement.")
    if any(p['port'] in [21, 23] for p in open_ports):
        vulnerabilities_possible.append("Insecure plain-text protocols (FTP/Telnet) detected.")
    if any(p['port'] in [3306, 5432, 1433, 27017] for p in open_ports):
        vulnerabilities_possible.append("Directly exposed database ports detected.")

    landscape = "Secure"
    if len(open_ports) > 5:
        landscape = "Broad attack surface with multiple exposed services."
    elif vulnerabilities_possible:
        landscape = "Targeted attack surface with critical exposed services."
        
    return {
        "target": target,
        "ip": ip,
        "scanned_ports_count": len(ports),
        "open_ports": open_ports,
        "derived_insights": {
            "threat_landscape": landscape,
            "potential_vulnerabilities": vulnerabilities_possible,
            "network_topology": f"Host exposing {len(open_ports)} recognized services."
        }
    }
