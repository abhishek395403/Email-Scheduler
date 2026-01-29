import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
    const senders = await prisma.sender.findMany();
    console.log('Current senders:', JSON.stringify(senders, null, 2));

    if (senders.length === 0) {
        console.log('No senders found. Seeding a default sender...');
        let users = await prisma.user.findMany();
        if (users.length === 0) {
            console.log('No users found. Creating a test user first...');
            const user = await prisma.user.create({
                data: {
                    email: 'oliver.brown@domain.io',
                    name: 'Oliver Brown',
                }
            });
            users = [user];
        }

        const sender = await prisma.sender.create({
            data: {
                name: 'Oliver Brown',
                email: 'oliver.brown@domain.io',
                smtpHost: 'smtp.domain.io',
                smtpPort: 587,
                smtpUser: 'oliver.brown@domain.io',
                smtpPass: 'password',
                userId: users[0].id,
                hourlyLimit: 50,
            }
        });
        console.log('Seeded sender:', JSON.stringify(sender, null, 2));
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
