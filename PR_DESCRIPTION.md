# Pull Request Title

`[Set B] Containerization, Kubernetes Deployment & Monitoring - Archy Mittal (2400291530046)`

---

# Pull Request Description

## Student Information
- **Name:** Archy Mittal
- **University Roll No:** 2400291530046
- **Subject:** SSED (AI316B) - ESE Set B
- **Fork URL:** https://github.com/ArchyMittal/SSED-ESE-Set-B
- **Upstream URL:** https://github.com/atindeRR/SSED-ESE-Set-B
- **Docker Hub Images:**
  - `archymittal/food-backend:1.0.0` (and `:latest`)
  - `archymittal/food-frontend:1.0.1` (and `:latest`)

## Deployment & Monitoring Summary

### Q1 - Docker & Kubernetes (`food-ordering` Namespace)
- **Containerization:** Multi-stage Dockerfiles for the Spring Boot backend (`maven:3.9-eclipse-temurin-17-alpine` -> `eclipse-temurin:17-jre-alpine`, non-root `appuser`) and Angular 18 frontend (`node:20-alpine` -> `nginx:alpine`), plus `docker-compose.yml` for local testing.
- **Kubernetes Manifests (`k8s/`):**
  - `00-namespace.yaml`: `food-ordering` Namespace
  - `01-configmap.yaml`: MySQL and Spring Boot connection config (`food-config`)
  - `02-secret.yaml`: Lab default credentials (`food-secret`)
  - `03-database-pvc.yaml`: `mysql-pvc` (`1Gi`, `ReadWriteOnce`, default StorageClass)
  - `04-database.yaml`: MySQL 8.0 Deployment (`Recreate` strategy, PVC at `/var/lib/mysql`) and `mysql` ClusterIP Service (`3306`)
  - `05-backend.yaml`: Backend Deployment (`archymittal/food-backend:1.0.0`, resource requests/limits, readiness and liveness probes on `/health:8080`) and `backend` ClusterIP Service (`8080`)
  - `06-frontend.yaml`: Frontend Deployment (`archymittal/food-frontend:1.0.1`, resource requests/limits) and `frontend` NodePort Service (`80:30080`)
  - `07-ingress.yaml`: `food-ingress` routing `/` to `frontend:80`
- **App & Persistence Notes:** `MenuController` serves demo menu items from an in-memory `CopyOnWriteArrayList` and returns demo order confirmations on `POST /api/orders`. MySQL environment wiring and PVC persistence were tested across `kubectl rollout restart deployment/mysql`.

### Q2 - Prometheus & Grafana (`monitoring` Namespace)
- **Spring Boot Metrics:** Actuator endpoints (`health`, `info`, `prometheus`) and HTTP percentile histograms (`http_server_requests_seconds_bucket`) exposed at `/actuator/prometheus`.
- **Prometheus (`k8s/monitoring/prometheus.yaml`, `prometheus/prometheus.yml`):** Scrapes `backend.food-ordering.svc.cluster.local:8080/actuator/prometheus` every `15s` under job `food-ordering-spring`.
- **Grafana Dashboard (`grafana/food-ordering-dashboard.json`):** Provisioned `"Food Ordering Application Performance"` with 4 panels:
  1. HTTP Request Rate over Time
  2. 95th Percentile HTTP Response Latency (seconds)
  3. HTTP 5xx Response Rate
  4. Backend Target Availability (`up{job="food-ordering-spring"}`)
- **Alert Rule (`grafana/alerting-rules.yaml`):** Provisioned `HighP95Latency` firing when p95 latency > `1s` for `2m` with a minimum traffic guard (`sum(rate(http_server_requests_seconds_count[5m])) > 0.05`) to prevent false alerts when idle.

## Verification Checklist
- [x] Multi-stage backend (`1.0.0`) and frontend (`1.0.1`) Docker images built, tagged, and pushed to Docker Hub
- [x] Minikube cluster running with `mysql`, `backend`, and `frontend` pods Ready
- [x] `mysql-pvc` Bound and data retained across `kubectl rollout restart deployment/mysql`
- [x] `/health`, `/api/menu`, `POST /api/orders`, and `/actuator/prometheus` verified through Services and Nginx proxy
- [x] Prometheus target `food-ordering-spring` UP and all 3 PromQL queries verified
- [x] Grafana datasource, `"Food Ordering Application Performance"` dashboard, and `HighP95Latency` alert rule verified via API
- [x] Screenshots compiled in the Word/PDF evidence submission for Moodle
