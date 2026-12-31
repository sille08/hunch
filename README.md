# It’s Quiz Time

A live party quiz for work teams. The host shows a big screen, everyone plays on their phone, and some of the questions are about the people in the room.

## Play

1. Open the site, choose **Host a game**, and press **Play** on a quiz. Choose **Individuals** or **Teams**.
2. Put that window on the big screen and keep the tab open. It runs the game, so closing it ends the game. Reloading is fine.
3. Players scan the QR code, make a person or use their own photo, and answer a question about themselves.

Players do not need to be on the same network. Phones connect directly to the host's browser over WebRTC. The free public [PeerJS](https://peerjs.com) service introduces them, but the game itself does not pass through it.

Phones on mobile data often cannot connect directly. To let them join, open **Mobile data** on the host page and add a relay, such as a free [ExpressTURN](https://www.expressturn.com/) account. The host's browser checks the details, keeps them to itself, and uses the relay only for phones that need it. The relay carries encrypted traffic it cannot read. Do this once in each browser you host from.

Photos are cropped and shrunk on the phone, and go only to the host's browser and the other players. They are never uploaded to a website. The host's tab forgets them when the game is closed, and each phone remembers its own for next time.

Any question can have a picture, for rounds such as "guess the person". It shows on the big screen, not on the phones, and is saved inside the quiz. The picture starts blurred, clears slowly and is fully clear only when the time runs out, so guessing early earns more speed points. In a question with no wrong answer it is clear from the start.

A question can also be **True or false**: write a statement and mark which one is right. In a sheet, type True or false under Kind, leave the answers empty, and type True or False under Correct.

In a **writing question** players type their own answer, up to 60 characters. When time is up, or you stop it, the big screen lists every different answer without names. Tap the right ones, then press **Give the points**. The game waits for you here, even when it moves on automatically. If you fill in right answers in the editor, matching ones start out marked. Capitals, accents and end punctuation do not matter. In a sheet, type Writing question under Kind, put any right answers under Answer A to Answer D, and leave Correct empty.

In a **scrambled word** you type a word or a short phrase, up to 24 characters, and the game mixes its letters. Choose **Easy** (the first and last letters stay in place), **Medium** (every letter is mixed) or **Hard** (mixed, plus two letters that do not belong). Players tap the letters into order on their phones, and nobody has to mark the answers. At the end the letters on the big screen fly into their places. A clue is optional, but helps when the same letters can spell another word. In a sheet, type Scrambled word, easy (or medium or hard) under Kind, put the word under Answer A, and leave Correct empty.

**New quiz** first asks what kind you want: **MCQ**, **Theory** (writing questions), **Scrambled words** or **Mix**, which offers every type. Any quiz can still get other types later, with **Other types of questions**.

For opinions and fun, add **one with no wrong answer** and choose its points, from 0 to 1,000. Everyone who answers in time gets them, whichever answer they pick. With 0 it is only a vote. In a sheet, type No wrong answer under Kind and the number under Points. Poll also works as the Kind.

Quizzes are saved in the host's browser. To move one to another computer or keep a backup, use **Download sheet** and **Upload sheet**. **Delete** removes a quiz for good, after asking. To have the same quizzes on every computer you use, see below.

### The same quizzes on every computer

Open **Google Drive** on the host page, follow the steps once, and choose a password. On your other computers, enter the same address and password. From then on, a quiz you change on one computer shows on the others when you open the host page there. The **Mobile data** and **Answers email** settings come along too.

The quizzes are kept in one file in your own Google Drive, written by a small script in your own Google account. They are locked with your password before they leave the browser, so neither the script's address nor the file shows anything without it. If you change the same quiz on two computers before they could share it, both versions are kept. If you forget the password, set a new one from a computer that is still connected. Each connected browser stays connected, so anyone who uses it can open your quizzes.

### Themes

Press **Theme** on the host page or at the bottom of the big screen to change the colour, or to put a photo behind the game. Players have the same button on their own phone, before the game and while they wait for it to start. Phones start with the host's colour until a player picks another. A background photo is seen only on the screen where it was chosen and is never sent to anyone. The photo is darkened so that the text stays easy to read. Each browser remembers its own theme.

### Timing

Before each game, choose the **Time to answer**: the same for every question, from 10 seconds to 2 minutes, or each question's own time from the quiz. Then choose when the **Hint opens**: halfway, after a set number of seconds, when you press **Open the hint** on the big screen, or never.

**Next question** decides how the game moves on. As soon as everyone has answered or time runs out, the answer shows for three seconds (five and a half for a scrambled word) and the scores follow by themselves, with the answer still beside them. From the scores, press a button yourself, or let the game go on automatically after 3 to 30 seconds. A question with no wrong answer and no points has no scores, so this applies to its result. In an automatic game the big button counts down. Press it to go sooner, or **Pause** to keep that screen up while you talk.

The last choices are remembered in that browser.

### Music and sounds

The host's computer plays music while people join, think and celebrate, so connect it to speakers. When time runs out there is a boom, a record scratch or a buzzer. The answer then gets a pleasant chime, or a sound of its own when everyone was right (an air horn), nobody was (a sad trombone) or nobody answered (crickets). The scores arrive with a short jingle. The button at the bottom of the big screen switches between music and sounds, sounds only, and silence. After a reload, sound comes back at the first click.

### Final results

When a game ends, the big screen shows the winners. **Fun awards** then notices more people, such as the fastest finger, the longest streak and the biggest comeback, and ends with a friendly joke for last place. Each winner also sees their award on their phone. **Full results** lists everyone's place, points and right answers, and each phone shows the full ranking too.

### Real names and screen names

Players type both when they join. Everyone sees only screen names during the game. Real names appear at the end, beside the screen names, on the podium and in the full results on the big screen and phones. The answers email has both.

### Questions about the players

Each player gets one question about themselves when they join, such as "What was your first ever job?". Nobody shares a question until they have all been given out. Your quiz's own questions go first (up to 30, under **About the players** in the editor or on the Quiz tab of the sheet), then the game uses its own list. The answers become "Who said this?" questions during the game. To play without them, untick **Ask players about themselves** before opening the game.

To get the answers by email after every game, with the real and screen name of each player, open **Answers email** on the host page and follow the steps once. A small script in your own Google account sends them, and only to you. Its address stays in that browser. If an email fails, the host page offers to try again. A game you end early sends its answers too.

Without that setup, **Email the answers** at the end of a game opens your mail app with the email already written. The join page tells players that the host gets their answers.

### Teams

In a team game the host names two to six teams, such as shifts or departments, and players pick theirs when they join. The big screen lists players under their team, and the scoreboard and podium show teams. The full results also show every player. The browser remembers the last choice and the team names.

### Question sheets

**Download sheet** gives you a quiz as an Excel workbook (.xlsx). Edit it in Excel or Google Sheets, save it as .xlsx, and press **Upload sheet**. A sheet with the same title replaces that quiz. The Help tab in the sheet explains each column. To add a photo to a question, insert it in that question's row. Plain .csv files work too, but cannot hold photos.

## Scoring

- A right answer earns 500 points, plus up to 500 for speed and up to 300 for a streak.
- Halfway through a question, or when the host chose, players can ask for a hint on their phone. A right answer then earns half the points. The hint is the one you wrote for that question, or if there is none, wrong answers are taken away until two answers are left. Questions with no wrong answer have no hint, and neither do true-or-false questions, writing questions and scrambled words without a written hint.
- A right answer to a writing question scores the same way, once the host has marked it.
- When a question is about you, you cannot answer it. You earn up to 1,000 points for the share of people who guess wrong.
- A question with no wrong answer gives the points you set to everyone who answers in time. Speed does not matter, and streaks carry on over it.
- In a team game, each question earns a team the average of its connected players' points, so a bigger team has no advantage.

## Code

There is no server and no build step. GitHub Pages serves the `docs` folder.

- `docs/game.js`: rules, scoring and what each screen may see
- `docs/room.js`: runs a game in the host's tab and talks to the phones
- `docs/link.js`: the phone's side of that connection
- `docs/relay.js`: finding a route between the two, with the host's optional relay
- `docs/host.js`, `docs/player.js`: the screens
- `docs/scramble.js`: mixing the letters of a word
- `docs/prompts.js`: the built-in questions about players
- `docs/email.js`: players' answers as text, and emailing them to the host
- `docs/photo.js`: crops and shrinks players' photos and question pictures
- `docs/store.js`, `docs/quiz.js`: saving and checking quizzes
- `docs/sync.js`: keeping quizzes the same on several computers through the host's Google Drive
- `docs/vendor`, `docs/fonts`: PeerJS and qrcode-generator (MIT), Bagel Fat One and Figtree (OFL)

Run `node dev.js` to try changes locally, `npm test` to check the rules, and `npm run test:e2e` to play a full game in Chrome. `CLAUDE.md` has the project's decisions and conventions.
