# SSED ESE Set B (AI316B) - Online Food Ordering System

| Particular | Details |
| --- | --- |
| **Student Name** | Archy Mittal |
| **University Roll No** | `2400291530046` |
| **Course / Paper** | SSED (AI316B) - End Semester Examination (Set B) |
| **Fork Repository** | https://github.com/ArchyMittal/SSED-ESE-Set-B |
| **Upstream Repository** | https://github.com/atindeRR/SSED-ESE-Set-B |
| **Backend Image** | `archymittal/food-backend:1.0.0` (`:latest`) - https://hub.docker.com/r/archymittal/food-backend |
| **Frontend Image** | `archymittal/food-frontend:1.0.1` (`:latest`; `:1.0.0` retained) - https://hub.docker.com/r/archymittal/food-frontend |

---

## 1. Architecture Overview

The Campus Eats Online Food Ordering System runs across two namespaces on Minikube:

1. **Application Namespace (`food-ordering`)**
   - **Frontend (`frontend`):** Angular 18 SPA served by `nginx:alpine`, reverse-proxying `/api/` and `/actuator/` to `http://backend:8080`. Exposed via `NodePort` (`30080`) and `food-ingress` (`/`).
   - **Backend (`backend`):** Spring Boot `3.3.5` (Java 17) REST API exposing:
     - `GET /api/menu` - returns menu items
     - `POST /api/orders` - accepts an order payload and returns confirmation (`FOOD-<timestamp>`)
     - `GET /api/health` and `GET /health` - health endpoints (`{"status":"ok"}`)
     - `GET /actuator/health`, `GET /actuator/info`, `GET /actuator/prometheus` - Spring Boot Actuator and Micrometer Prometheus metrics (with `http_server_requests_seconds_bucket` histograms enabled)
   - **Database (`mysql`):** MySQL `8.0` Deployment backed by `mysql-pvc` (`1Gi`, `ReadWriteOnce`, default `standard` StorageClass) mounted at `/var/lib/mysql`, exposed internally via `mysql:3306` (`ClusterIP`).
   - **Persistence Note:** `MenuController` serves its menu from an in-memory `CopyOnWriteArrayList` and returns demo order confirmations on `POST /api/orders`. MySQL JDBC environment variables (`SPRING_DATASOURCE_URL`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`) are wired through `food-config` and `food-secret` (lab defaults only), and PVC persistence was tested across a `kubectl rollout restart deployment/mysql` cycle.

2. **Monitoring Namespace (`monitoring`)**
   - **Prometheus (`prometheus`):** `prom/prometheus:v2.54.1` scraping `backend.food-ordering.svc.cluster.local:8080/actuator/prometheus` every `15s` under job `food-ordering-spring`.
   - **Grafana (`grafana`):** `grafana/grafana:11.3.0` provisioned with the Prometheus datasource, the **Food Ordering Application Performance** dashboard, and the **HighP95Latency** alert rule.

---

## 2. Repository Structure

- `backend/Dockerfile`, `backend/.dockerignore` - Multi-stage Maven (`maven:3.9-eclipse-temurin-17-alpine`) to JRE (`eclipse-temurin:17-jre-alpine`, non-root `appuser`) image build
- `frontend/Dockerfile`, `frontend/.dockerignore`, `frontend/nginx.conf` - Multi-stage Node 20 (`node:20-alpine`) to `nginx:alpine` image build
- `docker-compose.yml`, `.env.example` - Local Docker Compose setup (`mysql`, `backend`, `frontend`)
- `k8s/00-namespace.yaml` .. `k8s/07-ingress.yaml` - Kubernetes manifests for `food-ordering`
- `prometheus/prometheus.yml`, `k8s/monitoring/prometheus.yaml` - Prometheus scrape config and Kubernetes deployment
- `grafana/food-ordering-dashboard.json`, `grafana/alerting-rules.yaml`, `k8s/monitoring/grafana.yaml` - Grafana dashboard export, alert rule provisioning, and Kubernetes deployment
- `PR_DESCRIPTION.md` - Pull request title, deployment summary, and verification checklist

---

## 3. Build & Registry Commands

```powershell
# Build & tag images
docker build -t archymittal/food-backend:1.0.0 -t archymittal/food-backend:latest ./backend
docker build -t archymittal/food-frontend:1.0.1 -t archymittal/food-frontend:latest ./frontend

# Push to Docker Hub
docker push archymittal/food-backend:1.0.0
docker push archymittal/food-backend:latest
docker push archymittal/food-frontend:1.0.1
docker push archymittal/food-frontend:latest

# Local Docker Compose test
docker compose up -d --build
```

---

## 4. Kubernetes Deployment & Verification Steps

### Step 1: Start Minikube & Deploy Application (Q1)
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

### Step 2: Verify MySQL Persistence Across Pod Restart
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

## 5. Service Access URLs

Run each `kubectl port-forward` command in a separate terminal window:

| Service | Port-Forward Command | URL | Notes |
| --- | --- | --- | --- |
| **Frontend (UI)** | `kubectl port-forward svc/frontend 8081:80 -n food-ordering` | http://localhost:8081 | Proxies `/api/*` and `/actuator/*` to backend |
| **Backend (API)** | `kubectl port-forward svc/backend 8080:8080 -n food-ordering` | http://localhost:8080 | `/health`, `/api/menu`, `POST /api/orders`, `/actuator/prometheus` |
| **Prometheus** | `kubectl port-forward svc/prometheus 9090:9090 -n monitoring` | http://localhost:9090 | Targets: http://localhost:9090/targets |
| **Grafana** | `kubectl port-forward svc/grafana 3000:3000 -n monitoring` | http://localhost:3000 | Lab login: `admin` / `admin` |

Alternative on Minikube: `minikube service frontend -n food-ordering`, `minikube service prometheus -n monitoring`, and `minikube service grafana -n monitoring`.

---

## 6. PromQL Queries & Explanations

`management.metrics.distribution.percentiles-histogram.http.server.requests=true` is configured in `backend/src/main/resources/application.properties` so Micrometer exposes `http_server_requests_seconds_bucket`.

1. **HTTP Request Rate (req/s)**
   ```promql
   sum(rate(http_server_requests_seconds_count[5m]))
   ```
   Computes the total per-second rate of HTTP requests served by the backend over a 5-minute window.

2. **95th Percentile HTTP Response Latency (seconds)**
   ```promql
   histogram_quantile(
     0.95,
     sum by (le) (
       rate(http_server_requests_seconds_bucket[5m])
     )
   )
   ```
   Combines histogram buckets across endpoints and status codes to compute the 95th percentile response time in seconds.

3. **HTTP 5xx Response Rate (req/s)**
   ```promql
   sum(rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
   ```
   Monitors server-side `5xx` errors per second (returns an empty vector when no `5xx` responses occur in the window).

4. **Backend Target Availability (Panel 4)**
   ```promql
   up{job="food-ordering-spring"}
   ```
   Uses Prometheus target health (`1` = UP, `0` = DOWN) because `kube-state-metrics` is not installed in the Minikube setup.

---

## 7. Grafana Dashboard & Alert Rule

- **Dashboard:** `Food Ordering Application Performance` ([grafana/food-ordering-dashboard.json](grafana/food-ordering-dashboard.json))
  1. HTTP Request Rate over Time
  2. 95th Percentile HTTP Response Latency (seconds)
  3. HTTP 5xx Response Rate
  4. Backend Target Availability
- **Alert Rule:** `HighP95Latency` ([grafana/alerting-rules.yaml](grafana/alerting-rules.yaml))
  - **Evaluation Interval:** `1m` | **Pending Window (`for`):** `2m`
  - **Condition (`$A > 1 && $B > 0.05`):** Fires when 95th percentile HTTP latency (`$A`) stays above `1s` for 2 consecutive minutes while total request rate (`$B`) exceeds `0.05 req/s`.
  - **Traffic Guard:** Requiring `$B > 0.05` alongside `noDataState: OK` avoids false alerts during idle periods.

---

## 8. Evidence & Screenshot Checklist (Word Evidence Submission)

All deployment and monitoring screenshots are compiled in the Word evidence document submitted on Moodle (`Archy_Mittal_AIML_SSED_ESE_Screenshots.pdf`):

- **Q1 - Docker**
  - `docker build`, `docker images`, and `docker push` output / Docker Hub tags (`food-backend:1.0.0`, `food-frontend:1.0.1`)
- **Q1 - Kubernetes**
  - `kubectl get ns,pods,svc,pvc,ingress -n food-ordering`
  - Browser view of Campus Eats menu and order confirmation (`POST /api/orders`)
  - MySQL PVC persistence check before and after `kubectl rollout restart deployment/mysql`
- **Q2 - Monitoring & Alerting**
  - `/actuator/prometheus` output
  - Prometheus Targets page showing `food-ordering-spring` UP
  - Prometheus Graph outputs for all 3 PromQL queries
  - Grafana `Food Ordering Application Performance` dashboard with all 4 panels
  - Grafana Alert rules page showing `HighP95Latency` evaluation status
