# Scope

Scope is a CRM. The server is in [server/](server), written in Blood, and the screens are in [front/](front), written in React. Each area, such as
mail or recruitment, is a folder in both.

- `./start company` starts it with an invented company and says how to get in. It needs Docker, Blood and Bun.
- `./start company -- front/look.ts /objects/companies` shows a page and leaves pictures in `.look/`. With `--wide 390` it is a phone.
- `./try server/mail` tries one area of the server, and `./try` all that has changed.
- `./try at '2026-12-31 23:50' server` tries it as if it were then, and `./start company -- at '2027-01-04 08:00'` takes a Scope that stands to another time.
- `front/check.sh` tries the screens.

It began as Shebang's fork of [Twenty](https://github.com/twentyhq/twenty). See [FORK.md](FORK.md) and [LICENSE](LICENSE).
