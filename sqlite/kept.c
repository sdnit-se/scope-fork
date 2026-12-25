// SQLite as an object at Cloudflare has it, for a server of one's own and for every test: the same commit with the same patches (sqlite3.c), the
// same functions and pragmas allowed, the same limits (policy.h, which is workerd's own file). What is refused there is refused here.
#define SQLITE_ENABLE_FTS5
#define SQLITE_ENABLE_MATH_FUNCTIONS
#define SQLITE_ENABLE_RTREE
#define SQLITE_ENABLE_NORMALIZE
#define SQLITE_ENABLE_UPDATE_DELETE_LIMIT
#define SQLITE_DEFAULT_FOREIGN_KEYS 1
#define SQLITE_PRINTF_PRECISION_LIMIT 100000
#define SQLITE_MAX_ALLOCATION_SIZE 16777216
#define SQLITE_OMIT_SHARED_CACHE
#define SQLITE_OMIT_LOAD_EXTENSION
#define SQLITE_OMIT_DEPRECATED
// The program holds it by a lock of its own.
#define SQLITE_THREADSAFE 2
#define SQLITE_API static
#include "sqlite3.c"
#include "policy.h"

// As many statements are kept ready as an object keeps: by their text, up to a megabyte of it.
enum { SLOTS = 512, MOST_TEXT = 1048576 };
struct ready { sqlite3_stmt *stmt; char *text; size_t length; uint64_t mark, used; };

struct kept {
  sqlite3 *db;
  struct ready ready[SLOTS];
  size_t text; uint64_t clock;
  // The last answer, or why there is none.
  unsigned char *out; size_t length, room;
  // Whether the program itself asks, as when it begins and ends what belongs together.
  int own;
};

static int more(struct kept *k, size_t n) {
  if (k->length + n <= k->room) return 1;
  size_t room = k->room ? k->room * 2 : 65536;
  while (room < k->length + n) room *= 2;
  unsigned char *out = realloc(k->out, room);
  if (!out) return 0;
  k->out = out; k->room = room;
  return 1;
}
static int put(struct kept *k, const void *bytes, size_t n) {
  if (!more(k, n)) return 0;
  if (n) memcpy(k->out + k->length, bytes, n);
  k->length += n;
  return 1;
}
// A length and as many bytes, with one before them that says what they are, if any does.
static int put_bytes(struct kept *k, int kind, const void *bytes, int n) {
  unsigned char head[5]; uint32_t length = (uint32_t)n;
  head[0] = (unsigned char)kind; memcpy(head + 1, &length, 4);
  return put(k, kind ? head : head + 1, kind ? 5 : 4) && put(k, bytes, length);
}
static int put_number(struct kept *k, int kind, double n) {
  unsigned char head[9]; head[0] = (unsigned char)kind; memcpy(head + 1, &n, 8);
  return put(k, head, 9);
}

enum { NIL, WHOLE, REAL, TEXT, BYTES };

static int is_one_of(const char *const *all, size_t n, const char *one) {
  for (size_t i = 0; i < n; i++) if (!sqlite3_stricmp(all[i], one)) return 1;
  return 0;
}
#define COUNT(a) (sizeof(a) / sizeof(a[0]))

static int is_number(const char *text) { if (*text == '-') text++; if (!*text) return 0; while (*text) if (*text < '0' || *text++ > '9') return 0; return 1; }

static int pragma_allowed(const char *name, const char *with) {
  if (!sqlite3_stricmp(name, "table_list")) return 1;
  for (size_t i = 0; i < COUNT(SQLITE_POLICY_PRAGMAS); i++) if (!sqlite3_stricmp(SQLITE_POLICY_PRAGMAS[i].name, name)) switch (SQLITE_POLICY_PRAGMAS[i].signature) {
    case SQLITE_POLICY_PRAGMA_NO_ARG: return !with;
    case SQLITE_POLICY_PRAGMA_BOOLEAN: return !with || is_one_of(SQLITE_POLICY_BOOLEANS, COUNT(SQLITE_POLICY_BOOLEANS), with);
    case SQLITE_POLICY_PRAGMA_OBJECT_NAME: return !!with;
    case SQLITE_POLICY_PRAGMA_NULL_OR_NUMBER: return !with || is_number(with);
    default: return 1;
  }
  return 0;
}

