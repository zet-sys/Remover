const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');

// ========== KONFIGURASI ==========
const BOT_TOKEN = '8052825853:AAGg1juHDpHk_R9ec3_-Rp38VW0EcFXOYiY';
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// ========== AUTO PROCESS ==========
let autoProcess = true;
const processingUsers = new Set();
const userCooldown = new Map();

// ========== UTIL FUNCTIONS ==========
function randomIP() {
  const prefix = [36, 103, 114, 125, 175, 180, 182];
  const ip1 = prefix[Math.floor(Math.random() * prefix.length)];
  const ip2 = Math.floor(Math.random() * 256);
  const ip3 = Math.floor(Math.random() * 256);
  const ip4 = Math.floor(Math.random() * 256);
  return `${ip1}.${ip2}.${ip3}.${ip4}`;
}

async function downloadImage(fileId) {
    const file = await bot.getFile(fileId);
    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;
    
    const response = await axios.get(fileUrl, {
        responseType: 'arraybuffer'
    });
    return Buffer.from(response.data);
}

// ========== API AlterArchive ==========
async function removeClothesAPI(imageBuffer) {
    const base64Payload = `data:image/png;base64,${imageBuffer.toString('base64')}`;
    
    const res = await axios.post(
        'https://alterarchive.vercel.app/api/undress',
        {
            value: base64Payload,
            key: 'core'
        },
        {
            headers: {
                'accept': '*/*',
                'content-type': 'application/json',
                'user-agent': 'Mozilla/5.0 (Linux; Android 10; SM-A505F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.120 Mobile Safari/537.36',
                'origin': 'https://alterarchive.vercel.app',
                'referer': 'https://alterarchive.vercel.app/alterdreams',
                'X-Forwarded-For': randomIP(),
                'X-Real-IP': randomIP()
            },
            timeout: 30000
        }
    );
    
    if (!res.data?.success) throw new Error('API response tidak valid');
    return {
        success: true,
        result: res.data.result
    };
}

// ========== COOLDOWN SYSTEM ==========
function checkCooldown(userId) {
    const now = Date.now();
    const lastTime = userCooldown.get(userId);
    
    if (lastTime && (now - lastTime) < 5000) {
        return Math.ceil((5000 - (now - lastTime)) / 1000);
    }
    
    userCooldown.set(userId, now);
    return 0;
}

