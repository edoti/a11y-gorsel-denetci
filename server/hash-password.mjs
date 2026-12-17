// Kullanım: node server/hash-password.mjs [kullanıcı-adı]
// Şifreyi ekranda göstermeden iki kez sorar ve AUTH_USERS'a eklenecek satırı yazar.
// Şifre komut satırına yazılmaz, kabuk geçmişinde kalmaz.
import readline from 'node:readline';
import { hashPassword } from './auth.mjs';

function ask(question, hidden) {
  return new Promise(resolve => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = s => { if (s.includes(question)) process.stdout.write(question); };
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer); });
  });
}

const name = (process.argv[2] || await ask('Kullanıcı adı: ')).trim().toLowerCase();
if (!/^[a-z0-9._-]{2,32}$/.test(name)) { console.error('Kullanıcı adı 2-32 karakter olmalı: küçük harf, rakam, nokta, alt çizgi, tire.'); process.exit(1); }
const p1 = await ask('Şifre (en az 10 karakter): ', true);
if (p1.length < 10) { console.error('Şifre en az 10 karakter olmalı.'); process.exit(1); }
const p2 = await ask('Şifre (tekrar): ', true);
if (p1 !== p2) { console.error('Şifreler eşleşmiyor.'); process.exit(1); }
console.log('\nAUTH_USERS değerine ekleyin (birden çok hesap virgülle ayrılır):\n');
console.log(`${name}:${await hashPassword(p1)}`);