// What isAuthorized() in workerd's sqlite.c++ says, action by action.
static int allowed(void *of, int action, const char *one, const char *two, const char *database, const char *trigger) {
  (void)trigger;
  if (((struct kept *)of)->own) return SQLITE_OK;
  if (database && !sqlite3_stricmp(database, "temp")) return action == SQLITE_READ || action == SQLITE_UPDATE ? SQLITE_OK : SQLITE_DENY;
  int fine = 1;
  switch (action) {
    case SQLITE_SELECT: case SQLITE_CREATE_TABLE: case SQLITE_DELETE: case SQLITE_DROP_TABLE: case SQLITE_INSERT: case SQLITE_CREATE_VIEW: case SQLITE_DROP_VIEW: case SQLITE_REINDEX: case SQLITE_ANALYZE:
    case SQLITE_ALTER_TABLE: case SQLITE_READ: case SQLITE_UPDATE: case SQLITE_CREATE_INDEX: case SQLITE_DROP_INDEX: case SQLITE_CREATE_TRIGGER: case SQLITE_DROP_TRIGGER: case SQLITE_RECURSIVE: break;
    case SQLITE_PRAGMA: fine = pragma_allowed(one, two); break;
    case SQLITE_FUNCTION: fine = is_one_of(SQLITE_POLICY_FUNCTIONS, COUNT(SQLITE_POLICY_FUNCTIONS), two); break;
    case SQLITE_CREATE_VTABLE: case SQLITE_DROP_VTABLE: fine = two && is_one_of(SQLITE_POLICY_MODULES, COUNT(SQLITE_POLICY_MODULES), two); break;
    default: fine = 0;
  }
  return fine ? SQLITE_OK : SQLITE_DENY;
}

static int says(struct kept *k, const char *why, int code) {
  char text[512]; const char *name = "";
  switch (code) {
    case SQLITE_CONSTRAINT_UNIQUE: case SQLITE_CONSTRAINT_PRIMARYKEY: case SQLITE_CONSTRAINT_ROWID: name = ": SQLITE_CONSTRAINT_UNIQUE"; break;
    case SQLITE_CONSTRAINT_FOREIGNKEY: name = ": SQLITE_CONSTRAINT_FOREIGNKEY"; break;
    case SQLITE_CONSTRAINT_CHECK: case SQLITE_CONSTRAINT_DATATYPE: name = ": SQLITE_CONSTRAINT_CHECK"; break;
    case SQLITE_CONSTRAINT_NOTNULL: name = ": SQLITE_CONSTRAINT_NOTNULL"; break;
    case SQLITE_CONSTRAINT_TRIGGER: name = ": SQLITE_CONSTRAINT_TRIGGER"; break;
    case SQLITE_TOOBIG: case SQLITE_FULL: case SQLITE_NOMEM: case SQLITE_IOERR_NOMEM: name = ": SQLITE_TOOBIG"; break;
  }
  k->length = 0;
  sqlite3_snprintf(sizeof text, text, "%s%s", why, name);
  put(k, text, strlen(text));
  return -2;
}
static int said(struct kept *k) { return says(k, sqlite3_errmsg(k->db), sqlite3_extended_errcode(k->db)); }

static uint64_t marked(const char *text, size_t n) { uint64_t h = 14695981039346656037u; for (size_t i = 0; i < n; i++) h = (h ^ (unsigned char)text[i]) * 1099511628211u; return h; }

static void gone(struct kept *k, struct ready *r) { sqlite3_finalize(r->stmt); k->text -= r->length; free(r->text); memset(r, 0, sizeof *r); }

