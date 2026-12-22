use std::fs;
use std::path::Path;

use serde_json::Value;

const LAYERS: [(&str, &[&str]); 7] = [
    ("model", &["schemars", "serde", "uuid"]),
    ("ops", &["model", "schemars", "serde", "serde_json", "tracing"]),
    ("store", &["model", "serde_json", "sqlx", "tracing"]),
    (
        "twenty",
        &[
            "base64",
            "model",
            "p256",
            "schemars",
            "serde",
            "serde_json",
            "sha2",
            "sqlx",
            "store",
            "uuid",
        ],
    ),
    ("crm", &["model", "ops", "schemars", "serde", "store", "twenty"]),
    ("serve", &["axum", "model", "ops", "rmcp", "serde_json", "tracing"]),
    (
        "scope",
        &[
            "axum",
            "crm",
            "model",
            "ops",
            "serve",
            "store",
            "tokio",
            "tracing",
            "tracing-subscriber",
            "twenty",
        ],
    ),
];

const BANNED: [(&str, &str); 5] = [
    ("//", "a comment; a reason goes in the commit"),
    ("query!", "a query checked against a database at compile time"),
    ("query_as!", "a query checked against a database at compile time"),
    ("async_trait", "async-trait; plain async functions do"),
    ("anyhow", "anyhow, which throws the refusal code away"),
];

fn files(directory: &Path, found: &mut Vec<(String, String)>) {
    for entry in fs::read_dir(directory).into_iter().flatten().flatten() {
        let path = entry.path();
        if path.is_dir() {
            files(&path, found);
        } else if path.extension().is_some_and(|extension| extension == "rs" || extension == "sql")
        {
            found.push((path.display().to_string(), fs::read_to_string(&path).unwrap()));
        }
    }
}

fn source(name: &str, parts: &[&str]) -> Vec<(String, String)> {
    let mut found = Vec::new();
    for part in parts {
        files(&Path::new("..").join(name).join(part), &mut found);
    }
    found
}

fn section<'a>(manifest: &'a str, heading: &str) -> Vec<&'a str> {
    let body = manifest.split(heading).nth(1).unwrap_or_default();
    let body = body.split("\n[").next().unwrap_or_default();
    body.lines().filter_map(|line| line.split_once('=')).map(|(name, _)| name.trim()).collect()
}

#[test]
fn each_crate_names_only_the_dependencies_its_layer_allows() {
    for (name, allowed) in LAYERS {
        let manifest = fs::read_to_string(format!("../{name}/Cargo.toml")).unwrap();
        let used: Vec<&str> = section(&manifest, "[dependencies]")
            .into_iter()
            .map(|line| line.trim_end_matches(".workspace"))
            .collect();
        assert_eq!(used, allowed, "{name} depends on what its layer does not allow");
        for (file, text) in source(name, &["src"]) {
            for (mark, what) in BANNED {
                let line = text.lines().find(|line| line.contains(mark));
                assert_eq!(line, None, "{file} has {what}");
            }
        }
    }
}

#[test]
fn the_workspace_stays_inside_its_budget() {
    let budget: Value =
        serde_json::from_str(&fs::read_to_string("../../budget.json").unwrap()).unwrap();
    let ceiling = |name: &str| budget[name].as_u64().unwrap() as usize;
    for (name, _) in LAYERS {
        let lines = source(name, &["src", "tests"])
            .iter()
            .map(|(_, text)| text.lines().count())
            .sum::<usize>();
        println!("{name}: {lines} lines");
        assert!(lines <= ceiling("crateLines"), "{name} has {lines} lines");
    }
    let manifest = fs::read_to_string("../../Cargo.toml").unwrap();
    let external =
        manifest.split("[workspace.dependencies]").nth(1).unwrap().split("\n[").next().unwrap();
    let external: Vec<&str> = external.lines().filter(|line| line.contains("version =")).collect();
    for line in &external {
        assert!(line.contains("default-features = false"), "{line} keeps its default features");
    }
    let locked = fs::read_to_string("../../Cargo.lock").unwrap().matches("[[package]]").count();
    for (name, used) in [("dependencies", external.len()), ("lockedCrates", locked)] {
        println!("{name}: {used} of {}", ceiling(name));
        assert!(used <= ceiling(name), "{name}: {used} is over the budget of {}", ceiling(name));
    }
}
