# Local development

Run `pnpm dev` from this checkout to start the complete development app at [https://games.localhost](https://games.localhost). The shared Mac HTTPS proxy must be installed through dotfiles; `localhost-dev doctor` checks it.

`pnpm dev:url` prints the address without starting the app. Git's origin repository name supplies the base hostname. A linked worktree folder named `tofu` adds `tofu.` in front, including detached worktrees. Press Ctrl+C to stop the services started by this command and remove their routes. The shared proxy stays running.

The HTTPS address is a separate browser origin, with its own local storage, IndexedDB and service workers, so apps never share cached pages or data. Existing data at the old `http://localhost:5179` address stays there.

`pnpm dev:app` starts the direct server on port 5179 without the shared routing wrapper, for machines without the proxy. Browser tests use direct servers and do not reuse the routed app.
