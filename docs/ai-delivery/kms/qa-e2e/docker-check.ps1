docker ps
docker exec campaign-postgres psql -U campaign_app -d campaign_kms -c "\dt"
