const TelegramBot = require('node-telegram-bot-api');

const axios = require('axios');

const FormData = require('form-data');

// ========== KONFIGURASI ==========

const BOT_TOKEN = '8502571796:AAFJ_Zy41ztr48xhd5-SZp5xGNOCtoQizF8';

const bot = new TelegramBot(BOT_TOKEN, { polling: true });

// ========== AUTO PROCESS ==========

let autoProcess = true;

const processingUsers = new Set();

// ========== FUNGSI UTAMA ==========

async function uploadToCatbox(imageBuffer) {

    const form = new FormData();

    form.append('reqtype', 'fileupload');

    form.append('fileToUpload', imageBuffer, {

        filename: `img_${Date.now()}.jpg`,

        contentType: 'image/jpeg'

    });

    const response = await axios.post('https://catbox.moe/user/api.php', form, {

        headers: form.getHeaders()

    });

    return response.data.trim();

}

async function removeClothesAPI(imageUrl) {

    const apiUrl = `https://api.nekolabs.web.id/style.changer/remove-clothes?imageUrl=${encodeURIComponent(imageUrl)}`;

    const response = await axios.get(apiUrl);

    return response.data;

}

async function downloadImage(fileId) {

    const file = await bot.getFile(fileId);

    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${file.file_path}`;

    

    const response = await axios.get(fileUrl, {

        responseType: 'arraybuffer'

    });

    return Buffer.from(response.data);

}

// ========== HANDLER FOTO ==========

bot.on('photo', async (msg) => {

    if (!autoProcess) return;

    if (processingUsers.has(msg.from.id)) return;

    

    const chatId = msg.chat.id;

    const userId = msg.from.id;

    

    processingUsers.add(userId);

    

    try {

        const processingMsg = await bot.sendMessage(chatId, '📸 *Mendeteksi foto...*\n🔄 Memproses...', {

            parse_mode: 'Markdown',

            reply_to_message_id: msg.message_id

        });

        const photo = msg.photo;

        const fileId = photo[photo.length - 1].file_id;

        

        const imageBuffer = await downloadImage(fileId);

        const catboxUrl = await uploadToCatbox(imageBuffer);

        

        if (!catboxUrl.startsWith('http')) throw new Error('Upload gagal');

        const result = await removeClothesAPI(catboxUrl);

        

        if (!result.success || !result.result) throw new Error('Gagal memproses');

        await bot.deleteMessage(chatId, processingMsg.message_id);

        

        await bot.sendPhoto(chatId, result.result, {

            caption: '✅ *Selesai!*',

            parse_mode: 'Markdown',

            reply_to_message_id: msg.message_id

        });

    } catch (error) {

        console.error('Error:', error);

        bot.sendMessage(chatId, '❌ Gagal memproses.', {

            reply_to_message_id: msg.message_id

        });

    } finally {

        setTimeout(() => {

            processingUsers.delete(userId);

        }, 2000);

    }

});

// ========== COMMANDS ==========

bot.onText(/\/start/, (msg) => {

    const chatId = msg.chat.id;

    const text = `

🤖 *Remove Clothes Bot*

Kirim foto saja, langsung diproses otomatis!

*Status:* ${autoProcess ? '✅ AKTIF' : '❌ MATI'}

*Perintah:*

/on - Hidupkan auto process

/off - Matikan auto process

/help - Bantuan

    `;

    

    bot.sendMessage(chatId, text, { parse_mode: 'Markdown' });

});

bot.onText(/\/on/, (msg) => {

    autoProcess = true;

    bot.sendMessage(msg.chat.id, '✅ Auto process dihidupkan');

});

bot.onText(/\/off/, (msg) => {

    autoProcess = false;

    bot.sendMessage(msg.chat.id, '❌ Auto process dimatikan');

});

bot.onText(/\/help/, (msg) => {

    bot.sendMessage(msg.chat.id, 'Kirim foto saja, otomatis diproses!');

});

// ========== START ==========

console.log('🤖 Bot siap menerima foto...');