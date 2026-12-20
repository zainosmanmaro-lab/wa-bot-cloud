const { startWeb } = require('./src/web');
const { startBot } = require('./src/bot');

startWeb();
startBot();
import('./commands.js')
  .then((mod) => {
    global.botCommands = mod;
  })
  .catch((err) => {
    console.error('Failed to load commands.js:', err);
  });
