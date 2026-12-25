using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [ (name = "main", worker = .scope), (name = "disk", disk = (path = ".data", writable = true)),
    # For the trial, whose world outside is on the same machine.
    (name = "internet", network = (allow = ["public", "private"])) ],
  sockets = [ (name = "http", address = "unix:.data/socket", http = (), service = "main") ],
);
const scope :Workerd.Worker = (
  modules = [ (name = "rim.js", esModule = embed "rim.js"), (name = "scope.wasm", wasm = embed "scope.wasm") ],
  compatibilityDate = "2026-12-01",
  durableObjectNamespaces = [ (className = "Company", uniqueKey = "company", enableSql = true) ],
  durableObjectStorage = (localDisk = "disk"),
  bindings = [ (name = "COMPANY", durableObjectNamespace = "Company") ],
);
