$docker = "integrated-system-campaign-second-postgres-1"
docker exec "$docker" psql -U campaign_app -d campaign_flow_orchestrator -c "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE '%instanc%' OR table_name LIKE '%state%' ORDER BY 1;"