// ========== HANDLER FOTO (AUTO PROCESS) ==========
bot.on('photo', async (msg) => {
    if (!autoProcess) return;
    
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    
    // Check cooldown
    const cooldown = checkCooldown(userId);
    if (cooldown > 0) {
        return bot.sendMessage(chatId, `⏳ Tunggu ${cooldown} detik lagi sebelum request berikutnya.`, {
            reply_to_message_id: msg.message_id
        });
    }
    
    if (processingUsers.has(userId)) return;
    processingUsers.add(userId);
    
    try {
        const processingMsg = await bot.sendMessage(chatId, '📸 *Foto Terdeteksi*\n🔄 Sedang memproses...', {
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
        
        const photo = msg.photo;
        const fileId = photo[photo.length - 1].file_id;
        const imageBuffer = await downloadImage(fileId);
        
        // Validasi ukuran file
        if (imageBuffer.length > 10 * 1024 * 1024) {
            throw new Error('Ukuran file terlalu besar (max 10MB)');
        }
        
        const result = await removeClothesAPI(imageBuffer);
        
        await bot.deleteMessage(chatId, processingMsg.message_id);
        
        const buffer = Buffer.from(result.result, 'base64');
        await bot.sendPhoto(chatId, buffer, {
            caption: '✅ *Selesai!*\n\n*Bot by:*\n• https://whatsapp.com/channel/0029Vb6ru1s2Jl87BaI4RJ1H\n• https://chat.whatsapp.com/Bhwenfkc5Vi3V2kbTKw7WJ',
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
        
    } catch (error) {
        console.error('Error:', error.message);
        
        let errorMessage = '❌ Gagal memproses gambar.';
        if (error.message.includes('timeout')) {
            errorMessage = '⏱️ Waktu proses habis. Coba kirim gambar lebih kecil.';
        } else if (error.message.includes('besar')) {
            errorMessage = '📁 Ukuran file terlalu besar. Maksimal 10MB.';
        } else if (error.message.includes('API')) {
            errorMessage = '🔧 API sedang gangguan. Coba beberapa saat lagi.';
        }
        
        bot.sendMessage(chatId, errorMessage, {
            reply_to_message_id: msg.message_id
        });
    } finally {
        processingUsers.delete(userId);
    }
});

// ========== COMMAND TOBUGIL (Manual) ==========
bot.onText(/\/tobugil/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const replyToMsg = msg.reply_to_message;
    
    if (!replyToMsg || !replyToMsg.photo) {
        return bot.sendMessage(chatId, '❌ *Cara Pakai:* Balas sebuah foto dengan perintah /tobugil', {
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
    }
    
    // Check cooldown
    const cooldown = checkCooldown(userId);
    if (cooldown > 0) {
        return bot.sendMessage(chatId, `⏳ Cooldown: Tunggu ${cooldown} detik.`, {
            reply_to_message_id: msg.message_id
        });
    }
    
    if (processingUsers.has(userId)) return;
    processingUsers.add(userId);
    
    try {
        const processingMsg = await bot.sendMessage(chatId, '🔞 *Mode Tobugil Aktif*\n⚡ Memproses gambar...', {
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
        
        const photo = replyToMsg.photo;
        const fileId = photo[photo.length - 1].file_id;
        const imageBuffer = await downloadImage(fileId);
        
        // Validasi ukuran
        if (imageBuffer.length > 10 * 1024 * 1024) {
            throw new Error('Ukuran file terlalu besar');
        }
        
        const result = await removeClothesAPI(imageBuffer);
        
        await bot.deleteMessage(chatId, processingMsg.message_id);
        
        const buffer = Buffer.from(result.result, 'base64');
        await bot.sendPhoto(chatId, buffer, {
            caption: '✅ *Tobugil Berhasil!*\n\n*Credits:*\n• Saluran: https://whatsapp.com/channel/0029Vb6ru1s2Jl87BaI4RJ1H\n• Group: https://chat.whatsapp.com/Bhwenfkc5Vi3V2kbTKw7WJ\n• Owner: https://whatsapp.com/channel/0029VbBmI0VAO7ROxYWcxr38\n\n_Fitur premium © raditt x indonet_',
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
        
    } catch (error) {
        console.error('Tobugil Error:', error.message);
        bot.sendMessage(chatId, `❌ Gagal: ${error.message}`, {
            reply_to_message_id: msg.message_id
        });
    } finally {
        processingUsers.delete(userId);
    }
});

// ========== COMMANDS LAIN ==========
bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    const text = `
🤖 *Remove Clothes Bot - Revenant Edition*

*Status Auto:* ${autoProcess ? '🟢 AKTIF' : '🔴 MATI'}

*Cara Pakai:*
• Kirim foto langsung (auto-process)
• Atau: balas foto + /tobugil

*Perintah:*
/on - Hidupkan auto process
/off - Matikan auto process
/tobugil - Proses manual
/status - Info bot
/speed - Test kecepatan

*Spesifikasi:*
• API: AlterArchive (core)
• Limit: 10MB per gambar
• Cooldown: 5 detik/user
• Support: Grup & Private

_Created by raditt x indonet_
    `;
    
    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });
});

bot.onText(/\/on/, (msg) => {
    autoProcess = true;
    bot.sendMessage(msg.chat.id, '🟢 *Auto Process AKTIF*\nKirim foto langsung akan diproses otomatis.', { parse_mode: 'Markdown' });
});

bot.onText(/\/off/, (msg) => {
    autoProcess = false;
    bot.sendMessage(msg.chat.id, '🔴 *Auto Process MATI*\nGunakan /tobugil untuk proses manual.', { parse_mode: 'Markdown' });
});

bot.onText(/\/status/, (msg) => {
    const now = new Date();
    const stats = `
📊 *STATUS BOT*

• Auto Process: ${autoProcess ? '🟢 ON' : '🔴 OFF'}
• Users in Queue: ${processingUsers.size}
• Memory Usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB
• Uptime: ${Math.floor(process.uptime() / 60)} menit
• API: AlterArchive ✅
• Cooldown Active: ${userCooldown.size} users

_${now.toLocaleTimeString('id-ID')}_
    `;
    
    bot.sendMessage(msg.chat.id, stats, { parse_mode: 'Markdown' });
});

bot.onText(/\/speed/, async (msg) => {
    const startTime = Date.now();
    const testMsg = await bot.sendMessage(msg.chat.id, '⏱️ Testing kecepatan API...');
    
    try {
        // Test dengan gambar sample kecil
        const testBuffer = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
        await removeClothesAPI(testBuffer);
        
        const endTime = Date.now();
        const speed = endTime - startTime;
        
        await bot.editMessageText(`⚡ *Speed Test Result*\n\n• API Response: ${speed}ms\n• Status: OPERATIONAL\n• Ping: ${Math.round(speed / 2)}ms`, {
            chat_id: msg.chat.id,
            message_id: testMsg.message_id,
            parse_mode: 'Markdown'
        });
    } catch (error) {
        await bot.editMessageText(`❌ *Speed Test Failed*\n\nError: ${error.message}`, {
            chat_id: msg.chat.id,
            message_id: testMsg.message_id,
            parse_mode: 'Markdown'
        });
    }
});

bot.onText(/\/help/, (msg) => {
    const helpText = `
🆘 *Bantuan*

*Cara Penggunaan:*
1. Untuk auto-process: aktifkan dengan /on lalu kirim foto
2. Untuk manual: balas foto dengan /tobugil

*Spesifikasi Teknis:*
• Format: JPG, PNG
• Ukuran: Max 10MB
• Resolusi: Optimal 512x512 - 1024x1024
• Cooldown: 5 detik per user

*Troubleshooting:*
• Jika gagal, coba gambar lebih kecil
• Pastikan gambar manusia jelas
• Gunakan background polos untuk hasil terbaik

_Support: @raditt @indonet_
    `;
    
    bot.sendMessage(msg.chat.id, helpText, { parse_mode: 'Markdown' });
});

// ========== CLEANUP COOLDOWN SETIAP JAM ==========
setInterval(() => {
    const now = Date.now();
    for (const [userId, timestamp] of userCooldown.entries()) {
        if (now - timestamp > 3600000) { // 1 jam
            userCooldown.delete(userId);
        }
    }
}, 3600000);

// ========== START BOT ==========
console.log('================================');
console.log('🤖 SOUGPT-REVENANT BOT ACTIVE');
console.log('🔗 Token:', BOT_TOKEN);
console.log('⚡ Mode:', autoProcess ? 'AUTO-PROCESS' : 'MANUAL');
console.log('📡 API: AlterArchive (Core)');
console.log('================================');
