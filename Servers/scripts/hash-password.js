// Read from a terminal without echoing the password or putting it in argv.
const bcrypt = require('bcryptjs');
if (!process.stdin.isTTY || !process.stdin.setRawMode) {
  console.error('Run this command in an interactive terminal.');
  process.exit(1);
}
process.stdout.write('Enter a new LifeOS password (minimum 12 characters): ');
let password = '';
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.setEncoding('utf8');
process.stdin.on('data', async input => {
  for (const char of input) {
    if (char === '\u0003') { process.stdin.setRawMode(false); process.exit(130); }
    if (char === '\r' || char === '\n') {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      if (password.length < 12 || Buffer.byteLength(password) > 72) {
        console.error('Choose a password of 12 or more characters and at most 72 UTF-8 bytes.');
        process.exitCode = 1;
      } else console.log('ADMIN_PASSWORD_HASH=' + await bcrypt.hash(password, 12));
      password = '';
      return;
    }
    if (char === '\u007f' || char === '\b') password = password.slice(0, -1);
    else if (char >= ' ') password += char;
  }
});
