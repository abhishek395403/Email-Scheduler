import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

async function main() {
    const senders = await prisma.sender.findMany();
    console.log('\n📧 Current senders:', JSON.stringify(senders, null, 2));

    // Update existing sender or create new one with Ethereal credentials
    if (senders.length > 0) {
        console.log('\n🔄 Updating existing sender with Ethereal credentials...');
        const updated = await prisma.sender.update({
            where: { id: senders[0].id },
            data: {
                smtpHost: process.env.ETHEREAL_HOST || 'smtp.ethereal.email',
                smtpPort: parseInt(process.env.ETHEREAL_PORT || '587'),
                smtpUser: process.env.ETHEREAL_USER || senders[0].email,
                smtpPass: process.env.ETHEREAL_PASS || 'password',
                hourlyLimit: parseInt(process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || '50'),
            }
        });
        console.log('✅ Updated sender:', updated.email);
        console.log('   SMTP Host:', updated.smtpHost);
        console.log('   SMTP Port:', updated.smtpPort);
        console.log('   Hourly Limit:', updated.hourlyLimit);
    } else {
        console.log('\n➕ No senders found. Creating a new sender...');
        let users = await prisma.user.findMany();
        if (users.length === 0) {
            console.log('   Creating test user first...');
            const user = await prisma.user.create({
                data: {
                    email: process.env.ETHEREAL_USER || 'test@ethereal.email',
                    name: 'Test Sender',
                    googleId: 'test-google-id-' + Date.now(),
                }
            });
            users = [user];
        }

        const sender = await prisma.sender.create({
            data: {
                name: 'Test Sender',
                email: process.env.ETHEREAL_USER || 'test@ethereal.email',
                smtpHost: process.env.ETHEREAL_HOST || 'smtp.ethereal.email',
                smtpPort: parseInt(process.env.ETHEREAL_PORT || '587'),
                smtpUser: process.env.ETHEREAL_USER || 'test@ethereal.email',
                smtpPass: process.env.ETHEREAL_PASS || 'password',
                userId: users[0].id,
                hourlyLimit: parseInt(process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || '50'),
            }
        });
        console.log('✅ Created sender:', sender.email);
        console.log('   SMTP Host:', sender.smtpHost);
    }

    console.log('\n✨ Setup complete! Your sender is ready to use Ethereal Email.');
}

main()
    .catch((e) => {
        console.error('❌ Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
