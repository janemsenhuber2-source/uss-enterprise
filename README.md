# USS Enterprise

**[Play USS Enterprise](https://uss-enterprise.mensajay.chatgpt.site)** · [Watch or download the game recordings](https://uss-enterprise.mensajay.chatgpt.site/films/)

Step out of the turbolift, explore the stations and take the captain’s chair in this unofficial 3D walkthrough of the 2009 Enterprise bridge.

![The Enterprise above Earth on the launch screen, with Play opening and Enter bridge controls](docs/launch.jpg)

> This is a fork of [USS Enterprise by gameified-films](https://github.com/gameified-films/uss-enterprise). [Play the original](https://uss-enterprise.mensajay.chatgpt.site/). This version adds working stations, four missions and a patrol mode. The live site and recordings linked here show the original.

## Stations and missions

Follow the mission card at the top right. It names the next station and **Q** takes you to its seat. You can also walk there and sit down with **E**.

| Station | What it does | Keys |
| --- | --- | --- |
| Captain’s chair | Set a course and engage warp | **[** **]**, **J**, **X** |
| Helm (front left) | Turn the ship and set its speed. A moving ship is harder to hit. | **A** **D**, **W** **S** |
| Tactical (front right) | Pick a target, fire phasers, raise shields | **[** **]**, **Space**, **X** |
| Science | Scan contacts, retune signals. A scanned drone falls in half the hits. | **[** **]**, hold **Space**, **A** **D** |
| Communications | Answer calls on patrol. Each answer has its own outcome, and some callers lie. | **A** **D** |
| Engineering | Share six units of power between engines, shields and weapons. Repair a damaged system: press while the light is on a burnt relay. | **[** **]**, **A** **D**, **X**, **Space** |

From the captain’s chair you can also leave jobs to the crew: **T** attack, **B** scan, **C** approach, **X** shields. They work more slowly than you would.

Press **C** at the front console to swap between Helm and Tactical. Every step of a mission is saved in the browser, and after a reload the ship waits where you left it. A fight only goes on once you have taken a seat. **Start missions over** in the pause menu clears it after a second press. While a scan runs, let go of the key inside the marked field for a clear reading that finishes sooner. In a fight the Helm can throw the ship aside with **Space**, and everything that arrives in that moment misses. The logbook there keeps your best times and your longest run of cleared systems. Finished missions can be flown again from the logbook for a better time. Practice fights in the same menu let you try every opponent you have met, one at a time, while the mission waits. The menu also sets the difficulty: relaxed, normal or hard. On hard, hits land harder and opponents attack more often. Later patrol rounds bring sturdier and quicker opponents on every level. At Tactical, a bar fills and a ring closes around whoever is about to attack. A hit while a gunner aims spoils its shot. If nobody scans, Science marks opponents after a while, except on hard. Two sliders there set the overall volume and that of the stations and fights, and the text comes in three sizes. Nothing is told by color alone. After a defeat the mission card names what would have helped most. A gamepad works too, and the hints on screen then name its buttons. The interface follows the browser’s language, English or German, and the pause menu switches it. The missions run in order: a survey buoy goes silent at Asterion, then a freighter calls for help near Neris, where a thief goes after its cargo and its reactor needs power in short bursts, then a research station sinks toward the black hole at Umbra, and finally the trail of the drones leads to Vesper, where the ship that builds them throws slag and holds on with its crane once it is hurt. At Umbra you meet the Veil, a ship that hides between attacks. Scan its trail to expose it and hit it while its lance charges. Then beam eleven researchers aboard from Science, with the shields down and good timing, and tow the empty station clear while the black hole pulls at the bow. At Vesper waits the Foundry, which can only be hurt while its hatch is open. After that, every system beyond Sol has opponents to clear, in growing numbers. Each cleared system earns a refit for the phasers, the shields or the crew. Each system also bends the rules of a fight in its own way, which shows in the space around the ship, and the mission card says how when you plot a course. An escape pod, a sealed container or a plasma front may turn up afterwards, or a call at Communications that asks for a decision. Secure all six systems and report to Sol to finish a round. On patrol the drones specialize: darts are quick but thin-skinned, a guardian halves every hit on the others, and a gunner carries a cannon. From the second round on, a ship may also run into a minefield or a passenger liner without power.

## Run locally

With Node.js 22.12+ or 24 and a WebGL 2 browser, run the following from the project folder.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Enter bridge**. Press **E** to open the doors and **WASD** to move. To try warp, use **2** to approach the captain’s chair, **E** to sit, **[** or **]** to choose a course and **J** to engage. Stand up with **E** at any time. Only the captain’s chair can issue or cancel a course.

Scroll or press **+** and **−** to zoom. Press **0** or **Numpad 0** to restore the default field of view for your current position.

### Destinations

Travel between Earth, Asterion’s rings, the ice moon Neris, the twin suns of Vesper, Umbra’s black hole, Lyra’s spiral galaxy and Caelum’s pulsar. Longer routes extend the cruise between the two warp effects. Reduced motion suppresses the camera roll and recoil.

The windshield charts your destination from selection through arrival. Press **G** to hide or show the glass display. Only Neris and Lyra have nebula crossings. Try Sol to Neris to fly through the clouds, or visit Umbra for a clear view of the black hole. Return trips vary your angle and elevation above the saucer.

### Game audio and recordings

The repository includes all ten original WAVs, the sound synthesis scripts and the 13.1-second music cue that plays when the lift opens. Both direct clones and forks get these with Git.

The MP4s are recordings of the game, captured with scripted cameras. On first use, `npm run dev` or `npm run build` downloads the opening from the [live site](https://uss-enterprise.mensajay.chatgpt.site/films/) and verifies it before saving it as `public/opening.mp4`. Local replacements take precedence. Set `BRIDGE_MEDIA=off` to skip the download. The bridge, warp and in-game audio work without a video.

The gallery has three recordings in widescreen, square and Reels formats, plus a second square take of the Vesper flight.

| Recording | Length | What happens |
| --- | --- | --- |
| [First Light](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=42) | 42 s | Approach the ship, tour the bridge and fly out over the saucer. |
| [Entry](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=14) | 14 s | Open the lift, walk to the captain’s chair and sit down. |
| [Warp](https://uss-enterprise.mensajay.chatgpt.site/films/?cut=30) | 30 s | Set a course for Vesper, stand up and watch the turn and arrival from the helm. |
| [Bridge walk](https://uss-enterprise.mensajay.chatgpt.site/films/?format=square&cut=walk) | 30 s | Walk around the helm during warp and approach the windscreen as Vesper comes into view. Square only. |

Run `npm run media` to fetch all ten MP4s for a local gallery. Then use `npm run build` and `python3 scripts/site.py` with an empty output path to create `build/`. The recordings stay in ignored folders. Each download is checked against `scripts/recordings.json`.

See [Recording and sound tools](docs/rendering.md) for the capture workflow and credits.

## Edit the experience

Point Astra or another coding agent to the [live site](https://uss-enterprise.mensajay.chatgpt.site/), its [agent index](https://uss-enterprise.mensajay.chatgpt.site/llms.txt) or [AGENTS.md](AGENTS.md). The guide covers forking, media setup, scene examples, tests and credit.

Example request

> Read the contributor guide, help me start a fork and make a sunset version of the forward view. Keep the bridge geometry and controls intact. Show me the result from the captain’s chair and explain how to contribute the change back.

## Contributing

Fork the repository, create a branch, test your changes and open a pull request to `main`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Please credit [gameified-films](https://github.com/gameified-films/uss-enterprise) and link to this project when sharing it.

- Planet and sky maps by [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [sources and adaptations](public/space/CREDITS.txt).
- Built with [Three.js](public/THREE-LICENSE.txt). The live edition features “Enterprising Young Men” by Michael Giacchino from the original 2009 score. The included entrance cue is an excerpt. The full album track, source uploads and exported videos stay outside Git. Rights to the music remain with the rights holders.
- All third-party names, designs and music belong to their respective rights holders. The original project code and artwork have no license. Third-party terms still apply.
