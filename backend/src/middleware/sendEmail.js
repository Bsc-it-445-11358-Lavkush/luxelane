import nodemailer from "nodemailer";
import { ENV } from "../Config/env.js";

let etherealAccount;

const getTransporter = async () => {
    const hasEmailAuth = ENV.EMAIL_USER && ENV.EMAIL_PASS;
    const hasProviderConfig = ENV.EMAIL_SERVICE || ENV.EMAIL_HOST;

    if (hasEmailAuth && hasProviderConfig) {
        const transportOptions = ENV.EMAIL_SERVICE
            ? {
                  service: ENV.EMAIL_SERVICE,
                  auth: {
                      user: ENV.EMAIL_USER,
                      pass: ENV.EMAIL_PASS
                  }
              }
            : {
                  host: ENV.EMAIL_HOST,
                  port: Number(ENV.EMAIL_PORT) || 587,
                  secure: ENV.EMAIL_SECURE === "true",
                  auth: {
                      user: ENV.EMAIL_USER,
                      pass: ENV.EMAIL_PASS
                  }
              };

        return nodemailer.createTransport(transportOptions);
    }

    if (process.env.NODE_ENV === "production") {
        throw new Error(
            "Email service is not configured. Set EMAIL_SERVICE or EMAIL_HOST plus EMAIL_USER and EMAIL_PASS in .env."
        );
    }

    if (!etherealAccount) {
        etherealAccount = await nodemailer.createTestAccount();
    }

    return nodemailer.createTransport({
        host: "smtp.ethereal.email",
        port: 587,
        secure: false,
        auth: {
            user: etherealAccount.user,
            pass: etherealAccount.pass
        }
    });
};

const sendEmail = async ({ to, subject, html }) => {
    const transporter = await getTransporter();

    const info = await transporter.sendMail({
        from: ENV.EMAIL_FROM || ENV.EMAIL_USER || `Ethereal <${etherealAccount.user}>`,
        to,
        subject,
        html
    });

    if (process.env.NODE_ENV !== "production" && info?.messageId) {
        const previewUrl = nodemailer.getTestMessageUrl(info);
        if (previewUrl) {
            console.log(`Preview email at: ${previewUrl}`);
            return { previewUrl };
        }
    }

    return {};
};

export default sendEmail;
