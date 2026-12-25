use ops::Registry;
use serde_json::{Value, json};
use sqlx::{AssertSqlSafe, PgPool};
use store::Store;
use twenty::sign_in::actor;

use crate::db::{ANNA, captured, database, now};

struct Scope {
    store: Store,
    registry: Registry,
    admin: PgPool,
}

async fn scope() -> Scope {
    let database = database().await;
    let store = Store::connect(&database.server, None).await.unwrap();
    let operations = crm::operations().into_iter().map(|op| op.bind(store.clone())).collect();
    let admin = PgPool::connect(&database.admin).await.unwrap();
    Scope { store, registry: Registry { name: "scope", instructions: "", operations }, admin }
}

impl Scope {
    async fn call(&self, who: &str, name: &str, input: Value) -> Result<Value, &'static str> {
        let actor = actor(&self.store, &captured(who, "token"), now(), "30d", &[]).await.unwrap();
        let answer = self.registry.call(actor, name, input).await;
        answer.map(|raw| serde_json::from_str(raw.get()).unwrap()).map_err(|refusal| refusal.code)
    }

    async fn find(&self, who: &str, mut input: Value) -> Result<Value, &'static str> {
        input["object"] = json!("person");
        self.call(who, "records.find", input).await
    }
}

fn names(found: &Value) -> Vec<&str> {
    let rows = found["rows"].as_array().unwrap();
    rows.iter().map(|row| row["name"]["lastName"].as_str().unwrap_or_default()).collect()
}

#[tokio::test]
async fn an_agent_pages_through_people_in_swedish_name_order_without_the_deleted_ones() {
    let scope = scope().await;
    let fields = json!(["name", "emails", "jobTitle", "company"]);
    let by_name = json!({ "field": "name" });
    let first = scope
        .find("admin", json!({ "fields": fields, "sort": by_name, "limit": 3 }))
        .await
        .unwrap();
    assert_eq!(names(&first), ["Berg", "", "Lund"]);
    assert_eq!(first["rows"][0]["id"], ANNA);
    assert_eq!(first["rows"][0]["company"]["name"], "Nordkraft AB");
    assert_eq!(first["rows"][0]["jobTitle"], "VD");
    assert_eq!(first["rows"][0]["emails"]["primaryEmail"], "anna.berg@nordkraft.se");
    assert_eq!(first["rows"][1]["name"]["firstName"], "  Cecilia ");
    assert!(first["rows"][2]["emails"]["primaryEmail"].is_null());
    assert_eq!(first["withheld"], json!([]));
    let input = json!({ "fields": fields, "sort": by_name, "limit": 3, "after": first["next"] });
    let second = scope.find("admin", input).await.unwrap();
    assert_eq!(names(&second), ["Lind", "Ågren", "Holm"]);
    assert!(second["rows"][0]["company"].is_null());
    let input = json!({ "fields": fields, "sort": by_name, "limit": 3, "after": second["next"] });
    let last = scope.find("admin", input).await.unwrap();
    assert_eq!(names(&last), ["Öberg"]);
    assert_eq!(last["next"], Value::Null);

    let found = scope.find("admin", json!({ "search": " NORDKRAFT " })).await.unwrap();
    assert_eq!(names(&found), ["Berg"]);
    for input in [
        json!({ "limit": 0 }),
        json!({ "limit": 2001 }),
        json!({ "serach": "Berg" }),
        json!({ "fields": ["shoeSize"] }),
        json!({ "sort": { "field": "phones" } }),
    ] {
        assert_eq!(scope.find("admin", input.clone()).await, Err("input.invalid"), "{input}");
    }
    let unknown = json!({ "object": "spaceship" });
    assert_eq!(scope.call("admin", "records.find", unknown).await, Err("input.invalid"));
}

