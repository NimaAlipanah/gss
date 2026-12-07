param([string]$Db, [string]$SqlFile)
$docker = "integrated-system-campaign-second-postgres-1"
docker cp "c:\Integrated System\integrated-system-campaign-second\docs\ai-delivery\kms\qa-e2e\$SqlFile" "${docker}:/tmp/qa.sql"
docker exec "$docker" psql -U campaign_app -d $Db -f /tmp/qa.sql
