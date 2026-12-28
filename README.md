# Front Office Games

A live party quiz for work teams. The host shows a big screen, everyone plays on their phone, and some of the questions are about the people in the room.

## Play

1. Open the site, choose **Host a game**, and press **Play** on a quiz.
2. Put that window on the big screen and keep the tab open. It runs the game, so closing it ends the game. Reloading is fine.
3. Players scan the QR code, make a character and answer a few things about themselves.

Players do not need to be on the same network. Phones connect directly to the host's browser over WebRTC. The free public [PeerJS](https://peerjs.com) service introduces them, and may relay the encrypted traffic when a direct connection is impossible. Some strict office networks block this; mobile data or a phone hotspot usually works.

Quizzes are saved in the host's browser. Use **Export** and **Import quiz** to move them to another computer or keep a backup.

## Scoring

- A right answer earns 500 points, plus up to 500 for speed and up to 300 for a streak.
- When a question is about you, you cannot answer it. You earn up to 1,000 points for the share of people who guess wrong.
- Polls give no points.

## Code

There is no server and no build step. GitHub Pages serves the `docs` folder.

- `docs/game.js`: rules, scoring and what each screen may see
- `docs/room.js`: runs a game in the host's tab and talks to the phones
- `docs/link.js`: the phone's side of that connection
- `docs/host.js`, `docs/player.js`: the screens
- `docs/store.js`, `docs/quiz.js`: saving and checking quizzes
- `docs/vendor`, `docs/fonts`: PeerJS and qrcode-generator (MIT), Bagel Fat One and Figtree (OFL)

Run `node dev.js` to try changes locally, `npm test` to check the rules, and `npm run test:e2e` to play a full game in Chrome. `CLAUDE.md` has the project's decisions and conventions.
