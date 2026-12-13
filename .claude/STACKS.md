# Agent stacks for this repo

Claude Code offers these when the repo is opened (from `.claude/settings.json`):

| Stack | By | Source | What loads |
|---|---|---|---|
| gstack | Garry Tan | github.com/garrytan/gstack (MIT) | Installer plugin. Run `/gstack:gstack-setup` once; it needs Bun and builds gstack's tools on your machine. |
| pstack | Lauren Tan (@poteto) | github.com/cursor/plugins, `harness/pstack/claude-code` (MIT) | The pstack plugin: poteto-mode, principles, reflect, recall, swarm and the rest. |
| mstack | manjunani | github.com/manjunani/mstack (MIT) | Packs `mstack-core` and `mstack-dev` only. `mstack-core` adds a guard hook on Bash and edits; `MSTACK_GUARD=off` turns it off. Add packs with `/plugin install mstack-<pack>@mstack`. |
| tstack | Theo Browne | github.com/t3dotgg/tstack @ 1b7c50e (MIT, licence in `licenses/`) | Copied into `skills/`: full-send, full-stop, council, sol-loop, file-pr, takeover, babysit-pr, catch-up, modernize, leaving-pr-comments. One local patch: `babysit-pr/scripts/pr-wait` locks with `msvcrt` on Windows instead of `fcntl` and reads and prints UTF-8, so it runs here. Keep it if tstack is recopied. |

On Windows, run `pr-wait` as `python <path>/pr-wait`: its `python3` shebang hits the Microsoft Store placeholder unless a real `python3` is on PATH. mstack-core's guard hook calls `python3` too.

Repo rules still win over any stack: nothing reaches `main` without an explicit go, migrations are pasted by hand, and no keys are committed.
