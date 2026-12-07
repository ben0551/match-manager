# Match Manager

A real, account-backed web app for a netball team manager: weekly availability, duties,
quarter-by-quarter position planning, live scoring on a phone, an event timeline, and a match
report generated from the timeline.

The app lives at <https://ben0551.github.io/match-manager/> (GitHub Pages) and is a fully static
site — no server required.

> **Note:** The account system (email/password signup, team switching, persistent match state)
> requires the API backend, which was previously hosted on the NAS. With Docker removed, the app
> now runs **guest-only**: you can use the timer, scoring, position planner and match report in
> your browser with state saved to `localStorage`. Team features (multiple managers, shared data,
> reports across devices) are not available in this static-build version.

## Guest mode

The sign-in screen has a **Use the timer & scoring without an account** option (or click it
directly to get started). Guest matches live in `localStorage` under `nmm_guest_state` and make
no network calls, so match day still works offline or with no connection to any server. Guest
state survives reload; exiting guest clears the session flag but keeps the match for resume.
Team switching and account actions are disabled, and resetting a guest match asks for confirmation
first. Guest data is not shared with an account and is never uploaded.

## The Saturday flow

1. **Match Setup** — set opponent, venue and round; record Yes / Maybe / No availability; confirm
   maybes; assign bibs, scoring and fruit, with rotation history.
2. **Position Planner** — generate a four-quarter rotation from preferences. It favours preferred
   positions, spreads court and bench time, and reduces repeated bench quarters. Regeneration asks
   for confirmation first and the saved plan survives reloads.
3. **Live Match** — large mobile-first buttons for goals, misses and substitutions. Quarter length
   is set in Match Setup (8, 10, 12, 15 or 20 minutes; 10 is the default for kids' games) and the
   live clock follows it. There is no direct score edit: corrections need a reason, warn above a
   two-goal change, and are written to an audit trail.
4. **Event Timeline** — every goal, miss, substitution, quarter boundary and correction.
5. **Match Report** — summary, quarter scores, top scorers, misses, position summary and
   substitutions, derived from the timeline.

## The clock

The match clock measures wall-clock time, not timer ticks: it keeps running when the tab is in
the background or the screen is off, and it catches up immediately when you return. Pausing stops
it without losing time. On browsers that support the Screen Wake Lock API (current Chrome,
Edge, Safari), the screen stays awake while a quarter is running; otherwise the device decides.

## Run it

Just open `index.html` in a browser, or deploy the repo to any static hosting (GitHub Pages,
Netlify, etc.). No build step, no dependencies.

## Storage

Guest state is saved to `localStorage` (`nmm_guest_state`). It stays on the device that created
it and is never uploaded anywhere. To share match data between managers or keep permanent records,
a server-backed version is needed in the future.
