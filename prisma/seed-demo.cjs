// Run only against an isolated demonstration database.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { URL } = require('url');

const databaseUrl = process.env.DATABASE_URL || '';
let databaseName = '';
let databaseHost = '';
try { const url = new URL(databaseUrl); databaseName = url.pathname.slice(1); databaseHost = url.hostname; } catch {}
if (process.env.ABSOL_DEMO !== '1' || process.env.NODE_ENV === 'production' || !databaseName.endsWith('_demo') || !['localhost', '127.0.0.1', '::1', '[::1]'].includes(databaseHost)) {
  throw new Error('Set ABSOL_DEMO=1 and use a local database ending in _demo outside production.');
}
const prisma = new PrismaClient();
async function main() {
  const adminRole = await prisma.roles.upsert({ where: { role: 'ADMIN' }, update: {}, create: { role: 'ADMIN' } });
  const userRole = await prisma.roles.upsert({ where: { role: 'USER' }, update: {}, create: { role: 'USER' } });
  for (const [index, label] of ['Belum absen', 'Hadir', 'Terlambat', 'Tidak hadir', 'Izin'].entries()) {
    await prisma.statusAbsen.upsert({ where: { id: index + 1 }, update: {}, create: { id: index + 1, keterangan: label } });
  }
  const password = await bcrypt.hash('local-demo-only', 10);
  const users = [];
  const names = ['Admin Demo', 'Nadia Pratama', 'Dimas Wicaksana', 'Alya Maharani', 'Bima Saputra', 'Sari Puspita', 'Rizky Mahendra', 'Maya Anindita', 'Arif Setiawan', 'Dewi Kirana', 'Fajar Nugraha', 'Intan Permata', 'Raka Firmansyah', 'Putri Anggraini', 'Yoga Prasetya', 'Citra Lestari', 'Andi Saputro', 'Nabila Rahma'];
  for (let i = 0; i < 18; i++) {
    const nip = `900000${String(i + 1).padStart(4, '0')}`;
    const user = await prisma.user.upsert({ where: { nip }, update: { nama: names[i] }, create: {
      nip, nama: names[i],
      email: `pegawai${i}@demo.example.test`, password,
      role: { connect: i === 0 ? [{ id: adminRole.id }, { id: userRole.id }] : [{ id: userRole.id }] },
    } });
    users.push(user);
  }
  for (let day = 0; day < 14; day++) {
    const date = new Date(); date.setUTCHours(0, 0, 0, 0); date.setUTCDate(date.getUTCDate() - day);
    const at = (hours, minutes = 0) => new Date(date.getTime() + (hours * 60 + minutes) * 60000);
    const id = `demo-schedule-${date.toISOString().slice(0, 10)}`;
    const schedule = await prisma.absen.upsert({ where: { id }, update: { jamMasuk: at(1), jamBatas: at(1, 30), jamKeluar: at(10) }, create: { id, tanggal: date, jamMasuk: at(1), jamBatas: at(1, 30), jamKeluar: at(10) } });
    for (let i = 0; i < users.length; i++) {
      const status = day === 0 && i % 4 === 0 ? 1 : i % 11 === 0 ? 5 : i % 13 === 0 ? 4 : i % 7 === 0 ? 3 : 2;
      const historyId = `demo-history-${date.toISOString().slice(0, 10)}-${i}`;
      await prisma.history.upsert({ where: { id: historyId }, update: { statusAbsenId: status, jamAbsen: status === 2 ? at(0, 50) : status === 3 ? at(1, 45) : null }, create: { id: historyId, userNip: users[i].nip, absenId: schedule.id, statusAbsenId: status, jamAbsen: status === 2 ? at(0, 50) : status === 3 ? at(1, 45) : null } });
    }
  }
  console.log('Created fictional attendance schedules, staff, statuses, and histories.');
}
main().finally(() => prisma.$disconnect()).catch((error) => { console.error(error); process.exitCode = 1; });