// A statement that is ready, or one that is made so. The one that was used longest ago makes room.
static sqlite3_stmt *made_ready(struct kept *k, const char *text, size_t n) {
  uint64_t mark = marked(text, n); struct ready *place = 0;
  for (int i = 0; i < SLOTS; i++) {
    struct ready *r = &k->ready[i];
    if (r->stmt && r->mark == mark && r->length == n && !memcmp(r->text, text, n)) { r->used = ++k->clock; return r->stmt; }
    if (!place || (r->stmt ? r->used : 0) < (place->stmt ? place->used : 0)) place = r;
  }
  sqlite3_stmt *stmt = 0; const char *rest = 0;
  if (sqlite3_prepare_v3(k->db, text, (int)n, SQLITE_PREPARE_PERSISTENT, &stmt, &rest) != SQLITE_OK) { said(k); return 0; }
  if (!stmt) { says(k, "This asks nothing", 0); return 0; }
  while (rest && *rest && (*rest == ' ' || *rest == '\n' || *rest == ';')) rest++;
  if (rest && rest < text + n) { sqlite3_finalize(stmt); says(k, "One statement at a time", 0); return 0; }
  if (place->stmt) gone(k, place);
  while (k->text + n > MOST_TEXT) {
    struct ready *oldest = 0;
    for (int i = 0; i < SLOTS; i++) if (k->ready[i].stmt && (!oldest || k->ready[i].used < oldest->used)) oldest = &k->ready[i];
    if (!oldest) break;
    gone(k, oldest);
  }
  place->text = malloc(n + 1); memcpy(place->text, text, n); place->text[n] = 0;
  place->stmt = stmt; place->length = n; place->mark = mark; place->used = ++k->clock; k->text += n;
  return stmt;
}

static int bound(struct kept *k, sqlite3_stmt *stmt, const unsigned char *v, size_t n) {
  size_t i = 0; int nr = 0;
  while (i < n) {
    int kind = v[i++], went = SQLITE_OK; nr++;
    if (kind == NIL) went = sqlite3_bind_null(stmt, nr);
    else if (kind == WHOLE || kind == REAL) {
      double d; memcpy(&d, v + i, 8); i += 8;
      went = kind == WHOLE ? sqlite3_bind_int64(stmt, nr, (sqlite3_int64)d) : sqlite3_bind_double(stmt, nr, d);
    } else {
      uint32_t length; memcpy(&length, v + i, 4); i += 4;
      went = kind == TEXT ? sqlite3_bind_text(stmt, nr, (const char *)v + i, (int)length, SQLITE_STATIC) : sqlite3_bind_blob(stmt, nr, length ? (const void *)(v + i) : "", (int)length, SQLITE_STATIC);
      i += length;
    }
    if (went != SQLITE_OK) { said(k); return 0; }
  }
  if (nr != sqlite3_bind_parameter_count(stmt)) { says(k, "Wrong number of values", 0); return 0; }
  return 1;
}

static int put_value(struct kept *k, sqlite3_stmt *stmt, int i) {
  switch (sqlite3_column_type(stmt, i)) {
    case SQLITE_NULL: return put(k, "\0", 1);
    // JavaScript has one kind of number, so what is whole is whole there, however it was kept.
    case SQLITE_INTEGER: return put_number(k, WHOLE, (double)sqlite3_column_int64(stmt, i));
    case SQLITE_FLOAT: { double d = sqlite3_column_double(stmt, i); return put_number(k, d == (double)(sqlite3_int64)d && d < 9007199254740992.0 && d > -9007199254740992.0 ? WHOLE : REAL, d); }
    case SQLITE_TEXT: { const void *text = sqlite3_column_text(stmt, i); return put_bytes(k, TEXT, text, sqlite3_column_bytes(stmt, i)); }
    default: { const void *blob = sqlite3_column_blob(stmt, i); return put_bytes(k, BYTES, blob, sqlite3_column_bytes(stmt, i)); }
  }
}

// Asks one statement to its end. `whole` wants the names and every value as `unpacked` reads them; otherwise it is the first value of the first row, as
// text. Gives how long the answer is, -1 when there is nothing, and -2 when it was refused. `kept_take` gives the answer or the reason.
int kept_ask(struct kept *k, const char *text, size_t n, const unsigned char *values, size_t vn, int whole) {
  k->length = 0;
  if (n > 100000) return says(k, "statement too long", SQLITE_TOOBIG);
  sqlite3_stmt *stmt = made_ready(k, text, n);
  if (!stmt) return -2;
  int nothing = 1, fits = 1, step, columns = sqlite3_column_count(stmt); uint32_t rows = 0;
  if (!bound(k, stmt, values, vn)) { sqlite3_reset(stmt); sqlite3_clear_bindings(stmt); return -2; }
  if (whole) {
    uint32_t head[2] = { (uint32_t)columns, 0 }; fits = put(k, head, 8);
    for (int i = 0; i < columns; i++) { const char *name = sqlite3_column_name(stmt, i); fits = fits && put_bytes(k, 0, name, (int)strlen(name)); }
  }
  while ((step = sqlite3_step(stmt)) == SQLITE_ROW) {
    if (whole) for (int i = 0; i < columns; i++) fits = fits && put_value(k, stmt, i);
    else if (!rows && columns && sqlite3_column_type(stmt, 0) != SQLITE_NULL) { nothing = 0; const void *first = sqlite3_column_text(stmt, 0); fits = put(k, first, (size_t)sqlite3_column_bytes(stmt, 0)); }
    rows++;
  }
  int result;
  if (step != SQLITE_DONE) result = said(k);
  else if (!fits || k->length > 0x7fffffff) result = says(k, "The answer is too large", SQLITE_TOOBIG);
  else if (whole) { memcpy(k->out + 4, &rows, 4); result = (int)k->length; }
  else result = nothing ? -1 : (int)k->length;
  sqlite3_reset(stmt); sqlite3_clear_bindings(stmt);
  return result;
}

