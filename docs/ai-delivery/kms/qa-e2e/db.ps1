param([string]$Mode, [string]$Sql)
$docker = "integrated-system-campaign-second-postgres-1"
if ($Mode -eq "exec") {
  docker exec "$docker" psql -U campaign_app -d campaign_kms -v ON_ERROR_STOP=1 -f /tmp/qa.sql
}
if ($Mode -eq "sql") {
  docker exec -i "$docker" psql -U campaign_app -d campaign_kms -v ON_ERROR_STOP=1 -c $Sql
}
