import { TANKS, KINDS } from './data.js';

for (const t of TANKS) {
  const row = document.getElementById('rows').insertRow();
  for (const text of [t.name, KINDS[t.kind][0], t.capacity ?? 'none given', t.paddy ?? 'none given', t.farmers ?? 'none given']) row.insertCell().textContent = text;
}