size_t kept_left(struct kept *k) { return k->length; }
void kept_take(struct kept *k, unsigned char *into, size_t n) { memcpy(into, k->out, n < k->length ? n : k->length); if (k->room > 8388608) { free(k->out); k->out = 0; k->room = 0; } k->length = 0; }

// Begins or ends what belongs together. Gives 0 when it went well.
int kept_own(struct kept *k, const char *text) {
  char *why = 0; k->own = 1;
  int before = sqlite3_limit(k->db, SQLITE_LIMIT_ATTACHED, 1); // which a copy into another file needs
  int went = sqlite3_exec(k->db, text, 0, 0, &why);
  sqlite3_limit(k->db, SQLITE_LIMIT_ATTACHED, before); k->own = 0;
  if (went != SQLITE_OK) { says(k, why ? why : "refused", 0); sqlite3_free(why); }
  return went != SQLITE_OK;
}

void kept_close(struct kept *k) {
  if (!k) return;
  for (int i = 0; i < SLOTS; i++) if (k->ready[i].stmt) gone(k, &k->ready[i]);
  sqlite3_close_v2(k->db); free(k->out); free(k);
}

// Opens the file, or a place in memory when it has no name. Nothing when it cannot be used.
struct kept *kept_open(const char *path) {
  struct kept *k = calloc(1, sizeof *k);
  if (!k) return 0;
  if (sqlite3_open_v2(*path ? path : ":memory:", &k->db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_NOMUTEX, 0) != SQLITE_OK) { kept_close(k); return 0; }
  sqlite3_extended_result_codes(k->db, 1);
  sqlite3_busy_timeout(k->db, 5000);
  sqlite3_db_config(k->db, SQLITE_DBCONFIG_DEFENSIVE, 1, (int *)0);
  sqlite3_db_config(k->db, SQLITE_DBCONFIG_DQS_DML, 0, (int *)0);
  sqlite3_db_config(k->db, SQLITE_DBCONFIG_DQS_DDL, 0, (int *)0);
  for (size_t i = 0; i < COUNT(SQLITE_POLICY_LIMITS); i++) sqlite3_limit(k->db, SQLITE_POLICY_LIMITS[i].id, SQLITE_POLICY_LIMITS[i].limit);
  // What Cloudflare's documentation says, which is less than what workerd has today.
  sqlite3_limit(k->db, SQLITE_LIMIT_FUNCTION_ARG, 32);
  if (kept_own(k, "PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA cache_size = -32768; PRAGMA mmap_size = 268435456")) { kept_close(k); return 0; }
  sqlite3_set_authorizer(k->db, allowed, k);
  return k;
}

// Lays another database over this one, page by page. Gives 0 when it went well.
int kept_copied(struct kept *k, const char *from) {
  sqlite3 *other = 0;
  int went = sqlite3_open_v2(from, &other, SQLITE_OPEN_READONLY, 0);
  if (went == SQLITE_OK) {
    sqlite3_backup *copy = sqlite3_backup_init(k->db, "main", other, "main");
    if (copy) { sqlite3_backup_step(copy, -1); went = sqlite3_backup_finish(copy); } else went = SQLITE_ERROR;
  }
  sqlite3_close(other);
  if (went != SQLITE_OK) says(k, sqlite3_errstr(went), 0);
  return went != SQLITE_OK;
}
