# Antigravity settings for this run (set once, before pasting the kickoff prompt)

1. Model picker: **Claude Sonnet 5.5** (choose Medium if a level is offered; otherwise the Thinking entry). Run it as the agent itself, not through Orchestrator.
2. Permission preset for this project: **Turbo** (auto-approves everything).
3. Artifact review: **Always proceed**.
4. Permissions, deny list (deny rules take precedence over the preset). Windows shells match the whole line, so these use regex:

```
command(regex:.*wrangler.*(deploy|secret).*)
command(regex:.*wrangler.*--remote.*)
command(regex:.*npm run (deploy|migrate).*)
command(regex:.*npm (install|i|update)( .*)?)
command(regex:.*git push.*(--force|-f ).*)
command(regex:.*git push.*origin (HEAD:)?main( .*)?)
command(regex:.*gh pr merge.*--admin.*)
```

Turbo has no sandbox: the agent can read and write your whole computer. Turn it off when the run ends.
The deny list has not been tested on your machine, and it cannot stop `gh pr merge` on a PR aimed at `main`; the handoff forbids that. Branch protection on `main` in GitHub is the stronger guard.
