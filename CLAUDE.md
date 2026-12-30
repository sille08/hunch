# It’s Quiz Time

A live party quiz, like Kahoot but more personal, for work teams and events. One host shows a big screen; players join on their phones. Some questions are built from what players wrote about themselves.

- Live: https://sille08.github.io/hunch/ (host at `/host.html`)
- GitHub Pages serves the `docs` folder of `main`, so **pushing to `main` publishes the site**. `docs` is the website, not documentation.

## Decisions to keep

- **The game is called It’s Quiz Time** (it was Hunch, then Front Office Games). The repository, web address and saved-data keys (`hunch-…`) keep the first name on purpose: changing them would break the link or lose saved quizzes.
- **Free and GitHub only.** No server, no build step, no paid service. The host's browser tab runs the game and phones connect to it over WebRTC. PeerJS's free public service introduces them.
- **The repository is public.** Never commit real quizzes, answers, keys or personal details. Anything committed can be read by players.
- **Commit with the GitHub no-reply address**, never a personal email. Check `git config user.email` before the first commit on a new computer.
- A hint costs half a question's points. Before each game the host sets one time for every question and when the hint opens (`timing`, cleaned by `cleanTiming`). It starts at 30 seconds, with the hint halfway. The owner asked for all of this. A quiz's own times are used only when the host picks them.
- The host also sets how long players get to make their avatar and answer their question (`timing.ready`), or no limit, which is where it starts. The owner asked for this. The host starts that clock in the lobby and can add a minute. When it runs out, phones still on the join page join with what they have, and `LAST_CALL_MS` later the game starts by itself. The owner asked to start sooner when everyone is ready, so the lobby counts the phones still on the join page (`waiting`, from `room.js`) and **Start now** skips the rest of the clock. It is always the host's press.
- When everyone has answered or time runs out, the scores follow the answer by themselves after `REVEAL_MS`, because the owner wants no long wait. The answer stays beside the scores. From there the host moves on by hand, which is where it starts, or automatically (`timing.auto`, the seconds the scores stay up). The owner asked for this. A poll without points has no scores, so its result works like the scores. **Pause** holds one screen. If no phone is connected, an automatic game waits, so a network problem cannot use up the questions.
- Quizzes live in the host browser's `localStorage`, downloaded and uploaded as question sheets (.xlsx). Older .json exports can still be uploaded. There is no admin sign-in. The owner asked for the same quizzes on their home and office computers, and chose their own Google Drive for it (`sync.js`).
- Priorities the owner chose first: characters, and questions about the players. Players could also send emoji reactions to the big screen, but the owner asked to remove them, because they would be annoying during a game. The owner then asked for the host to choose individuals or teams before each game. Suggested next, not decided: company logo and colours.

## How it fits together

