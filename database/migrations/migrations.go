package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_sessions_table", Run: createSessionsTable},
	{Name: "0001_01_01_000002_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000003_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_14_000001_add_role_to_users_table", Run: addRoleToUsersTable},
	{Name: "2026_12_14_000002_create_devices_table", Run: createDevicesTable},
	{Name: "2026_12_14_000003_create_tags_table", Run: createTagsTable},
	{Name: "2026_12_14_000004_create_samples_table", Run: createSamplesTable},
	{Name: "2026_12_14_000005_create_alarm_rules_table", Run: createAlarmRulesTable},
	{Name: "2026_12_14_000006_create_alarms_table", Run: createAlarmsTable},
	{Name: "2026_12_14_000007_create_audit_logs_table", Run: createAuditLogsTable},
	{Name: "2026_12_14_000008_create_tariffs_table", Run: createTariffsTable},
	{Name: "2026_12_14_000009_create_device_status_events_table", Run: createDeviceStatusEventsTable},
	{Name: "2026_12_14_000010_add_fallback_to_tags_table", Run: addFallbackToTagsTable},
}
