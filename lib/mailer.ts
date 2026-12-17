
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
    },
});

export async function sendPasswordResetOtp(
    recipientEmail: string,
    otp: string,
) {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
        throw new Error("Email configuration is missing.");
    }

    await transporter.sendMail({
        from: `"Picknnovate" <${process.env.GMAIL_USER}>`,
        to: recipientEmail,
        subject: "Your Picknnovate Password Reset OTP",
        text: `Your password reset OTP is ${otp}. It expires in 5 minutes. Do not share this OTP with anyone.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px; color: #222;">
                <h2 style="color: #222;">Picknnovate</h2>
                <p>We received a request to reset your password.</p>
                <p>Your verification OTP is:</p>
                <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px; background: #f4f4f4; text-align: center; border-radius: 8px;">
                    ${otp}
                </div>
                <p>This OTP expires in <strong>5 minutes</strong>.</p>
                <p>If you did not request this, please ignore this email.</p>
                <hr />
                <p style="font-size: 12px; color: #777;">Picknnovate Security Team</p>
            </div>
        `,
    });
}
