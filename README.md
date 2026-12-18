# SSED ESE Set B (AI316B) — Online Food Ordering System: Containerization, Kubernetes & Monitoring

| Particular | Details |
| --- | --- |
| **Student Name** | Archy Mittal |
| **University Roll No** | `2400291530046` |
| **Course / Paper** | SSED (AI316B) — End Semester Examination (Set B) |
| **Fork Repository** | https://github.com/ArchyMittal/SSED-ESE-Set-B |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-B |
| **Backend Docker Image** | `archymittal/food-backend:1.0.0` (`:latest`) — [Docker Hub](https://hub.docker.com/r/archymittal/food-backend) |
| **Frontend Docker Image** | `archymittal/food-frontend:1.0.0` (`:latest`) — [Docker Hub](https://hub.docker.com/r/archymittal/food-frontend) |

---

## 1. Architecture Overview

The Online Food Ordering System ("Campus Eats") is deployed across two Kubernetes namespaces on Minikube:

1. **Application Namespace (`food-ordering`)**
   - **Frontend (`frontend`):** Angular 18 SPA served by `nginx:alpine`, reverse-proxying `/api/` and `/actuator/` to `http://backend:8080`. Exposed via `NodePort` (`30080`) and `food-ingress` (`/`).
   - **Backend (`backend`):** Spring Boot `3.3.5` (Java 17) REST API exposing:
     - `GET /api/menu` — returns demo food items
     - `POST /api/orders` — accepts order JSON and returns a demo confirmation (`FOOD-<timestamp>`)
     - `GET /api/health` and `GET /health` — liveness/readiness health endpoints (`{"status":"ok"}`)
     - `GET /actuator/health`, `GET /actuator/info`, `GET /actuator/prometheus` — Spring Boot Actuator + Micrometer Prometheus metrics (including `http_server_requests_seconds_bucket` histograms)
   - **Database (`mysql`):** MySQL `8.0` Deployment backed by `mysql-pvc` (`1Gi`, `ReadWriteOnce`, default `standard` StorageClass) mounted at `/var/lib/mysql`, exposed internally via `mysql:3306` (`ClusterIP`).
   - **Configuration & Persistence Note:** `MenuController` serves its menu from an in-memory `CopyOnWriteArrayList` and returns demo order confirmations on `POST /api/orders`. MySQL JDBC configuration (`SPRING_DATASOURCE_URL`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`) is wired via `food-config` ConfigMap and `food-secret` Secret (lab/exam defaults only), and PVC persistence was verified across a `kubectl rollout restart deployment/mysql` test.

2. **Monitoring Namespace (`monitoring`)**
   - **Prometheus (`prometheus`):** Lightweight `prom/prometheus:v2.54.1` scraping `backend.food-ordering.svc.cluster.local:8080/actuator/prometheus` every `15s` under job `food-ordering-spring`.
   - **Grafana (`grafana`):** `grafana/grafana:11.3.0` pre-provisioned with the Prometheus datasource, the **Food Ordering Application Performance** dashboard, and the **HighP95Latency** alert rule.

---

## 2. Repository Layout

- `backend/Dockerfile`, `backend/.dockerignore` — Multi-stage Maven (`maven:3.9-eclipse-temurin-17-alpine`) → JRE (`eclipse-temurin:17-jre-alpine`, non-root `appuser`) build
- `frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/nginx.conf` — Multi-stage Node 20 (`node:20-alpine`) → `nginx:alpine` build
- `docker-compose.yml`, `.env.example` — Local Docker Compose stack (`mysql`, `backend`, `frontend`)
- `k8s/00-namespace.yaml` .. `k8s/07-ingress.yaml` — Kubernetes manifests for `food-ordering`
- `prometheus/prometheus.yml`, `k8s/monitoring/prometheus.yaml` — Prometheus config & deployment
- `grafana/food-ordering-dashboard.json`, `grafana/alerting-rules.yaml`, `k8s/monitoring/grafana.yaml` — Grafana dashboard, alert rule, & deployment
- `evidence/` — Evidence folders (`q1-docker`, `q1-kubernetes`, `q2-monitoring`) and [PR_DESCRIPTION.md](evidence/PR_DESCRIPTION.md)

---

## 3. Build & Docker Hub Commands

```powershell
# Build & tag backend and frontend images
docker build -t archymittal/food-backend:1.0.0 -t archymittal/food-backend:latest ./backend
docker build -t archymittal/food-frontend:1.0.0 -t archymittal/food-frontend:latest ./frontend

# Push to Docker Hub
docker push archymittal/food-backend:1.0.0
docker push archymittal/food-backend:latest
docker push archymittal/food-frontend:1.0.0
docker push archymittal/food-frontend:latest

# Optional local Docker Compose verification
docker compose up -d --build
```

---

## 4. Kubernetes Deployment & Reproduction Guide

### Step 1: Start Minikube & Apply Application Manifests (Q1)
```powershell
minikube start --driver=docker --cpus=2 --memory=3584
kubectl config current-context

kubectl apply -f k8s/
kubectl rollout status deployment/mysql -n food-ordering --timeout=300s
kubectl rollout status deployment/backend -n food-ordering --timeout=240s
kubectl rollout status deployment/frontend -n food-ordering --timeout=180s

kubectl get ns food-ordering
kubectl get pods,svc,pvc,ingress -n food-ordering
```

### Step 2: Verify MySQL PVC Persistence
```powershell
kubectl exec -n food-ordering deploy/mysql -- mysql -ufood -pchange-me food -e "CREATE TABLE IF NOT EXISTS persistence_check (id INT PRIMARY KEY, note VARCHAR(64)); INSERT INTO persistence_check VALUES (1, 'survived-restart') ON DUPLICATE KEY UPDATE note='survived-restart'; SELECT * FROM persistence_check;"
kubectl rollout restart deployment/mysql -n food-ordering
kubectl rollout status deployment/mysql -n food-ordering --timeout=240s
kubectl exec -n food-ordering deploy/mysql -- mysql -ufood -pchange-me food -e "SELECT * FROM persistence_check;"
```

### Step 3: Deploy Prometheus & Grafana (Q2)
```powershell
kubectl apply -f k8s/monitoring/prometheus.yaml
kubectl apply -f k8s/monitoring/grafana.yaml
kubectl rollout status deployment/prometheus -n monitoring --timeout=240s
kubectl rollout status deployment/grafana -n monitoring --timeout=240s
kubectl get pods,svc -n monitoring
```

---

## 5. Access Commands & URLs

Run each `kubectl port-forward` in its own terminal window to open the services in a browser:

| Service | Port-Forward Command | Local URL | Credentials / Notes |
| --- | --- | --- | --- |
| **Frontend (UI)** | `kubectl port-forward svc/frontend 8081:80 -n food-ordering` | http://localhost:8081 | Proxies `/api/*` and `/actuator/*` to backend |
| **Backend (API)** | `kubectl port-forward svc/backend 8080:8080 -n food-ordering` | http://localhost:8080 | `/health`, `/api/menu`, `POST /api/orders`, `/actuator/prometheus` |
| **Prometheus** | `kubectl port-forward svc/prometheus 9090:9090 -n monitoring` | http://localhost:9090 | Targets: http://localhost:9090/targets |
| **Grafana** | `kubectl port-forward svc/grafana 3000:3000 -n monitoring` | http://localhost:3000 | Lab default login: `admin` / `admin` |

*(Alternative on Minikube without `port-forward`: `minikube service frontend -n food-ordering`, `minikube service prometheus -n monitoring`, `minikube service grafana -n monitoring`.)*

---

## 6. PromQL Queries & Explanations

`management.metrics.distribution.percentiles-histogram.http.server.requests=true` is enabled in `backend/src/main/resources/application.properties` so Micrometer exports `http_server_requests_seconds_bucket` alongside `_count` and `_sum`.

1. **HTTP Request Rate (req/s)**
   ```promql
   sum(rate(http_server_requests_seconds_count[5m]))
   ```
   *Measures the aggregate per-second rate of all HTTP requests handled by the Spring Boot backend over a 5-minute sliding window.*

2. **95th Percentile HTTP Response Latency (seconds)**
   ```promql
   histogram_quantile(
     0.95,
     sum by (le) (
       rate(http_server_requests_seconds_bucket[5m])
     )
   )
   ```
   *Aggregates HTTP request duration histogram buckets across all routes/statuses and estimates the 95th percentile response latency in seconds.*

3. **HTTP 5xx Response Rate (req/s)**
   ```promql
   sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
   ```
   *Tracks the per-second rate of server-side `5xx` errors (`empty` / `0` when no `5xx` responses have occurred in the window).*

4. **Backend Target Availability (Panel 4)**
   ```promql
   up{job="food-ordering-spring"}
   ```
   *Uses Prometheus scrape health (`1` = `UP`, `0` = `DOWN`) since `kube-state-metrics` is not installed in the lightweight cluster.*

---

## 7. Grafana Dashboard & Alert Rule

- **Dashboard:** `Food Ordering Application Performance` ([grafana/food-ordering-dashboard.json](grafana/food-ordering-dashboard.json))
  1. **HTTP Request Rate over Time**
  2. **95th Percentile HTTP Response Latency (seconds)**
  3. **HTTP 5xx Response Rate**
  4. **Backend Target Availability**
- **Alert Rule:** `HighP95Latency` ([grafana/alerting-rules.yaml](grafana/alerting-rules.yaml))
  - **Evaluation Interval:** `1m` | **Pending Duration (`for`):** `2m`
  - **Condition (`$A > 1 && $B > 0.05`):** Fires when 95th percentile HTTP response latency (`$A`) exceeds `1s` for 2 consecutive minutes **and** total request rate (`$B`) exceeds `0.05 req/s`.
  - **Traffic Guard & NoData Handling:** Requiring `$B > 0.05` plus `noDataState: OK` prevents false alerts when the service is idle or has sparse traffic samples.

---

## 8. Evidence & Screenshot Checklist

Place captured screenshots in the directories below before final Moodle submission:

- **`evidence/q1-docker/`**
  - `docker build` / `docker images` / `docker push` output & Docker Hub repository view
- **`evidence/q1-kubernetes/`**
  - `kubectl get ns,pods,svc,pvc,ingress -n food-ordering`
  - Browser showing **Campus Eats** frontend menu loaded and demo order confirmation (`POST /api/orders`)
  - MySQL PVC persistence test before & after `kubectl rollout restart deployment/mysql`
- **`evidence/q2-monitoring/`**
  - `/actuator/prometheus` endpoint output
  - Prometheus **Targets** page showing `food-ordering-spring` `UP`
  - Prometheus **Graph** outputs for all 3 PromQL queries
  - Grafana **Food Ordering Application Performance** dashboard showing all 4 panels populated
  - Grafana **Alert rules** page showing `HighP95Latency` configured and evaluated (`Normal` / `Alerting` under test)
