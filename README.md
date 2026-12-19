# Steam Store Extras

Shows three extra boxes on the store pages **inside the Steam client**, right above the buy button:

- **Prices:** what the game costs in other shops, and what it cost at its cheapest
- **Linux:** how well it runs on Linux, from the reports on ProtonDB
- **Jobs:** open jobs at the studio behind the game, if they fit you

![Three boxes on the store page of Baldur's Gate 3: prices, Linux compatibility and jobs at the studio](docs/boxes.png)

**[Watch the video](https://thomas-feldmann.github.io/steam-store-extras/video.mp4)** (1 minute, English, with sound):

[![Steam window with a play button](docs/video.webp)](https://thomas-feldmann.github.io/steam-store-extras/video.mp4)

You can switch each box on and off. The texts are in English or German, following the language of the store.

## Examples

The whole Steam window:

<table>
<tr>
<td width="50%" valign="top"><b>Half-Life</b> (Valve)<br><img src="docs/examples/half-life-window.webp" alt="Steam window with the store page of Half-Life and the three boxes above the buy button"></td>
<td width="50%" valign="top"><b>Baldur's Gate 3</b> (Larian Studios)<br><img src="docs/examples/baldurs-gate-3-window.webp" alt="Steam window with the store page of Baldur's Gate 3 and the three boxes above the buy button"></td>
</tr>
<tr>
<td width="50%" valign="top"><b>The Witcher 3</b> (CD PROJEKT RED)<br><img src="docs/examples/the-witcher-3-window.webp" alt="Steam window with the store page of The Witcher 3 and the three boxes above the buy button"></td>
<td width="50%" valign="top"><b>Assassin's Creed Shadows</b> (Ubisoft)<br><img src="docs/examples/assassins-creed-shadows-window.webp" alt="Steam window with the store page of Assassin's Creed Shadows and the three boxes above the buy button"></td>
</tr>
</table>

Only the boxes:

<table>
<tr>
<td width="50%" valign="top"><b>Half-Life</b> (Valve)<br><img src="docs/examples/half-life.png" alt="Half-Life: prices, Linux compatibility and jobs at Valve"></td>
<td width="50%" valign="top"><b>The Witcher 3</b> (CD PROJEKT RED)<br><img src="docs/examples/the-witcher-3.png" alt="The Witcher 3: prices, Linux compatibility and jobs at CD PROJEKT RED"></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Assassin's Creed Shadows</b> (Ubisoft)<br><img src="docs/examples/assassins-creed-shadows.png" alt="Assassin's Creed Shadows: prices, Linux compatibility and jobs at Ubisoft"></td>
<td width="50%" valign="top"><b>God of War Ragnarök</b> (PlayStation)<br><img src="docs/examples/god-of-war-ragnarok.png" alt="God of War Ragnarök: prices, Linux compatibility and jobs at PlayStation"></td>
</tr>
<tr>
<td width="50%" valign="top"><b>Battlefield 6</b> (Electronic Arts)<br><img src="docs/examples/battlefield-6.png" alt="Battlefield 6: prices, Linux compatibility and jobs at Electronic Arts"></td>
<td width="50%" valign="top"><b>ARC Raiders</b> (Embark Studios)<br><img src="docs/examples/arc-raiders.png" alt="ARC Raiders: prices, Linux compatibility and jobs at Embark Studios"></td>
</tr>
</table>

The pictures show the real store pages on 19 December 2026, with prices for Germany. The job ads are real too, but the stars are examples for someone who looks for work in Linux, DevOps, IT support or QA. Yours depend on your own CV and rules. Account details such as the profile picture are hidden in the pictures and in the video. The studios have nothing to do with this project.

## Set it up

You need Linux, Steam and [Node.js](https://nodejs.org) 22 or newer. There is nothing else to install.

**1. Let the program reach the store pages.** Create an empty file in the Steam folder, then restart Steam:

```sh
touch ~/.local/share/Steam/.cef-enable-remote-debugging                                    # normal installation
touch ~/.var/app/com.valvesoftware.Steam/.local/share/Steam/.cef-enable-remote-debugging   # Flatpak
```

This turns on the debugging interface of Steam's built-in browser on port 8080. Only programs on your own computer can reach it, but those can then control the Steam client. Delete the file to turn it off again.

**2. Get the program and its configuration:**

```sh
git clone https://github.com/thomas-feldmann/steam-store-extras ~/.local/share/steam-store-extras
mkdir -p ~/.config/steam-store-extras
cp ~/.local/share/steam-store-extras/config.example.json ~/.config/steam-store-extras/config.json
```

**3. Add a key for the prices.** It is free: register an app at [IsThereAnyDeal](https://isthereanydeal.com/apps/my/) and save its API key as `~/.config/steam-store-extras/itad.key`. Without a key, the price box stays off and the other boxes still work.

**4. Start it.** Try it in the terminal first:

```sh
node ~/.local/share/steam-store-extras/src/main.mjs
```

Then open a game in the Steam store. To start it with your desktop:

```sh
cp ~/.local/share/steam-store-extras/steam-store-extras.service ~/.config/systemd/user/
systemctl --user enable --now steam-store-extras
```

## Jobs at the studio

The job box needs a list of ads that were already rated for you. There are two ways:

- **[PDF-to-Job](https://github.com/thomas-feldmann/pdf-to-job)**, my other project: upload your CV, add the careers pages of the studios you like, and set `source` to its address, for example `http://127.0.0.1:8080`. Choose another port for it if Steam already uses 8080: `python3 -m pdftojob serve --port 8090`.
- **A JSON file** from any other tool. Set `source` to its path:

```json
[{"company": "Example Studio", "title": "Linux Administrator", "location": "Remote", "url": "https://example.com/jobs/1", "stars": 4}]
```

The program compares the developer and publisher on the store page with the company in the ad. "Ubisoft Montreal" also finds ads from "Ubisoft". If a studio belongs to a company with another name, add it under `aliases`. "No job found" can also mean that the studio is not in your list.

## Settings

| Setting | Meaning |
|---|---|
| `language` | `auto`, `en` or `de` |
| `prices.country` | Country for the prices, for example `DE` or `US` |
| `prices.excludeShops` | Shops to leave out everywhere, spelled as on IsThereAnyDeal |
| `jobs.minStars` | Show only ads with at least this many stars |
| `devtools` | Address of Steam's debugging interface |

## How it works

Every two seconds, the program asks the Steam client which pages are open. On a store page, it fetches the data, then adds the boxes through the debugging interface. Answers are kept in memory for 30 minutes, so that the services get few requests.

- Your API key stays in the program and never enters the store page.
- Text from the network is only inserted as text, never as code.
- Links open in your normal browser.
- IsThereAnyDeal and ProtonDB see the number of the game you are looking at. Your job list is not sent anywhere.

## Good to know

- ProtonDB has no official public interface. The box uses the address behind its own website, which can change.
- A Steam update can change the store page or the debugging interface. Then a box may be missing until the program is adapted.
- Tested on Linux. Windows and macOS are untested.
- This project is not connected to Valve, IsThereAnyDeal or ProtonDB.

I decided what it should do. Claude Code wrote and tested the code.

## License

[MIT](LICENSE)