#[tokio::test]
async fn a_role_that_may_not_read_an_object_or_a_field_gets_neither() {
    let scope = scope().await;
    assert_eq!(scope.find("blind", json!({})).await, Err("forbidden"));
    for (who, field) in [("masked", "emails"), ("untitled", "jobTitle"), ("companyless", "company")]
    {
        let found = scope.find(who, json!({ "limit": 200 })).await.unwrap();
        assert_eq!(found["withheld"], json!([field]), "{who}");
        let rows = found["rows"].as_array().unwrap();
        assert_eq!(rows.len(), 7, "{who}");
        assert!(rows.iter().all(|row| row.get(field).is_none()), "{who} sees {field}");
        let described = scope.call(who, "records.describe", json!({ "object": "person" })).await;
        let described = described.unwrap()["fields"].to_string();
        assert!(!described.contains(&format!(r#""name":"{field}""#)), "{who} is told of {field}");
    }
    let searched = scope.find("masked", json!({ "search": "anna.berg@" })).await.unwrap();
    assert_eq!(names(&searched), Vec::<&str>::new());
    let sorted = scope.find("masked", json!({ "sort": { "field": "emails" } })).await;
    assert_eq!(sorted, Err("forbidden"));
}

#[tokio::test]
async fn a_role_with_row_rules_leaves_that_object_to_twenty() {
    let scope = scope().await;
    let rule = r#"INSERT INTO core."rowLevelPermissionPredicate"
        ("workspaceId", "roleId", "objectMetadataId", "fieldMetadataId", "universalIdentifier", "applicationId", value)
        SELECT r."workspaceId", r.id, o.id, f.id, gen_random_uuid(), r."applicationId", '"Manager"'
        FROM core.role r JOIN core."objectMetadata" o ON o."workspaceId" = r."workspaceId"
        JOIN core."fieldMetadata" f ON f."objectMetadataId" = o.id
        WHERE r.label = 'Scope test: no e-mail' AND o."nameSingular" = 'person' AND f.name = 'jobTitle'"#;
    assert_eq!(sqlx::query(rule).execute(&scope.admin).await.unwrap().rows_affected(), 1);
    let actor = actor(&scope.store, &captured("masked", "token"), now(), "30d", &[]).await.unwrap();
    for (operation, input) in [
        ("records.find", json!({"object": "person"})),
        ("records.search", json!({"object": "person", "search": "Manager"})),
        ("people.update", json!({})),
    ] {
        let refusal = scope.registry.call(actor.clone(), operation, input).await.unwrap_err();
        assert_eq!(refusal.code, "forbidden");
        assert!(refusal.sentence.contains("row-level"));
    }
    let companies = json!({"object": "company", "fields": ["people"]});
    let found = scope.call("masked", "records.find", companies).await.unwrap();
    assert_eq!(found["withheld"], json!(["people"]));
    assert!(scope.find("admin", json!({})).await.is_ok());
    sqlx::query(r#"UPDATE core."rowLevelPermissionPredicate" SET "deletedAt" = now()"#)
        .execute(&scope.admin)
        .await
        .unwrap();
    assert!(scope.find("masked", json!({})).await.is_ok());
}

#[tokio::test]
async fn a_list_asks_for_its_columns_sorts_by_one_and_pages_into_the_whole_list() {
    let scope = scope().await;
    let input = json!({ "fields": ["name", "company"], "sort": { "field": "company", "direction": "desc" }, "limit": 2000 });
    let rows = scope.find("admin", input).await.unwrap()["rows"].as_array().unwrap().clone();
    assert_eq!(rows.len(), 7);
    assert_eq!(rows[0]["company"]["name"], "Nordkraft AB");
    assert!(rows[0].get("jobTitle").is_none());
    assert!(rows[6].get("company").is_none(), "people without a company come last");
    let ids = |found: Value| {
        found["rows"].as_array().unwrap().iter().map(|row| row["id"].clone()).collect::<Vec<_>>()
    };
    let by_created = |limit: usize, after: &Value| json!({ "fields": [], "sort": { "field": "createdAt", "direction": "desc" }, "limit": limit, "after": after });
    let first = scope.find("admin", by_created(3, &Value::Null)).await.unwrap();
    let rest = scope.find("admin", by_created(2000, &first["next"])).await.unwrap();
    let whole = ids(scope.find("admin", by_created(2000, &Value::Null)).await.unwrap());
    assert_eq!([ids(first), ids(rest)].concat(), whole, "pages join into the whole list");
}

#[tokio::test]
async fn a_custom_object_comes_back_with_each_value_shaped_by_its_type() {
    let scope = scope().await;
    let insert = format!(
        r#"INSERT INTO workspace_snapshot._gadget (id, name, remark, serial, size, fits, "priceAmountMicros", "priceCurrencyCode",
          active, weight, "madeOn", "checkedAt", "sitePrimaryLinkUrl", "manualMarkdown", "depotAddressCity", tags,
          "contactEmailsPrimaryEmail", "keeperFirstName", "keeperLastName", "hotlinePrimaryPhoneNumber", "makerId", "holderId",
          "createdByName", "updatedByName")
        VALUES ('30000000-0000-4000-8000-000000000001', 'Spak', 'Ny', '40000000-0000-4000-8000-000000000001', 'SMALL', '{{SMALL,LARGE}}',
          1500000, 'SEK', true, 2.5, '2026-12-01', '2026-12-11 10:00:00+00', 'https://spak.example', '# Manual', 'Malmö', '{{blå,röd}}',
          'spak@example.se', 'Kim', 'Alm', '701234567', '20000000-0000-4000-8000-000000000001', '{ANNA}', 'Test', 'Test')"#
    );
    sqlx::raw_sql(AssertSqlSafe(insert)).execute(&scope.admin).await.unwrap();
    for (needle, field) in [
        ("LARGE", "fits"),
        ("krona", "price"),
        ("1.5", "price"),
        ("2.5", "weight"),
        ("RÖD", "tags"),
        ("Kim Alm", "keeper"),
        ("MALMÖ", "depot"),
        ("Anna Berg", "holder"),
    ] {
        let input = json!({"object": "gadget", "search": needle, "currencies": [{"value": "SEK", "label": "Swedish krona"}]});
        let found = scope.call("admin", "records.search", input).await.unwrap();
        let hit = found["matches"]
            .as_array()
            .unwrap()
            .iter()
            .find(|hit| hit["id"] == "30000000-0000-4000-8000-000000000001")
            .unwrap();
        assert_eq!(hit["field"], field, "{needle}");
    }
    let spak = json!({ "object": "gadget", "search": "Spak" });
    let found = scope.call("admin", "records.find", spak).await.unwrap();
    let row = &found["rows"][0];
    let expected = json!({
        "id": "30000000-0000-4000-8000-000000000001", "name": "Spak", "remark": "Ny",
        "serial": "40000000-0000-4000-8000-000000000001", "size": "SMALL", "fits": ["SMALL", "LARGE"],
        "price": { "amountMicros": 1500000, "currencyCode": "SEK" }, "active": true, "weight": 2.5,
        "madeOn": "2026-12-01", "checkedAt": "2026-12-11T10:00:00.000000Z", "site": { "primaryLinkUrl": "https://spak.example" },
        "manual": { "markdown": "# Manual" }, "depot": { "addressCity": "Malmö" }, "tags": ["blå", "röd"],
        "contactEmails": { "primaryEmail": "spak@example.se" }, "keeper": { "firstName": "Kim", "lastName": "Alm" },
        "hotline": { "primaryPhoneNumber": "701234567" },
        "maker": { "id": "20000000-0000-4000-8000-000000000001", "name": "Nordkraft AB" },
        "holder": { "id": ANNA, "name": "Anna Berg" },
    });
    for (field, value) in expected.as_object().unwrap() {
        assert_eq!(&row[field], value, "{field}");
    }
    let described =
        scope.call("admin", "records.describe", json!({ "object": "gadget" })).await.unwrap();
    let field = |name: &str| {
        described["fields"]
            .as_array()
            .unwrap()
            .iter()
            .find(|field| field["name"] == name)
            .cloned()
            .unwrap()
    };
    assert_eq!(described["label"], "Gadget");
    assert_eq!(
        field("size")["options"][1],
        json!({ "value": "LARGE", "label": "Large", "color": "red" })
    );
    assert_eq!(
        (field("maker")["target"].clone(), field("holder")["type"].clone()),
        (json!("company"), json!("RELATION"))
    );
    assert_eq!(
        (field("price")["sortable"].clone(), field("tags")["sortable"].clone()),
        (json!(true), json!(false))
    );
    let sorted = json!({ "object": "gadget", "sort": { "field": "holder" }, "fields": ["holder"], "search": "Spak" });
    assert_eq!(
        scope.call("admin", "records.find", sorted).await.unwrap()["rows"][0]["holder"]["name"],
        "Anna Berg"
    );
}

#[tokio::test]
async fn system_objects_are_refused_but_a_relation_to_one_shows_its_name() {
    let scope = scope().await;
    for name in ["records.find", "records.describe"] {
        let answer = scope.call("admin", name, json!({ "object": "workspaceMember" })).await;
        assert_eq!(answer, Err("input.invalid"), "{name}");
    }
    let owner = captured("admin", "member");
    let owned = r#"UPDATE workspace_snapshot.company SET "accountOwnerId" = $1::uuid"#;
    sqlx::query(owned).bind(&owner).execute(&scope.admin).await.unwrap();
    let input =
        json!({ "object": "company", "fields": ["name", "accountOwner"], "search": "Nordkraft" });
    let found = scope.call("admin", "records.find", input).await.unwrap();
    assert_eq!(found["rows"][0]["accountOwner"]["id"], owner.as_str());
    assert_eq!(found["rows"][0]["accountOwner"]["name"], "Tim Apple");
    let gone = captured("frozen", "member");
    sqlx::query(owned).bind(&gone).execute(&scope.admin).await.unwrap();
    let removed = r#"UPDATE workspace_snapshot."workspaceMember" SET "deletedAt" = now() WHERE id = $1::uuid"#;
    sqlx::query(removed).bind(&gone).execute(&scope.admin).await.unwrap();
    let input = json!({ "object": "company", "fields": ["accountOwner"], "search": "Nordkraft" });
    let found = scope.call("admin", "records.find", input).await.unwrap();
    assert!(found["rows"][0].get("accountOwner").is_none(), "a removed member is not shown");
}

#[tokio::test]
async fn what_twenty_switched_off_is_not_offered_or_served() {
    let scope = scope().await;
    for name in ["records.find", "records.describe"] {
        let answer = scope.call("admin", name, json!({ "object": "dashboard" })).await;
        assert_eq!(answer, Err("input.invalid"), "{name} of a deactivated object");
    }
    let person =
        scope.call("admin", "records.describe", json!({ "object": "person" })).await.unwrap();
    assert!(
        !person["fields"].to_string().contains(r#""name":"linkedinLink""#),
        "a deactivated field"
    );
    assert_eq!(
        scope.find("admin", json!({ "fields": ["linkedinLink"] })).await,
        Err("input.invalid")
    );
    let gadget =
        scope.call("admin", "records.describe", json!({ "object": "gadget" })).await.unwrap();
    assert!(
        !gadget["fields"].to_string().contains(r#""name":"chore""#),
        "a relation to a deactivated object"
    );
}

#[tokio::test]
async fn an_answer_stops_at_its_byte_budget_and_the_rest_follows_on_the_next_page() {
    let scope = scope().await;
    let big = r#"INSERT INTO workspace_snapshot._gadget (name, "manualMarkdown", "createdByName", "updatedByName")
        SELECT 'Stor ' || g, repeat('x', 300000), 'Test', 'Test' FROM generate_series(1, 10) g"#;
    sqlx::raw_sql(big).execute(&scope.admin).await.unwrap();
    let page = |after: Value| json!({ "object": "gadget", "fields": ["name", "manual"], "search": "Stor ", "limit": 2000, "after": after });
    let first = scope.call("admin", "records.find", page(Value::Null)).await.unwrap();
    let shown = first["rows"].as_array().unwrap().len();
    assert!((1..10).contains(&shown) && first["next"].is_object(), "{shown} rows of 300 kB");
    let rest = scope.call("admin", "records.find", page(first["next"].clone())).await.unwrap();
    assert_eq!(shown + rest["rows"].as_array().unwrap().len(), 10);
    assert_eq!(rest["next"], Value::Null);
}

#[tokio::test]
async fn by_default_rows_come_in_twentys_manual_order() {
    let scope = scope().await;
    let placed = r#"UPDATE workspace_snapshot.person SET position = CASE "nameLastName"
        WHEN 'Öberg' THEN 1 WHEN 'Berg' THEN 2 WHEN 'Lund' THEN 3 ELSE 9 END"#;
    sqlx::raw_sql(placed).execute(&scope.admin).await.unwrap();
    let found = scope.find("admin", json!({ "fields": ["name"], "limit": 2000 })).await.unwrap();
    let order = names(&found);
    assert_eq!(order[..3], ["Öberg", "Berg", "Lund"], "{order:?}");
    let first = scope.find("admin", json!({ "fields": ["name"], "limit": 5 })).await.unwrap();
    let rest =
        scope.find("admin", json!({ "fields": ["name"], "after": first["next"] })).await.unwrap();
    assert_eq!([names(&first), names(&rest)].concat(), order, "pages join under the manual order");
    let described =
        scope.call("admin", "records.describe", json!({ "object": "person" })).await.unwrap();
    let position =
        described["fields"].as_array().unwrap().iter().find(|field| field["name"] == "position");
    assert_eq!(position.unwrap()["sortable"], true);
}

#[tokio::test]
async fn each_view_filter_keeps_the_rows_twentys_own_api_kept() {
    let scope = scope().await;
    let cases: Value = serde_json::from_str(include_str!("../../../twenty/filters.json")).unwrap();
    for case in cases.as_array().unwrap() {
        let input =
            json!({ "object": "gadget", "fields": [], "limit": 2000, "filters": [case["filter"]] });
        let found = scope.call("admin", "records.find", input).await.unwrap();
        let mut ids: Vec<&str> = found["rows"]
            .as_array()
            .unwrap()
            .iter()
            .map(|row| row["id"].as_str().unwrap())
            .collect();
        ids.sort_unstable();
        let expected: Vec<&str> =
            case["ids"].as_array().unwrap().iter().map(|id| id.as_str().unwrap()).collect();
        assert_eq!(ids, expected, "{}", case["name"]);
    }
    let filter = |field: &str, operand: &str, value: &str| json!({ "filters": [{ "field": field, "operand": operand, "value": value }] });
    let hidden = scope.find("masked", filter("emails", "CONTAINS", "nordkraft")).await;
    assert_eq!(hidden, Err("forbidden"), "a filter on a field the role may not read");
    let unsupported = scope.find("admin", filter("jobTitle", "IS", "VD")).await;
    assert_eq!(unsupported, Err("input.invalid"), "a pair Scope does not support");
    let unknown = scope.find("admin", filter("shoeSize", "IS_EMPTY", "")).await;
    assert_eq!(unknown, Err("input.invalid"), "a field the object does not have");
    let anna =
        format!(r#"{{"isCurrentWorkspaceMemberSelected":true,"selectedRecordIds":["{ANNA}"]}}"#);
    for value in
        [r#"{"isCurrentWorkspaceMemberSelected":true,"selectedRecordIds":[]}"#, anna.as_str()]
    {
        for (field, sub) in [("steward", Value::Null), ("createdBy", json!("workspaceMemberId"))] {
            let mine =
                json!({ "field": field, "operand": "IS", "value": value, "subFieldName": sub });
            let input = json!({ "object": "gadget", "filters": [mine] });
            let answer = scope.call("key", "records.find", input).await;
            assert_eq!(
                answer,
                Err("input.invalid"),
                "the signed-in member through an API key, {field}: {value}"
            );
        }
    }
    let many =
        json!({ "filters": vec![json!({ "field": "jobTitle", "operand": "IS_NOT_EMPTY" }); 21] });
    assert_eq!(scope.find("admin", many).await, Err("input.invalid"), "21 filters");
    let long = scope.find("admin", filter("jobTitle", "CONTAINS", &"x".repeat(4001))).await;
    assert_eq!(long, Err("input.invalid"), "a value of 4001 characters");
}

#[tokio::test]
async fn a_list_that_polls_sees_what_changed_and_what_was_deleted_since() {
    let scope = scope().await;
    let since: String = sqlx::query_scalar(
        r#"SELECT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')"#,
    )
    .fetch_one(&scope.admin)
    .await
    .unwrap();
    let changes = r#"UPDATE workspace_snapshot.person SET "jobTitle" = 'Ny', "updatedAt" = clock_timestamp() WHERE "nameFirstName" = 'Anna';
        UPDATE workspace_snapshot.person SET "deletedAt" = clock_timestamp() WHERE "nameFirstName" = 'Zara'"#;
    sqlx::raw_sql(changes).execute(&scope.admin).await.unwrap();
    let changed = json!({ "field": "updatedAt", "operand": "IS_AFTER", "value": since });
    let poll = json!({ "fields": ["name"], "filters": [changed], "deletedSince": since });
    let found = scope.find("admin", poll).await.unwrap();
    assert_eq!(names(&found), ["Berg"], "only Anna changed");
    assert_eq!(
        found["deleted"],
        json!(["10000000-0000-4000-8000-000000000003"]),
        "Zara, not Bo, who was deleted before"
    );
    assert!(scope.find("admin", json!({})).await.unwrap().get("deleted").is_none());
    let wrong = scope.find("admin", json!({ "deletedSince": "not a time" })).await;
    assert_eq!(wrong, Err("input.invalid"));
}

#[tokio::test]
async fn a_relation_poll_only_rereads_rows_pointing_at_changed_records() {
    let scope = scope().await;
    let since = scope.find("admin", json!({ "fields": [] })).await.unwrap()["asOf"].clone();
    let invalid = json!({ "fields": ["company"], "relatedSince": "not a time" });
    assert_eq!(scope.find("admin", invalid).await, Err("input.invalid"));
    let people = json!({ "fields": ["name", "company"], "relatedSince": since });
    let notes = json!({ "object": "note", "fields": ["noteTargets"], "relatedSince": since });
    assert_eq!(scope.find("admin", people.clone()).await.unwrap()["rows"], json!([]));
    assert_eq!(
        scope.call("admin", "records.find", notes.clone()).await.unwrap()["rows"],
        json!([])
    );
    sqlx::raw_sql(r#"UPDATE workspace_snapshot.company SET name = 'After', "updatedAt" = clock_timestamp() WHERE name IN ('Nordkraft AB', 'Mål 1 AB');
        UPDATE workspace_snapshot.person SET "nameFirstName" = 'After', "updatedAt" = clock_timestamp() WHERE "nameFirstName" = 'Anna'"#)
        .execute(&scope.admin).await.unwrap();
    let found = scope.find("admin", people.clone()).await.unwrap();
    assert_eq!(names(&found), ["Berg"]);
    assert_eq!(found["rows"][0]["company"]["name"], "After");
    assert_eq!(scope.find("companyless", people).await.unwrap()["rows"], json!([]));
    let companies = json!({ "object": "company", "fields": ["people"], "relatedSince": since });
    let found = scope.call("admin", "records.find", companies).await.unwrap();
    assert_eq!(found["rows"][0]["people"]["first"][0]["name"], "After Berg");
    let found = scope.call("admin", "records.find", notes.clone()).await.unwrap();
    assert!(
        found["rows"]
            .as_array()
            .unwrap()
            .iter()
            .any(|row| row["noteTargets"]["first"][0]["name"] == "After")
    );
    assert_eq!(scope.call("companyless", "records.find", notes).await.unwrap()["rows"], json!([]));
}

#[tokio::test]
async fn a_one_to_many_relation_shows_ten_names_in_the_order_twentys_table_reads_them_and_a_count()
{
    let scope = scope().await;
    let company = |who: &'static str, fields: Value| {
        let input = json!({ "object": "company", "fields": fields, "search": "Nordkraft" });
        scope.call(who, "records.find", input)
    };
    let found = company("admin", json!(["people"])).await.unwrap();
    let anna = json!({ "count": 1, "first": [{ "id": ANNA, "name": "Anna Berg" }] });
    assert_eq!(found["rows"][0]["people"], anna, "the deleted Bo is not counted");
    let more = r#"INSERT INTO workspace_snapshot.person ("nameFirstName", "nameLastName", "companyId", "createdAt")
        SELECT first, 'Nord', '20000000-0000-4000-8000-000000000001', now() + n * interval '1 second'
        FROM unnest(ARRAY['Örjan', 'Åsa', 'Ulla', 'Bertil', 'Cilla', 'David', 'Eva', 'Fia', 'Gun', 'Hugo', 'Ivar']) WITH ORDINALITY s(first, n)"#;
    sqlx::raw_sql(more).execute(&scope.admin).await.unwrap();
    let people = company("admin", json!(["people"])).await.unwrap()["rows"][0]["people"].clone();
    let names: Vec<&str> = people["first"]
        .as_array()
        .unwrap()
        .iter()
        .map(|one| one["name"].as_str().unwrap())
        .collect();
    assert_eq!(
        (people["count"].clone(), names),
        (
            json!(12),
            vec![
                "Anna Berg",
                "Örjan Nord",
                "Åsa Nord",
                "Ulla Nord",
                "Bertil Nord",
                "Cilla Nord",
                "David Nord",
                "Eva Nord",
                "Fia Nord",
                "Gun Nord"
            ]
        )
    );
    let updated =
        r#"UPDATE workspace_snapshot.person SET "jobTitle" = 'Ny' WHERE "nameFirstName" = 'Anna'"#;
    sqlx::raw_sql(updated).execute(&scope.admin).await.unwrap();
    let physical: Vec<String> = sqlx::query_scalar(
        r#"SELECT id::text FROM workspace_snapshot.person
        WHERE "companyId" = '20000000-0000-4000-8000-000000000001' AND "deletedAt" IS NULL ORDER BY ctid LIMIT 10"#,
    )
    .fetch_all(&scope.admin)
    .await
    .unwrap();
    let people = company("admin", json!(["people"])).await.unwrap()["rows"][0]["people"].clone();
    let ids: Vec<&str> =
        people["first"].as_array().unwrap().iter().map(|one| one["id"].as_str().unwrap()).collect();
    assert_eq!(ids, physical, "an updated person moves where Twenty's table reads it");
    let described =
        scope.call("admin", "records.describe", json!({ "object": "company" })).await.unwrap();
    let fields = described["fields"].as_array().unwrap();
    let field = fields.iter().find(|field| field["name"] == "people").unwrap();
    assert_eq!(
        (&field["relation"], &field["target"], &field["sortable"]),
        (&json!("ONE_TO_MANY"), &json!("person"), &json!(false))
    );
    assert!(
        !fields.iter().any(|field| field["name"] == "timelineActivities"),
        "no list of a system object"
    );
    for input in [
        json!({ "object": "company", "sort": { "field": "people" } }),
        json!({ "object": "company", "filters": [{ "field": "people", "operand": "IS_EMPTY" }] }),
    ] {
        assert_eq!(
            scope.call("admin", "records.find", input.clone()).await,
            Err("input.invalid"),
            "{input}"
        );
    }
    let blind = company("blind", Value::Null).await.unwrap();
    assert!(
        blind["withheld"].as_array().unwrap().contains(&json!("people")),
        "a role that may not read people"
    );
}

#[tokio::test]
async fn a_note_lists_the_records_its_targets_point_at_as_twentys_api_does() {
    let scope = scope().await;
    let cases: Value =
        serde_json::from_str(include_str!("../../../twenty/junctions.json")).unwrap();
    for case in cases.as_array().unwrap() {
        let input = json!({ "object": case["object"], "fields": [case["field"]], "limit": 2000 });
        let found = scope.call(case["who"].as_str().unwrap(), "records.find", input).await.unwrap();
        let rows = found["rows"].as_array().unwrap();
        let row = rows.iter().find(|row| row["id"] == case["id"]).unwrap();
        let targets = &row[case["field"].as_str().unwrap()];
        let far = case["far"].as_array().unwrap();
        assert_eq!(targets["count"].as_u64().unwrap_or(0), far.len() as u64, "{case}");
        for one in targets["first"].as_array().into_iter().flatten() {
            let pair = json!({ "object": one["object"], "id": one["id"] });
            assert!(far.contains(&pair), "{pair} is not among Twenty's targets of {case}");
        }
    }
    let notes = |who: &'static str, search: &str| {
        let input = json!({ "object": "note", "fields": ["noteTargets"], "search": search });
        scope.call(who, "records.find", input)
    };
    let targets = |found: Value| found["rows"][0]["noteTargets"]["first"].clone();
    let names = |found: Value| -> Vec<String> {
        let first = targets(found);
        first
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["name"].as_str().unwrap().to_owned())
            .collect()
    };
    let crowded = notes("admin", "trängsel").await.unwrap();
    assert_eq!(crowded["rows"][0]["noteTargets"]["count"], 7);
    assert_eq!(
        names(crowded),
        ["Mål 1 AB", "Mål 2 AB", "Mål 3 AB", "Mål 4 AB", "Mål 5 AB", "Mål 6 AB", "Mål 7 AB"],
        "in the order they were attached, one batch in insertion order"
    );
    let objects = |found: Value| -> Vec<String> {
        let first = targets(found);
        let mut objects: Vec<String> = first
            .as_array()
            .unwrap()
            .iter()
            .map(|one| one["object"].as_str().unwrap().to_owned())
            .collect();
        objects.sort();
        objects
    };
    assert_eq!(
        objects(notes("admin", "blandad").await.unwrap()),
        ["company", "gadget", "opportunity"]
    );
    assert_eq!(
        names(notes("admin", "borttagen").await.unwrap()),
        ["Mål 2 AB"],
        "neither the deleted join row's gadget nor the deleted Borta AB"
    );
    let companyless = notes("companyless", "blandad").await.unwrap();
    assert_eq!(companyless["withheld"], json!([]));
    assert_eq!(companyless["rows"][0]["noteTargets"]["count"], 2, "the company drops out");
    assert_eq!(objects(companyless), ["gadget", "opportunity"]);
    let headless = r#"INSERT INTO core."fieldPermission" ("roleId", "objectMetadataId", "fieldMetadataId", "canReadFieldValue", "workspaceId", "universalIdentifier", "applicationId")
        SELECT r.id, f."objectMetadataId", f.id, false, f."workspaceId", gen_random_uuid(), f."applicationId"
        FROM core.role r, core."fieldMetadata" f JOIN core."objectMetadata" o ON o.id = f."objectMetadataId"
        WHERE r.label = 'Scope test: no companies' AND o."nameSingular" = 'noteTarget' AND f."universalIdentifier" = f."morphId""#;
    sqlx::raw_sql(headless).execute(&scope.admin).await.unwrap();
    let headless = notes("companyless", "blandad").await.unwrap();
    assert_eq!(
        headless["withheld"],
        json!(["noteTargets"]),
        "the role may not read noteTarget.target"
    );
    for input in [
        json!({ "object": "company", "fields": ["noteTargets"] }),
        json!({ "object": "note", "sort": { "field": "noteTargets" } }),
        json!({ "object": "note", "filters": [{ "field": "noteTargets", "operand": "IS_EMPTY" }] }),
    ] {
        let answer = scope.call("admin", "records.find", input.clone()).await;
        assert_eq!(answer, Err("input.invalid"), "{input}");
    }
    let hide = |fields: &'static str| {
        sqlx::raw_sql(AssertSqlSafe(format!(
            r#"UPDATE core."fieldMetadata" f SET "disabledFieldPermissionActions" = '["canReadFieldValue"]'
            FROM core."objectMetadata" o WHERE o.id = f."objectMetadataId" AND o."nameSingular" = 'noteTarget' AND {fields}"#
        )))
        .execute(&scope.admin)
    };
    hide("f.name = 'targetGadget'").await.unwrap();
    let linkless = notes("admin", "blandad").await.unwrap();
    assert_eq!(linkless["rows"][0]["noteTargets"]["count"], 2, "an unreadable link field");
    assert_eq!(objects(linkless), ["company", "opportunity"]);
    hide("f.type = 'MORPH_RELATION'").await.unwrap();
    let blind = notes("admin", "blandad").await.unwrap();
    assert_eq!(blind["withheld"], json!(["noteTargets"]), "no far object left to read");
    assert!(blind["rows"][0].get("noteTargets").is_none(), "never the join rows");
}

#[tokio::test]
async fn a_related_record_comes_with_its_image_as_its_own_column_would() {
    let scope = scope().await;
    let setup = format!(
        r#"SET search_path = workspace_snapshot;
        UPDATE company SET "domainNamePrimaryLinkUrl" = 'https://nordkraft.se' WHERE name = 'Nordkraft AB';
        INSERT INTO company (id, name) VALUES ('20000000-0000-4000-8000-000000000003', 'Utan AB');
        UPDATE person SET "companyId" = '20000000-0000-4000-8000-000000000003' WHERE "nameFirstName" = 'Östen';
        UPDATE person SET "avatarFile" = '[{{"fileId": "50000000-0000-4000-8000-000000000001", "label": "anna.png", "extension": "png"}}]' WHERE id = '{ANNA}';
        INSERT INTO _gadget (name, "holderId", "createdByName", "updatedByName") VALUES ('Annas', '{ANNA}', 'Test', 'Test');"#
    );
    sqlx::raw_sql(AssertSqlSafe(setup)).execute(&scope.admin).await.unwrap();
    let scope = &scope;
    let row = |who: &'static str,
               object: &'static str,
               field: &'static str,
               search: &'static str| async move {
        let input = json!({ "object": object, "fields": [field], "search": search });
        let found = scope.call(who, "records.find", input).await.unwrap();
        found["rows"][0][field].clone()
    };
    let domain = row("admin", "company", "domainName", "Nordkraft").await;
    let company = row("admin", "person", "company", "Anna Berg").await;
    assert_eq!(company["image"], domain, "the image is the target's own column");
    assert_eq!(domain, json!({ "primaryLinkUrl": "https://nordkraft.se" }));
    let without = row("admin", "person", "company", "Östen").await;
    assert_eq!(
        without,
        json!({ "id": "20000000-0000-4000-8000-000000000003", "name": "Utan AB" }),
        "no image, no key"
    );
    assert!(
        row("admin", "person", "company", "Zara").await.is_null(),
        "a deleted company shows neither name nor image"
    );
    let held = row("admin", "person", "heldgadgets", "Anna Berg").await;
    assert_eq!(
        held["first"][0].as_object().unwrap().keys().collect::<Vec<_>>(),
        ["id", "name"],
        "gadgets have no image field"
    );
    let avatar = row("admin", "person", "avatarFile", "Anna Berg").await;
    let people = row("admin", "company", "people", "Nordkraft").await;
    assert_eq!(
        people["first"][0]["image"], avatar,
        "one-to-many: the person's file field, unsigned, as its column"
    );
    let hidden = r#"INSERT INTO core."fieldPermission" ("roleId", "objectMetadataId", "fieldMetadataId", "canReadFieldValue", "canUpdateFieldValue", "workspaceId", "universalIdentifier", "applicationId")
        SELECT p."roleId", f."objectMetadataId", f.id, false, false, p."workspaceId", gen_random_uuid(), p."applicationId"
        FROM core."fieldPermission" p JOIN core."fieldMetadata" e ON e.id = p."fieldMetadataId" AND e.name = 'emails',
          core."fieldMetadata" f JOIN core."objectMetadata" o ON o.id = f."objectMetadataId"
        WHERE p."canReadFieldValue" = false AND o."nameSingular" = 'company' AND f.name = 'domainName'"#;
    sqlx::raw_sql(hidden).execute(&scope.admin).await.unwrap();
    let masked = row("masked", "person", "company", "Anna Berg").await;
    assert_eq!(
        masked,
        json!({ "id": "20000000-0000-4000-8000-000000000001", "name": "Nordkraft AB" }),
        "a role that may not read the domain sees the name only"
    );
}

#[tokio::test]
async fn a_poller_reads_from_the_last_answers_as_of_and_an_idle_object_gives_nothing() {
    let scope = scope().await;
    let since = |answer: &Value| json!({ "field": "updatedAt", "operand": "IS_AFTER", "value": answer["asOf"] });
    let first = scope.find("admin", json!({ "fields": ["name"], "limit": 3 })).await.unwrap();
    let as_of = first["asOf"].as_str().unwrap().to_owned();
    assert!(as_of.ends_with('Z') && as_of.len() == 27, "the form updatedAt is served in: {as_of}");
    let second = scope
        .find("admin", json!({ "fields": ["name"], "limit": 3, "after": first["next"] }))
        .await
        .unwrap();
    assert!(second["asOf"].as_str().unwrap() >= as_of.as_str(), "every page carries its own asOf");
    let changed = r#"UPDATE workspace_snapshot.person SET "jobTitle" = 'Ny', "updatedAt" = now() WHERE "nameFirstName" = 'Anna'"#;
    sqlx::raw_sql(changed).execute(&scope.admin).await.unwrap();
    let poll = scope
        .find("admin", json!({ "fields": ["name"], "filters": [since(&first)] }))
        .await
        .unwrap();
    assert_eq!(names(&poll), ["Berg"], "the change after the first answer");
    let idle = scope
        .find("admin", json!({ "fields": ["name"], "filters": [since(&poll)] }))
        .await
        .unwrap();
    assert_eq!(names(&idle), Vec::<&str>::new(), "nothing changed since the last answer");
}

#[tokio::test]
async fn a_short_answer_keeps_a_rich_text_up_to_its_first_line_with_text() {
    let scope = scope().await;
    let paragraph =
        |text: &str| json!({ "type": "paragraph", "content": [{ "type": "text", "text": text }] });
    let document = |content: Value| json!({ "type": "doc", "content": content }).to_string();
    let empty = json!({ "type": "paragraph" });
    let list = json!({ "type": "bulletList", "content": [{ "type": "listItem", "content": [paragraph("Punkt")] }] });
    let block = |kind: &str, text: &str| json!({ "id": kind, "type": kind, "props": {}, "content": [{ "type": "text", "text": text, "styles": {} }], "children": [] });
    let blocknote =
        json!([{ "id": "a", "type": "paragraph", "props": {}, "content": [], "children": [] }, block("heading", "Hej"), block("paragraph", "Mer")])
            .to_string();
    let shapes = [
        (
            "Tiptap",
            document(json!([
                empty,
                paragraph(" \u{a0}"),
                json!({ "type": "heading", "content": [{ "type": "text", "text": "Rubrik" }] }),
                paragraph("Mer")
            ])),
        ),
        ("Tiptap", document(json!([list, paragraph("Efter")]))),
        ("Blocknote", blocknote),
        ("Markdown", "\n  \n# Rubrik\nMer\n".to_owned()),
        ("Tiptap", "{trasig".to_owned()),
        ("Tiptap", document(json!([paragraph("Alla tre")]))),
        (
            "Tiptap",
            r#"{"type": "doc", "content": [{"type": "text", "text": "noll \u0000"}]}"#.to_owned(),
        ),
    ];
    for (index, (part, body)) in shapes.iter().enumerate() {
        let insert = format!(
            r#"INSERT INTO workspace_snapshot.note (id, title, "bodyV2{part}") VALUES ('30000000-0000-4000-8000-00000000000{index}', 'Form {index}', $1)"#
        );
        sqlx::query(AssertSqlSafe(insert)).bind(body).execute(&scope.admin).await.unwrap();
    }
    let all_three = r#"UPDATE workspace_snapshot.note SET "bodyV2Blocknote" = '[{"type": "paragraph"}]', "bodyV2Markdown" = 'Alla tre'
        WHERE title = 'Form 5'"#;
    sqlx::raw_sql(all_three).execute(&scope.admin).await.unwrap();
    let read = |short: bool| {
        let input = json!({ "object": "note", "fields": ["title", "bodyV2"], "search": "Form", "short": short, "sort": { "field": "title" } });
        scope.call("admin", "records.find", input)
    };
    let full = read(false).await.unwrap();
    let short = read(true).await.unwrap();
    let body = |answer: &Value, index: usize, part: &str| {
        answer["rows"][index]["bodyV2"][part].as_str().unwrap().to_owned()
    };
    let parsed = |answer: &Value, index: usize, part: &str| {
        serde_json::from_str::<Value>(&body(answer, index, part)).unwrap()
    };
    assert_eq!(body(&full, 0, "tiptap"), shapes[0].1, "the full form is unchanged");
    assert_eq!(
        parsed(&short, 0, "tiptap")["content"].as_array().unwrap().len(),
        3,
        "through the heading"
    );
    assert_eq!(parsed(&short, 1, "tiptap")["content"], json!([list]), "a list is one block");
    assert_eq!(parsed(&short, 2, "blocknote").as_array().unwrap().len(), 2, "through the heading");
    assert_eq!(body(&short, 3, "markdown"), "\n  \n# Rubrik");
    assert_eq!(
        body(&short, 4, "tiptap"),
        "{trasig",
        "what PostgreSQL cannot parse is left as it is"
    );
    assert_eq!(body(&short, 6, "tiptap"), shapes[6].1, "JSON that jsonb cannot hold too");
    assert_eq!(
        short["rows"][5]["bodyV2"].as_object().unwrap().keys().collect::<Vec<_>>(),
        ["tiptap", "markdown"],
        "the form the table reads and the markdown it falls back to, never the blocknote"
    );
}

#[tokio::test]
async fn search_can_only_match_and_quote_readable_values() {
    let scope = scope().await;
    sqlx::raw_sql(r#"SET search_path = workspace_snapshot;
        UPDATE company SET name = 'Ljusvik' WHERE "deletedAt" IS NULL;
        UPDATE person SET "jobTitle" = 'BlåbärÖ 15%_pro', "emailsAdditionalEmails" = '["extra@fjell.example"]'
          WHERE "companyId" IS NOT NULL AND "deletedAt" IS NULL;"#)
        .execute(&scope.admin).await.unwrap();
    let search = |who, object, search| {
        scope.call(who, "records.search", json!({ "object": object, "search": search }))
    };
    for (needle, field, role) in [
        ("BLÅBÄRö 15%_", "jobTitle", "untitled"),
        ("extra@fjell", "emails", "masked"),
        ("ljusvik", "company", "companyless"),
    ] {
        let found = search("admin", "person", needle).await.unwrap();
        let hits = found["matches"].as_array().unwrap();
        assert!(hits.iter().any(|hit| hit["id"] == ANNA));
        assert!(hits.iter().all(|hit| hit["field"] == field
            && hit["snippet"].as_str().unwrap().to_lowercase().contains(&needle.to_lowercase())));
        assert_eq!(search(role, "person", needle).await.unwrap()["matches"], json!([]));
    }
    assert_eq!(search("blind", "person", "a").await, Err("forbidden"));
    for needle in ["15_pro", "15%pro", "Nedlagd", "bo@nordkraft"] {
        assert_eq!(search("admin", "person", needle).await.unwrap()["matches"], json!([]));
    }
}

#[tokio::test]
async fn search_does_not_cache_whole_notes() {
    let scope = scope().await;
    sqlx::raw_sql(r#"INSERT INTO workspace_snapshot.note (title, "bodyV2Markdown", "bodyV2Tiptap", "bodyV2Blocknote")
        SELECT 'Call', 'Note ' || i, '{}', '[]' FROM generate_series(1, 500) i;
        ALTER TABLE workspace_snapshot.note ALTER COLUMN "bodyV2Markdown" SET (n_distinct = 4);
        ANALYZE workspace_snapshot.note;"#)
        .execute(&scope.admin).await.unwrap();
    let actor = actor(&scope.store, &captured("admin", "token"), now(), "30d", &[]).await.unwrap();
    let input = serde_json::from_value(json!({"object":"note", "search":"missing"})).unwrap();
    let mut statement = twenty::records::search::prepare(&scope.store, &actor.rights, &input)
        .await
        .unwrap()
        .unwrap();
    let plan: Vec<String> = sqlx::query_scalar(AssertSqlSafe(format!("EXPLAIN {}", statement.sql)))
        .bind("missing")
        .fetch_all(&mut *statement.transaction)
        .await
        .unwrap();
    assert!(!plan.iter().any(|line| line.contains("Memoize")), "{plan:#?}");
}

#[tokio::test]
async fn rich_text_search_uses_markdown_and_falls_back_to_json_only_when_missing() {
    let scope = scope().await;
    sqlx::raw_sql(r#"INSERT INTO workspace_snapshot.note (title, "bodyV2Markdown", "bodyV2Tiptap", "bodyV2Blocknote") VALUES
        ('Both', 'See [brief](https://fenqua.example)', '{"type":"doc","content":[{"type":"text","text":"Earlier draft"}]}', NULL),
        ('Tiptap', NULL, '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Beginning"}]},{"type":"paragraph","content":[{"type":"text","text":"Final passage"}]}]}', NULL),
        ('Blocknote', '', NULL, '[{"type":"paragraph","content":[{"type":"text","text":"Third chapter"}]}]');"#)
        .execute(&scope.admin).await.unwrap();
    let search =
        |needle| scope.call("admin", "records.search", json!({"object": "note", "search": needle}));
    for (needle, snippet) in [
        ("fenqua", "See [brief](https://fenqua.example)"),
        ("passage", "Beginning Final passage"),
        ("chapter", "Third chapter"),
    ] {
        let found = search(needle).await.unwrap();
        let hits = found["matches"].as_array().unwrap();
        assert_eq!(hits.len(), 1, "{needle}");
        assert_eq!(hits[0]["field"], "bodyV2");
        assert_eq!(hits[0]["snippet"], snippet);
    }
    assert_eq!(search("Earlier draft").await.unwrap()["matches"], json!([]));
}

#[tokio::test]
async fn a_denied_target_name_cannot_be_read_or_matched_through_a_relation() {
    let scope = scope().await;
    sqlx::query(r#"INSERT INTO workspace_snapshot._gadget (name, "holderId", "makerId", "createdByName", "updatedByName")
        SELECT 'Velnira', id, "companyId", 'Test', 'Test' FROM workspace_snapshot.person WHERE id = $1"#)
        .bind(uuid::Uuid::parse_str(ANNA).unwrap()).execute(&scope.admin).await.unwrap();
    for (field, target, name) in
        [("holder", "person", "Anna Berg"), ("maker", "company", "Nordkraft AB")]
    {
        let find = json!({"object":"gadget", "fields":[field], "search":"Velnira"});
        let search = json!({"object":"gadget", "search":name});
        let visible = scope.call("masked", "records.find", find.clone()).await.unwrap();
        assert_eq!(visible["rows"][0][field]["name"], name);
        let id = &visible["rows"][0]["id"];
        let hits = scope.call("masked", "records.search", search.clone()).await.unwrap();
        assert!(hits["matches"].as_array().unwrap().iter().any(|hit| hit["id"] == *id));
        let mut role =
            actor(&scope.store, &captured("masked", "token"), now(), "30d", &[]).await.unwrap();
        role.rights.unreadable.push((target.to_owned(), "name".to_owned()));
        let call = async |op, input| {
            let raw = scope.registry.call(role.clone(), op, input).await.unwrap();
            serde_json::from_str::<Value>(raw.get()).unwrap()
        };
        let hidden = call("records.find", find).await;
        assert_eq!(hidden["withheld"], json!([field]));
        assert!(hidden["rows"][0].get(field).is_none());
        assert_eq!(call("records.search", search).await["matches"], json!([]));
    }
}
