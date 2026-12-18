# Pull Request Title

`[Set B] Containerization, Kubernetes Deployment & Prometheus/Grafana Monitoring — Archy Mittal (2400291530046)`

---

# Pull Request Description

## Student Details
- **Name:** Archy Mittal
- **University Roll No:** 2400291530046
- **Subject / Paper:** SSED (AI316B) — ESE Set B
- **Fork Repository:** https://github.com/ArchyMittal/SSED-ESE-Set-B
- **Upstream Repository:** https://github.com/atindeRR/SSED-ESE-Set-B
- **Docker Hub Images:**
  - `archymittal/food-backend:1.0.0` (and `:latest`)
  - `archymittal/food-frontend:1.0.0` (and `:latest`)

## Deployment & Monitoring Summary

### Q1 — Docker & Kubernetes (`food-ordering` Namespace)
- **Containerization:** Multi-stage Dockerfiles for Spring Boot backend (`maven:3.9-eclipse-temurin-17-alpine` → `eclipse-temurin:17-jre-alpine`, non-root user) and Angular 18 frontend (`node:20-alpine` → `nginx:alpine`), plus `docker-compose.yml` for local testing.
- **Kubernetes Manifests (`k8s/`):**
  - `00-namespace.yaml`: `food-ordering` Namespace
  - `01-configmap.yaml`: Non-sensitive MySQL & Spring Boot connection config (`food-config`)
  - `02-secret.yaml`: Lab/demo default credentials (`food-secret`)
  - `03-database-pvc.yaml`: `mysql-pvc` (`1Gi`, `ReadWriteOnce`, default StorageClass)
  - `04-database.yaml`: MySQL 8.0 Deployment (`Recreate` strategy, PVC mounted at `/var/lib/mysql`) + `mysql` ClusterIP Service (`3306`)
  - `05-backend.yaml`: Backend Deployment (`archymittal/food-backend:1.0.0`, resource requests/limits, readiness & liveness probes on `/health:8080`) + `backend` ClusterIP Service (`8080`)
  - `06-frontend.yaml`: Frontend Deployment (`archymittal/food-frontend:1.0.0`, resource requests/limits) + `frontend` NodePort Service (`80:30080`)
  - `07-ingress.yaml`: `food-ingress` routing `/` to `frontend:80`
- **Persistence & App Note:** `MenuController` serves demo menu items from an in-memory `CopyOnWriteArrayList` and returns demo order confirmations on `POST /api/orders`; MySQL JDBC configuration and PVC persistence were verified across a `kubectl rollout restart deployment/mysql` test.

### Q2 — Prometheus & Grafana (`monitoring` Namespace)
- **Metrics Instrumentation:** Enabled Spring Boot Actuator (`health`, `info`, `prometheus`) and HTTP server percentile histograms (`http_server_requests_seconds_bucket`) at `/actuator/prometheus`.
- **Prometheus (`k8s/monitoring/prometheus.yaml` & `prometheus/prometheus.yml`):** Scrapes `backend.food-ordering.svc.cluster.local:8080/actuator/prometheus` every `15s` under job `food-ordering-spring`.
- **Grafana Dashboard (`grafana/food-ordering-dashboard.json`):** Provisioned `"Food Ordering Application Performance"` with 4 panels:
  1. HTTP Request Rate over Time
  2. 95th Percentile HTTP Response Latency (seconds)
  3. HTTP 5xx Response Rate
  4. Backend Target Availability (`up{job="food-ordering-spring"}`)
- **Alert Rule (`grafana/alerting-rules.yaml`):** Provisioned `HighP95Latency` firing when p95 latency > `1s` for `2m` with a minimum traffic guard (`sum(rate(http_server_requests_seconds_count[5m])) > 0.05`) to prevent false alerts on idle traffic.

## Verification Checklist
- [x] Multi-stage backend & frontend Docker images built, tagged, and pushed to Docker Hub
- [x] Minikube cluster started and all `food-ordering` pods (`mysql`, `backend`, `frontend`) Running/Ready
- [x] `mysql-pvc` Bound and data verified persistent across `kubectl rollout restart deployment/mysql`
- [x] Backend `/health`, `/api/menu`, `POST /api/orders`, and `/actuator/prometheus` verified via Kubernetes Services & Nginx proxy
- [x] Prometheus target `food-ordering-spring` verified `UP` and all 3 PromQL queries executed
- [x] Grafana datasource, `"Food Ordering Application Performance"` dashboard, and `HighP95Latency` alert rule verified via API
- [ ] Screenshots attached in `evidence/` (captured locally via browser port-forward)
