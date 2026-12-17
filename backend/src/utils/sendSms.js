import twilio from 'twilio';

const client = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
);

export async function sendEscalationSMS({ recipients, message }) {
    const results = [];
    console.log("TWILIO FROM:", process.env.TWILIO_PHONE_NUMBER);

    for (const entry of recipients) {
        // format: "label:phone"
        const phone = entry.split(':')[1];
        console.log(phone);

        if (!phone) continue;

        try {
            const res = await client.messages.create({
                body: message,
                from: process.env.TWILIO_PHONE_NUMBER,
                to: '+91' + phone,
            });

            results.push({ phone, success: true, sid: res.sid });
        } catch (err) {
            console.error(`SMS failed for ${phone}:`, err.message);
            results.push({ phone, success: false });
        }
    }

    return results;
}