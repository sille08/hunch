// Starts the page. Browsers keep each file for up to ten minutes, so after an update they can mix new files with
// old ones, and one mismatch leaves the page blank. Checking every file first means they always belong together.
const FILES = [
  'avatar.js', 'cheers.js', 'email.js', 'game.js', 'link.js', 'people.js', 'photo.js', 'prompts.js', 'quiz.js', 'relay.js', 'room.js', 'scramble.js', 'shared.js', 'sheet.js', 'sound.js', 'store.js', 'sync.js', 'theme.js', 'tunes.js',
  'host.js', 'player.js', 'vendor/qrcode.mjs',
];
const page = document.body.classList.contains('host') ? './host.js' : './player.js';

function trouble(error) {
  console.error(error);
  const app = document.getElementById('app');
  if (app.childElementCount) return; // Something is showing, so leave it alone.
  const text = document.createElement('p');
  text.textContent = 'The game did not open. Check your internet connection and try again, or use another browser.';
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = 'Try again';
  again.onclick = () => location.reload();
  app.className = 'trouble';
  app.replaceChildren(text, again);
}
addEventListener('unhandledrejection', (e) => trouble(e.reason));

// `no-cache` asks the site whether the saved copy is still current, and replaces it if not. import() then uses that copy.
await Promise.allSettled(FILES.map(async (file) => (await fetch(new URL(file, import.meta.url), { cache: 'no-cache' })).arrayBuffer()));
import(page).catch(trouble);