- `game.js` holds every rule and has no browser or network code, so it can be tested in Node. `hostView` and `playerView` decide what each screen receives.
- `room.js` runs a `Game` in the host's tab, talks to phones, and saves a snapshot to `sessionStorage` after each change so a reload continues the game. New game state must go into `snapshot()`, or a reload loses it.
- A player's `name` is their screen name and `realName` is the real one. The owner wants only screen names during a game, so `realName` leaves `game.js` only in the end screens' views and in `report()`. A test covers this.
- `teams` is `null` in an individual game. A team's score is a running total of each question's average, not a sum of its players' scores, so late joiners and dropouts do not drag it down.
- An avatar is a person (`people.js`), or the player's photo in a coloured frame with a hat (`avatar.js`). There used to be creatures, but the owner asked to remove them: a phone that saved one gets a random person (`savedAvatar`). An avatar is only small numbers that point into lists, and phones save them, so add new choices at the end of a list and never reorder or remove any. The owner asked for people who look like adults, in the style of Snapchat's Bitmoji: keep the drawings our own, without brand logos, because the site is public. The owner then asked for bodies, clothes and accessories for both men and women: each `BUILDS` entry is a man's or a woman's, and `FOR_MEN` and `FOR_WOMEN` name the choices made for one of them, in the order the join page shows them. The join page shows those first and keeps the rest behind a button. `VIEWS` decides whether a full figure or a part is shown. The owner asked for a bikini and more revealing clothes too: keep them what people wear at a beach, pool or party, never lingerie, see-through or suggestive, and leave them out of the random looks. A woman's chest is never bare (`Open shirt` adds a vest, `No shirt` a swim top). The range of skin colours, the headscarves and the Maldivian clothes are there because the players are resort staff in the Maldives. The Maldivian clothes follow written references (a libaas is worn over a feyli, which is black with white and brown bands above the hem): check one before changing them.
- Photos are kept out of the views: an avatar carries only a `photo` id, and `room.js` sends each picture once per connection as its own message. PeerJS refuses any message over about 16 KB, which is why `PHOTO_MAX` is small.
- A question's `picture` goes only to the big screen, through `hostView`, because it is too large for a phone message. It is stored inside the quiz, up to `PICTURE_MAX`. It starts blurred and is fully clear only when time runs out, as the owner asked, by `blurAt`, which is worked out from the time left so a reload carries on. It is not a CSS animation, because those are switched off for hosts who prefer reduced motion.
- `start.js` opens both pages. GitHub Pages lets browsers keep files for ten minutes, so it first checks every script is current: a new file beside an old one once left the host page blank. Add each new script to its `FILES` list; a test covers this.
- `link.js` is the phone's side: connecting, heartbeats and reconnecting.
- `relay.js` lists the servers that help the two browsers connect. PeerJS's built-in relays are gone, so mobile data needs the host's own relay (a TURN server), set on the host page and kept in `localStorage`. Never commit its password or send it to phones.
- `sheet.js` reads and writes the sheets without a library or a browser, so Node can test it. A mistake in a sheet must be reported by row, never dropped or guessed.
- A question's `type` is `quiz` (called an MCQ question on screen, the owner's word), `write`, `truefalse` or `poll`. The owner asked for true or false questions: `cleanQuiz` always gives them the answers in `TRUE_FALSE`, in that order. In a sheet, `Kind` picks the type, and any other word there is only a label.
- A `poll` is shown to people as “No wrong answer”. The owner asked for the host to decide whether it gives points and how many: `points`, the same for everyone who answers in time, left out when there are none. With points it goes on to the scores like any other question (`hasScores`).
- In a `write` question players type their own answer and the host decides which are right, as the owner asked. When it closes, the `judge` phase lists each different answer once, without names, and waits for the host, in an automatic game too. Its `options` are only the answers that start out marked right, so they must stay out of every view until it closes. `sameWritten` decides which typed answers are the same. A phone sends what was still being typed when the question closes, and `LAST_CALL_MS` lets that in. Phones never get the full list of answers, because it may not fit in one message.
- `prompts.js` holds the built-in questions about players. `Game.deal()` gives each phone its own when it opens the join page, the quiz's own questions first. The owner asked for a different question for each player. `askAbout` turns them off for one game.
- `logo.svg` is the name as a picture: the Q is a stopwatch whose hands make a tick, and the letters use the four answer colours. Its white edge keeps it readable on every theme and photo, so its colours never change. `icon.svg` is the same Q for the browser tab. Both are shapes, not text, because a picture cannot use the site’s fonts.
- `theme.js` holds the theme colours and background photos, for the host and for each phone separately. `palette` works out every colour so that text stays readable, and a test covers this. In the styles, use `--text`, `--page` and `--accent` for anything drawn straight on the page, and add new light cards to the list that sets their text dark. Answer and team colours never change with the theme. A phone receives only the host's colour, never their photo.
- `cheers.js` holds what a player's character says on their phone when the points and the scores come. The owner asked for funny, motivational and disappointed words that depend on how they answered. `mood()` in `game.js` picks the list, and stays empty before the reveal because it would give the answer away. Keep the joke on the answer or the points, never on the person.
- `email.js` writes what players said about themselves as text and emails it through a Google Apps Script that the host pastes into their own account (`SCRIPT`). Only the host gets it. The script's address stays in `localStorage`: never commit it, or send it to phones. Changing `SCRIPT` means every host must paste and deploy it again. `Game.report()` feeds it, and must never reach a phone or the big screen.
- `sync.js` keeps quizzes and the relay and email settings the same on several computers, through a Google Apps Script (`DRIVE_SCRIPT`) and one file in the host's Drive. It is a separate script from the email one, so that the email one needs no access to Drive. The script's address is open to anyone who has it, so everything is locked in the browser with a key made from the host's password, and the script gives nothing without a second secret from the same password. Never send it anything unlocked. `mergeQuizzes` compares each side with what they last agreed on, not with clocks, and keeps both versions when both changed: a quiz must never be lost. Changing `DRIVE_SCRIPT`, `ROUNDS` or the locked format breaks computers already connected.
- `tunes.js` holds the music and effects as notes that the browser plays, and `sound.js` plays them on the host's screen only. They are original, in the style of meme sounds, because the site is public and the famous clips are other people's recordings. Never commit one of those clips. The owner asked for one nice default sound with the answer and one with the scores, instead of jokes that took turns; only all right, all wrong and nobody answering have their own.
- `host.js` and `player.js` draw screens from the state they receive.
- `vendor/` and `fonts/` are copied in on purpose. The site loads nothing from other domains.

## Rules that are easy to break

- Phones must never receive the right answer, or who a question is about, before the reveal. A hint goes only to the player who took it. A test covers this.
- Treat everything from a phone as untrusted. Clean it in `game.js`, and put text on screen through `h()`, never `innerHTML`.
- Use relative links (`host.html`, not `/host.html`), because the site lives under `/hunch/`.
- A new outside service must also be allowed in the Content-Security-Policy tag in both HTML files.
- The big screen must fit 1280×720 without scrolling, and phones must work at 375 px wide.
- Interface text is plain, short and friendly, in sentence case.

## Checking changes

```
node dev.js        # preview at http://localhost:3000/host.html
npm test           # rules, under a second
npm install        # once, before the browser tests
npm run test:e2e   # full games in real Chrome with three phones, about a minute
```

The browser tests need Google Chrome (set `CHROME_PATH` if it is somewhere unusual) and internet access to PeerJS. Cloud environments may block that. They save screenshots in `e2e/shots`; look at them after changing a screen. To test the live site: `npm run test:e2e -- https://sille08.github.io/hunch/`.

Run both test commands before pushing to `main`.
