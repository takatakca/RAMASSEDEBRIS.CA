// Génère la valeur de RDB_ADMIN_PASSWORD_HASH. Le mot de passe est lu sur
// l'entrée standard (jamais en argument, pour ne pas rester dans l'historique).
//   printf '%s' 'mot-de-passe' | npm run hash-password --silent
import { hashPassword } from '../src/security.js';

const chunks = [];
for await (const c of process.stdin) chunks.push(c);
const password = Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
if (password.length < 14) {
  console.error('Mot de passe trop court (14 caractères minimum).');
  process.exit(1);
}
console.log(await hashPassword(password));
