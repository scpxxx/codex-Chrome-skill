# CDP Browser Research Human Setup

This guide explains how to use this skill with Codex or another AI coding agent.

## What This Skill Does

This skill opens a separate Chrome profile and exposes it through a local Chrome DevTools Protocol endpoint. An AI agent can then read and navigate visible webpages through that real Chrome window.

Use it for websites where normal web search is not enough:

- logged-in websites
- dynamic pages
- regional search results
- marketplaces
- dashboards
- admin portals
- web apps that require real browser state

## Requirements

- Windows
- Google Chrome installed at `C:\Program Files\Google\Chrome\Application\chrome.exe`
- Node.js available as `node`
- PowerShell
- A local agent that can read files and run commands

## Start A Dedicated Chrome

From the skill folder, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-cdp-chrome.ps1 -StartUrl "https://example.com" -ProfileName "research"
```

Useful options:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-cdp-chrome.ps1 -Port 9223 -ProfileName "marketplace" -StartUrl "https://example.com"
```

The default CDP URL is:

```text
http://127.0.0.1:9223
```

Keep the Chrome window open while the agent is working.

## Log In

If the website requires login, log in manually inside the dedicated Chrome window. The login stays inside that dedicated profile, not your daily Chrome profile.

Use separate profile names for separate sites or accounts:

```text
research
marketplace
jobs
portal
site-name
```

## Check The Connection

Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check-cdp.ps1 -Port 9223
```

If it says CDP is reachable, the browser is ready.

## Read Or Navigate Pages

List open pages:

```powershell
node .\scripts\cdp-page.mjs --list --port 9223
```

Read a visible page:

```powershell
node .\scripts\cdp-page.mjs --read --url-match example.com --port 9223
```

Navigate and then read:

```powershell
node .\scripts\cdp-page.mjs --navigate "https://example.com/search?q=test" --wait 4000 --port 9223
```

## Safety Rules

- Use a dedicated Chrome profile, not your daily profile.
- Keep CDP local: `127.0.0.1`.
- Do not expose the CDP port to the network.
- Do not ask the agent to read cookies, local storage, passwords, browser profile files, or payment details.
- Confirm before the agent submits forms, sends messages, buys anything, uploads files, deletes data, or changes settings.

## Using With Other AI Agents

Codex can auto-discover this skill when it is installed under `.codex/skills`.

Other agents can still use it if they can read the folder and run local commands. Give them this folder path and ask them to read `SKILL.md` first:

```text
C:\Users\XDxwh\.codex\skills\cdp-browser-research
```

Portability notes:

- Claude Code can usually use it if it has local file and shell access.
- DeepSeek-based agents can use it if their wrapper can run PowerShell and Node commands.
- Other agent tools can use it if they support local command execution and WebSocket/CDP access.
- If an agent cannot run commands or connect to `127.0.0.1:9223`, it can read the instructions but cannot control the browser.

## Example Prompts

```text
Use cdp-browser-research to open a dedicated Chrome profile, let me log in, then research the visible search results on this site.
```

```text
Use the CDP browser at http://127.0.0.1:9223 to read the current dashboard. Summarize visible KPIs only. Do not click submit or change settings.
```

```text
Use cdp-browser-research to collect visible listing titles, prices, locations, and links from the current marketplace search page.
```
