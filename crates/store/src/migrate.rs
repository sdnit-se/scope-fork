use sqlx::{AssertSqlSafe, Connection, PgConnection};

use crate::{options, workspace};

const MIGRATIONS: [&str; 13] = [
    include_str!("migrations/1_capture.sql"),
    include_str!("migrations/2_bridge.sql"),
    include_str!("migrations/3_write.sql"),
    include_str!("migrations/4_connect.sql"),
    include_str!("migrations/5_session.sql"),
    include_str!("migrations/6_list.sql"),
    include_str!("migrations/7_image.sql"),
    include_str!("migrations/8_junction.sql"),
    include_str!("migrations/9_short.sql"),
    include_str!("migrations/10_row_permissions.sql"),
    include_str!("migrations/11_sortera.sql"),
    include_str!("migrations/12_sortera_activity.sql"),
    include_str!("migrations/13_inbox_state.sql"),
];

const CURRENT: &str = "SELECT EXISTS (SELECT FROM pg_trigger WHERE tgname = 'scope_capture'
  AND obj_description(oid, 'pg_trigger') = md5($1) || ' ' || xmin::text)";

const ORDER: &str = "LOCK TABLE person IN SHARE ROW EXCLUSIVE MODE;
DO $$ BEGIN
  IF to_regclass('scope.history') IS NOT NULL THEN
    LOCK TABLE scope.history, scope.event IN ACCESS EXCLUSIVE MODE;
  END IF;
END $$";

const MARK: &str = "SELECT set_config('scope.migrated', md5($1) || ' ' || xmin::text, true)::text
FROM pg_trigger WHERE tgname = 'scope_capture' AND tgrelid = 'person'::regclass";

const RECORD: &str = "DO $$ BEGIN
  EXECUTE format('COMMENT ON TRIGGER scope_capture ON person IS %L', current_setting('scope.migrated'));
END $$";

const PASSWORD: &str = "DO $$ BEGIN
  EXECUTE format('ALTER ROLE scope_server LOGIN PASSWORD %L', current_setting('scope.password'));
EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'The password of scope_server cannot be set: %', SQLERRM;
END $$";

pub async fn migrate(
    url: &str,
    password: Option<&str>,
    server_password: Option<&str>,
) -> Result<(), String> {
    let refused = |error: sqlx::Error| format!("The migration was refused: {error}");
    let options = options("SCOPE_ADMIN_DATABASE_URL", url, password)?;
    let mut connection = PgConnection::connect_with(&options).await.map_err(refused)?;
    let migrations = MIGRATIONS.concat();
    let current: bool = sqlx::query_scalar(CURRENT)
        .bind(&migrations)
        .fetch_one(&mut connection)
        .await
        .map_err(refused)?;
    let schema = if current { None } else { Some(workspace(&mut connection).await?.0) };
    let mut transaction = connection.begin().await.map_err(refused)?;
    if let Some(schema) = schema {
        sqlx::query("SELECT set_config('search_path', $1, true)")
            .bind(format!("\"{schema}\""))
            .execute(&mut *transaction)
            .await
            .map_err(refused)?;
        sqlx::raw_sql(ORDER).execute(&mut *transaction).await.map_err(refused)?;
        for migration in MIGRATIONS {
            sqlx::raw_sql(AssertSqlSafe(migration))
                .execute(&mut *transaction)
                .await
                .map_err(refused)?;
        }
        sqlx::query(MARK).bind(&migrations).execute(&mut *transaction).await.map_err(refused)?;
        sqlx::raw_sql(RECORD).execute(&mut *transaction).await.map_err(refused)?;
    }
    if let Some(server_password) = server_password {
        sqlx::query("SELECT set_config('scope.password', $1, true)")
            .bind(server_password)
            .execute(&mut *transaction)
            .await
            .map_err(refused)?;
        sqlx::raw_sql(PASSWORD).execute(&mut *transaction).await.map_err(refused)?;
    }
    transaction.commit().await.map_err(refused)
}
