import nodemailer from 'nodemailer';

export const createTransporter = async (config: {
  host: string;
  port: number;
  user: string;
  pass: string;
}) => {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });
};

export const sendEmail = async (
  transporter: nodemailer.Transporter,
  data: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html?: string;
    attachments?: Array<{
      filename: string;
      path: string;
    }>;
  }
) => {
  const mailOptions: any = {
    from: data.from,
    to: data.to,
    subject: data.subject,
    text: data.text,
    html: data.html || data.text,
  };

  if (data.attachments && data.attachments.length > 0) {
    mailOptions.attachments = data.attachments;
  }

  const info = await transporter.sendMail(mailOptions);

  return info;
};
