# OLT Manager Pro

OLT Manager Pro is a production-grade, multi-vendor OLT centralized management and monitoring platform designed for high-availability ISP networks. It combines an asynchronous background SNMP poller, SSH config backups, JWT sessions, and a real-time responsive industrial dark NOC dashboard.

## 📡 Technology Stack

### Backend Services
*   **Core API Engine**: Node.js & Express with full ES module support.
*   **Database (PostgreSQL)**: Persists devices, ONUs, Interfaces, active/acknowledged Alarms, configuration Backups, and compliance Audit logs. Managed through Sequelize ORM.
*   **Caching & Queuing (Redis)**: Performance cache layer ensuring sub-second REST API response times for global subscriber searches.
*   **Asynchronous Poller Engine**: Continuous background daemon walking MIB-II interface groups and vendor GPON/EPON tables.
*   **Secure SSH Shell**: Integrates `ssh2` to capture live hardware configs.
*   **WebSockets (`ws`)**: Broadcasts instant telemetry status logs and alert triggers to all connected NOC screens.

### Frontend Client
*   **Platform**: React 18, Vite bundler, Tailwind CSS 3 dark telco theme.
*   **Visualizations**: Recharts Area, Line, and Pie graphs.
*   **Real-time Alerts**: Web Audio API synthesized warning beeps.

---

## 🛠️ Folder Structure

```
ISP-OLT-Manager/
├── backend/                  # Node.js + Express + net-snmp API
│   ├── src/
│   │   ├── config/           # DB & Redis connection hooks
│   │   ├── controllers/      # Route controllers (Auth, Alarms, stats)
│   │   ├── middleware/       # JWT auth role constraints
│   │   ├── models/           # PostgreSQL Sequelize models
│   │   ├── routes/           # Express router endpoints
│   │   ├── services/
│   │   │   ├── poller/       # SNMP polling engine & vendor collectors
│   │   │   ├── ssh/          # SSH config backup runner
│   │   │   └── ws.js         # WebSocket server upgrades handler
│   │   └── index.js          # Main entry server file
│   ├── package.json
│   └── Dockerfile
├── frontend/                 # React + Vite static client
│   ├── src/
│   │   ├── App.jsx           # Main Single Page App NOC Layout
│   │   ├── index.css         # Shimmer skeletons, grid overlays
│   │   └── main.jsx          # DOM entry mount
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── Dockerfile
├── kubernetes/               # Cluster deployments
└── docker-compose.yml        # Multi-container local config
```

---

## 🐳 Quickstart Container Launch

Ensure you have **Docker** and **Docker Compose** installed. Run the following command in the project root:

```bash
docker compose up --build -d
```

This command automatically pulls, configures, and boots:
1.  **PostgreSQL (`olt-manager-db`)**: Persists schemas on host volume.
2.  **Redis (`olt-manager-redis`)**: High-speed caches.
3.  **Backend API (`olt-manager-backend`)**: Binds on port `5000`. Auto-initializes PostgreSQL schemas and seeds the default admin user.
4.  **Frontend web client (`olt-manager-frontend`)**: Served via Nginx, bound on host port **`80`** (or `http://localhost`).

### Default Operator Credentials

Login at `http://localhost/` using:
*   **Operator Email**: `admin@oltmanager.pro`
*   **Access Key**: `admin123`

---

## ⚡ Multi-Vendor Collector Registry

The background poller engine implements a robust **Vendor Abstraction Layer**. It automatically checks host reachability via connection latency pings. When online, it walks standard MIB-II systems and loads private vendor-specific OIDs:
*   **VSOL**: CPU OID `1.3.6.1.4.1.37949.2.1.2.2.0`, Temp OID `1.3.6.1.4.1.37949.2.1.2.10.0`
*   **CDATA**: CPU OID `1.3.6.1.4.1.34592.1.3.1.1.0`, Temp OID `1.3.6.1.4.1.34592.1.3.1.4.0`
*   **BDCOM**: CPU OID `1.3.6.1.4.1.5504.1.1.1.0`, Memory OID `1.3.6.1.4.1.5504.1.1.2.0`
*   **ZTE**: CPU OID `1.3.6.1.4.1.3902.1012.3.28.1.1.1.3.1`
*   **Huawei (MA5800)**: CPU OID `1.3.6.1.4.1.2011.6.3.4.1.2.0.0.0`, GPON ONU walk tables (`1.3.6.1.4.1.2011.6.128.1.1.2.*`)
*   **Nokia (7360 ISAM)**: CPU OID `1.3.6.1.4.1.637.61.1.9.3.4.1.3`
*   **FiberHome & Raisecom**: Inherits core enterprise MIB-II tables.

### High-Fidelity Simulation Driver
To test and demonstrate the system without real OLT chassis:
Add an OLT with IP **`127.0.0.1`** (or name containing **`simulation`**). The engine bypasses socket calls, activates an integrated simulation driver, populates high-density PON ports, fluctuating optical signals, inbound/outbound traffic loads, and registers ONUs that can be administratively enabled, disabled, and rebooted dynamically!
