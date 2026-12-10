# Getting started

## Sign in for the first time

A fresh installation asks you to choose the owner's password. There is one owner and one
password. From then on the sign-in page wants only that password, and the session stays
in the browser until you sign out. If nothing is running yet, start with
[Install](../operate/install.md).

## Find your way around

The rail down the left side is the app. At the top are the name (and, on the public demo,
a **Demo** tint that leads to blunderbase.org) and **Search everything**, which opens the
command palette — the same as pressing `Ctrl+K` (or `⌘K` on macOS) anywhere in the app.
Under it come the pages, and under **Collections** the collections you
[pinned](collections.md). The one row with a pale grey pill and blue text is where you are.
When that is a page inside an entry, such as **Import** under Library, the entry above it
stays plain, and pointing at a row only brightens its text. `Ctrl+1` to `Ctrl+6` (`⌘1` to
`⌘6` on macOS) jump to the first six pages — though some desktop browsers reserve
`Ctrl+1`–`Ctrl+6` for switching browser tabs, in which case clicking the rail or using
`Ctrl+K` works everywhere. The button at the end of the name row folds the rail to icons;
folded, pointing at the logo turns it into the button that unfolds it.

The last entry in the list is **Settings**, which opens the [settings pages](settings.md)
and lists them under it, the engines and the machines among them; on a window shorter than
full HD the list scrolls while they are open. The foot of the rail lists your enabled
engines, one per line, each with a green dot. A disabled engine is not listed; when all of
them are disabled, one grey line says **No engine enabled**. Any of these lines leads to
**Settings › Engines**. With [correspondence](correspondence.md) on and a search running, a
**Correspondence** line under them shows the searches in use out of the slots (`1/2`), and
pointing at it lists the rest. In the foot's right-hand corner are the `?`, which opens the
Help menu upwards, and the connection dot: green while the app is live, orange while it
connects, red while it is offline.

The bar across the top belongs to the page. It shows the page's title, with the places
above it as links (`Library › Import`), then the page's own buttons on the right, then a
clock icon for your latest game, then the analysis queue (`Idle 0/0`, or a spinner and a
meter while it works, with **Pause** and **Clear** beside it while there is something to
pause or clear), and last the **Hide engine** switch (`Shift+E`, see
[Hide the engine](settings.md#hide-the-engine)).

The latest game is the one you played last, wherever you are, so after a game you are one
click from its review. It goes by when the game was played, not when it was imported, so
importing old games does not take it over. Hold the pointer over it to see the opponent and
how long ago it was played. A blue dot on it means this browser has not opened that game
yet.

On a phone or narrow mobile browser, the rail moves behind the ☰ button and slides in with
the same contents. A page opened from a list, such as a game, shows `‹ Games` instead of
the ☰ to take you back, and the page's buttons sit in a row under the bar.

??? note "Using the macOS desktop app"
    In the standalone macOS desktop app the window has no separate title bar: its three
    window buttons sit at the top left of the rail (showing the logo without the name), and
    you drag or double-click the top bar or the rail's top row to move or zoom the window.

## Register your engines

On its first start Blunderbase looks for Stockfish on the host and, when it finds one,
registers it as the analysis engine. The Docker image always ships Stockfish ready to go,
so a self-hosted web instance analyses games out of the box. Open **Settings › Engines** to
check: a `stockfish` row there means analysis already works.

If you do not have a server-side engine yet, you can also enable the built-in WebAssembly
Stockfish right in your browser tab, attach a remote runner, or add Maia and other engines
by hand on **Settings › Engines**. The first engine of each kind takes its job by itself;
nothing is analysed until the Analysis job has one. Where engine binaries come from is in
[Engines](../operate/engines.md).

## Import games

Open **Library › Import**, type your username into the Lichess, chess.com or FICS box and
press **Connect**. You can also drag and drop a `.pgn` file anywhere onto the browser
window; Blunderbase asks whether the games are yours before importing. Both are covered in
[Library](library.md#import).

## What happens automatically

Every game that arrives is queued for a Stockfish pass, so evaluations fill in
behind a sync. The [Dashboard](dashboard.md) shows what is waiting and what is running.

## Switch on what else you need

A new installation shows what everyone uses and leaves three parts off:
[correspondence](correspondence.md), the [AI assistant](coach.md), which adds its panels
to the [Board](board.md) — the analysis board itself is always there — and the
[repertoire](repertoire.md), a place for the openings you mean to play. Each is one switch under **Settings › Features**, with a sentence
on what it gives you; see [Features](settings.md#features). They take effect at once, and
switching one off again deletes nothing.

## Where to find help

A five-step tour runs the first time the app is opened; **Show the tour again** in the
Help menu, the `?` at the foot of the rail, replays it. **Manual for this page**, in the
same menu, opens this manual at the chapter for the screen you are on. The `?` key, or
**Keyboard shortcuts** in the Help menu, lists the keys that work there. The menu ends with the version, a link to
what changed in it, and the source on GitHub.
