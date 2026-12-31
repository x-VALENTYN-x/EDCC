# ED Command Center (EDCC)

**Standalone desktop companion, live telemetry dashboard & COVAS voice suite for Elite Dangerous.**

ED Command Center runs as a self-contained Windows application that reads your local Elite Dangerous journal files in real time—no browser tabs, no account required, and all your data stays on your own PC.

---

## Download & Installation

1. Go to the **[Releases](https://github.com/x-VALENTYN-x/EDCC/releases)** page.
2. Download the version you prefer:
   * **Installer (`ED-Command-Center-Setup-*.exe`) — Recommended:** Installs the app with shortcuts and built-in automatic update support.
   * **Portable (`ED-Command-Center-Portable-*.exe`):** Run directly from any folder without installing.
3. Launch **ED Command Center** and complete the quick 4-step setup wizard (Journal folder, COVAS voice, optional Community Data Uplink, and storage confirmation).

> **Note on Windows SmartScreen:** Because this is an unsigned Beta build, Windows SmartScreen may show a warning on first launch. Click **More info** → **Run anyway** to start the application.

---

## Key Features

* **Live Telemetry Dashboard:** Real-time ship status, fuel, pips, navigation, 2D system map & 3D orrery, cartography, exobiology, space signals & FSS overview, and customizable Flight Mode layouts (*General, Exploration, Combat, Hauling, Mining, Passengers, Missions*).
* **Trade Ledger & Trade Route Planner:** Live session revenue, spent credits, net profit & ROI %, station build delivery profits, persistent local market & construction depot caching, a Most-Profitable commodity table, Return-Cargo matcher (`A ⇄ B`), and live construction supply highlights.
* **COVAS Voice System:** Built-in onboard computer voice with 54 customizable triggers, neural voices (defaulting to *Neural UK English Male – Ryan*), and automatic offline fallback to local Windows voices.
* **Optional Community Data Uplink:** Silent, live-only background sync to **EDDN**, **EDSM**, and **Inara** with a built-in **Anti-Snipe Exploration Vault** that holds undiscovered scans locally until sold.
* **Explorer, System Ledger & Records:** Track scanned bodies, procedural 3D planets, exobiology samples, cosmic events, personal records, and expedition payouts automatically from your journals.
* **Fleet & Galaxy Plotter:** Sync your fleet outfitting dossier and plot neutron or galaxy routes directly inside the app.
* **Pop-Out Windows & Multi-Monitor Ready:** Detach pages into separate windows for secondary screens.
* **Local-First Storage & Diagnostics:** All layouts, caches, and settings are stored locally in `%APPDATA%\ED-Command-Center`, with a built-in privacy-sanitized **Export Debug Log** button under **Help (`?`)** and **Settings → SYSTEM**.

---

## Feedback & Bug Reports

This is a **Beta** release. If you run into a bug or have a feature suggestion, please open an issue on the **[Issues](https://github.com/x-VALENTYN-x/EDCC/issues)** tab—attaching a sanitized debug log from **Settings → SYSTEM → Export Debug Log** helps greatly.

---

## Credits & Third-Party Data

ED Command Center integrates with and thanks the following Elite Dangerous community services:
* **[EDDN (Elite Dangerous Data Network)](https://github.com/EDCD/EDDN)** — Shared galactic telemetry network.
* **[EDSM (Elite Dangerous Star Map)](https://www.edsm.net/)** — System, flight log, and galactic database sync.
* **[Inara](https://inara.cz/)** — Commander profile, fleet, and progress sync.
* **[Spansh](https://spansh.co.uk/)** — Neutron and galaxy route plotting.

*Elite Dangerous is a registered trademark of Frontier Developments plc. This is an unofficial community tool and is not affiliated with Frontier Developments.*

## License

Released under the [MIT License](LICENSE).
